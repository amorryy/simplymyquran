/**
 * The study store for the Quran reader, in TypeScript: highlights (whole verses or parts of them),
 * notes, bookmarks, reading sessions, plans and custom plans. It replaces the study half of the
 * Rust `Bible` (crates/core/src/study.rs, highlight.rs, plans.rs) with the same method names and
 * return shapes. Verse text comes in through callbacks; offsets are UTF-16 code units.
 *
 * Sync model: every record (a verse's highlights, a note, a bookmark, a plan, a plan tick, a custom
 * plan) carries the millisecond stamp of its last change; a deleted record stays as a tombstone
 * (value null, 90 days). Merging keeps the newer stamp per record, deletes included. An import is
 * a merge that ignores tombstones, so nothing is deleted by it.
 */
import { JUZ, SURAHS, TOTAL_VERSES, isValid, surahName, verseLabel, versesIn } from './grid';
import type {
	Counts,
	ExportInclude,
	HighlightColor,
	HighlightRange,
	Note,
	PlanDay,
	PlanInfo,
	PlanProgress,
	ReadingSession,
	StudyItem,
	TextSpan,
	VerseMarks,
	VerseRef
} from '../core';

const COLORS: HighlightColor[] = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'];
const TOMBSTONE_MS = 90 * 24 * 3600 * 1000;
const DAY_MS = 24 * 3600 * 1000;
const MAX_DAYS = 2000;
const MAX_PASSAGES_PER_DAY = 32;
const MAX_TITLE = 120;
const MAX_DESCRIPTION = 2000;
const EXPORT_APP = 'simplymyquran-study';

// ------------------------------------------------------------------------------------ highlights

/** One coloured stretch of a verse; offsets are UTF-16 units of the text it was made in. */
interface Highlight {
	color: HighlightColor;
	start: number;
	/** null runs to the verse's end. */
	end: number | null;
	/** The words covered (part of a verse only), to find them again in another text. */
	quote: string | null;
	/** Unix seconds. */
	created: number;
	edited: number;
}

interface Piece {
	s: number;
	e: number;
	color: HighlightColor;
	created: number;
	edited: number;
}

const isWs = (c: string | undefined) => c !== undefined && /\s/.test(c);

/** [s, e) without the whitespace at either end. */
function trim(text: string, s: number, e: number): [number, number] {
	s = Math.min(s, text.length);
	e = Math.min(e, text.length);
	while (s < e && isWs(text[s])) s++;
	while (e > s && isWs(text[e - 1])) e--;
	return [s, e];
}

const isWhole = (h: Highlight) => h.start === 0 && h.end === null;

function whole(color: HighlightColor, created: number, edited = created): Highlight {
	return { color, start: 0, end: null, quote: null, created, edited };
}

/** Where a highlight lies in `text` (see highlight.rs: the quote is found again in another text). */
function place(h: Highlight, text: string): [number, number] {
	const full = trim(text, 0, text.length);
	if (isWhole(h)) return full;
	const start = h.start;
	const end = h.end ?? full[1];
	if (h.quote === null) {
		const r: [number, number] = [Math.min(start, text.length), Math.min(end, text.length)];
		return r[0] >= r[1] ? full : r;
	}
	if (end <= text.length && start < end && text.slice(start, end) === h.quote) return [start, end];
	const q = h.quote.replace(/\s/g, '');
	const letters: number[] = [];
	for (let i = 0; i < text.length; i++) if (!isWs(text[i])) letters.push(i);
	if (!q || q.length > letters.length) return full;
	const joined = letters.map((i) => text[i]).join('');
	let best = -1;
	for (let i = joined.indexOf(q); i >= 0; i = joined.indexOf(q, i + 1)) {
		if (best < 0 || Math.abs(letters[i] - start) < Math.abs(letters[best] - start)) best = i;
	}
	return best < 0 ? full : [letters[best], letters[best + q.length - 1] + 1];
}

function excerpt(h: Highlight, text: string): string {
	const [s, e] = place(h, text);
	const full = trim(text, 0, text.length);
	return (s > full[0] ? '…' : '') + text.slice(s, e) + (e < full[1] ? '…' : '');
}

function cut(pieces: Piece[], text: string, s: number, e: number): Piece[] {
	const out: Piece[] = [];
	for (const p of pieces) {
		if (p.e <= s || p.s >= e) {
			out.push(p);
			continue;
		}
		for (const [a, b] of [
			[p.s, s],
			[e, p.e]
		]) {
			const [ts, te] = trim(text, a, b);
			if (ts < te) out.push({ ...p, s: ts, e: te });
		}
	}
	return out;
}

/** Sorts the pieces and joins neighbours of one colour with only spaces between them. */
function join(pieces: Piece[], text: string): Piece[] {
	pieces.sort((a, b) => a.s - b.s);
	const out: Piece[] = [];
	for (const p of pieces) {
		const last = out[out.length - 1];
		if (last && last.color === p.color && /^\s*$/.test(text.slice(Math.min(last.e, p.s), p.s))) {
			last.e = Math.max(last.e, p.e);
			last.created = Math.min(last.created, p.created);
			last.edited = Math.max(last.edited, p.edited);
			continue;
		}
		out.push({ ...p });
	}
	return out;
}

/** The highlights placed in `text`, layered (most recently coloured on top) and joined. */
function layer(parts: Highlight[], text: string): Piece[] {
	let pieces: Piece[] = [];
	for (const h of [...parts].sort((a, b) => a.edited - b.edited)) {
		const [s, e] = trim(text, ...place(h, text));
		if (s >= e) continue;
		pieces = cut(pieces, text, s, e);
		pieces.push({ s, e, color: h.color, created: h.created, edited: h.edited });
	}
	return join(pieces, text);
}

