/**
 * The Quran on disk, for prerendering (core.ts imports this only on the server). Paths are
 * relative to web/, where Vite runs; the build reads ../data/quran.json.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Arabic, Text } from './quran/text';

type Data = { surahs: { verses: Record<string, string>[] }[] };
let data: Data | undefined;
const quran = () => (data ??= JSON.parse(readFileSync(resolve('../data/quran.json'), 'utf8')) as Data);

const column = (key: string): Text => quran().surahs.map((s) => s.verses.map((v) => v[key] ?? ''));

export function translationText(id: string): Text {
	if (!/^[a-z]+$/.test(id) || !(id in quran().surahs[0].verses[0])) throw new Error(`no translation ${id}`);
	return column(id);
}

export const arabicText = (): Arabic => ({ ar: column('ar'), translit: column('translit') });
