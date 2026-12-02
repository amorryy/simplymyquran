/**
 * The Quran laid on the reader's canonical grid (the Bible core's books, chapters and verses).
 *
 * The reader's UI was written for books holding chapters. Here each surah is a "book" with one
 * chapter, and the seven manzils are the "sections" the sidebar groups the books into. So:
 *  - chapter index (0–113) = surah number − 1
 *  - VerseRef = { book: surah number − 1, chapter: 1, verse }
 *  - section = manzil
 * meta.json is generated from data/quran.json by scripts/quran-meta.mjs.
 */
import meta from './meta.json';

export interface SurahMeta {
	slug: string;
	name: string;
	arabic: string;
	meaning: string;
	revelation: string;
	/** Number of verses. */
	verses: number;
	/** Verses before this surah: verse n is ayah `first + n` counted from the start (1–6236). */
	first: number;
}

export interface TranslationMeta {
	id: string;
	code: string;
	name: string;
	translator: string;
}

export const SURAHS: SurahMeta[] = meta.surahs;
export const TRANSLATIONS: TranslationMeta[] = meta.translations;
/** Each manzil's first and last surah number. */
export const MANZILS = meta.manzils as [number, number][];
/** Where each juz starts: [chapter index, verse]. */
export const JUZ = meta.juz as [number, number][];
export const SOURCE: string = meta.source;

export const CHAPTERS = SURAHS.length;
export const TOTAL_VERSES = SURAHS.reduce((n, s) => n + s.verses, 0);

/** The verse count of a chapter index, 0 outside the grid. */
export const versesIn = (index: number) => SURAHS[index]?.verses ?? 0;

/** "Al-Kahf". */
export const surahName = (index: number) => SURAHS[index]?.name ?? '';

/** "Al-Kahf 18:10", or "Al-Kahf 18" without a verse. */
export const verseLabel = (index: number, verse?: number | null) =>
	`${surahName(index)} ${index + 1}${verse ? `:${verse}` : ''}`;

/** The ayah number counted from the start of the Quran (1–6236), for the recitation's address. */
export const ayahNumber = (index: number, verse: number) => (SURAHS[index]?.first ?? 0) + verse;

/** The manzil (0–6) a chapter index is in. */
export const manzilOf = (index: number) => MANZILS.findIndex(([a, b]) => index + 1 >= a && index + 1 <= b);

/** The juz (1–30) a verse is in. */
export function juzOf(index: number, verse: number) {
	let j = 0;
	for (let i = 0; i < JUZ.length; i++) {
		const [c, v] = JUZ[i];
		if (c < index || (c === index && v <= verse)) j = i;
		else break;
	}
	return j + 1;
}

export const isValid = (index: number, verse: number) =>
	Number.isInteger(index) && index >= 0 && index < CHAPTERS && verse >= 1 && verse <= versesIn(index);
