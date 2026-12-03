import { error } from '@sveltejs/kit';
import { bookOf, bookSlug, chapterFromPath, chapterPath, versePath } from '#lib/read/books.js';
import { verseLabel } from '#lib/read/quran/grid.js';
import { CHAPTERS, chapterLabel, core, type Core, type VerseContent } from '#lib/read/core.js';
import { clip, crumbs, DESCRIPTION, NAMED_VERSES, runsText, VERSE_PAGES, verseTitle } from '#lib/read/seo/meta.js';
import { verseHref, versePages } from '#lib/read/seo/pages.js';
import type { EntryGenerator, PageLoad } from './$types';

/**
 * A verse with the two before and after it, in every translation: a plain page, no app. The load
 * is universal, not a server load, only so the build writes no __data.json beside each page (with
 * no client-side rendering nothing would fetch it).
 */
export const prerender = true;
export const csr = false;

export const entries: EntryGenerator = async () =>
	(await versePages(await core())).map(({ translation, book, verse }) => ({
		translation,
		book: bookSlug(book),
		verse: String(verse)
	}));

const CONTEXT = 2;

/** The verse before or after one, across surahs, in a translation (null at either end). */
function step(c: Core, id: string, index: number, at: number, by: -1 | 1) {
	let verses = c.verses(id, index);
	let i = at + by;
	while (i < 0 || i >= verses.length) {
		index += by;
		if (index < 0 || index >= CHAPTERS) return null;
		verses = c.verses(id, index);
		i = by < 0 ? verses.length - 1 : 0;
	}
	return { index, verse: verses[i].number };
}

export const load: PageLoad = async ({ params }) => {
	const c = await core();
	const id = params.translation;
	const index = chapterFromPath(c.books, params.book);
	if (!VERSE_PAGES.includes(id) || !c.bundled.includes(id) || index === null) error(404, 'No such verse');
	const translations = await Promise.all(c.bundled.map((t) => c.load(t)));
	const info = translations.find((t) => t.id === id)!;
	const verses = c.verses(id, index);
	const at = verses.findIndex((v) => String(v.number) === params.verse);
	if (at < 0) error(404, 'No such verse');

	const verse = verses[at];
	const book = bookOf(c.books, index);
	const ref = { book: book.index, chapter: 1, verse: verse.number };
	const label = verseLabel(index, verse.number);
	const text = runsText(verse.runs);
	const near = (v: VerseContent) => ({
		number: v.number,
		runs: v.runs,
		arabic: v.arabic ?? '',
		href: versePath(c.books, id, index, v.number),
		current: v === verse
	});
	const link = (to: { index: number; verse: number } | null) =>
		to && {
			label: verseLabel(to.index, to.verse),
			href: versePath(c.books, id, to.index, to.verse)
		};

	return {
		arabic: verse.arabic ?? '',
		translit: verse.translit ?? '',
		meta: {
			title: verseTitle(label, text, NAMED_VERSES[`${index}:${verse.number}`]),
			description: clip(`${NAMED_VERSES[`${index}:${verse.number}`] ?? label} in Arabic, transliteration and English: ${text}`, DESCRIPTION),
			path: versePath(c.books, id, index, verse.number),
			crumbs: crumbs(info, book, verse.number),
			chapter: index
		},
		label,
		info,
		verse,
		chapter: { label: chapterLabel(index), href: chapterPath(c.books, id, index, verse.number) },
		context: verses.slice(Math.max(0, at - CONTEXT), at + CONTEXT + 1).map(near),
		prev: link(step(c, id, index, at, -1)),
		next: link(step(c, id, index, at, 1)),
		// This translation first, then the others in the reader's order. Theirs link to their own
		// verse page, or to the verse in its chapter when they have none.
		others: [info, ...translations.filter((t) => t !== info)].map((t) => {
			const v = c.verse(t.id, ref);
			return {
				id: t.id,
				abbrev: t.abbrev,
				name: t.name,
				runs: v?.runs ?? null,
				href: v ? verseHref(c.books, t.id, index, verse.number) : chapterPath(c.books, t.id, index)
			};
		}),
		copy: c.copyText(id, [ref], 'reference') ?? `${text} — ${label} (${info.abbrev})`,
		// The Mac app has no link scheme to open a verse yet, so the button downloads it.
		app: '/download'
	};
};
