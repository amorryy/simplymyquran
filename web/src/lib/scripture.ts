/**
 * The Quran text the demo and the feature cards show: the Arabic, its transliteration and the
 * Saheeh International translation, as the reader sets them. Every word comes from data/quran.json
 * through demo/excerpt.json (see demo/excerpt.mjs), never from this file.
 */
import excerpt from './demo/excerpt.json';

export type Verse = { n: number; ar: string; translit: string; text: string };

type Full = { s: number; v: number; n: number; ar: string; translit: string; en: string; all?: { code: string; text: string }[] };

const at = (s: number, v: number): Full => {
	const x = (excerpt.verses as Record<string, Full>)[`${s}:${v}`];
	if (!x) throw new Error(`${s}:${v} is not in the excerpt`);
	return x;
};

const range = ([s, a, b]: number[]): Verse[] =>
	Array.from({ length: b - a + 1 }, (_, i) => {
		const x = at(s, a + i);
		return { n: x.v, ar: x.ar, translit: x.translit, text: x.en };
	});

export const COUNTS = excerpt.counts;
/** The translation being read in the demo, as the reader abbreviates it. */
export const CURRENT = excerpt.current;

export type Surah = { number: number; name: string; arabic: string; meaning: string; revelation: string; verses: number };
export const SURAHS = excerpt.surahs as unknown as Record<string, Surah>;
export const surah = (n: number): Surah => SURAHS[n];

/** Al-Fatiha 1:1–7, the page the demo opens on. */
export const FATIHA = range(excerpt.ranges.fatiha);
/** Al-Kahf 18:9–14, where the jump lands (18:10). */
export const KAHF = range(excerpt.ranges.kahf);
/** Al-Baqarah 2:50–55, where the search lands (2:52). */
export const BAQARAH = range(excerpt.ranges.baqarah);
/** Al-Ikhlas 112:1–4. */
export const IKHLAS = range(excerpt.ranges.ikhlas);
/** Ash-Sharh 94:5–7. */
export const SHARH = range(excerpt.ranges.sharh);

/** The verse the demo searches for, highlights, annotates, compares and plays. */
export const FOCUS = excerpt.focus;
const focus = at(FOCUS.s, FOCUS.v);
export const FOCUS_TEXT = focus.en;
export const FOCUS_REF = `${surah(FOCUS.s).name} ${FOCUS.s}:${FOCUS.v}`;
/** The verse's number counted from the start of the Quran (1–6236), the recitation's address. */
export const FOCUS_AYAH = focus.n;

/** The focus verse in every bundled translation, the current one (Saheeh International) first. */
export const COMPARE = focus.all!.map((t) => ({ abbrev: t.code, text: t.text }));

/** Where the jump lands: Al-Kahf 18:10. */
export const JUMP = { surah: 18, verse: 10 };

/** The text of one verse, for palette rows. */
export const verseText = (s: number, v: number) => at(s, v).en;

/** The search the demo and the search card run, with what the reader's own search finds. */
export const SEARCH = excerpt.search;

/** The reciter the demo plays: the app's default (mac/Sources/Quran/Model/Reciter.swift). */
export const RECITER = { name: 'Mishary Alafasy', id: 'ar.alafasy' };
/** One verse's recording; `ayah` counts from 1 through the whole Quran (1–6236). */
export const reciterUrl = (ayah: number) => `https://cdn.islamic.network/quran/audio/128/${RECITER.id}/${ayah}.mp3`;
