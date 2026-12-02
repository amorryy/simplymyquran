<script lang="ts">
	import { FOCUS_REF, RECITER } from '#lib/scripture.js';
	import Icon from './Icon.svelte';

	/** The recitation bar under the page: the reciter, previous, play, next, and the verse playing. */
	/** `idle`: nothing is playing; the bar still stands, as on the Mac, and says what Play would read. */
	let { progress, seconds, idle }: { progress: number; seconds: number; idle?: string } = $props();
	const clock = (s: number) => `0:${String(Math.floor(s)).padStart(2, '0')}`;
</script>

<div class="bar">
	<span class="track"><span class="fill" style:transform="scaleX({progress})"></span></span>
	<div class="row">
		<span class="reciter"><Icon name="wave" size={13} />{RECITER.name}</span>
		<span class="controls">
			<Icon name="prev" size={13} />
			<span class="play"
				><svg viewBox="0 0 16 16" aria-hidden="true"
					>{#if idle}<path d="M5 3l8 5-8 5z" />{:else}<path d="M4.5 3h2.4v10H4.5zM9.1 3h2.4v10H9.1z" />{/if}</svg
				></span
			>
			<Icon name="next" size={13} />
		</span>
		<span class="now">{idle ?? `${FOCUS_REF} · ${clock(seconds)}`}</span>
	</div>
</div>

<style>
	.bar {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: var(--popover);
		box-shadow: 0 -0.5px 0 var(--separator);
		color: var(--ink);
		font: 11px/14px var(--sans);
	}

	.track {
		display: block;
		height: 2px;
		background: var(--separator);
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--accent);
		transform-origin: 0 50%;
	}

	.row {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: space-between;
		padding: 0 18px;
	}

	.reciter,
	.now {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 6px;
		font-weight: 500;
	}

	.reciter {
		color: var(--ink);
	}

	.now {
		justify-content: flex-end;
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}

	.controls {
		display: flex;
		align-items: center;
		gap: 18px;
		color: var(--ink);
	}

	.play {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--accent);
		color: var(--on-accent);
	}

	.play svg {
		width: 12px;
		height: 12px;
		fill: currentColor;
	}
</style>
