/**
 * Development only: puts the reader in a given state from the address, with the steps the Mac app
 * takes from BIBLE_RS_DEMO (app.rs `demo_step`), so the web and Mac renders can be compared.
 *
 *   /read/kjv/john/1?fixture&settings={"sidebarOpen":true}&demo=jump:jn 3:16;select:jn 3:16
 *
 * `fixture` adds a sample study; `settings` merges into the settings.
 * Steps the app handles itself are below; any other `cmd:arg` lands in `app.demo[cmd]` for the
 * component it concerns (`study`, `scope`, `more`, `reveal`, `pick`, `plans-tab`, `plan-day`,
 * `note-select`, `onboarding`, `record`, `palette`, `menu`). When it's done, <html> gets
 * `data-demo-done`. The import steps are the Mac's: `import` (`import:fixture` chooses the fixture
 * folder), then `import-drag`, `import-progress:<books>` or `import-review:<error>|<key tried>`.
 */
import type { ReadApp } from './app.svelte';
import { parseReference, type VerseRef } from './core';
import { merge, type Settings } from './settings';

/** Sample study for screenshots: a few highlights, a note and a bookmark (fixture). */
function fixture(app: ReadApp) {
	const bible = app.core?.bible;
	if (!bible) return;
	const at = (book: number, verse: number): VerseRef => ({ book, chapter: 1, verse });
	for (const [b, v, c] of [
		[0, 2, 'yellow'],
		[0, 5, 'green'],
		[17, 10, 'yellow'],
		[1, 255, 'blue'],
		[111, 1, 'green']
	] as const)
		bible.setHighlight(at(b, v), c);
	bible.setNote(at(17, 10), 'The young men ask for mercy and right guidance.');
	bible.setBookmark(at(1, 255));
	app.studyGen++;
}

/** Before the core starts: the settings, as the Mac renders set them (onboarded unless asked). */
export function configure(app: ReadApp, params: URLSearchParams) {
	const extra = JSON.parse(params.get('settings') ?? '{}');
	app.settings = merge<Settings>(JSON.parse(JSON.stringify(app.settings)), { onboarded: true, ...extra });
	app.onboarding = !app.settings.onboarded;
}

/** After the core starts: the fixture, then the steps in order. */
export async function run(app: ReadApp, params: URLSearchParams) {
	if (params.has('fixture') && app.counts().highlights === 0) {
		fixture(app);
		app.toasts = [];
	}
	for (const step of (params.get('demo') ?? '').split(';').filter(Boolean)) {
		await frames(2);
		await apply(app, step);
	}
	await frames(4);
	document.documentElement.dataset.demoDone = '';
}

async function apply(app: ReadApp, step: string) {
	const at = step.indexOf(':');
	const cmd = at < 0 ? step : step.slice(0, at);
	const arg = at < 0 ? '' : step.slice(at + 1);
	const ref = parseReference(arg.split('@')[0]);
	const verse: VerseRef | null = ref?.verse ? { book: ref.book, chapter: ref.chapter, verse: ref.verse } : null;
	switch (cmd) {
		case 'jump':
			if (ref) app.dispatch({ type: 'jump', chapter: ref.chapterIndex, verse: ref.verse ?? undefined, flash: !!ref.verse });
			await frames(6);
			break;
		case 'select':
			app.setSelection(verse);
			break;
		case 'palette':
			app.demo.palette = arg;
			app.dispatch({ type: 'openPalette' });
			break;
		case 'search':
			app.dispatch({ type: 'openSearch', query: arg });
			await until(() => app.search.results !== null);
			break;
		case 'step':
			app.dispatch({ type: 'searchStep', delta: Number(arg) || 1 });
			break;
		case 'note':
			if (verse) app.dispatch({ type: 'editNote', verse });
			break;
		case 'compare':
			app.setSelection(verse);
			app.dispatch({ type: 'compare' });
			break;
		case 'study':
			app.demo.study = arg;
			app.dispatch({ type: 'sidebarTab', tab: 'study' });
			break;
		case 'menu': {
			const [x, y] = (arg.split('@')[1] ?? '600,352').split(',').map(Number);
			app.setSelection(verse);
			app.demo.menu = 'first';
			app.dispatch({ type: 'openVerseMenu', x, y });
			break;
		}
		case 'share':
			app.dispatch({ type: 'shareImage' });
			break;
		case 'focus':
			app.dispatch({ type: 'toggleFocus' });
			break;
		case 'shortcuts':
			app.shortcuts = true;
			break;
		case 'page':
			app.dispatch({ type: 'openPage', page: arg as ReadApp['page'] });
			break;
		case 'settings':
			app.dispatch({ type: 'openSettings', tab: (arg || 'reading') as NonNullable<ReadApp['settingsTab']> });
			break;
		case 'onboarding':
			app.demo.onboarding = arg || '1';
			app.onboarding = true;
			break;
		default:
			app.demo[cmd] = arg || 'true';
	}
}

const frames = (n: number) =>
	new Promise<void>((resolve) => {
		const next = (left: number) => (left ? requestAnimationFrame(() => next(left - 1)) : resolve());
		next(n);
	});

/** Waits up to a second for a condition (a component registering itself). */
async function until(ok: () => boolean) {
	for (let i = 0; i < 60 && !ok(); i++) await frames(1);
	return ok();
}
