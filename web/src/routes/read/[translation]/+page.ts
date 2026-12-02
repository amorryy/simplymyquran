import { error } from '@sveltejs/kit';
import { bookPath, chapterPath, translationPath } from '#lib/read/books.js';
import { chapterLabel, core } from '#lib/read/core.js';
import { SURAHS } from '#lib/read/quran/grid.js';
import { clip, crumbs, translationTitle } from '#lib/read/seo/meta.js';
import type { EntryGenerator, PageLoad } from './$types';

/** A translation's surahs, by manzil: a plain page, no app (see the verse page's +page.ts). */
export const prerender = true;
export const csr = false;

export const entries: EntryGenerator = async () => (await core()).bundled.map((translation) => ({ translation }));

/** Where "Start reading" offers to begin: Al-Fatiha, Al-Kahf and Ya-Sin (chapter index). */
const STARTS = [0, 17, 35];

export const load: PageLoad = async ({ params }) => {
	const c = await core();
	const id = params.translation;
	if (!c.bundled.includes(id)) error(404, 'No such translation');
	const translations = await Promise.all(c.bundled.map((t) => c.load(t)));
	const info = translations.find((t) => t.id === id)!;

	return {
		meta: {
			title: translationTitle(info.name),
			description: clip(
				`Read the Quran in ${info.name} (${info.abbrev}) free online: all 114 surahs, each verse in Arabic with its transliteration. ${info.license}.`,
				155
			),
			path: translationPath(id),
			crumbs: crumbs(info)
		},
		info,
		starts: STARTS.map((index) => ({ label: chapterLabel(index), href: chapterPath(c.books, id, index) })),
		testaments: c.sections.map((s) => ({
			name: s.name,
			books: s.books.map((i) => ({ name: c.books[i].name, chapters: SURAHS[i].verses, href: bookPath(id, c.books[i]) }))
		})),
		others: translations
			.filter((t) => t !== info)
			.map((t) => ({ abbrev: t.abbrev, name: t.name, href: translationPath(t.id) }))
	};
};
