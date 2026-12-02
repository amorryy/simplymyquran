<script lang="ts">
	import { getApp } from '../app.svelte';
	import type { Book } from '../core';
	import { versesIn } from '../quran/grid';

	/**
	 * The open surah's verses, as the Mac's VerseGrid.swift: 24 pt chips in sevens, the current one
	 * solid accent. Surahs over 49 verses step by ten (1, 10, 20 …), so Al-Baqarah shows 29 chips.
	 */
	let { book }: { book: Book } = $props();
	const app = getApp();

	const count = $derived(versesIn(book.index));
	const stops = $derived(
		count > 49 ? [1, ...Array.from({ length: Math.floor(count / 10) }, (_, i) => (i + 1) * 10)] : Array.from({ length: count }, (_, i) => i + 1)
	);
	const here = $derived(app.hereRef());
	const current = $derived(here.book === book.index ? (stops.findLast((v) => v <= here.verse) ?? 1) : 1);
</script>

<div class="grid" role="group" aria-label="{book.name} verses">
	{#each stops as verse (verse)}
		<a
			href={app.chapterHref(book.firstChapter) + (verse > 1 ? `#v${verse}` : '')}
			class={['chip', { here: verse === current, small: verse > 99 }]}
			aria-current={verse === current || undefined}
			aria-label="Verse {verse}"
			onclick={(e) => {
				e.preventDefault();
				app.dispatch({ type: 'jump', chapter: book.firstChapter, verse, flash: true });
			}}
		>
			{verse}
		</a>
	{/each}
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(7, 24px);
		gap: 4px 8px;
		padding: 8px 0 8px 24px;
	}

	.chip {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		color: var(--ink-2);
		font: var(--type-small);
		font-variant-numeric: tabular-nums;
		transition: background-color 100ms;
	}

	.chip.small {
		font-size: 10px;
	}

	.chip:hover {
		background: var(--fill);
	}

	.chip.here {
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
	}
</style>
