import { JUMP, SEARCH, surah, verseText } from '#lib/scripture.js';
import type { Sound } from './sound.js';

/** The scene is laid out at this size and scaled to fit. */
export const STAGE = { w: 1200, h: 720 };
export const WINDOW = { x: 80, y: 62, w: 1040, h: 624 };

/** How long the recording of the demo verse runs, measured from the file (Al-Baqarah 2:52, 10.4 s). */
export const AUDIO_MS = 10_450;

export const DURATION = 33_000;
/** With reduced motion the scene holds here: a highlighted verse with its note written. */
export const SETTLED = 16_000;

function typing(text: string, start: number, step: number) {
	return { text, start, keys: [...text].map((_, i) => start + i * step) };
}

export const T = {
	scroll: [600, 2600],
	jump: {
		open: 3200,
		typing: typing('kahf 10', 3600, 130),
		enter: 4900,
		land: 5100,
		flash: [5250, 6900]
	},
	search: {
		focus: 7800,
		typing: typing(SEARCH.query, 8100, 75),
		sidebar: 8300,
		results: 9300,
		resultStep: 70,
		pick: 9900,
		land: 10_050,
		close: 11_700
	},
	study: {
		select: 12_200,
		menu: 12_500,
		swatch: 13_000,
		menuOut: 13_200,
		note: 13_700,
		typing: typing('Same ending as 2:56. See also 2:152.', 14_000, 45),
		done: 16_100
	},
	compare: {
		open: 16_800,
		rows: 17_000,
		rowStep: 90,
		close: 20_300
	},
	recite: {
		menu: 20_800,
		pick: 21_400,
		menuOut: 21_700,
		/** The player bar slides up and the recording starts. */
		play: 21_900,
		end: 21_900 + AUDIO_MS,
		out: 21_900 + AUDIO_MS + 350
	}
} as const;

export const CHAPTERS = [
	{ label: 'Read', t: 0 },
	{ label: 'Jump', t: 3000 },
	{ label: 'Search', t: 7600 },
	{ label: 'Study', t: 12_000 },
	{ label: 'Compare', t: 16_600 },
	{ label: 'Listen', t: 20_600 }
] as const;

export type Caption = { start: number; end: number; words: { text: string; at: number }[] };

/** Spreads the words across [start, end], giving longer words more time. */
function caption(text: string, start: number, end: number): Caption {
	const parts = text.split(' ');
	const weights = parts.map((w) => w.length + 2);
	const total = weights.reduce((a, b) => a + b, 0);
	let at = start;
	const words = parts.map((w, i) => {
		const word = { text: w, at };
		at += ((end - start) * weights[i]) / total;
		return word;
	});
	return { start, end, words };
}

export const CAPTIONS = [
	caption('It opens straight to the verses.', 400, 2000),
	caption('Type a surah and verse, and you’re already there.', 3500, 5500),
	caption('Every verse is searched as you type.', 8000, 9800),
	caption('Highlight a verse, and write a note beside it.', 12_300, 14_600),
	caption('Then compare it across translations.', 17_000, 18_800),
	caption('And hear it recited.', 20_900, 22_700)
];

/** A palette row. `ref` is split into the parts the query matched (true) and the rest. */
export type Place = { ref: [string, boolean][]; detail: string; kind: 'verse' | 'chapter' };

const KAHF = surah(JUMP.surah);
const KAHF_ROW: Place = { ref: [['Al-', false], ['Kahf', true]], detail: `Surah · ${KAHF.verses} verses`, kind: 'chapter' };

/** What the palette lists under "Go to" as the reference is typed (the Mac's jump matches names loosely). */
export function places(query: string): Place[] {
	const m = /^(k|ka|kah|kahf)(?: (\d+))?$/.exec(query.trim());
	if (!m) return [];
	const named = m[1] === 'kahf';
	const verse = m[2] ? Number(m[2]) : 0;
	const row: Place = { ...KAHF_ROW, ref: [['Al-', false], [KAHF.name.slice(3, 3 + m[1].length), true], [KAHF.name.slice(3 + m[1].length), false]].filter((p) => p[0]) as [string, boolean][] };
	if (named && verse && verse <= KAHF.verses) {
		const typed = String(verse);
		return [
			{
				ref: [['Al-', false], ['Kahf', true], [` ${KAHF.number}:`, false], [typed, true]],
				detail: verseText(KAHF.number, verse),
				kind: 'verse'
			},
			KAHF_ROW
		];
	}
	return [row];
}

/** The reader's search for the demo's query, six results shown, grouped by surah. */
export const RESULTS = SEARCH.results.map((r) => ({
	ref: r.ref,
	s: r.s,
	hits: r.text,
	/** The surah's heading, shown above its first result. */
	group: SEARCH.groups.find((g) => g.s === r.s)!
}));

export type Cue = { t: number; sound: Sound; variant?: number };

const cue = (t: number, sound: Sound, variant?: number): Cue => ({ t, sound, variant });
const keys = (typed: { text: string; keys: readonly number[] }) =>
	typed.keys.map((t, i) => cue(t, typed.text[i] === ' ' ? 'space' : 'key', i));

export const CUES: Cue[] = [
	cue(T.jump.open, 'whoosh'),
	...keys(T.jump.typing),
	cue(T.jump.enter, 'enter'),
	cue(T.jump.land, 'sweep'),
	cue(T.search.focus, 'switch'),
	...keys(T.search.typing),
	cue(T.search.sidebar, 'whoosh'),
	...RESULTS.map((_, i) => cue(T.search.results + i * T.search.resultStep, 'tick')),
	cue(T.search.pick, 'enter'),
	cue(T.search.close, 'whoosh'),
	cue(T.study.select, 'tick'),
	cue(T.study.menu, 'pop'),
	cue(T.study.swatch, 'switch'),
	cue(T.study.note, 'pop'),
	...keys(T.study.typing),
	cue(T.study.done, 'enter'),
	cue(T.compare.open, 'pop'),
	...Array.from({ length: 5 }, (_, i) => cue(T.compare.rows + i * T.compare.rowStep, 'tick')),
	cue(T.recite.menu, 'pop'),
	cue(T.recite.pick, 'switch')
].sort((a, b) => a.t - b.t);
