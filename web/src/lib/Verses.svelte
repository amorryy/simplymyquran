<script lang="ts">
	import type { Verse } from './scripture.js';

	/**
	 * Verses typeset as the reader shows them: the Arabic right to left in Amiri Quran, the
	 * transliteration in italics under it, then the translation, with the verse number in gold at
	 * the left. Sizes are in em, so the container's font size scales the whole block. `tint` gives a
	 * verse a background, for highlights, selection and the jump flash.
	 */
	let {
		verses,
		tint = {},
		translit = true
	}: { verses: Verse[]; tint?: Record<number, string | undefined>; translit?: boolean } = $props();
</script>

{#each verses as v (v.n)}
	<div class="verse" data-verse={v.n}>
		<span class="n">{v.n}</span>
		<div class="body" style:background-color={tint[v.n]}>
			<p class="ar" lang="ar" dir="rtl">{v.ar}</p>
			{#if translit}<p class="tl">{v.translit}</p>{/if}
			<p class="en">{v.text}</p>
		</div>
	</div>
{/each}

<style>
	/* The reader's own Arabic face (static/fonts/read, OFL), loaded here for the landing page. */
	@font-face {
		font-family: 'Amiri Quran Landing';
		font-style: normal;
		font-weight: 400;
		font-display: swap;
		src: url('/fonts/read/amiri-quran.woff2') format('woff2');
	}

	.verse {
		display: grid;
		grid-template-columns: 1.7em minmax(0, 1fr);
		margin-top: 0.7em;
	}

	.verse:first-child {
		margin-top: 0;
	}

	.n {
		padding-top: 0.45em;
		color: var(--verse);
		font: 600 0.62em/1 var(--sans);
	}

	.body {
		padding: 0 0.3em;
		border-radius: 3px;
		transition: background-color 0.2s;
	}

	p {
		margin: 0;
	}

	.ar {
		font-family: 'Amiri Quran Landing', 'Amiri Quran', 'Geeza Pro', serif;
		font-size: 1.45em;
		line-height: 1.95;
		text-align: right;
	}

	.tl {
		margin-top: 0.1em;
		color: var(--ink-2);
		font: italic 0.68em/1.5 var(--sans);
	}

	.en {
		margin-top: 0.2em;
	}
</style>
