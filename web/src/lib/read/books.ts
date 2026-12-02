/**
 * Reader URLs: /read/<translation>/<surah>[/<verse>], with the surah as its slug ("al-kahf",
 * from quran/slugs.mjs); /read/<translation> is the translation's index of surahs.
 *
 * Each surah is a "book" of one chapter (quran/grid.ts), so a book's index is its chapter index.
 * The table is repeated here so a page can list, name and link the surahs before the core has
 * loaded; core.ts checks they agree whenever it starts on the server.
 */
import type { Book } from './core';
import { SURAHS } from './quran/grid';

export const BOOKS: Book[] = SURAHS.map((s, i) => ({
	index: i,
	name: s.name,
	abbrev: s.name,
	chapters: 1,
	firstChapter: i,
	newTestament: false
}));

export const bookSlug = (book: Book) => SURAHS[book.index]?.slug ?? book.name.toLowerCase().replace(/\s+/g, '-');

export const bookOf = (books: Book[], index: number) =>
	books.findLast((b) => b.firstChapter <= index) ?? books[0];

/** "Al-Kahf": the core's `chapterLabel`, for before the core has loaded. */
export const chapterName = (books: Book[], index: number) => bookOf(books, index).name;

export const translationPath = (translation: string) => `/read/${translation}`;

/** A surah's page is its one chapter's page. */
export const bookPath = (translation: string, book: Book) => `/read/${translation}/${bookSlug(book)}`;

export function chapterPath(books: Book[], translation: string, index: number, verse?: number) {
	const path = bookPath(translation, bookOf(books, index));
	return verse && verse > 1 ? `${path}#v${verse}` : path;
}

/** A verse's own page (only some translations have them: see seo/meta.ts `VERSE_PAGES`). */
export const versePath = (books: Book[], translation: string, index: number, verse: number) =>
	`${chapterPath(books, translation, index)}/${verse}`;

export const bookFromSlug = (books: Book[], slug: string) => books.find((b) => bookSlug(b) === slug) ?? null;

/** The chapter index a URL names, if it names one. */
export function chapterFromPath(books: Book[], slug: string): number | null {
	return bookFromSlug(books, slug)?.firstChapter ?? null;
}
