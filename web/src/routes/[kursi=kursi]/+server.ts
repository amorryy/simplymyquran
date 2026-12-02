import { redirect } from '@sveltejs/kit';
import { DEFAULT_TRANSLATION } from '#lib/read/core.js';
import type { RequestHandler } from './$types';

// Redirects, answered on request: prerendering would leave these addresses out of the build.
export const prerender = false;

/** The old site's Ayat al-Kursi page and its spellings: Al-Baqarah 2:255 in the reader. */
export const GET: RequestHandler = () => redirect(308, `/read/${DEFAULT_TRANSLATION}/al-baqarah/255`);
