import { error } from '@sveltejs/kit';
import { bookOf, chapterFromPath, chapterPath } from '#lib/read/books.js';
import { chapterLabel, core, DEFAULT_CHAPTER, DEFAULT_TRANSLATION } from '#lib/read/core.js';
import { chapterDescription, chapterTitle, crumbs } from '#lib/read/seo/meta.js';
import { contentOptions, defaultTypography } from '#lib/read/settings.js';
import type { LayoutServerLoad } from './$types';

/**
 * Every reader page carries its chapter, typeset with the default settings, so it hydrates at once;
 * the core loads in the background for everything else. /read is Al-Fatiha until the saved place
 * loads, so it names Al-Fatiha as its canonical address.
 */
export const load: LayoutServerLoad = async ({ params }) => {
	const c = await core();
	const translations = await Promise.all(c.bundled.map((id) => c.load(id)));
	const translation = params.translation ?? DEFAULT_TRANSLATION;
	if (!c.bundled.includes(translation)) error(404, 'No such translation');
	let chapter = DEFAULT_CHAPTER;
	if (params.book) {
		const index = chapterFromPath(c.books, params.book);
		if (index === null) error(404, 'No such surah');
		chapter = index;
	}
	const content = c.chapter(translation, chapter, contentOptions(defaultTypography()));
	const info = translations.find((t) => t.id === translation)!;
	const book = bookOf(c.books, chapter);
	return {
		translations,
		sections: c.sections,
		translation,
		chapter,
		content,
		restore: !params.book,
		path: chapterPath(c.books, translation, chapter),
		label: chapterLabel(chapter),
		short: book.abbrev,
		title: chapterTitle(chapter, info),
		description: chapterDescription(chapter, info),
		crumbs: crumbs(info, book)
	};
};
