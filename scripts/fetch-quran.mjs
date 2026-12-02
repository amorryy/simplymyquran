// Hämtar arabisk text, translitteration och engelska översättningar från api.alquran.cloud
// och skriver data/quran.json. Licenserna för varje utgåva MÅSTE kontrolleras innan publicering.
import { writeFile, mkdir } from 'node:fs/promises';
// Alla engelska översättningar som källan har (17 st). Nyckeln i quran.json är id:t utan "en.",
// så pickthall, yusufali och shakir heter som förut och hemsidan påverkas inte.
const list = await (await fetch('https://api.alquran.cloud/v1/edition?format=text&type=translation&language=en')).json();
// Muhammad Asad's translation is left out: its licence does not allow it to be shared.
const english = list.data.map(e => e.identifier).filter(id => id !== 'en.transliteration' && id !== 'en.asad');
const editions = ['quran-uthmani', 'en.transliteration', ...english];
const key = { 'quran-uthmani': 'ar', 'en.transliteration': 'translit' };
for (const id of english) key[id] = id.slice(3);
await mkdir('data/raw', { recursive: true });
const raw = {};
for (const e of editions) {
  if (e !== 'quran-uthmani' && e !== 'en.transliteration') { try { raw[e] = JSON.parse(await (await import('node:fs/promises')).readFile(`data/raw/${e}.json`, 'utf8')); continue; } catch {} }
  const r = await fetch(`https://api.alquran.cloud/v1/quran/${e}`);
  if (!r.ok) throw new Error(`${e}: ${r.status}`);
  raw[e] = (await r.json()).data;
  await writeFile(`data/raw/${e}.json`, JSON.stringify(raw[e]));
  console.log('hämtade', e);
}
const base = raw['quran-uthmani'].surahs;
// Bismillah tas från Al-Fatiha 1:1 så att tecknen är exakt desamma som i källan.
const BISMILLAH = base[0].ayahs[0].text.replace(/^\uFEFF/, '');
const surahs = base.map((s, i) => ({
  number: s.number,
  name: s.englishName,
  arabic: s.name.replace(/^سُورَةُ\s*/, ''),
  meaning: s.englishNameTranslation,
  revelation: s.revelationType,
  verses: s.ayahs.map((a, j) => {
    const v = { n: a.numberInSurah, juz: a.juz, page: a.page };
    for (const e of editions) v[key[e]] = raw[e].surahs[i].ayahs[j].text.replace(/^﻿/, '');
    // Bismillah ligger inbakad i vers 1 i alla suror utom 1 och 9; den visas som rubrik i stället.
    if (s.number !== 1 && s.number !== 9 && j === 0) {
      // Sura 95 och 97 har ett extra shadda (U+0651) på första bokstaven; jämför utan det.
      const words = v.ar.split(' ');
      if (words.slice(0, 4).join(' ').replace(/\u0651/g, '') !== BISMILLAH.replace(/\u0651/g, '')) throw new Error(`ingen bismillah i ${s.number}`);
      v.ar = words.slice(4).join(' ');
    }
    return v;
  }),
}));
const n = surahs.reduce((t, s) => t + s.verses.length, 0);
if (surahs.length !== 114 || n !== 6236) throw new Error(`fel antal: ${surahs.length} suror, ${n} verser`);
const translations = list.data.filter(e => english.includes(e.identifier)).map(e => ({ id: key[e.identifier], translator: e.englishName }));
await writeFile('data/quran.json', JSON.stringify({ editions: Object.values(key), translations, source: 'api.alquran.cloud (Tanzil m.fl.) – licenser ej kontrollerade', surahs }));
console.log('klart:', surahs.length, 'suror,', n, 'verser');
