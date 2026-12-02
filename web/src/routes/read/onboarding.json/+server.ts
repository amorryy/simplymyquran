import { json } from '@sveltejs/kit';
import { core } from '#lib/read/core.js';
import type { RequestHandler } from './$types';

/**
 * The first launch's samples (onboarding.rs `samples`): Al-Fatiha 1:2 in each offered translation
 * (the four the Mac app features), and Al-Fatiha 1:1–4 (Saheeh International) for the theme
 * previews. Built once, so the welcome doesn't download four translations to show a verse from each.
 * The fields keep the reference site's names (`john`, `psalm`) so Onboarding.svelte reads them as before.
 */
export const prerender = true;

const OFFERED = ['sahih', 'pickthall', 'yusufali', 'itani'];
const text = (runs: { text: string; number?: boolean }[]) =>
	runs
		.filter((r) => !r.number)
		.map((r) => r.text)
		.join('')
		.trim();

export const GET: RequestHandler = async () => {
	const c = await core();
	const translations = await Promise.all(OFFERED.map((id) => c.load(id)));
	const john = translations.map((t) => ({
		id: t.id,
		abbrev: t.abbrev,
		name: t.name,
		year: t.year,
		verse: text(c.verse(t.id, { book: 0, chapter: 1, verse: 2 })?.runs ?? [])
	}));
	const opening = [1, 2, 3, 4].map((verse) => text(c.verse('sahih', { book: 0, chapter: 1, verse })?.runs ?? []));
	return json({ john, psalm: { heading: '', text: `${opening[0]}\n${opening.slice(1).join(' ')}` } });
};
