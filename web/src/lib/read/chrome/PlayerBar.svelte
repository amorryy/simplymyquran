<!--
	The recitation's bar along the reader's foot, always there as on the Mac (app.rs, player): the
	reciter's menu at the left, previous, play or pause and next in the middle, and at the right what is
	being recited or "Listen to" the surah in view. The verse being recited is washed in the accent's
	soft tint, as the Mac's reader does.
-->
<script lang="ts">
	import { getApp } from '../app.svelte';
	import { SURAHS, verseLabel } from '../quran/grid';
	import { RECITERS } from '../recitation.svelte';
	import { Icon } from '../ui';

	const app = getApp();
	const r = app.recitation;
	const c = $derived(r.current);
	const status = $derived(
		r.error ?? (c ? `${verseLabel(c.chapter, c.verse)}${r.loading ? ' · Loading…' : ''}` : `Listen to ${SURAHS[app.here.chapter]?.name ?? ''}`)
	);

	/** Space bar's job, from the first verse in view when nothing is playing yet. */
	const play = () => r.toggle(c ?? { chapter: app.here.chapter, verse: app.here.verse || 1 });
</script>

<svelte:head>
	{#if c}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html `<style>section[data-chapter="${c.chapter}"] [data-v="${c.verse}"]:is(.ar,.tl,.blk){background:var(--accent-soft);border-radius:6px}</style>`}
	{/if}
</svelte:head>

<div class="bar" role="region" aria-label="Recitation">
	<label class="reciter">
		<span>{r.reciter.name}</span>
		<Icon name="chevron-down" size={12} heavy />
		<select aria-label="Reciter" value={r.reciter.id} onchange={(e) => r.setReciter(e.currentTarget.value)}>
			{#each RECITERS as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
		</select>
	</label>

	<div class="controls">
		<button type="button" class="step" aria-label="Previous verse" title="Previous verse" disabled={!c} onclick={() => r.previous()}>
			<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2 1 7l6 5zM13 2 7 7l6 5z" /></svg>
		</button>
		<button type="button" class="main" aria-label={r.playing ? 'Pause' : 'Play'} title={r.playing ? 'Pause' : 'Play'} onclick={play}>
			{#if r.loading}<span class="spin" aria-hidden="true"></span>{:else}<Icon name={r.playing ? 'pause' : 'play'} size={16} heavy />{/if}
		</button>
		<button type="button" class="step" aria-label="Next verse" title="Next verse" disabled={!c} onclick={() => r.next()}>
			<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2l6 5-6 5zM1 2l6 5-6 5z" /></svg>
		</button>
	</div>

	<span class="status" class:error={!!r.error}>{status}</span>
</div>

<style>
	.bar {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 20;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		height: var(--player-height, 56px);
		padding: 0 20px;
		border-top: 1px solid var(--separator);
		background: var(--paper);
		font: var(--type-ui);
		color: var(--ink);
	}

	.reciter {
		position: relative;
		justify-self: start;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		max-width: 100%;
		padding: 6px 12px;
		border: 1px solid var(--separator);
		border-radius: 8px;
		font-size: 12px;
		color: var(--ink);
		cursor: pointer;
	}

	.reciter:hover {
		background: var(--fill);
	}

	.reciter span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* The browser's own menu, invisible over the label, so it works with keyboard and touch. */
	.reciter select {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.controls {
		display: flex;
		align-items: center;
		gap: 14px;
	}

	button {
		display: grid;
		place-items: center;
		color: var(--ink);
	}

	.step {
		width: 24px;
		height: 24px;
	}

	.step svg {
		width: 14px;
		height: 14px;
		fill: currentColor;
	}

	.step:hover:not(:disabled) {
		color: var(--accent);
	}

	.step:disabled {
		color: var(--ink-3);
		cursor: default;
	}

	.main {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: var(--accent);
		color: var(--on-accent);
	}

	.main:hover {
		filter: brightness(1.1);
	}

	.spin {
		width: 14px;
		height: 14px;
		border: 2px solid color-mix(in srgb, var(--on-accent) 35%, transparent);
		border-top-color: var(--on-accent);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		to {
			rotate: 1turn;
		}
	}

	.status {
		justify-self: end;
		overflow: hidden;
		max-width: 100%;
		font-size: 12px;
		color: var(--ink-2);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.status.error {
		color: var(--danger);
	}

	@media (max-width: 560px) {
		.bar {
			padding: 0 12px;
		}

		.status {
			display: none;
		}

		.bar {
			grid-template-columns: 1fr auto;
		}
	}
</style>