/** Colours [s, e) of a verse (null clears), over what is there; returns the verse's new highlights. */
function paint(
	parts: Highlight[],
	text: string,
	s: number,
	e: number,
	color: HighlightColor | null,
	now: number
): Highlight[] {
	[s, e] = trim(text, s, e);
	if (s >= e) return parts;
	const before = layer(parts, text);
	const same = before.find((p) => p.s === s && p.e === e);
	let pieces = cut(before, text, s, e);
	if (color) pieces.push({ s, e, color, created: same ? same.created : now, edited: now });
	pieces = join(pieces, text);
	const full = trim(text, 0, text.length);
	return pieces.map((p) =>
		p.s <= full[0] && p.e >= full[1]
			? whole(p.color, p.created, p.edited)
			: {
					color: p.color,
					start: p.s,
					end: p.e < full[1] ? p.e : null,
					quote: text.slice(p.s, p.e),
					created: p.created,
					edited: p.edited
				}
	);
}

function colorOf(parts: Highlight[], text: string, s: number, e: number): HighlightColor | null {
	[s, e] = trim(text, s, e);
	if (s >= e) return null;
	const pieces = layer(parts, text);
	let color: HighlightColor | null = null;
	for (let i = s; i < e; i++) {
		if (isWs(text[i])) continue;
		const c = pieces.find((p) => i >= p.s && i < p.e)?.color;
		if (!c || (color && color !== c)) return null;
		color = c;
	}
	return color;
}

// ------------------------------------------------------------------------------------ plans

interface Passage {
	chapterIndex: number;
	verses: [number, number] | null;
}

const passageLabel = (p: Passage) =>
	p.verses
		? verseLabel(p.chapterIndex, p.verses[0]) + (p.verses[1] !== p.verses[0] ? `–${p.verses[1]}` : '')
		: verseLabel(p.chapterIndex);

/** "Al-Kahf 18:1–10 · Maryam 19"; consecutive whole surahs run together ("Al-Kahf 18 – Maryam 19"). */
function dayLabel(ps: Passage[]): string {
	const parts: string[] = [];
	for (let i = 0; i < ps.length; ) {
		if (ps[i].verses) {
			parts.push(passageLabel(ps[i++]));
			continue;
		}
		let j = i;
		while (j + 1 < ps.length && !ps[j + 1].verses && ps[j + 1].chapterIndex === ps[j].chapterIndex + 1) j++;
		parts.push(j > i ? `${verseLabel(ps[i].chapterIndex)} – ${verseLabel(ps[j].chapterIndex)}` : verseLabel(ps[i].chapterIndex));
		i = j + 1;
	}
	return parts.join(' · ');
}

const clean = (p: Passage): Passage => ({
	chapterIndex: p.chapterIndex,
	verses:
		p.verses && !(p.verses[0] === 1 && p.verses[1] === versesIn(p.chapterIndex)) ? [...p.verses] : null
});

interface BuiltinPlan {
	id: string;
	title: string;
	meta: string;
	description: string;
	icon: PlanInfo['icon'];
	days: Passage[][];
}

let builtin: BuiltinPlan[] | undefined;

/** The Quran's one built-in plan: the whole Quran in 30 days, a juz a day. */
function builtins(): BuiltinPlan[] {
	if (builtin) return builtin;
	const ayah = (c: number, v: number) => SURAHS[c].first + v;
	const days: Passage[][] = JUZ.map(([c0, v0], j) => {
		const a = ayah(c0, v0);
		const b = j + 1 < JUZ.length ? ayah(JUZ[j + 1][0], JUZ[j + 1][1]) : TOTAL_VERSES + 1;
		const day: Passage[] = [];
		for (let c = c0; c < SURAHS.length && SURAHS[c].first + 1 < b; c++) {
			const from = Math.max(a, SURAHS[c].first + 1) - SURAHS[c].first;
			const to = Math.min(b - 1, SURAHS[c].first + SURAHS[c].verses) - SURAHS[c].first;
			day.push(clean({ chapterIndex: c, verses: [from, to] }));
		}
		return day;
	});
	builtin = [
		{
			id: 'khatm-30',
			title: 'Khatm in 30 Days',
			meta: '30 days · a juz a day',
			description: 'The whole Quran in a month, one juz a day.',
			icon: 'calendar',
			days
		}
	];
	return builtin;
}

const norm = (s: string) =>
	s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '');

let nameIndex: { full: Map<string, number>; bare: Map<string, number> } | undefined;

/** A typed surah name or number as a chapter index: "Al-Kahf", "kahf", "alkahf", "18". */
function surahIndex(input: string): number | null {
	const t = input.trim();
	if (/^\d+$/.test(t)) {
		const n = Number(t);
		return n >= 1 && n <= SURAHS.length ? n - 1 : null;
	}
	if (!nameIndex) {
		const full = new Map<string, number>();
		const bare = new Map<string, number>();
		SURAHS.forEach((s, i) => {
			for (const k of [norm(s.name), norm(s.slug)]) if (!full.has(k)) full.set(k, i);
			const b = norm(s.name.replace(/^(?:a[a-z]{1,2})-/i, ''));
			if (b && !bare.has(b)) bare.set(b, i);
		});
		nameIndex = { full, bare };
	}
	const k = norm(t);
	return nameIndex.full.get(k) ?? nameIndex.bare.get(k) ?? null;
}

const DASH = /[-–—]/;

function parseOne(token: string): Passage[] {
	const t = token.trim();
	const fail = () => new Error(`Couldn't read “${t}” as a surah or passage`);
	const whole1 = surahIndex(t);
	if (whole1 !== null) return [{ chapterIndex: whole1, verses: null }];
	// A run of surahs: "18-20", "Al-Kahf - Maryam" (names have hyphens too: try every dash).
	for (let i = 0; i < t.length; i++) {
		if (!DASH.test(t[i])) continue;
		const a = surahIndex(t.slice(0, i));
		const b = surahIndex(t.slice(i + 1));
		if (a === null || b === null) continue;
		if (b < a) throw new Error(`“${t}” is not a forward range`);
		return Array.from({ length: b - a + 1 }, (_, k) => ({ chapterIndex: a + k, verses: null }));
	}
	// Verses of one surah: "Al-Kahf 1-10", "18:1-10", "18:5".
	const m = /^(.+?)\s*[:.]?\s*(\d+)\s*(?:[-–—]\s*(\d+))?$/.exec(t);
	const c = m ? surahIndex(m[1]) : null;
	if (!m || c === null) throw fail();
	let a = Number(m[2]);
	let b = m[3] ? Number(m[3]) : a;
	if (b < a) [a, b] = [b, a];
	if (a < 1 || b > versesIn(c)) throw new Error(`${surahName(c)} has no verse ${a < 1 ? a : b}`);
	return [clean({ chapterIndex: c, verses: [a, b] })];
}

