// Writes src/lib/read/quran/meta.json from ../data/quran.json: what the reader needs before any
// text has loaded (the surahs, their verse counts, the juz and manzil divisions, the translations).
// Runs before every build (npm "prebuild") and once by hand after the data changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { SURAHS } from '../src/lib/read/quran/slugs.mjs';

const quran = JSON.parse(readFileSync(new URL('../../data/quran.json', import.meta.url), 'utf8'));
if (quran.surahs.length !== SURAHS.length) throw new Error('slugs.mjs and quran.json disagree');

// mac/Sources/Quran/Model/Translation.swift, in the app's order.
const TRANSLATIONS = [
	['sahih', 'SAH', 'Saheeh International', 'Saheeh International'],
	['pickthall', 'PIC', 'Pickthall', 'Marmaduke Pickthall'],
	['yusufali', 'YUS', 'Yusuf Ali', 'Abdullah Yusuf Ali'],
	['shakir', 'SHA', 'Shakir', 'M. H. Shakir'],
	['hilali', 'HLK', 'Hilali & Khan', 'Taqi-ud-Din al-Hilali & Muhsin Khan'],
	['itani', 'CLR', 'The Clear Quran', 'Talal Itani'],
	['arberry', 'ARB', 'Arberry', 'A. J. Arberry'],
	['wahiduddin', 'WDK', 'Wahiduddin Khan', 'Wahiduddin Khan'],
	['ahmedali', 'AAL', 'Ahmed Ali', 'Ahmed Ali'],
	['ahmedraza', 'ARK', 'Ahmed Raza Khan', 'Ahmed Raza Khan'],
	['daryabadi', 'DAR', 'Daryabadi', 'Abdul Majid Daryabadi'],
	['maududi', 'MAU', 'Maududi', 'Abul Ala Maududi'],
	['mubarakpuri', 'MUB', 'Mubarakpuri', 'Safi-ur-Rahman al-Mubarakpuri'],
	['qarai', 'QAR', 'Qarai', 'Ali Quli Qarai'],
	['qaribullah', 'QRB', 'Qaribullah & Darwish', 'Hasan Qaribullah & Ahmad Darwish'],
	['sarwar', 'SAR', 'Sarwar', 'Muhammad Sarwar']
];
for (const [id] of TRANSLATIONS) if (!(id in quran.surahs[0].verses[0])) throw new Error(`quran.json has no ${id}`);

// mac/Sources/Quran/Model/Manzil.swift
const MANZILS = [[1, 4], [5, 9], [10, 16], [17, 25], [26, 36], [37, 49], [50, 114]];

const juz = [];
let first = 0;
quran.surahs.forEach((s, i) =>
	s.verses.forEach((v) => {
		if (v.juz !== juz.length) juz.push([i, v.n]);
	})
);
const surahs = quran.surahs.map((s, i) => {
	const out = { slug: SURAHS[i][0], name: SURAHS[i][1], arabic: s.arabic, meaning: s.meaning, revelation: s.revelation, verses: s.verses.length, first };
	first += s.verses.length;
	return out;
});
const meta = {
	// The text is Tanzil's (tanzil.net), fetched through api.alquran.cloud; Tanzil's licence asks for its name.
	source: 'Tanzil (tanzil.net), via api.alquran.cloud',
	translations: TRANSLATIONS.map(([id, code, name, translator]) => ({ id, code, name, translator })),
	manzils: MANZILS,
	juz,
	surahs
};
writeFileSync(new URL('../src/lib/read/quran/meta.json', import.meta.url), JSON.stringify(meta));
console.log(`meta.json: ${surahs.length} surahs, ${first} verses, ${juz.length} juz`);
