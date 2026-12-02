// Writes src/lib/read/quran/redirects.json: the old site's addresses (site/scripts/redirects.mjs)
// mapped to their surah's slug. The same variants as before (/surah/18, /surah/kahf,
// /surah/surah-yasin, /surah/ya-sin, /surah/al-kaafiroon); a variant two surahs claim is dropped.
// src/routes/surah/[...path]/+server.ts sends them on to /read. Runs before every build (prebuild).
import { readFileSync, writeFileSync } from 'node:fs';
import { SURAHS, EXTRA_VARIANTS } from '../src/lib/read/quran/slugs.mjs';

const quran = JSON.parse(readFileSync(new URL('../../data/quran.json', import.meta.url), 'utf8'));
if (quran.surahs.length !== SURAHS.length) throw new Error('slugs.mjs and quran.json disagree on the number of surahs');

const canonical = new Set(SURAHS.map(([slug]) => slug));
const ARTICLE = /^(al|an|ar|as|at|az|ad|adh|ash|aal)-/;
const clean = (s) => s.toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const claims = new Map();
const claim = (variant, n) => {
	if (!variant || canonical.has(variant)) return;
	if (!claims.has(variant)) claims.set(variant, new Set());
	claims.get(variant).add(n);
};
SURAHS.forEach(([slug], i) => {
	const n = i + 1;
	const bare = slug.replace(ARTICLE, '');
	const api = clean(quran.surahs[i].name);
	for (const v of [String(n), bare, `surah-${slug}`, `surah-${bare}`, `surah-${n}`, api, `surah-${api}`, slug.replace(/-/g, '')]) claim(v, n);
});
for (const [variant, n] of EXTRA_VARIANTS) {
	claim(variant, n);
	claim(`surah-${variant}`, n);
}

const variants = {};
for (const [variant, ns] of [...claims].sort(([a], [b]) => a.localeCompare(b))) {
	if (ns.size === 1) variants[variant] = SURAHS[[...ns][0] - 1][0];
}
const out = { variants, kursi: ['ayatul-kursi', 'ayat-al-kursi', 'ayat-ul-kursi', 'ayatulkursi', 'ayat-kursi', 'ayatul-kursi-2-255'] };
writeFileSync(new URL('../src/lib/read/quran/redirects.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`redirects.json: ${Object.keys(variants).length} variants`);