function parsePassages(input: string): Passage[] {
	const parts = input
		.split(/[,;\n·]/)
		.map((s) => s.trim())
		.filter(Boolean);
	if (!parts.length) throw new Error('Add a surah or verse range');
	return parts.flatMap(parseOne);
}

/** `chaptersPerDay` passages a day, or `inDays` days when it is 0. */
function schedule(items: Passage[], chaptersPerDay: number, inDays: number): Passage[][] {
	if (!items.length) throw new Error('Add some surahs or passages first');
	let days: Passage[][] = [];
	if (chaptersPerDay > 0) {
		for (let i = 0; i < items.length; i += chaptersPerDay) days.push(items.slice(i, i + chaptersPerDay));
	} else {
		if (inDays <= 0) throw new Error('A plan needs at least one day');
		const n = items.length;
		const d = Math.min(inDays, n);
		for (let k = 0; k < d; k++) {
			const day = items.slice(Math.floor((k * n) / d), Math.floor(((k + 1) * n) / d));
			if (day.length) days.push(day);
		}
	}
	if (days.length > MAX_DAYS) throw new Error('That would be more than 2,000 days');
	if (days.some((d) => d.length > MAX_PASSAGES_PER_DAY)) throw new Error('A day can hold at most 32 passages');
	return days;
}

function paceLabel(days: Passage[][]): string {
	if (!days.length) return 'No days';
	const total = days.reduce((n, d) => n + d.length, 0);
	const avg = Math.max(1, Math.round(total / days.length));
	const allWhole = days.every((d) => d.every((p) => !p.verses));
	const unit = allWhole ? (avg === 1 ? 'surah' : 'surahs') : avg === 1 ? 'passage' : 'passages';
	return `${days.length} days · ~${avg} ${unit} a day`;
}

const daysOf = (days: Passage[][]): PlanDay[] =>
	days.map((day) => ({
		label: dayLabel(day),
		passages: day.map((p) => ({
			chapterIndex: p.chapterIndex,
			label: passageLabel(p),
			verses: p.verses ? [p.verses[0], p.verses[1]] : null
		}))
	}));

const infoOfBuiltin = (p: BuiltinPlan): PlanInfo => ({
	id: p.id,
	title: p.title,
	meta: p.meta,
	description: p.description,
	icon: p.icon,
	days: p.days.length,
	custom: false
});

/** The reading plans on offer, in order. */
export const planCatalogue = (): PlanInfo[] => builtins().map(infoOfBuiltin);

/** A built-in plan's days, each with its passages. */
export function planDays(id: string): PlanDay[] {
	const p = builtins().find((p) => p.id === id);
	if (!p) throw new Error(`no plan ${id}`);
	return daysOf(p.days);
}

/** Day labels from typed surahs and passages. `inDays` is used when `chaptersPerDay` is 0. */
export const fillPlanDays = (source: string, chaptersPerDay: number, inDays: number): string[] =>
	schedule(parsePassages(source), chaptersPerDay, inDays).map(dayLabel);

// ------------------------------------------------------------------------------------ store

/** A record and the millisecond stamp of its last change; a null value is a tombstone. */
interface Rec<T> {
	v: T | null;
	at: number;
}

interface PlanValue {
	started: number;
	finished: number | null;
	/** When it was last (re)started (ms): older ticks don't count. */
	reset: number;
}

interface CustomPlan {
	id: string;
	title: string;
	description: string;
	days: Passage[][];
	created: number;
}

type RecMap<T> = Map<string, Rec<T>>;

interface Records {
	highlights: RecMap<Highlight[]>;
	notes: RecMap<Note>;
	bookmarks: RecMap<{ label: string; created: number }>;
	plans: RecMap<PlanValue>;
	reads: RecMap<{ at: number }>;
	customPlans: RecMap<CustomPlan>;
}

const emptyRecords = (): Records => ({
	highlights: new Map(),
	notes: new Map(),
	bookmarks: new Map(),
	plans: new Map(),
	reads: new Map(),
	customPlans: new Map()
});

const keyOf = (v: VerseRef) => `${v.book}:${v.chapter}:${v.verse}`;
const readKey = (plan: string, day: number, passage: number) => `${plan}|${day}|${passage}`;

function refOf(key: string): VerseRef {
	const [book, chapter, verse] = key.split(':').map(Number);
	return { book, chapter, verse };
}

const compareRefs = (a: VerseRef, b: VerseRef) =>
	a.book - b.book || a.chapter - b.chapter || a.verse - b.verse;

function checkVerse(v: VerseRef): VerseRef {
	if (!v || v.chapter !== 1 || !isValid(v.book, v.verse)) throw new Error('no such verse');
	return { book: v.book, chapter: v.chapter, verse: v.verse };
}

function checkColor(c: string | null | undefined): HighlightColor | null {
	if (c == null) return null;
	if (!COLORS.includes(c as HighlightColor)) throw new Error(`no highlight colour ${c}`);
	return c as HighlightColor;
}

const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
const parseIso = (s: string | null | undefined, fallback = 0) => {
	const t = s ? Date.parse(s) : NaN;
	return Number.isNaN(t) ? fallback : Math.floor(t / 1000);
};

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function newCustomId(): string {
	const c = globalThis.crypto;
	const r = c?.randomUUID ? c.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
	return `custom-${r}`;
}

type TextOf = (ref: VerseRef) => string | null | undefined;

export interface StudyOptions {
	/** Unix milliseconds; tests set it. */
	clock?: () => number;
}

