// @ts-nocheck
/**
 * Builds excerpt.json, the handful of verses the landing page shows, from data/quran.json (and the
 * names in the reader's meta.json). The landing page can't import the whole 18 MB file into its
 * bundle, so this copies out only what it needs and the page imports the result. No Quran text is
 * written by hand. Run from web/: node src/lib/demo/excerpt.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const data = JSON.parse(readFileSync(here('../../../../data/quran.json'), 'utf8'));
const meta = JSON.parse(readFileSync(here('../read/quran/meta.json'), 'utf8'));

const CURRENT = 'sahih';
const QUERY = 'grateful';
/** The verse the demo searches for, studies, compares and plays. */
const FOCUS = [2, 52];
/** What each part of the page shows: surah, first verse, last verse. */
const RANGES = {
	fatiha: [1, 1, 7],
	kahf: [18, 9, 14],
	baqarah: [2, 50, 55],
	ikhlas: [112, 1, 4],
	sharh: [94, 5, 7]
};
/** Verses whose text the jump palette shows in full. */
const EXTRA = [[2, 255], [18, 1]];

// Absolute verse number, counted from the first verse of the Quran.
const first = [];
let total = 0;
for (const s of data.surahs) {
	first.push(total);
	total += s.verses.length;
}
if (total !== 6236 || data.surahs.length !== 114) throw new Error('quran.json is not the whole Quran');
const abs = (s, v) => first[s - 1] + v;
if (abs(18, 10) !== 2150) throw new Error('verse numbering is off');

const surahMeta = (s) => meta.surahs[s - 1];
const surahData = (s) => data.surahs[s - 1];
const verseOf = (s, v) => surahData(s).verses.find((x) => x.n === v);

const verses = {};
const put = (s, v, all = false) => {
	const x = verseOf(s, v);
	const out = { s, v, n: abs(s, v), ar: x.ar, translit: x.translit, en: x[CURRENT] };
	if (all) out.all = meta.translations.map((t) => ({ id: t.id, code: t.code, name: t.name, text: x[t.id] }));
	verses[`${s}:${v}`] = out;
};
for (const [s, a, b] of Object.values(RANGES)) for (let v = a; v <= b; v++) put(s, v);
for (const [s, v] of EXTRA) put(s, v);
put(...FOCUS, true);

const surahs = {};
for (const s of new Set([...Object.values(RANGES).map((r) => r[0]), ...EXTRA.map((e) => e[0])])) {
	const m = surahMeta(s);
	surahs[s] = { number: s, name: m.name, arabic: m.arabic, meaning: m.meaning, revelation: m.revelation, verses: m.verses };
}

// The reader's search (web/src/lib/read/quran/text.ts, matchRanges): a term matches the translation
// or the transliteration, ignoring case and accents; whole words off.
const fold = (t) =>
	[...t].map((ch) => {
		const f = ch.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
		const c = f.length === 1 ? f : ch.toLowerCase();
		return c.length === ch.length ? c : ch.length === 1 ? (c[0] ?? ' ') : c.padEnd(ch.length, ' ').slice(0, ch.length);
	}).join('');
const ranges = (text, q) => {
	const hay = fold(text);
	const needle = fold(q);
	const out = [];
	for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + 1)) out.push([i, i + needle.length]);
	return out.length ? out : null;
};
const hits = [];
for (const s of data.surahs) {
	for (const v of s.verses) {
		const m = ranges(v[CURRENT], QUERY);
		if (m) hits.push({ s: s.number, v: v.n, m });
		else if (ranges(v.translit, QUERY)) hits.push({ s: s.number, v: v.n, m: [] });
	}
}
const groups = [];
for (const h of hits) {
	const last = groups[groups.length - 1];
	if (last && last.s === h.s) last.count++;
	else groups.push({ s: h.s, name: surahMeta(h.s).name, count: 1 });
}
if (hits[0].s !== FOCUS[0] || hits[0].v !== FOCUS[1]) throw new Error('the first hit is not the demo verse');

/** The text with its hits in [brackets], cut to start near the first one. */
const marked = (text, m) => {
	let start = 0;
	if (m.length && m[0][0] > 60) start = text.lastIndexOf(' ', m[0][0] - 28) + 1;
	let out = '';
	let at = start;
	for (const [a, b] of m) {
		if (a < start) continue;
		out += text.slice(at, a) + '[' + text.slice(a, b) + ']';
		at = b;
	}
	return (start ? '…' : '') + out + text.slice(at);
};
const results = hits.slice(0, 6).map((h) => ({
	ref: `${surahMeta(h.s).name} ${h.s}:${h.v}`,
	s: h.s,
	text: marked(verseOf(h.s, h.v)[CURRENT], h.m)
}));

const out = {
	generated: 'node src/lib/demo/excerpt.mjs, from data/quran.json',
	counts: { surahs: data.surahs.length, verses: total, translations: meta.translations.length },
	current: meta.translations.find((t) => t.id === CURRENT).code,
	focus: { s: FOCUS[0], v: FOCUS[1] },
	ranges: RANGES,
	surahs,
	verses,
	search: { query: QUERY, total: hits.length, surahCount: groups.length, groups, results }
};
writeFileSync(here('./excerpt.json'), JSON.stringify(out, null, '\t') + '\n');
console.log(`${hits.length} hits in ${groups.length} surahs; first ${results.map((r) => r.ref).join(', ')}`);
