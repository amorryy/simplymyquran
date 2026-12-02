/**
 * The Quran's text for the reader: the Arabic, the transliteration and the English
 * translations from data/quran.json, laid out as the Bible core lays out a chapter (content.rs,
 * verse per line), searched, quoted and parsed as references. Only text from the data is used.
 */
import {
	CHAPTERS,
	MANZILS,
	SURAHS,
	TRANSLATIONS,
	SOURCE,
	isValid,
	surahName,
	verseLabel,
	versesIn
} from './grid';

/** Per surah, per verse. */
export type Text = string[][];

export interface Arabic {
	ar: Text;
	translit: Text;
}

/** Verse-per-line gap and a chapter's first gap, in pt at a 20 pt reading size (content.rs). */
const VERSE_GAP = 8;

// ---- references ------------------------------------------------------------------------

const fold = (s: string) =>
	s
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/['’`ʿʾ]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
const ARTICLE = /^(al|an|ar|as|at|az|ad|adh|ash|aal) /;
const bare = (s: string) => fold(s).replace(ARTICLE, '').replace(/ /g, '');

/** Every name a surah answers to, folded: its name with and without the article, its slug, its meaning. */
const NAMES: string[][] = SURAHS.map((s) => [
	...new Set([fold(s.name).replace(/ /g, ''), bare(s.name), bare(s.slug.replace(/-/g, ' ')), fold(s.meaning).replace(/ /g, '')])
]);

/** The surahs a typed name could be, best first (all 114 for nothing). */
export function filterSurahs(input: string): number[] {
	const q = fold(input).replace(/^(surah|sura|surat) /, '');
	if (!q) return SURAHS.map((_, i) => i);
	if (/^\d+$/.test(q)) {
		const n = Number(q);
		return SURAHS.map((_, i) => i).filter((i) => String(i + 1).startsWith(q)).sort((a, b) => (a + 1 === n ? -1 : b + 1 === n ? 1 : a - b));
	}
	const qa = q.replace(/ /g, '');
	const qb = q.replace(ARTICLE, '').replace(/ /g, '');
	const score = (i: number) => {
		const names = NAMES[i];
		if (names.some((n) => n === qa || n === qb)) return 0;
		if (names.some((n) => n.startsWith(qa) || n.startsWith(qb))) return 1;
		if (names.some((n) => n.includes(qb))) return 2;
		return 9;
	};
	return SURAHS.map((_, i) => [i, score(i)] as const)
		.filter(([, s]) => s < 9)
		.sort((a, b) => a[1] - b[1] || a[0] - b[0])
		.map(([i]) => i);
}

export interface Reference {
	book: number;
	chapter: number;
	chapterIndex: number;
	verse: number | null;
	verseEnd: number | null;
	label: string;
}

function makeRef(index: number, verse: number | null, end: number | null): Reference | null {
	if (index < 0 || index >= CHAPTERS) return null;
	const max = versesIn(index);
	if (verse !== null && (verse < 1 || verse > max)) return null;
	if (end !== null && (verse === null || end < verse || end > max)) end = null;
	if (end === verse) end = null;
	const label = verse === null ? verseLabel(index) : `${verseLabel(index, verse)}${end ? `–${end}` : ''}`;
	return { book: index, chapter: 1, chapterIndex: index, verse, verseEnd: end, label };
}

const nums = (a?: string, b?: string) => [a ? Number(a) : null, b ? Number(b) : null] as const;

/** "18:10", "18 10", "Al-Kahf 10", "kahf 18:10", "2:255-257", "Yasin". */
export function parseReference(input: string): Reference | null {
	const s = input.trim().replace(/\s+/g, ' ');
	let m = s.match(/^(\d{1,3})(?:[:. ](\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/);
	if (m) {
		const [v, e] = nums(m[2], m[3]);
		return makeRef(Number(m[1]) - 1, v, e);
	}
	m = s.match(/^(.*?[^\d\s:])\s*(?:(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?(?:\s*[-–]\s*(\d{1,3}))?)?$/);
	if (!m) return null;
	const [i] = filterSurahs(m[1]);
	if (i === undefined) return null;
	if (m[2] && m[3]) {
		// "Al-Kahf 18:10": the number before the colon must be the surah's.
		if (Number(m[2]) !== i + 1) return null;
		const [v, e] = nums(m[3], m[4]);
		return makeRef(i, v, e);
	}
	const [v, e] = nums(m[2], m[4]);
	return makeRef(i, v, e);
}

/** A reference typed while reading `book` (a surah's index): "10" or "10-12" is a verse there. */
export function parseReferenceIn(input: string, book: number): Reference | null {
	const m = input.trim().match(/^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/);
	if (m) return makeRef(book, Number(m[1]), m[2] ? Number(m[2]) : null);
	return null;
}

/** Places a typed name or number could mean, best first. */
export function suggestReferences(input: string, limit: number): Reference[] {
	const exact = parseReference(input);
	const out: Reference[] = exact ? [exact] : [];
	const name = input.replace(/[\d:.\-–\s]+$/, '');
	const tail = input.slice(name.length).trim();
	for (const i of filterSurahs(name || input)) {
		if (out.length >= limit) break;
		const r = tail ? parseReference(`${SURAHS[i].name} ${tail}`) ?? makeRef(i, null, null) : makeRef(i, null, null);
		if (r && !out.some((o) => o.label === r.label)) out.push(r);
	}
	return out.slice(0, limit);
}

export const chapterLabel = (index: number) => surahName(index);
export const chapterVerses = (index: number) => versesIn(index);

/** "Al-Kahf 18:10–12", or across surahs "Al-Kahf 18:10 – Maryam 19:2". */
export function rangeLabel(from: { book: number; verse: number }, to: { book: number; verse: number }) {
	if (from.book === to.book)
		return from.verse === to.verse ? verseLabel(from.book, from.verse) : `${verseLabel(from.book, from.verse)}–${to.verse}`;
	return `${verseLabel(from.book, from.verse)} – ${verseLabel(to.book, to.verse)}`;
}

// ---- layout ----------------------------------------------------------------------------

export interface Run {
	text: string;
	verse: number;
	number: boolean;
	red: boolean;
	italic: boolean;
	bold: boolean;
	smallCaps: boolean;
	offset: number;
	added: boolean;
}

const run = (text: string, verse: number, offset = 0, number = false): Run => ({
	text,
	verse,
	number,
	red: false,
	italic: false,
	bold: false,
	smallCaps: false,
	offset,
	added: false
});

export interface ContentOptions {
	versePerLine: boolean;
	headings: boolean;
	verseNumbers: boolean;
	/** Quran: show the Arabic and the transliteration above each verse's translation. */
	arabic?: boolean;
	transliteration?: boolean;
	translation?: boolean;
}

/**
 * One verse per block, as the Mac app sets the Quran: the Arabic, then the transliteration, then
 * the translation, whose runs carry the verse's number and the offsets highlights use.
 */
export function chapterBlocks(text: Text, arabic: Arabic | null, index: number, o: ContentOptions) {
	const verses = text[index] ?? [];
	return verses.map((t, i) => {
		const n = i + 1;
		const runs: Run[] = [];
		const gutter = o.verseNumbers ? String(n) : null;
		if (o.translation !== false) runs.push(run(t, n));
		return {
			kind: { type: 'prose' as const, indent: false },
			spaceBefore: VERSE_GAP * (i === 0 ? 1 : 2),
			gutter,
			gutterVerse: gutter ? n : 0,
			runs,
			arabic: o.arabic !== false ? (arabic?.ar[index]?.[i] ?? null) : null,
			translit: o.transliteration !== false ? (arabic?.translit[index]?.[i] ?? null) : null
		};
	});
}

// ---- search ----------------------------------------------------------------------------

/** Arabic folded for search: without harakat, Quranic marks or tatweel, alef forms unified. */
export const foldArabic = (s: string) =>
	s
		.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
		.replace(/[آأإٱ]/g, 'ا')
		.replace(/ى/g, 'ي')
		.replace(/ة/g, 'ه');

const isArabic = (s: string) => /[؀-ۿ]/.test(s);

/** Latin folded for search, keeping each char's place (one output char per UTF-16 unit). */
function foldKeep(s: string): string {
	let out = '';
	for (const ch of s) {
		const f = ch.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
		const c = f.length === 1 ? f : ch.toLowerCase();
		out += c.length === ch.length ? c : ch.length === 1 ? c[0] ?? ' ' : c.padEnd(ch.length, ' ').slice(0, ch.length);
	}
	return out;
}

/** The terms of a query: words, or "a phrase" in quotes. */
export function terms(query: string): string[] {
	const out: string[] = [];
	for (const m of query.matchAll(/"([^"]+)"|(\S+)/g)) out.push((m[1] ?? m[2]).trim());
	return out.filter(Boolean);
}

/** [start, end) of each term in `text` (UTF-16), or null when a term is missing. */
export function matchRanges(text: string, query: string, wholeWords: boolean): [number, number][] | null {
	const hay = foldKeep(text);
	const out: [number, number][] = [];
	for (const term of terms(query)) {
		const needle = foldKeep(term);
		let found = false;
		let i = hay.indexOf(needle);
		while (i >= 0) {
			const okStart = !wholeWords || i === 0 || !/[\p{L}\p{N}]/u.test(hay[i - 1]);
			const end = i + needle.length;
			const okEnd = !wholeWords || end >= hay.length || !/[\p{L}\p{N}]/u.test(hay[end]);
			if (okStart && okEnd) {
				out.push([i, end]);
				found = true;
			}
			i = hay.indexOf(needle, i + 1);
		}
		if (!found) return null;
	}
	return out.sort((a, b) => a[0] - b[0]);
}

export interface SearchHit {
	verse: { book: number; chapter: number; verse: number };
	chapterIndex: number;
	reference: string;
	text: string;
	matches: [number, number][];
}

export interface SearchPage {
	total: number;
	books: { book: number; name: string; count: number }[];
	hits: SearchHit[];
	suggestion: { query: string; total: number } | null;
}

/** As the Mac app searches (QuranLibrary.search): Arabic in the Arabic, anything else in the
 *  translation being read or in the transliteration. At least two characters. */
export function search(
	text: Text,
	arabic: Arabic | null,
	query: string,
	scope: 'all' | 'ot' | 'nt' | number,
	wholeWords: boolean,
	firstBook: number | null,
	offset: number,
	limit: number
): SearchPage {
	const q = query.trim();
	const empty: SearchPage = { total: 0, books: [], hits: [], suggestion: null };
	if (q.length < 2) return empty;
	const inScope = (i: number) => (typeof scope === 'number' ? i === scope : true);
	const found: { index: number; verse: number; matches: [number, number][] }[] = [];
	const ar = isArabic(q);
	const qa = foldArabic(q);
	for (let i = 0; i < CHAPTERS; i++) {
		if (!inScope(i)) continue;
		const verses = text[i] ?? [];
		for (let v = 0; v < verses.length; v++) {
			if (ar) {
				if (arabic && foldArabic(arabic.ar[i][v]).includes(qa)) found.push({ index: i, verse: v + 1, matches: [] });
				continue;
			}
			const m = matchRanges(verses[v], q, wholeWords);
			if (m) found.push({ index: i, verse: v + 1, matches: m });
			else if (arabic && matchRanges(arabic.translit[i][v], q, wholeWords)) found.push({ index: i, verse: v + 1, matches: [] });
		}
	}
	if (firstBook !== null && firstBook >= 0) found.sort((a, b) => Number(a.index !== firstBook) - Number(b.index !== firstBook));
	const books: SearchPage['books'] = [];
	for (const f of found) {
		const last = books[books.length - 1];
		if (last && last.book === f.index) last.count++;
		else books.push({ book: f.index, name: surahName(f.index), count: 1 });
	}
	const hits = found.slice(offset, offset + limit).map((f) => ({
		verse: { book: f.index, chapter: 1, verse: f.verse },
		chapterIndex: f.index,
		reference: verseLabel(f.index, f.verse),
		text: text[f.index][f.verse - 1],
		matches: f.matches
	}));
	return { total: found.length, books, hits, suggestion: null };
}

// ---- quoting ---------------------------------------------------------------------------

type Ref = { book: number; chapter: number; verse: number };
const cmp = (a: Ref, b: Ref) => a.book - b.book || a.verse - b.verse;

export function copyText(text: Text, code: string, refs: Ref[], format: string): string | null {
	const list = [...refs]
		.filter((r) => isValid(r.book, r.verse))
		.sort(cmp)
		.filter((r, i, a) => i === 0 || cmp(r, a[i - 1]) !== 0);
	if (!list.length) return null;
	const plain = list.map((r) => text[r.book][r.verse - 1]).join(' ');
	const reference = `${rangeLabel(list[0], list[list.length - 1])} (${code})`;
	if (format === 'plain') return plain;
	if (format === 'markdown') return `> ${plain}\n>\n> — ${reference}`;
	if (list.length === 1) return `“${plain}” — ${verseLabel(list[0].book, list[0].verse)} (${code})`;
	return `${reference}\n${list.map((r) => `${r.verse} ${text[r.book][r.verse - 1]}`).join(' ')}`;
}

export interface TextSpan {
	first: Ref;
	start: number;
	last: Ref;
	end: number;
}

/** The verses a span covers, with the part of each it takes. */
export function spanParts(text: Text, span: TextSpan) {
	const out: { ref: Ref; from: number; to: number }[] = [];
	let r: Ref = { ...span.first };
	for (let guard = 0; guard < 7000 && cmp(r, span.last) <= 0; guard++) {
		const t = text[r.book]?.[r.verse - 1];
		if (t !== undefined) {
			const from = cmp(r, span.first) === 0 ? span.start : 0;
			const to = cmp(r, span.last) === 0 ? span.end : t.length;
			out.push({ ref: r, from, to });
		}
		r = r.verse < versesIn(r.book) ? { ...r, verse: r.verse + 1 } : { book: r.book + 1, chapter: 1, verse: 1 };
	}
	return out;
}

export function copySpan(text: Text, code: string, span: TextSpan, format: string): string | null {
	const parts = spanParts(text, span)
		.map((p) => text[p.ref.book][p.ref.verse - 1].slice(p.from, p.to).trim())
		.filter(Boolean);
	if (!parts.length) return null;
	const words = parts.join(' ');
	return format === 'plain' ? words : `“${words}” — ${rangeLabel(span.first, span.last)} (${code})`;
}

// ---- the translations ------------------------------------------------------------------

export const translationMeta = (id: string) => TRANSLATIONS.find((t) => t.id === id);

/** As the core's TranslationInfo. */
export function info(id: string, size: number | null) {
	const t = translationMeta(id)!;
	return {
		id: t.id,
		abbrev: t.code,
		name: t.name,
		language: 'English',
		license: `Text from ${SOURCE}`,
		copyright: `${t.translator}. Text from ${SOURCE}.`,
		year: null,
		description: `The Quran in English, translated by ${t.translator}, beside the Arabic and its transliteration.`,
		redLetters: false,
		headings: false,
		size
	};
}

/** The manzils as the core's sections. */
export const sections = () =>
	MANZILS.map(([a, b], i) => ({
		name: `Manzil ${i + 1}`,
		books: Array.from({ length: b - a + 1 }, (_, k) => a - 1 + k),
		newTestament: false
	}));

/** The surahs as the core's books: each a book of one chapter. */
export const books = () =>
	SURAHS.map((s, i) => ({ index: i, name: s.name, abbrev: s.name, chapters: 1, firstChapter: i, newTestament: false }));
