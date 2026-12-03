<!--
	Settings › About (settings_ui.rs `about`): the app, the translations' and fonts' licences.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { NAME, REPO_URL } from '#lib/config.js';
	import { SOURCE, TRANSLATIONS as TRANSLATION_META } from '../quran/grid';
	import { AppIcon, Icon } from '../ui';

	const TRANSLATIONS = TRANSLATION_META.map((t) => [t.code, t.translator]);
	const FONTS = [
		['Amiri Quran', 'SIL Open Font License 1.1'],
		['Literata', 'SIL Open Font License 1.1'],
		['Inter', 'SIL Open Font License 1.1']
	];
</script>

<div class="hero">
	<AppIcon size={88} />
	<h3 class="name">{NAME}</h3>
	<p class="version">Web reader · works offline</p>
	<p class="tagline">A Quran reader, in the browser and on the Mac.</p>
	<div class="actions">
		<a class="button-link secondary" href={resolve('/download')} data-sveltekit-reload>Get the Mac App</a>
		{#if REPO_URL}<a class="button-link ghost" href="{REPO_URL}/releases" target="_blank" rel="noopener">
			Release Notes<Icon name="external" size={16} heavy />
		</a>{/if}
	</div>
</div>

<h3 class="group-title">Translations</h3>
<div class="rows">
	{#each TRANSLATIONS as [k, v] (k)}
		<div class="row" style:height="40px"><span class="k">{k}</span><span class="v">{v}</span></div>
	{/each}
</div>
<p class="footnote">Arabic, transliteration and translations as published by {SOURCE}.</p>

<h3 class="group-title">Fonts</h3>
<div class="rows">
	{#each FONTS as [k, v] (k)}
		<div class="row" style:height="40px"><span class="k">{k}</span><span class="v">{v}</span></div>
	{/each}
</div>

<div class="dua">
	<p class="ar" lang="ar" dir="rtl">رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنتَ السَّمِيعُ الْعَلِيمُ</p>
	<p>Our Lord, accept this from us. You are the All-Hearing, the All-Knowing. (2:127)</p>
	<p>This app is free, made as sadaqah jariyah. If it benefits you, please remember us in your dua.</p>
</div>

<p class="privacy">No accounts or cookies. The site counts page views anonymously, and your notes stay in this browser.</p>

<style>
	.hero {
		display: flex;
		flex-direction: column;
		align-items: center;
		height: 240px;
		padding-top: 8px;
		margin-bottom: 24px;
	}

	.name {
		height: 40px;
		margin-top: 4px;
		color: var(--ink);
		font: 300 32px/40px var(--font-reading);
		font-variation-settings: 'opsz' 48;
		letter-spacing: -0.015em;
	}

	.version {
		margin-top: 4px;
		color: var(--ink-2);
		font: var(--type-ui);
	}

	.tagline {
		margin-top: 4px;
		color: var(--ink-3);
		font: var(--type-ui);
	}

	.actions {
		display: flex;
		gap: 8px;
		margin-top: 12px;
	}

	.button-link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 14px;
		border-radius: 16px;
		font: 500 13px/20px var(--font-ui);
		text-decoration: none;
	}

	.secondary {
		background: var(--raised);
		box-shadow: var(--shadow-control);
		color: var(--ink);
	}

	.secondary:hover {
		background-image: linear-gradient(var(--hover-wash), var(--hover-wash));
	}

	.ghost {
		color: var(--accent);
	}

	.ghost:hover {
		background: var(--fill);
	}

	.k {
		flex: none;
		width: 138px;
		color: var(--ink);
		font: 700 12px/16px var(--font-ui);
	}

	.v {
		color: var(--ink-2);
		font: var(--type-small);
	}

	.dua {
		margin-top: 32px;
		color: var(--ink-2);
		font: var(--type-small);
		text-align: center;
	}

	.dua p {
		margin: 0;
	}

	.dua .ar {
		margin-bottom: 4px;
		font-family: var(--font-arabic);
		font-size: 22px;
		line-height: 2;
		color: var(--ink);
	}

	.privacy {
		margin-top: 24px;
		color: var(--ink-3);
		font: var(--type-small);
		text-align: center;
	}
</style>
