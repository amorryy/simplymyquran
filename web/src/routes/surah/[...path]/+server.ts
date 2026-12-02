import { redirect } from '@sveltejs/kit';
import { DEFAULT_TRANSLATION } from '#lib/read/core.js';
import { SURAHS } from '#lib/read/quran/grid.js';
import table from '#lib/read/quran/redirects.json';
import type { RequestHandler } from './$types';

// Redirects, answered on request: prerendering would leave these addresses out of the build.
export const prerender = false;

/**
 * The old site's addresses (/surah, /surah/<slug>, /surah/<slug>/<verse> and their misspellings,
 * scripts/redirects.mjs) go for good to the same surah or verse in the reader's default translation.
 */
export const GET: RequestHandler = ({ params }) => {
	const [first = '', verse, ...rest] = params.path.split('/').filter(Boolean);
	const base = `/read/${DEFAULT_TRANSLATION}`;
	if (!first) redirect(308, base);
	const key = first.toLowerCase();
	const slug = SURAHS.some((s) => s.slug === key) ? key : (table.variants as Record<string, string>)[key];
	if (!slug || rest.length) redirect(308, base);
	const n = Number(verse);
	const ok = verse && /^\d+$/.test(verse) && n >= 1 && n <= SURAHS.find((s) => s.slug === slug)!.verses;
	redirect(308, ok ? `${base}/${slug}/${n}` : `${base}/${slug}`);
};
