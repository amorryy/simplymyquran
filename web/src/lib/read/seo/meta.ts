/**
 * What search engines and link previews read on the reader's pages: titles, descriptions,
 * breadcrumbs and their JSON-LD, made the same way for a chapter (the reader itself), a verse, a
 * book and a translation. Absolute URLs come from SITE_URL.
 */
import { REPO_URL, SITE_NAME, SITE_URL } from '#lib/config.js';
import { bookPath, translationPath } from '../books';
import type { Book, Run } from '../core';
import { SURAHS } from '../quran/grid';

/**
 * Translations whose verses have pages of their own (/read/sahih/al-kahf/10): Saheeh International,
 * the app's default. The others' verses are linked in their surah (#v10). All 16 would make
 * about 100,000 verse pages.
 */
export const VERSE_PAGES = ['sahih'];

/** A verse's words without its number or the layout's added spaces. */
export const runsText = (runs: Run[]) =>
	runs
		.filter((r) => !r.number)
		.map((r) => r.text)
		.join('')
		.replace(/\s+/g, ' ')
		.trim();

/** Text cut to at most `max` characters at a word break, ending in an ellipsis when cut. */
export function clip(text: string, max: number): string {
	const t = text.replace(/\s+/g, ' ').trim();
	if (t.length <= max) return t;
	let cut = t.slice(0, max - 1);
	if (!/\s/.test(t[max - 1])) cut = cut.replace(/\s+\S*$/, '');
	return `${cut.replace(/[\s,;:.—–-]+$/, '')}…`;
}

const TITLE = 60;

/** What ends every title that has room for it. */
const BRAND = ` | ${SITE_NAME}`;

/** Search results show about 155 characters of a description. */
export const DESCRIPTION = 155;

/** The first of the wordings that fits in 60 characters (with the brand, then without), else the shortest. */
function fit(...wordings: string[]): string {
	for (const w of wordings) if (w.length + BRAND.length <= TITLE) return w + BRAND;
	for (const w of wordings) if (w.length <= TITLE) return w;
	return wordings.reduce((a, b) => (b.length < a.length ? b : a));
}

/**
 * Worded the way people search: "surah kahf", "… in english", "… transliteration". Saheeh
 * International is the default reading; the other translations name their translator.
 */
export function chapterTitle(index: number, t: { id: string; name: string }): string {
	const s = SURAHS[index];
	if (!s) return SITE_NAME;
	return t.id === 'sahih'
		? fit(`Surah ${s.name} (${s.meaning}) – Arabic & English`, `Surah ${s.name} – Arabic & English`, `Surah ${s.name}`)
		: fit(`Surah ${s.name} – ${t.name} English Translation`, `Surah ${s.name} – ${t.name} Translation`, `Surah ${s.name} – ${t.name}`);
}

/** The surah page's description: what is on it, in the words of the title. */
export function chapterDescription(index: number, t: { id: string; name: string }): string {
	const s = SURAHS[index];
	if (!s) return '';
	return clip(
		`Surah ${s.name} (${s.meaning}), all ${s.verses} verses in Arabic with transliteration and the ${t.name} English translation. Listen to each verse.`,
		DESCRIPTION
	);
}

/** Verses known by a name of their own, keyed by surah index (from 0) and verse. */
export const NAMED_VERSES: Record<string, string> = {
	'1:255': 'Ayatul Kursi',
	'1:285': 'Last 2 Ayat of Surah Baqarah',
	'1:286': 'Last 2 Ayat of Surah Baqarah'
};

export const translationTitle = (name: string) =>
	fit(`The Quran in English – ${name}`, `Quran in English – ${name}`, `${name} Quran`);

/**
 * `Al-Kahf 18:10 – "[Mention] when the…" | Simply My Quran`: as many of the verse's opening words
 * as fit in 60 characters, and never fewer than 20 characters of them. A verse with a name of its
 * own leads with it: `Ayatul Kursi (Al-Baqarah 2:255) – Arabic & English | Simply My Quran`.
 */
