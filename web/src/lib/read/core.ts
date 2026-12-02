/**
 * The Quran in the page, in place of bible-core's WebAssembly: the same `Core` and the same
 * `bible` methods the reader calls, built on ./quran (text.ts lays out, searches and quotes the
 * text from data/quran.json; study.ts keeps the highlights, notes, bookmarks and plans).
 * Translations are fetched from /quran/<id>.json the first time they're needed, with the Arabic
 * and the transliteration from /quran/arabic.json. While prerendering, the same code reads
 * data/quran.json from disk (./node.ts).
 */
import { BOOKS } from './books';
import { CHAPTERS as SURAH_COUNT, TRANSLATIONS, isValid, verseLabel, versesIn } from './quran/grid';
import { Study, fillPlanDays as fillDays, planCatalogue as catalogue, planDays as days } from './quran/study';
import * as text from './quran/text';
import type { Arabic, Text } from './quran/text';

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink' | 'purple' | 'orange';
export const HIGHLIGHT_COLORS: HighlightColor[] = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'];

export interface TranslationInfo {
	id: string;
	abbrev: string;
	name: string;
	language: string;
	license: string;
	copyright: string;
	year: number | null;
	description: string | null;
	redLetters: boolean;
	headings: boolean;
	/** The decoded text's size in bytes. */
	size: number | null;
	/** Set for a translation imported in this browser: its source format and stored size. */
	imported?: { format: string; bytes: number };
	/** Read live from its publisher's API, a chapter at a time (the NLT: nlt.ts). */
	live?: boolean;
}

export interface Book {
	index: number;
	name: string;
	abbrev: string;
	chapters: number;
	firstChapter: number;
	newTestament: boolean;
}

/** The core's canonical sections, with zero-based book indices. */
export interface BibleSection {
	name: string;
	books: number[];
	newTestament: boolean;
}

/** A verse in the canonical grid: book 0–65, chapter and verse from 1. */
export interface VerseRef {
	book: number;
	chapter: number;
	verse: number;
}

export interface Reference {
	book: number;
	chapter: number;
	chapterIndex: number;
	verse: number | null;
	verseEnd: number | null;
	label: string;
}

export interface ContentOptions {
	versePerLine: boolean;
	headings: boolean;
	verseNumbers: boolean;
	/** Quran: show the Arabic, the transliteration and the translation (each on by default). */
	arabic?: boolean;
	transliteration?: boolean;
	translation?: boolean;
}

export type ChapterStatus =
	| { type: 'ready' }
	| { type: 'missing' }
	| { type: 'pending' }
	| { type: 'noKey' }
	| { type: 'failed'; message: string };

export type BlockKind =
	| { type: 'prose'; indent: boolean }
	| { type: 'poetry'; level: number }
	| { type: 'right' }
	| { type: 'center' }
	| { type: 'heading'; level: number }
	| { type: 'psalmHeading' }
	| { type: 'psalmTitle' }
	| { type: 'speaker' };

export interface Run {
	text: string;
	/** 0 for headings. */
	verse: number;
	/** An inline verse number, ending in a no-break space. */
	number: boolean;
	red: boolean;
	italic: boolean;
	bold: boolean;
	/** Already upper case; set smaller. */
	smallCaps: boolean;
	/** Where the run's text starts in its verse's text (UTF-16), to place highlights and selections. */
	offset: number;
	/** A space the layout adds: not in the verse's text, `offset` is where it falls. */
	added: boolean;
}

export interface Block {
	kind: BlockKind;
	/** Space above, in pt at a 20 pt reading size. */
	spaceBefore: number;
	/** A verse number set in the margin before the first line. */
	gutter: string | null;
	gutterVerse: number;
	runs: Run[];
	/** Quran: the verse in Arabic and its transliteration, set above its translation. */
	arabic?: string | null;
	translit?: string | null;
}

export interface ChapterContent {
	index: number;
	book: number;
	chapter: number;
	status: ChapterStatus;
	bookName: string;
	bookTitle: string;
	blocks: Block[];
}

export interface VerseContent {
	number: number;
	numberEnd: number;
	title: string | null;
	runs: Run[];
	/** Quran: the verse in Arabic and its transliteration. */
	arabic?: string;
	translit?: string;
}