export class Study {
	#r: Records = emptyRecords();
	#reading = new Map<number, ReadingSession>();
	#generation = 0;
	#clock: () => number;
	#last = 0;

	constructor(options: StudyOptions = {}) {
		this.#clock = options.clock ?? (() => Date.now());
	}

	/** Increments whenever study data changes. */
	generation(): number {
		return this.#generation;
	}

	/** A stamp that is later than every earlier one made here. */
	#tick(): number {
		this.#last = Math.max(this.#clock(), this.#last + 1);
		return this.#last;
	}

	#nowS = () => Math.floor(this.#clock() / 1000);

	#changed() {
		this.#generation++;
	}

	#live<T>(m: RecMap<T>, k: string): T | null {
		return m.get(k)?.v ?? null;
	}

	#put<T>(m: RecMap<T>, k: string, v: T | null, at = this.#tick()) {
		if (v === null && !m.get(k)?.v) return;
		m.set(k, { v, at });
	}

	// ---- highlights

	#parts(v: VerseRef): Highlight[] {
		return this.#live(this.#r.highlights, keyOf(v)) ?? [];
	}

	#putHighlights(v: VerseRef, parts: Highlight[]) {
		parts = [...parts].sort((a, b) => a.start - b.start).filter((h, i, a) => i === 0 || h.start !== a[i - 1].start);
		if (sameJson(parts, this.#parts(v))) return;
		this.#put(this.#r.highlights, keyOf(v), parts.length ? parts : null);
	}

	/** The verse's highlight colour: the newest made. */
	#colorOfVerse(v: VerseRef): HighlightColor | null {
		let best: Highlight | null = null;
		for (const h of this.#parts(v)) if (!best || h.created > best.created) best = h;
		return best?.color ?? null;
	}

	/** Highlights, notes and bookmarks on the verses of a chapter; only verses that have a mark. */
	marks(index: number, verseText: (verse: number) => string | null): VerseMarks[] {
		const out: VerseMarks[] = [];
		for (let n = 1; n <= versesIn(index); n++) {
			const r: VerseRef = { book: index, chapter: 1, verse: n };
			const highlight = this.#colorOfVerse(r);
			const text = highlight ? verseText(n) : null;
			const highlights: HighlightRange[] =
				text == null ? [] : layer(this.#parts(r), text).map((p) => ({ start: p.s, end: p.e, color: p.color }));
			const note = !!this.#live(this.#r.notes, keyOf(r));
			const bookmark = !!this.#live(this.#r.bookmarks, keyOf(r));
			if (highlight || note || bookmark) out.push({ verse: n, highlight, highlights, note, bookmark });
		}
		return out;
	}

	/** Highlights a whole verse in `color`, replacing what it had, or (null) clears all of it. */
	setHighlight(verse: VerseRef, color?: string | null) {
		const v = checkVerse(verse);
		const c = checkColor(color);
		const t = this.#nowS();
		const created = Math.min(t, ...this.#parts(v).map((h) => h.created));
		this.#putHighlights(v, c ? [whole(c, created, t)] : []);
		this.#changed();
	}

	/** The verses a span touches; one that leaves its chapter touches only its first verse. */
	#refs(span: TextSpan): VerseRef[] {
		const { first: a, last: b } = span;
		checkVerse(a);
		if (a.book !== b.book || a.chapter !== b.chapter || b.verse < a.verse) return [{ ...a }];
		checkVerse(b);
		return Array.from({ length: b.verse - a.verse + 1 }, (_, i) => ({ book: a.book, chapter: a.chapter, verse: a.verse + i }));
	}

	#rangeOf(span: TextSpan, v: VerseRef): [number, number] {
		return [
			v.verse === span.first.verse ? span.start : 0,
			v.verse === span.last.verse && span.last.book === v.book ? span.end : Infinity
		];
	}

	/** Colours a stretch of text (null clears it) over the highlights there, which it replaces. */
	highlightSpan(span: TextSpan, color: string | null | undefined, verseText: (verse: number) => string | null) {
		const c = checkColor(color);
		const t = this.#nowS();
		for (const v of this.#refs(span)) {
			const text = verseText(v.verse);
			if (text == null) {
				this.#putHighlights(v, c ? [whole(c, t)] : []);
			} else {
				const [s, e] = this.#rangeOf(span, v);
				this.#putHighlights(v, paint(this.#parts(v), text, s, e, c, t));
			}
		}
		this.#changed();
	}

	/** The colour every letter of a stretch of text has, if one does. */
	spanColor(span: TextSpan, verseText: (verse: number) => string | null): HighlightColor | undefined {
		let color: HighlightColor | null = null;
		for (const v of this.#refs(span)) {
			const text = verseText(v.verse);
			const c =
				text == null
					? (this.#parts(v).find(isWhole)?.color ?? null)
					: colorOf(this.#parts(v), text, ...this.#rangeOf(span, v));
			if (!c || (color && color !== c)) return undefined;
			color = c;
		}
		return color ?? undefined;
	}

	/** Removes one highlight of a verse: the one a study item's `start` names. */
	removeHighlight(verse: VerseRef, start: number) {
		const v = checkVerse(verse);
		this.#putHighlights(v, this.#parts(v).filter((h) => h.start !== start));
		this.#changed();
	}

	// ---- notes and bookmarks

	note(verse: VerseRef): Note | null {
		const n = this.#live(this.#r.notes, keyOf(checkVerse(verse)));
		return n ? { body: n.body, created: n.created, updated: n.updated } : null;
	}

	/** Saves a note; an empty (whitespace-only) one deletes it. */
	setNote(verse: VerseRef, body: string) {
		const v = checkVerse(verse);
		const k = keyOf(v);
		const old = this.#live(this.#r.notes, k);
		if (!body.trim()) {
			if (!old) return;
			this.#put(this.#r.notes, k, null);
		} else {
			if (old?.body === body) return;
			const t = this.#nowS();
			this.#put(this.#r.notes, k, { body, created: old?.created ?? t, updated: t });
		}
		this.#changed();
	}

	/** Bookmarks a verse (with a label, possibly empty) or, with null, removes its bookmark. */
	setBookmark(verse: VerseRef, label?: string | null) {
		const v = checkVerse(verse);
		const k = keyOf(v);
		const old = this.#live(this.#r.bookmarks, k);
		if (label == null) {
			if (!old) return;
			this.#put(this.#r.bookmarks, k, null);
		} else {
			if (old?.label === label) return;
			this.#put(this.#r.bookmarks, k, { label, created: old?.created ?? this.#nowS() });
		}
		this.#changed();
	}

	/** Bookmarks a verse or removes its bookmark; returns whether it's bookmarked now. */
	toggleBookmark(verse: VerseRef): boolean {
		const on = !this.#live(this.#r.bookmarks, keyOf(checkVerse(verse)));
		this.setBookmark(verse, on ? '' : null);
		return on;
	}

	#liveEntries<T>(m: RecMap<T>): [VerseRef, T][] {
		const out: [VerseRef, T][] = [];
		for (const [k, r] of m) if (r.v !== null) out.push([refOf(k), r.v]);
		return out.sort((a, b) => compareRefs(a[0], b[0]));
	}

	/** "bookmarks" and "notes" in canonical order, "highlights" the newest first. */
	studyItems(kind: string, verseText: (ref: VerseRef) => string): StudyItem[] {
		const item = (r: VerseRef, highlight: HighlightColor | null, body: string, created: number, updated: number): StudyItem => ({
			verse: r,
			chapterIndex: r.book,
			reference: verseLabel(r.book, r.verse),
			text: verseText(r) ?? '',
			highlight,
			start: 0,
			body,
			created,
			updated
		});
		switch (kind) {
			case 'bookmarks':
				return this.#liveEntries(this.#r.bookmarks).map(([r, b]) => item(r, null, b.label, b.created, b.created));
			case 'notes':
				return this.#liveEntries(this.#r.notes).map(([r, n]) => item(r, this.#colorOfVerse(r), n.body, n.created, n.updated));
			case 'highlights': {
				const all = this.#liveEntries(this.#r.highlights).flatMap(([r, parts]) => parts.map((h) => ({ r, h })));
				all.sort((a, b) => b.h.created - a.h.created || compareRefs(a.r, b.r) || a.h.start - b.h.start);
				return all.map(({ r, h }) => {
					const it = item(r, h.color, '', h.created, h.created);
					if (!isWhole(h)) it.text = excerpt(h, it.text);
					it.start = h.start;
					return it;
				});
			}
			default:
				throw new Error(`no study list ${kind}`);
		}
	}

	counts(): Counts {
		let highlights = 0;
		for (const [, parts] of this.#liveEntries(this.#r.highlights)) highlights += parts.length;
		return {
			highlights,
			notes: this.#liveEntries(this.#r.notes).length,
			bookmarks: this.#liveEntries(this.#r.bookmarks).length
		};
	}

	// ---- reading sessions

	/** Saves a reading session, replacing an earlier save of the same session. */
	recordReading(session: ReadingSession) {
		if (!Number.isInteger(session.book) || session.book < 0 || session.book >= SURAHS.length) {
			throw new Error(`no book ${session.book}`);
		}
		this.#reading.set(session.started, { ...session });
		this.#changed();
	}

	/** Reading sessions that started at or after `since` (Unix seconds), newest first. */
	readingSince(since: number): ReadingSession[] {
		return [...this.#reading.values()].filter((s) => s.started >= since).sort((a, b) => b.started - a.started).map((s) => ({ ...s }));
	}

	/** Forgets reading history from `since` on (all of it for 0). */
	clearReading(since: number) {
		for (const k of [...this.#reading.keys()]) if (k >= since) this.#reading.delete(k);
		this.#changed();
	}

	// ---- plan progress

	/** Plans started, newest first. */
	plans(): PlanProgress[] {
		const out: PlanProgress[] = [];
		for (const [id, r] of this.#r.plans) if (r.v) out.push({ id, started: r.v.started, finished: r.v.finished });
		return out.sort((a, b) => b.started - a.started || a.id.localeCompare(b.id));
	}

	#dropReads(id: string, at: number) {
		for (const [k, r] of this.#r.reads) if (r.v && k.startsWith(`${id}|`)) this.#r.reads.set(k, { v: null, at });
	}

	/** Starts (or restarts) a plan on the day containing `started`, forgetting earlier progress. */
	startPlan(id: string, started: number) {
		const at = this.#tick();
		this.#dropReads(id, at);
		this.#r.plans.set(id, { v: { started, finished: null, reset: at }, at });
		this.#changed();
	}

	finishPlan(id: string, at?: number | null) {
		const p = this.#live(this.#r.plans, id);
		if (!p || p.finished === (at ?? null)) return;
		this.#r.plans.set(id, { v: { ...p, finished: at ?? null }, at: this.#tick() });
		this.#changed();
	}

	stopPlan(id: string) {
		if (!this.#live(this.#r.plans, id)) return;
		this.#dropPlan(id);
		this.#changed();
	}

	#dropPlan(id: string) {
		const at = this.#tick();
		this.#dropReads(id, at);
		this.#r.plans.set(id, { v: null, at });
	}

	/** The passages ticked off in a plan, as `[day, passage index]` pairs, in order. */
	planReads(id: string): [number, number][] {
		const out: [number, number][] = [];
		for (const [k, r] of this.#r.reads) {
			if (!r.v || !k.startsWith(`${id}|`)) continue;
			const [, d, p] = k.split('|');
			out.push([Number(d), Number(p)]);
		}
		return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	}

	setPlanRead(id: string, day: number, passage: number, read: boolean) {
		const k = readKey(id, day, passage);
		if (!!this.#live(this.#r.reads, k) === read) return;
		const at = this.#tick();
		this.#r.reads.set(k, { v: read ? { at: Math.floor(at / 1000) } : null, at });
		this.#changed();
	}

	// ---- custom plans

	#infoOfCustom(p: CustomPlan): PlanInfo {
		return {
			id: p.id,
			title: p.title,
			meta: paceLabel(p.days),
			description: p.description,
			icon: 'note',
			days: p.days.length,
			custom: true
		};
	}

	#customs(): CustomPlan[] {
		const out: CustomPlan[] = [];
		for (const [, r] of this.#r.customPlans) if (r.v) out.push(r.v);
		return out.sort((a, b) => b.created - a.created || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
	}

	/** Plans the reader wrote, newest first. */
	customPlans(): PlanInfo[] {
		return this.#customs().map((p) => this.#infoOfCustom(p));
	}

	/** Creates or updates a plan the reader wrote. `days` are typed references, one string per day. */
	saveCustomPlan(draft: { id?: string; title?: string; description?: string; days?: string[] }): PlanInfo {
		const days: Passage[][] = [];
		(draft.days ?? []).forEach((input, i) => {
			if (!input.trim()) return;
			try {
				const ps = parsePassages(input);
				if (!ps.length) throw new Error('has no passages');
				days.push(ps);
			} catch (e) {
				throw new Error(`Day ${i + 1}: ${(e as Error).message}`);
			}
		});
		const id = draft.id || newCustomId();
		return this.#saveCustom({ id, title: draft.title ?? '', description: draft.description ?? '', days, created: 0 });
	}

	#saveCustom(plan: CustomPlan): PlanInfo {
		const existing = this.#live(this.#r.customPlans, plan.id);
		plan = { ...plan, title: plan.title.trim(), description: plan.description.trim() };
		if (!plan.title) throw new Error('Give the plan a title');
		if (plan.title.length > MAX_TITLE) throw new Error('That title is too long');
		if (plan.description.length > MAX_DESCRIPTION) throw new Error('That description is too long');
		if (!plan.days.length) throw new Error('Add at least one day with a passage');
		if (plan.days.length > MAX_DAYS) throw new Error(`A plan can have at most ${MAX_DAYS} days`);
		if (plan.days.some((d) => d.length > MAX_PASSAGES_PER_DAY)) {
			throw new Error(`A day can hold at most ${MAX_PASSAGES_PER_DAY} passages`);
		}
		if (builtins().some((b) => b.id === plan.id)) throw new Error('That id belongs to a built-in plan');
		if (!/^custom-.+/.test(plan.id)) throw new Error('A plan you create needs its own id');
		plan.created = existing?.created || plan.created || this.#nowS();
		this.#put(this.#r.customPlans, plan.id, plan);
		this.#changed();
		return this.#infoOfCustom(plan);
	}

	/** Deletes a plan the reader wrote, and its progress with it. */
	deleteCustomPlan(id: string) {
		if (!this.#live(this.#r.customPlans, id)) return;
		if (this.#live(this.#r.plans, id)) this.#dropPlan(id);
		this.#put(this.#r.customPlans, id, null);
		this.#changed();
	}

	/** A new plan with the same days and a fresh id, titled with " (copy)". */
	duplicateCustomPlan(id: string): PlanInfo {
		const src = this.#live(this.#r.customPlans, id);
		if (!src) throw new Error(`No plan ${id}`);
		let title = `${src.title} (copy)`;
		if (title.length > MAX_TITLE) title = src.title.slice(0, MAX_TITLE);
		return this.#saveCustom({
			id: newCustomId(),
			title,
			description: src.description,
			days: src.days.map((d) => d.map((p) => ({ ...p }))),
			created: this.#nowS()
		});
	}

	/** A plan's days from a custom plan or the catalogue. */
	lookupPlanDays(id: string): PlanDay[] {
		const c = this.#live(this.#r.customPlans, id);
		if (c) return daysOf(c.days);
		const b = builtins().find((p) => p.id === id);
		if (!b) throw new Error(`no plan ${id}`);
		return daysOf(b.days);
	}

	// ---- export, import, snapshot

	#doc(abbrev: string, include: ExportInclude, text: TextOf) {
		const r = this.#r;
		const entry = (v: VerseRef) => ({
			reference: verseLabel(v.book, v.verse),
			book: v.book,
			chapter: v.chapter,
			verse: v.verse,
			text: text(v) ?? null
		});
		const gone = <T>(m: RecMap<T>, f: (k: string, at: number) => object, on: boolean) =>
			on ? [...m].filter(([, x]) => x.v === null).map(([k, x]) => f(k, x.at)) : [];
		const verseGone = (k: string, at: number) => ({ verse: refOf(k), updatedMs: at });
		const highlights: object[] = [];
		const notes: object[] = [];
		const bookmarks: object[] = [];
		if (include.highlights) {
			for (const [v, parts] of this.#liveEntries(r.highlights)) {
				const at = r.highlights.get(keyOf(v))!.at;
				for (const h of parts) {
					highlights.push({
						verse: entry(v),
						color: h.color,
						created: iso(h.created),
						start: h.start,
						end: h.end,
						quote: h.quote,
						edited: h.edited !== h.created ? iso(h.edited) : undefined,
						updatedMs: at
					});
				}
			}
		}
		if (include.notes) {
			for (const [v, n] of this.#liveEntries(r.notes)) {
				notes.push({ verse: entry(v), note: n.body, created: iso(n.created), updated: iso(n.updated), updatedMs: r.notes.get(keyOf(v))!.at });
			}
		}
		if (include.bookmarks) {
			for (const [v, b] of this.#liveEntries(r.bookmarks)) {
				bookmarks.push({ verse: entry(v), label: b.label, created: iso(b.created), updatedMs: r.bookmarks.get(keyOf(v))!.at });
			}
		}
		const h = include.history;
		const plans = h
			? [...r.plans]
					.filter(([, x]) => x.v)
					.map(([id, x]) => ({
						id,
						started: iso(x.v!.started),
						finished: x.v!.finished == null ? null : iso(x.v!.finished),
						resetMs: x.v!.reset,
						updatedMs: x.at,
						reads: [...r.reads]
							.filter(([k, y]) => y.v && k.startsWith(`${id}|`))
							.map(([k, y]) => {
								const [, d, p] = k.split('|');
								return { day: Number(d), passage: Number(p), updatedMs: y.at };
							})
					}))
			: [];
		return {
			app: EXPORT_APP,
			format: 1,
			exportedAt: iso(this.#nowS()),
			translation: abbrev,
			highlights,
			notes,
			bookmarks,
			history: h ? this.readingSince(0).map((s) => ({ ...s, started: iso(s.started) })) : [],
			plans,
			customPlans: h
				? this.#customs().map((p) => ({
						id: p.id,
						title: p.title,
						description: p.description,
						days: p.days,
						created: iso(p.created),
						updatedMs: r.customPlans.get(p.id)!.at
					}))
				: [],
			deleted: {
				highlights: gone(r.highlights, verseGone, include.highlights),
				notes: gone(r.notes, verseGone, include.notes),
				bookmarks: gone(r.bookmarks, verseGone, include.bookmarks),
				plans: gone(r.plans, (id, at) => ({ id, updatedMs: at }), h),
				reads: gone(r.reads, (k, at) => {
					const [plan, d, p] = k.split('|');
					return { plan, day: Number(d), passage: Number(p), updatedMs: at };
				}, h),
				customPlans: gone(r.customPlans, (id, at) => ({ id, updatedMs: at }), h)
			}
		};
	}

	/**
	 * The study data as "markdown" or (re-importable) "json", with verse text from `verseText`.
	 * `include` picks highlights, notes, bookmarks and history (reading sessions and plans); left
	 * out, it's the first three.
	 */
	exportStudy(
		format: 'json' | 'markdown',
		abbrev: string,
		include: ExportInclude | null | undefined,
		verseText: (ref: VerseRef) => string | null
	): string {
		const inc = include ?? { highlights: true, notes: true, bookmarks: true, history: false };
		if (format === 'markdown') return this.#markdown(abbrev, inc, verseText);
		return JSON.stringify(this.#doc(abbrev, inc, verseText), null, 2);
	}

	#markdown(abbrev: string, inc: ExportInclude, text: TextOf): string {
		const lines: string[] = [];
		const label = (v: VerseRef) => verseLabel(v.book, v.verse);
		lines.push('# Quran study notes', '', `Exported on ${iso(this.#nowS()).slice(0, 10)} · verse text: ${abbrev}`, '');
		const bookmarks = inc.bookmarks ? this.#liveEntries(this.#r.bookmarks) : [];
		if (bookmarks.length) {
			lines.push('## Bookmarks', '');
			for (const [v, b] of bookmarks) lines.push(b.label ? `- **${label(v)}** — ${b.label}` : `- **${label(v)}**`);
			lines.push('');
		}
		const custom = inc.history ? this.#customs() : [];
		if (custom.length) {
			lines.push('## Reading plans', '');
			for (const p of custom) {
				lines.push(`### ${p.title}`, '');
				if (p.description) lines.push(p.description, '');
				p.days.forEach((d, i) => lines.push(`- Day ${i + 1}: ${dayLabel(d)}`));
				lines.push('');
			}
		}
		const hls = inc.highlights
			? this.#liveEntries(this.#r.highlights).flatMap(([v, parts]) => [...parts].sort((a, b) => a.start - b.start).map((h) => ({ v, h })))
			: [];
		if (hls.length) {
			lines.push('## Highlights', '');
			let book = -1;
			for (const { v, h } of hls) {
				if (v.book !== book) {
					book = v.book;
					lines.push(`### ${surahName(v.book)}`, '');
				}
				const t = text(v);
				const body = t == null ? (h.quote ?? '') : isWhole(h) ? t : excerpt(h, t);
				lines.push(`- **${label(v)}** (${h.color}) ${body}`);
			}
			lines.push('');
		}
		const notes = inc.notes ? this.#liveEntries(this.#r.notes) : [];
		if (notes.length) {
			lines.push('## Notes', '');
			for (const [v, n] of notes) {
				lines.push(`### ${label(v)}`, '');
				const t = text(v);
				if (t != null) lines.push(`> ${t}`, '');
				lines.push(n.body.trimEnd(), '');
			}
		}
		const history = inc.history ? this.readingSince(0) : [];
		if (history.length) {
			lines.push('## Reading history', '');
			for (const s of history) {
				const minutes = Math.floor((s.seconds + 30) / 60);
				const done = s.verses > 0 && s.furthest >= s.verses ? 'finished' : `${Math.round((s.verses ? Math.min(1, s.furthest / s.verses) : 0) * 100)} %`;
				lines.push(`- ${iso(s.started).slice(0, 10)} — ${verseLabel(s.book)} (${s.translation}), ${minutes} min, ${done}`);
			}
			lines.push('');
		}
		return lines.join('\n') + '\n';
	}

	/** Merges a JSON export in, as an import (newer wins; nothing here is deleted). */
	importStudy(json: string): Counts {
		const doc = this.#parse(json);
		this.#merge(doc.records, doc.reading, 'import');
		return { highlights: doc.counts[0], notes: doc.counts[1], bookmarks: doc.counts[2] };
	}

	/** Everything in the study store, for the page to keep (`restore` reads it back). */
	snapshot(): string {
		this.#prune();
		return JSON.stringify(this.#doc('', { highlights: true, notes: true, bookmarks: true, history: true }, () => null));
	}

	/** Replaces the study store with a `snapshot`. */
	restore(json: string) {
		const doc = this.#parse(json);
		this.#r = emptyRecords();
		this.#reading = new Map();
		this.#merge(doc.records, doc.reading, 'sync');
	}

	/** Takes in another copy's `snapshot` (another tab's): newer wins, deletes included. */
	mergeSnapshot(json: string) {
		const doc = this.#parse(json);
		this.#merge(doc.records, doc.reading, 'sync');
	}

	/** Erases every highlight, note, bookmark, plan and the reading history. */
	eraseStudy() {
		const r = this.#r;
		const at = this.#tick();
		for (const m of [r.highlights, r.notes, r.bookmarks, r.plans, r.reads, r.customPlans] as RecMap<unknown>[]) {
			for (const [k, x] of m) if (x.v !== null) m.set(k, { v: null, at });
		}
		this.#reading.clear();
		this.#changed();
	}

	#prune() {
		const before = this.#clock() - TOMBSTONE_MS;
		for (const m of Object.values(this.#r) as RecMap<unknown>[]) {
			for (const [k, x] of m) if (x.v === null && x.at < before) m.delete(k);
		}
	}

	#parse(json: string) {
		let doc: any;
		try {
			doc = JSON.parse(json);
		} catch {
			throw new Error('not a study export');
		}
		if (!doc || doc.app !== EXPORT_APP) throw new Error('not a study export');
		const now = this.#nowS();
		const rec = emptyRecords();
		const vref = (e: any): VerseRef => checkVerse({ book: e.verse?.book, chapter: e.verse?.chapter, verse: e.verse?.verse });
		const stamp = (ms: unknown, fallbackS: number) => (typeof ms === 'number' ? ms : fallbackS * 1000);
		for (const h of doc.highlights ?? []) {
			const v = vref(h);
			const created = parseIso(h.created, now);
			const edited = parseIso(h.edited, created);
			const at = stamp(h.updatedMs, Math.max(created, edited));
			const k = keyOf(v);
			const cur = rec.highlights.get(k) ?? { v: [], at };
			cur.v!.push({
				color: checkColor(h.color) ?? 'yellow',
				start: h.start ?? 0,
				end: h.end ?? null,
				quote: h.quote ?? null,
				created,
				edited
			});
			cur.at = Math.max(cur.at, at);
			rec.highlights.set(k, cur);
		}
		for (const n of doc.notes ?? []) {
			const created = parseIso(n.created, now);
			const updated = parseIso(n.updated, created);
			rec.notes.set(keyOf(vref(n)), { v: { body: String(n.note ?? ''), created, updated }, at: stamp(n.updatedMs, Math.max(created, updated)) });
		}
		for (const b of doc.bookmarks ?? []) {
			const created = parseIso(b.created, now);
			rec.bookmarks.set(keyOf(vref(b)), { v: { label: String(b.label ?? ''), created }, at: stamp(b.updatedMs, created) });
		}
		for (const p of doc.plans ?? []) {
			const started = parseIso(p.started, now);
			const at = stamp(p.updatedMs, started);
			rec.plans.set(p.id, { v: { started, finished: p.finished ? parseIso(p.finished, started) : null, reset: p.resetMs ?? 0 }, at });
			for (const r of p.reads ?? []) {
				rec.reads.set(readKey(p.id, r.day, r.passage), { v: { at: Math.floor(stamp(r.updatedMs, started) / 1000) }, at: stamp(r.updatedMs, started) });
			}
		}
		for (const p of doc.customPlans ?? []) {
			const created = parseIso(p.created, now);
			const days: Passage[][] = (p.days ?? []).map((d: Passage[]) => d.map((x) => ({ chapterIndex: x.chapterIndex, verses: x.verses ?? null })));
			if (!days.length || days.some((d) => !d.length)) continue;
			rec.customPlans.set(p.id, { v: { id: p.id, title: p.title ?? '', description: p.description ?? '', days, created }, at: stamp(p.updatedMs, created) });
		}
		const d = doc.deleted ?? {};
		const tomb = (m: RecMap<any>, list: any[] | undefined, key: (x: any) => string) => {
			for (const x of list ?? []) m.set(key(x), { v: null, at: Number(x.updatedMs) || 0 });
		};
		const vk = (x: any) => keyOf(vref(x));
		tomb(rec.highlights, d.highlights, vk);
		tomb(rec.notes, d.notes, vk);
		tomb(rec.bookmarks, d.bookmarks, vk);
		tomb(rec.plans, d.plans, (x) => x.id);
		tomb(rec.reads, d.reads, (x) => readKey(x.plan, x.day, x.passage));
		tomb(rec.customPlans, d.customPlans, (x) => x.id);
		const reading: ReadingSession[] = (doc.history ?? []).map((s: any) => ({
			started: parseIso(s.started, now),
			book: s.book,
			chapter: s.chapter,
			translation: s.translation,
			seconds: s.seconds,
			furthest: s.furthest,
			verses: s.verses
		}));
		return {
			records: rec,
			reading,
			counts: [(doc.highlights ?? []).length, (doc.notes ?? []).length, (doc.bookmarks ?? []).length] as const
		};
	}

	/** Takes in `remote`'s records where they are newer. An import ignores tombstones. */
	#merge(remote: Records, reading: ReadingSession[], mode: 'sync' | 'import') {
		let top = 0;
		const mergeMap = <T>(local: RecMap<T>, theirs: RecMap<T>) => {
			for (const [k, r] of theirs) {
				top = Math.max(top, r.at);
				if (mode === 'import' && r.v === null) continue;
				const l = local.get(k);
				if (mode === 'import') {
					if (l?.v && r.at <= l.at) continue;
					local.set(k, { v: r.v, at: l && l.v === null ? this.#tick() : r.at });
				} else if (!l || r.at > l.at || (r.at === l.at && l.v !== null && r.v === null)) {
					local.set(k, r);
				}
			}
		};
		const r = this.#r;
		for (const name of Object.keys(r) as (keyof Records)[]) mergeMap(r[name] as RecMap<unknown>, remote[name] as RecMap<unknown>);
		// Ticks from before a plan's last restart, and of plans that are gone, don't count.
		for (const [k, x] of r.reads) {
			if (!x.v) continue;
			const plan = r.plans.get(k.split('|')[0]);
			if (!plan?.v || x.at < plan.v.reset) r.reads.delete(k);
		}
		for (const s of reading) {
			const mine = this.#reading.get(s.started);
			if (!mine || s.seconds > mine.seconds) this.#reading.set(s.started, s);
		}
		// A remote stamp ahead of this clock must not make later local edits lose.
		this.#last = Math.max(this.#last, Math.min(top, this.#clock() + DAY_MS));
		this.#prune();
		this.#changed();
	}
}