export function verseTitle(label: string, text: string, name?: string): string {
	if (name) return fit(`${name} (${label.split(' ').pop()}) – Arabic & English`, `${name} (${label.split(' ').pop()})`);
	const head = `${label} – "`;
	const quote = `${head}${clip(text, Math.max(20, TITLE - head.length - 1 - BRAND.length))}"`;
	// A long reference leaves the brand out rather than the verse's words.
	return quote.length + BRAND.length <= TITLE ? quote + BRAND : quote;
}

export interface Crumb {
	name: string;
	path: string;
}

/** Home › Saheeh International › Al-Kahf › 10, as far as the page goes. */
export function crumbs(translation: { id: string; name: string }, book?: Book, verse?: number): Crumb[] {
	const out: Crumb[] = [
		{ name: 'Home', path: '/' },
		{ name: translation.name, path: translationPath(translation.id) }
	];
	if (!book) return out;
	out.push({ name: book.name, path: bookPath(translation.id, book) });
	if (verse) out.push({ name: String(verse), path: `${bookPath(translation.id, book)}/${verse}` });
	return out;
}

export interface PageMeta {
	title: string;
	description: string;
	/** The canonical path, from the site's root. */
	path: string;
	crumbs: Crumb[];
	/** The link preview's image (1200 x 630), from the site's root; the site's own otherwise. */
	image?: string;
	/** The page's questions and answers, shown on it, as a FAQPage too. */
	faq?: { question: string; answer: string }[];
	/** The surah the page is about (0-based), named in the JSON-LD as the page's subject. */
	chapter?: number;
}

/** One plain sentence of fact about a surah: "Surah Al-Kahf (The Cave) is the 18th surah …". */
export function surahFact(index: number): string {
	const s = SURAHS[index];
	if (!s) return '';
	const n = index + 1;
	const th = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
	const place = s.revelation.toLowerCase() === 'medinan' ? 'Medina' : 'Mecca';
	return `Surah ${s.name} (${s.meaning}) is the ${n}${th} surah of the Quran. It was revealed in ${place} and has ${s.verses} verses.`;
}

/** The page as a WebPage of the site, with its breadcrumb trail: a <script> for the <head>. */
export function jsonLd(page: PageMeta): string {
	const url = `${SITE_URL}${page.path}`;
	const site = `${SITE_URL}/#website`;
	const graph = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebSite',
				'@id': site,
				url: `${SITE_URL}/`,
				name: SITE_NAME,
				inLanguage: 'en',
				publisher: { '@id': `${SITE_URL}/#org` }
			},
			{
				'@type': 'Organization',
				'@id': `${SITE_URL}/#org`,
				name: SITE_NAME,
				url: `${SITE_URL}/`,
				logo: `${SITE_URL}/icon.png`,
				...(REPO_URL ? { sameAs: [REPO_URL] } : {})
			},
			{
				'@type': 'WebPage',
				'@id': url,
				url,
				name: page.title,
				description: page.description,
				inLanguage: 'en',
				isPartOf: { '@id': site },
				...(page.chapter !== undefined && SURAHS[page.chapter]
					? {
							about: {
								'@type': 'CreativeWork',
								name: `Surah ${SURAHS[page.chapter].name}`,
								alternateName: [SURAHS[page.chapter].meaning, SURAHS[page.chapter].arabic],
								description: surahFact(page.chapter),
								isPartOf: { '@type': 'Book', name: 'The Quran' }
							}
						}
					: {}),
				breadcrumb: { '@id': `${url}#breadcrumb` }
			},
			...(page.faq?.length
				? [
						{
							'@type': 'FAQPage',
							'@id': `${url}#faq`,
							url,
							isPartOf: { '@id': url },
							mainEntity: page.faq.map((f) => ({
								'@type': 'Question',
								name: f.question,
								acceptedAnswer: { '@type': 'Answer', text: f.answer }
							}))
						}
					]
				: []),
			{
				'@type': 'BreadcrumbList',
				'@id': `${url}#breadcrumb`,
				itemListElement: page.crumbs.map((c, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					name: c.name,
					item: `${SITE_URL}${c.path}`
				}))
			}
		]
	};
	// A literal closing tag in the text would end the <script> block.
	return `<script type="application/ld+json">${JSON.stringify(graph).replaceAll('<', '\\u003c')}<\/script>`;
}
