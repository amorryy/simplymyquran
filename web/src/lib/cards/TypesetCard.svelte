<script lang="ts">
	import Icon from '#lib/app/Icon.svelte';
	import Verses from '#lib/Verses.svelte';
	import { easeOutBack, envelope, span } from '#lib/ease.js';
	import { loop } from '#lib/motion.svelte.js';
	import { IKHLAS, surah } from '#lib/scripture.js';
	import Fit from './Fit.svelte';

	let { paused = false }: { paused?: boolean } = $props();
	const clock = loop(6400, 3000, () => paused);
	let t = $derived(clock.t);
	let highlight = $derived(envelope(t, 700, 1100, 5600, 6100));
	let bookmark = $derived(Math.min(easeOutBack(span(t, 1400, 1800)), 1 - span(t, 5600, 6000)));
</script>

<div class="card-visual app" {@attach clock.observe}>
	<Fit width={506} height={304}>
		<div class="page">
			<!-- The Mac's surah head: name, meaning, Arabic name, SURAH · place · verses, the basmala. -->
			<h4>{surah(112).name}</h4>
			<div class="title">{surah(112).meaning}</div>
			<div class="ar-name" lang="ar" dir="rtl">{surah(112).arabic}</div>
			<div class="label">SURAH {surah(112).number} · {surah(112).revelation.toUpperCase()} · {surah(112).verses} VERSES</div>
			<div class="basmala" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
			<Verses
				verses={IKHLAS}
				tint={{ 1: `color-mix(in srgb, var(--hl-green) ${highlight * 100}%, transparent)` }}
			/>
		</div>
		<div class="bookmark" style:opacity={Math.max(0, bookmark)} style:scale={Math.max(0, bookmark)}>
			<Icon name="bookmark" size={13} />
		</div>
		<div class="fade"></div>
	</Fit>
</div>

<style>
	.card-visual {
		background: var(--paper);
	}

	.page {
		position: absolute;
		left: 30px;
		top: 24px;
		width: 446px;
		color: var(--ink);
		font: 13px/20px var(--serif);
	}

	.label {
		padding-left: 24px;
		color: var(--accent);
		font: 600 9px/13px var(--sans);
		letter-spacing: 0.12em;
	}

	h4 {
		margin: 2px 0 0;
		padding-left: 24px;
		font: 400 22px/30px var(--serif);
	}

	.title {
		padding-left: 24px;
		color: var(--ink-2);
		font: italic 12px/18px var(--serif);
	}

	.ar-name,
	.basmala {
		padding-left: 24px;
		color: var(--ink);
		font: 400 18px/30px 'Amiri Quran Landing', serif;
		text-align: left;
	}

	.ar-name {
		padding: 2px 0 8px 24px;
		line-height: 34px;
	}

	.basmala {
		padding: 4px 0 4px 24px;
		font-size: 16px;
	}

	.bookmark {
		position: absolute;
		left: 452px;
		top: 100px;
		color: var(--accent);
	}

	.fade {
		position: absolute;
		inset: auto 0 0;
		height: 72px;
		background: linear-gradient(transparent, var(--paper));
	}
</style>
