/**
 * Verse-by-verse recitation, as the Mac app's AudioPlayer.swift: it starts at a verse, carries on
 * to the end of the surah and stops there. The recordings stream from the Islamic Network CDN
 * (Reciter.swift); nothing is cached for offline use. The reciter is remembered in this browser.
 */
import { ayahNumber, versesIn } from './quran/grid';

export interface Reciter {
	id: string;
	name: string;
	/** Not every reciter is published at 128 kbit/s. */
	bitrate: 64 | 128;
}

/** Reciter.swift, in its order. */
export const RECITERS: Reciter[] = [
	{ id: 'ar.alafasy', name: 'Mishary Alafasy', bitrate: 128 },
	{ id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', bitrate: 128 },
	{ id: 'ar.abdulsamad', name: 'Abdul Basit Abdul Samad', bitrate: 64 },
	{ id: 'ar.abdurrahmaansudais', name: 'Abdurrahmaan As-Sudais', bitrate: 64 },
	{ id: 'ar.minshawi', name: 'Mohamed Siddiq Al-Minshawi', bitrate: 128 },
	{ id: 'ar.saoodshuraym', name: 'Saood Ash-Shuraym', bitrate: 64 },
	{ id: 'ar.mahermuaiqly', name: 'Maher Al-Muaiqly', bitrate: 128 },
	{ id: 'ar.ahmedajamy', name: 'Ahmed Al-Ajamy', bitrate: 128 }
];

/** The recording of one verse; `ayah` counts from 1 through the whole Quran (1–6236). */
export const recitationUrl = (r: Reciter, ayah: number) =>
	`https://cdn.islamic.network/quran/audio/${r.bitrate}/${r.id}/${ayah}.mp3`;

const KEY = 'quran.read.reciter';

export interface Playing {
	/** Chapter index (surah − 1). */
	chapter: number;
	verse: number;
}

export class Recitation {
	current = $state<Playing | null>(null);
	playing = $state(false);
	loading = $state(false);
	error = $state<string | null>(null);
	reciter = $state<Reciter>(RECITERS[0]);

	/** Called when a verse starts, so the reader can follow along. */
	onverse: ((p: Playing) => void) | null = null;

	#audio: HTMLAudioElement | null = null;

	constructor() {
		if (typeof localStorage === 'undefined') return;
		const saved = localStorage.getItem(KEY);
		this.reciter = RECITERS.find((r) => r.id === saved) ?? RECITERS[0];
	}

	setReciter(id: string) {
		const r = RECITERS.find((x) => x.id === id);
		if (!r) return;
		this.reciter = r;
		localStorage.setItem(KEY, r.id);
		if (this.current) this.play(this.current);
	}

	#element(): HTMLAudioElement {
		if (this.#audio) return this.#audio;
		const a = new Audio();
		a.preload = 'auto';
		a.addEventListener('ended', () => this.#advance());
		a.addEventListener('playing', () => (this.loading = false));
		a.addEventListener('error', () => {
			if (!this.current) return;
			this.loading = false;
			this.playing = false;
			this.error = 'The recitation could not be loaded. Check the internet connection.';
		});
		this.#audio = a;
		return a;
	}

	/** Starts reciting at a verse and carries on to the end of the surah. */
	play(p: Playing) {
		const a = this.#element();
		this.error = null;
		this.current = p;
		this.loading = true;
		a.src = recitationUrl(this.reciter, ayahNumber(p.chapter, p.verse));
		void a.play().catch(() => {
			this.loading = false;
			this.playing = false;
		});
		this.playing = true;
		this.onverse?.(p);
	}

	toggle(from: Playing) {
		const a = this.#element();
		if (this.playing) {
			a.pause();
			this.playing = false;
		} else if (this.current && a.src) {
			void a.play();
			this.playing = true;
		} else {
			this.play(from);
		}
	}

	stop() {
		this.#audio?.pause();
		this.#audio?.removeAttribute('src');
		this.playing = false;
		this.loading = false;
		this.current = null;
	}

	next() {
		const c = this.current;
		if (c && c.verse < versesIn(c.chapter)) this.play({ chapter: c.chapter, verse: c.verse + 1 });
	}

	previous() {
		const c = this.current;
		if (c) this.play({ chapter: c.chapter, verse: Math.max(1, c.verse - 1) });
	}

	#advance() {
		const c = this.current;
		if (c && c.verse < versesIn(c.chapter)) this.play({ chapter: c.chapter, verse: c.verse + 1 });
		else this.stop();
	}
}