export interface SearchHit {
	verse: VerseRef;
	chapterIndex: number;
	reference: string;
	text: string;
	/** [start, end) in UTF-16 code units. */
	matches: [number, number][];
}

export interface SearchPage {
	total: number;
	books: { book: number; name: string; count: number }[];
	hits: SearchHit[];
	suggestion: { query: string; total: number } | null;
}

export type SearchScope = 'all' | 'ot' | 'nt' | number;

export interface VerseMarks {
	verse: number;
	/** The verse's highlight colour (the newest, when parts of it differ). */
	highlight: HighlightColor | null;
	/** What's highlighted of the verse's text, in order. */
	highlights: HighlightRange[];
	note: boolean;
	bookmark: boolean;
}

/** A highlighted stretch of a verse: `[start, end)` in UTF-16 units of its text, as runs' `offset`. */
export interface HighlightRange {
	start: number;
	end: number;
	color: HighlightColor;
}

/** Words chosen in a chapter: from `start` in verse `first` to before `end` in verse `last` (UTF-16 offsets into the verse texts). */
export interface TextSpan {
	first: VerseRef;
	start: number;
	last: VerseRef;
	end: number;
}

export interface Note {
	body: string;
	created: number;
	updated: number;
}

export interface StudyItem {
	verse: VerseRef;
	chapterIndex: number;
	reference: string;
	text: string;
	highlight: HighlightColor | null;
	/** A highlight's place in its verse, for `removeHighlight`. */
	start: number;
	body: string;
	created: number;
	updated: number;
}

export interface Counts {
	highlights: number;
	notes: number;
	bookmarks: number;
}

export interface ReadingSession {
	started: number;
	book: number;
	chapter: number;
	translation: string;
	seconds: number;
	furthest: number;
	verses: number;
}

export interface PlanProgress {
	id: string;
	started: number;
	finished: number | null;
}

export interface PlanInfo {
	id: string;
	title: string;
	meta: string;
	description: string;
	icon: 'calendar' | 'book' | 'quote' | 'history' | 'flame' | 'note';
	days: number;
	custom: boolean;
}

export interface PlanDay {
	label: string;
	passages: { chapterIndex: number; label: string; verses: [number, number] | null }[];
}

export interface ExportInclude {
	highlights: boolean;
	notes: boolean;
	bookmarks: boolean;
	history: boolean;
}

export type CopyFormat = 'plain' | 'reference' | 'markdown';

/** Text layer plus study store, under the wasm Bible's method names. */
class QuranBible {
	readonly texts = new Map<string, Text>();
	arabic: Arabic | null = null;
	readonly study = new Study();

	#verse = (id: string, index: number) => (verse: number) => this.texts.get(id)?.[index]?.[verse - 1] ?? null;
	#ref = (id: string) => (r: VerseRef) => this.texts.get(id)?.[r.book]?.[r.verse - 1] ?? '';
	#code = (id: string) => TRANSLATIONS.find((t) => t.id === id)?.code ?? id.toUpperCase();

