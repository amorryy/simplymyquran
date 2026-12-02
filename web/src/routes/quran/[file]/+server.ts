import { error } from '@sveltejs/kit';
import { arabicText, translationText } from '#lib/read/node.js';
import { TRANSLATIONS } from '#lib/read/quran/grid.js';
import type { EntryGenerator, RequestHandler } from './$types';

/** The text as static files the reader fetches: each translation, and the Arabic with its
 *  transliteration (from data/quran.json). */
export const prerender = true;

export const entries: EntryGenerator = () => [{ file: 'arabic.json' }, ...TRANSLATIONS.map((t) => ({ file: `${t.id}.json` }))];

export const GET: RequestHandler = ({ params }) => {
	const id = params.file.replace(/\.json$/, '');
	if (!params.file.endsWith('.json')) error(404);
	if (id === 'arabic') return Response.json(arabicText());
	if (!TRANSLATIONS.some((t) => t.id === id)) error(404);
	return Response.json(translationText(id));
};
