import type { Attachment } from 'svelte/attachments';
import { reducedMotion, whileVisible } from '#lib/motion.svelte.js';
import { FOCUS_AYAH, reciterUrl } from '#lib/scripture.js';
import { CUES, DURATION, SETTLED, T } from './script.js';
import { play, unlock } from './sound.js';

/**
 * Plays the demo while it's on screen: silently on a loop, or once with sound after the visitor
 * asks for it. With reduced motion it holds a still frame until the visitor presses play.
 * With sound on, the recitation step plays the demo verse's recording from the CDN.
 */
export class Player {
	t = $state(0);
	playing = $state(true);
	sound = $state(false);
	#touched = $state(false);
	#audio: HTMLAudioElement | null = null;
	#lastTick = 0;

	/** Reduced motion only stops the demo until the visitor starts it themselves. */
	#moving = $derived(!reducedMotion.current || this.#touched);

	time = $derived(this.#moving ? this.t : SETTLED);
	paused = $derived(!this.playing || !this.#moving);

	#advance(dt: number) {
		const from = this.t;
		const to = from + dt;
		this.#lastTick = performance.now();
		if (this.sound) {
			for (const cue of CUES) if (cue.t > from && cue.t <= to) play(cue.sound, cue.variant);
		}
		if (to < DURATION) {
			this.t = to;
		} else if (this.sound) {
			this.t = DURATION;
			this.playing = false;
		} else {
			this.t = 0;
		}
		this.#syncAudio();
	}

	observe: Attachment<HTMLElement> = (node) => {
		if (!this.playing || !this.#moving) return;
		const stop = whileVisible(node, (dt) => this.#advance(dt));
		// Off screen the frames stop, so the recording must stop with them.
		const watch = setInterval(() => {
			if (performance.now() - this.#lastTick > 400) this.#audio?.pause();
		}, 250);
		return () => {
			stop();
			clearInterval(watch);
			this.#audio?.pause();
		};
	};

	/** Made inside the visitor's click so the browser lets the recording start later on its own. */
	#prepareAudio() {
		if (this.#audio) return;
		const a = new Audio(reciterUrl(FOCUS_AYAH));
		a.preload = 'auto';
		a.muted = true;
		a.play().then(
			() => {
				a.pause();
				a.currentTime = 0;
				a.muted = false;
			},
			() => (a.muted = false)
		);
		this.#audio = a;
	}

	/** Plays the recording only inside its step of the demo, with sound on and the demo running. */
	#syncAudio() {
		const a = this.#audio;
		if (!a) return;
		const { play: start, end } = T.recite;
		const want = this.sound && !this.paused && this.t >= start && this.t < end;
		if (!want) {
			if (!a.paused) a.pause();
			return;
		}
		if (a.paused && !a.muted) {
			const offset = (this.t - start) / 1000;
			if (Math.abs(a.currentTime - offset) > 0.3) a.currentTime = offset;
			a.play().catch(() => {});
		}
	}

	playWithSound() {
		unlock();
		this.#prepareAudio();
		this.sound = true;
		this.#start(0);
	}

	toggle() {
		if (this.paused) this.#start(this.t >= DURATION ? 0 : this.t);
		else this.playing = false;
		this.#syncAudio();
	}

	replay() {
		this.#start(0);
	}

	toggleSound() {
		if (!this.sound) {
			unlock();
			this.#prepareAudio();
		}
		this.sound = !this.sound;
		this.#syncAudio();
	}

	seek(t: number) {
		this.#touched = true;
		this.t = t;
		this.#syncAudio();
	}

	#start(t: number) {
		this.#touched = true;
		this.t = t;
		this.playing = true;
		if (this.#audio) this.#audio.currentTime = 0;
		this.#syncAudio();
	}
}