	has(id: string) {
		return this.texts.has(id);
	}
	unload(id: string) {
		this.texts.delete(id);
	}
	prepareSearch() {}
	chapter(id: string, index: number, options: ContentOptions): ChapterContent {
		const t = this.texts.get(id);
		const base = { index, book: index, chapter: 1, bookName: verseLabel(index).replace(/ \d+$/, ''), bookTitle: '' };
		if (!t) return { ...base, status: { type: 'pending' }, blocks: [] };
		if (!t[index]) return { ...base, status: { type: 'missing' }, blocks: [] };
		return { ...base, status: { type: 'ready' }, blocks: text.chapterBlocks(t, this.arabic, index, options) };
	}
	verses(id: string, index: number): VerseContent[] {
		const t = this.texts.get(id)?.[index] ?? [];
		return t.map((s, i) => ({
			number: i + 1,
			numberEnd: i + 1,
			title: null,
			runs: [{ text: s, verse: i + 1, number: false, red: false, italic: false, bold: false, smallCaps: false, offset: 0, added: false }],
			arabic: this.arabic?.ar[index]?.[i],
			translit: this.arabic?.translit[index]?.[i]
		}));
	}
	verse(id: string, v: VerseRef): VerseContent | null {
		return isValid(v.book, v.verse) ? (this.verses(id, v.book)[v.verse - 1] ?? null) : null;
	}
	search(id: string, query: string, scope: string, wholeWords: boolean, firstBook: number, offset: number, limit: number) {
		const sc = scope === 'all' || scope === 'ot' || scope === 'nt' ? scope : Number(scope);
		return text.search(this.texts.get(id) ?? [], this.arabic, query, sc as SearchScope, wholeWords, firstBook >= 0 ? firstBook : null, offset, limit);
	}
	copyText(id: string, verses: VerseRef[], format: string) {
		const t = this.texts.get(id);
		return t ? (text.copyText(t, this.#code(id), verses, format) ?? undefined) : undefined;
	}
	copySpan(id: string, span: TextSpan, format: string) {
		const t = this.texts.get(id);
		return t ? (text.copySpan(t, this.#code(id), span, format) ?? undefined) : undefined;
	}
	// ---- study ----
	generation() {
		return this.study.generation();
	}
	marks(id: string, index: number) {
		return this.study.marks(index, this.#verse(id, index));
	}
	setHighlight(v: VerseRef, color?: string | null) {
		this.study.setHighlight(v, color);
	}
	highlightSpan(id: string, span: TextSpan, color?: string | null) {
		this.study.highlightSpan(span, color, (verse) => this.texts.get(id)?.[span.first.book]?.[verse - 1] ?? null);
	}
	spanColor(id: string, span: TextSpan) {
		return this.study.spanColor(span, (verse) => this.texts.get(id)?.[span.first.book]?.[verse - 1] ?? null);
	}
	removeHighlight(v: VerseRef, start: number) {
		this.study.removeHighlight(v, start);
	}
	note(v: VerseRef) {
		return this.study.note(v);
	}
	setNote(v: VerseRef, body: string) {
		this.study.setNote(v, body);
	}
	setBookmark(v: VerseRef, label?: string | null) {
		this.study.setBookmark(v, label);
	}
	toggleBookmark(v: VerseRef) {
		return this.study.toggleBookmark(v);
	}
	studyItems(kind: string, id: string) {
		return this.study.studyItems(kind, this.#ref(id));
	}
	counts() {
		return this.study.counts();
	}
	exportStudy(format: string, id: string, include?: ExportInclude | null) {
		return this.study.exportStudy(format === 'markdown' ? 'markdown' : 'json', this.#code(id), include, this.#ref(id));
	}
	importStudy(json: string) {
		return this.study.importStudy(json);
	}
	snapshot() {
		return this.study.snapshot();
	}
	restore(json: string) {
		this.study.restore(json);
	}
	mergeSnapshot(json: string) {
		this.study.mergeSnapshot(json);
	}
	eraseStudy() {
		this.study.eraseStudy();
	}
	recordReading(s: ReadingSession) {
		this.study.recordReading(s);
	}
	readingSince(since: number) {
		return this.study.readingSince(since);
	}
	clearReading(since: number) {
		this.study.clearReading(since);
	}
	plans() {
		return this.study.plans();
	}
	startPlan(id: string, started: number) {
		this.study.startPlan(id, started);
	}
	finishPlan(id: string, at?: number | null) {
		this.study.finishPlan(id, at);
	}
	stopPlan(id: string) {
		this.study.stopPlan(id);
	}
	planReads(id: string) {
		return this.study.planReads(id);
	}
	setPlanRead(id: string, day: number, passage: number, read: boolean) {
		this.study.setPlanRead(id, day, passage, read);
	}
	customPlans() {
		return this.study.customPlans();
	}
	saveCustomPlan(draft: { id?: string; title?: string; description?: string; days?: string[] }) {
		return this.study.saveCustomPlan(draft);
	}
	deleteCustomPlan(id: string) {
		this.study.deleteCustomPlan(id);
	}
	duplicateCustomPlan(id: string) {
		return this.study.duplicateCustomPlan(id);
	}
	lookupPlanDays(id: string) {
		return this.study.lookupPlanDays(id);
	}
}

/** The loaded translations and the study store. */
export class Core {
	readonly bible = new QuranBible();
	readonly books: Book[] = text.books();
	readonly sections: BibleSection[] = text.sections();
	readonly bundled: string[] = TRANSLATIONS.map((t) => t.id);
	readonly #loading = new Map<string, Promise<TranslationInfo>>();
	readonly #info = new Map<string, TranslationInfo>();
	#arabic: Promise<void> | undefined;

	constructor(
		readonly fetchText: (id: string) => Promise<Text>,
		readonly fetchArabic: () => Promise<Arabic>
	) {}

	/** Fetches a translation (and, the first time, the Arabic) once; later calls share the first. */
	load(id: string): Promise<TranslationInfo> {
		let p = this.#loading.get(id);
		if (!p) {
			if (!this.bundled.includes(id)) return Promise.reject(new Error(`No translation ${id}`));
			this.#arabic ??= this.fetchArabic().then((a) => {
				this.bible.arabic = a;
			});
			this.#arabic.catch(() => (this.#arabic = undefined));
			p = Promise.all([this.fetchText(id), this.#arabic]).then(([t]) => {
				this.bible.texts.set(id, t);
				const i = text.info(id, t.reduce((n, s) => n + s.reduce((m, v) => m + v.length, 0), 0)) as TranslationInfo;
				this.#info.set(id, i);
				return i;
			});
			p.catch(() => this.#loading.delete(id));
			this.#loading.set(id, p);
		}
		return p;
	}

	unload(id: string) {
		this.bible.unload(id);
		this.#info.delete(id);
		this.#loading.delete(id);
	}

	has(id: string): boolean {
		return this.bible.has(id);
	}

	info(id: string): TranslationInfo | undefined {
		return this.#info.get(id);
	}

	chapter(id: string, index: number, options: ContentOptions): ChapterContent {
		return this.bible.chapter(id, index, options);
	}

	verses(id: string, index: number): VerseContent[] {
		return this.bible.verses(id, index);
	}

	verse(id: string, v: VerseRef): VerseContent | null {
		return this.bible.verse(id, v);
	}

	search(
		id: string,
		query: string,
		scope: SearchScope,
		wholeWords: boolean,
		firstBook: number | null,
		offset: number,
		limit: number
	): SearchPage {
		return this.bible.search(id, query, String(scope), wholeWords, firstBook ?? -1, offset, limit) as SearchPage;
	}

	copyText(id: string, verses: VerseRef[], format: CopyFormat): string | null {
		return this.bible.copyText(id, verses, format) ?? null;
	}

	copySpan(id: string, span: TextSpan, format: 'plain' | 'reference'): string | null {
		return this.bible.copySpan(id, span, format) ?? null;
	}
}

export const parseReference = (input: string): Reference | null => text.parseReference(input);
export const parseReferenceIn = (input: string, book: number): Reference | null => text.parseReferenceIn(input, book);
export const suggestReferences = (input: string, limit: number): Reference[] => text.suggestReferences(input, limit);
export const chapterLabel = (index: number): string => text.chapterLabel(index);
export const chapterVerses = (index: number): number => versesIn(index);
export const rangeLabel = (from: VerseRef, to: VerseRef): string => text.rangeLabel(from, to);
export const planCatalogue = (): PlanInfo[] => catalogue();
export const planDays = (id: string): PlanDay[] => days(id);
export const fillPlanDays = (source: string, chaptersPerDay: number, inDays: number): string[] =>
	fillDays(source, chaptersPerDay, inDays);
export const filterBooks = (input: string): number[] => text.filterSurahs(input);

/** The canonical grid's size: Al-Fatiha is 0, An-Nas is 113. */
export const CHAPTERS = SURAH_COUNT;
export const DEFAULT_TRANSLATION = 'sahih';
/** Al-Fatiha, as the Mac app opens. */
export const DEFAULT_CHAPTER = 0;

let started: Promise<Core> | undefined;

/** The page's one Core, started on first use. */
export function core(): Promise<Core> {
	started ??= start();
	return started;
}

async function start(): Promise<Core> {
	if (import.meta.env.SSR) {
		const node = await import('./node.js');
		const c = new Core(async (id) => node.translationText(id), async () => node.arabicText());
		if (JSON.stringify(c.books) !== JSON.stringify(BOOKS)) throw new Error('books.ts no longer matches the core’s books');
		return c;
	}
	const get = async <T>(file: string): Promise<T> => {
		const res = await fetch(`/quran/${file}.json`);
		if (!res.ok) throw new Error(`Couldn't load ${file} (${res.status})`);
		return res.json();
	};
	return new Core(
		(id) => get<Text>(id),
		() => get<Arabic>('arabic')
	);
}
