import { describe, expect, it } from 'vitest';
import { SURAHS, TOTAL_VERSES, ayahNumber } from './grid';
import { Study, fillPlanDays, planCatalogue, planDays } from './study';

const v = (verse: number, book = 0) => ({ book, chapter: 1, verse });
const TEXT = 'In the name of God, the Most Gracious, the Most Merciful';
const text = () => TEXT;

/** A store with a clock the test moves. */
function store(start = 1_700_000_000_000) {
	const clock = { t: start };
	const s = new Study({ clock: () => clock.t });
	return { s, clock };
}

describe('highlights', () => {
	it('colours part of a verse and replaces what it overlaps', () => {
		const { s, clock } = store();
		const first = { first: v(1), start: 0, last: v(1), end: 11 }; // "In the name"
		s.highlightSpan(first, 'yellow', text);
		expect(s.marks(0, text)[0].highlights).toEqual([{ start: 0, end: 11, color: 'yellow' }]);
		expect(s.spanColor(first, text)).toBe('yellow');

		clock.t += 5000;
		// "name of God" overlaps the tail of the yellow one.
		s.highlightSpan({ first: v(1), start: 7, last: v(1), end: 18 }, 'blue', text);
		const m = s.marks(0, text);
		expect(m).toHaveLength(1);
		expect(m[0].highlights).toEqual([
			{ start: 0, end: 6, color: 'yellow' },
			{ start: 7, end: 18, color: 'blue' }
		]);
		expect(m[0].highlight).toBe('blue'); // the newest made
		expect(s.spanColor({ first: v(1), start: 0, last: v(1), end: 18 }, text)).toBeUndefined();
		expect(s.counts().highlights).toBe(2);

		// Clearing the middle leaves the rest; removeHighlight drops one by its start.
		s.highlightSpan({ first: v(1), start: 9, last: v(1), end: 13 }, null, text);
		expect(s.marks(0, text)[0].highlights.map((h) => [h.start, h.end])).toEqual([
			[0, 6],
			[7, 9],
			[13, 18]
		]);
		const items = s.studyItems('highlights', text);
		expect(items.map((i) => i.text)).toEqual(expect.arrayContaining(['In the…', '…na…', '…f God…']));
		s.removeHighlight(v(1), 7);
		expect(s.counts().highlights).toBe(2);
	});

	it('a whole-verse highlight replaces everything and reads back whole', () => {
		const { s } = store();
		s.highlightSpan({ first: v(1), start: 0, last: v(1), end: 6 }, 'pink', text);
		s.setHighlight(v(1), 'green');
		expect(s.counts().highlights).toBe(1);
		expect(s.marks(0, text)[0]).toMatchObject({ highlight: 'green', highlights: [{ start: 0, end: TEXT.length }] });
		s.setHighlight(v(1), null);
		expect(s.marks(0, text)).toEqual([]);
	});

	it('spans several verses', () => {
		const { s } = store();
		s.highlightSpan({ first: v(1), start: 12, last: v(3), end: 4 }, 'orange', text);
		expect(s.marks(0, text).map((m) => m.verse)).toEqual([1, 2, 3]);
		expect(s.marks(0, text)[1].highlights).toEqual([{ start: 0, end: TEXT.length, color: 'orange' }]);
	});
});

describe('notes and bookmarks', () => {
	it('sets, edits and clears a note', () => {
		const { s, clock } = store();
		const g0 = s.generation();
		s.setNote(v(2), 'first');
		expect(s.note(v(2))).toMatchObject({ body: 'first', created: 1_700_000_000, updated: 1_700_000_000 });
		clock.t += 60_000;
		s.setNote(v(2), 'second');
		expect(s.note(v(2))).toMatchObject({ body: 'second', created: 1_700_000_000, updated: 1_700_000_060 });
		expect(s.marks(0, text)).toEqual([{ verse: 2, highlight: null, highlights: [], note: true, bookmark: false }]);
		expect(s.studyItems('notes', text)[0]).toMatchObject({ body: 'second', reference: 'Al-Fatiha 1:2', chapterIndex: 0 });
		s.setNote(v(2), '   ');
		expect(s.note(v(2))).toBeNull();
		expect(s.counts().notes).toBe(0);
		expect(s.generation()).toBeGreaterThan(g0);
	});

	it('toggles a bookmark and keeps a label', () => {
		const { s } = store();
		expect(s.toggleBookmark(v(5, 17))).toBe(true);
		expect(s.counts().bookmarks).toBe(1);
		s.setBookmark(v(5, 17), 'cave');
		expect(s.studyItems('bookmarks', text)[0]).toMatchObject({ body: 'cave', reference: 'Al-Kahf 18:5' });
		expect(s.toggleBookmark(v(5, 17))).toBe(false);
		expect(s.counts().bookmarks).toBe(0);
	});

	it('rejects verses outside the grid', () => {
		const { s } = store();
		expect(() => s.setNote(v(8), 'x')).toThrow();
		expect(() => s.setNote({ book: 0, chapter: 2, verse: 1 }, 'x')).toThrow();
	});
});

describe('snapshot, restore and merge', () => {
	function fill(s: Study) {
		s.setHighlight(v(3, 1), 'yellow');
		s.highlightSpan({ first: v(1), start: 3, last: v(1), end: 11 }, 'blue', text);
		s.setNote(v(2), 'a note');
		s.setBookmark(v(4), 'mark');
		s.recordReading({ started: 1000, book: 0, chapter: 1, translation: 'sahih', seconds: 90, furthest: 7, verses: 7 });
		s.startPlan('khatm-30', 1_699_999_000);
		s.setPlanRead('khatm-30', 1, 0, true);
		s.saveCustomPlan({ title: 'Mine', days: ['Al-Kahf', '19-20'] });
	}

	it('restores what a snapshot held', () => {
		const { s } = store();
		fill(s);
		const snap = s.snapshot();
		const { s: t } = store();
		t.restore(snap);
		expect(t.counts()).toEqual(s.counts());
		expect(t.marks(0, text)).toEqual(s.marks(0, text));
		expect(t.note(v(2))).toEqual(s.note(v(2)));
		expect(t.plans()).toEqual(s.plans());
		expect(t.planReads('khatm-30')).toEqual([[1, 0]]);
		expect(t.readingSince(0)).toEqual(s.readingSince(0));
		expect(t.customPlans()).toEqual(s.customPlans());
		expect(t.snapshot()).toBe(snap.replace(/"exportedAt":"[^"]*"/, (m) => m)); // same content again
		// restore replaces: a stray record goes.
		t.setNote(v(6), 'stray');
		t.restore(snap);
		expect(t.note(v(6))).toBeNull();
	});

	it('merges: the newer side wins and a delete travels', () => {
		const a = store();
		fill(a.s);
		const b = store(a.clock.t);
		b.s.restore(a.s.snapshot());

		a.clock.t += 10_000;
		b.clock.t += 20_000;
		a.s.setNote(v(2), 'from a (older)');
		b.s.setNote(v(2), 'from b (newer)');
		a.s.setBookmark(v(4), null); // deleted in a
		a.s.setNote(v(7), 'only in a');
		b.s.setBookmark(v(4), 'relabelled in b (older than the delete?)');
		a.clock.t += 30_000; // a deletes the bookmark after b relabelled it
		a.s.setBookmark(v(4), 'x');
		a.s.setBookmark(v(4), null);

		const toB = a.s.snapshot();
		b.s.mergeSnapshot(toB);
		expect(b.s.note(v(2))?.body).toBe('from b (newer)');
		expect(b.s.note(v(7))?.body).toBe('only in a');
		expect(b.s.counts().bookmarks).toBe(0); // the later delete won

		a.s.mergeSnapshot(b.s.snapshot());
		expect(a.s.note(v(2))?.body).toBe('from b (newer)');
		expect(a.s.counts()).toEqual(b.s.counts());
	});

	it('an import brings back what was deleted here and never deletes', () => {
		const a = store();
		a.s.setNote(v(2), 'keep');
		a.s.setBookmark(v(4), 'b');
		const exported = a.s.exportStudy('json', 'Sahih', null, () => 'text');
		a.clock.t += 5000;
		a.s.setBookmark(v(4), null);
		a.s.setNote(v(6), 'local only');
		expect(a.s.importStudy(exported)).toEqual({ highlights: 0, notes: 1, bookmarks: 1 });
		expect(a.s.counts()).toEqual({ highlights: 0, notes: 2, bookmarks: 1 });
		// And the revived bookmark survives a later sync of an older snapshot.
		expect(a.s.snapshot()).toContain('"label":"b"');
	});

	it('erase propagates through a merge', () => {
		const a = store();
		fill(a.s);
		const b = store(a.clock.t);
		b.s.restore(a.s.snapshot());
		a.clock.t += 1000;
		a.s.eraseStudy();
		b.s.mergeSnapshot(a.s.snapshot());
		expect(b.s.counts()).toEqual({ highlights: 0, notes: 0, bookmarks: 0 });
		expect(b.s.plans()).toEqual([]);
		expect(b.s.customPlans()).toEqual([]);
	});

	it('exports markdown with verseLabel headings', () => {
		const { s } = store();
		s.setNote(v(5, 17), 'a note');
		s.setBookmark(v(5, 17), 'cave');
		s.setHighlight(v(1, 17), 'green');
		const md = s.exportStudy('markdown', 'Sahih', null, () => 'verse text');
		expect(md).toContain('- **Al-Kahf 18:5** — cave');
		expect(md).toContain('### Al-Kahf 18:5');
		expect(md).toContain('- **Al-Kahf 18:1** (green) verse text');
	});
});

describe('plans', () => {
	it('khatm-30 has 30 days covering every verse exactly once', () => {
		expect(planCatalogue()).toEqual([
			{
				id: 'khatm-30',
				title: 'Khatm in 30 Days',
				meta: '30 days · a juz a day',
				description: 'The whole Quran in a month, one juz a day.',
				icon: 'calendar',
				days: 30,
				custom: false
			}
		]);
		const days = planDays('khatm-30');
		expect(days).toHaveLength(30);
		const seen = new Set<number>();
		let total = 0;
		for (const day of days) {
			for (const p of day.passages) {
				const [a, b] = p.verses ?? [1, SURAHS[p.chapterIndex].verses];
				for (let n = a; n <= b; n++) {
					seen.add(ayahNumber(p.chapterIndex, n));
					total++;
				}
			}
		}
		expect(total).toBe(6236);
		expect(seen.size).toBe(6236);
		expect(TOTAL_VERSES).toBe(6236);
		expect(days[0].passages[0]).toMatchObject({ chapterIndex: 0, verses: null });
		expect(days[1].passages[0]).toMatchObject({ chapterIndex: 1, verses: [142, 252] });
		expect(days[29].passages.at(-1)).toMatchObject({ chapterIndex: 113, verses: null });
	});

	it('fills days from typed surahs', () => {
		expect(fillPlanDays('Al-Kahf - Maryam', 1, 0)).toEqual(['Al-Kahf 18', 'Maryam 19']);
		expect(fillPlanDays('18-20', 0, 1)).toEqual(['Al-Kahf 18 – Taha 20']);
		expect(fillPlanDays('kahf, Yasin; al-mulk 1-10', 2, 0)).toEqual(['Al-Kahf 18 · Ya-Sin 36'.replace('Ya-Sin', 'Yasin'), 'Al-Mulk 67:1–10']);
		expect(fillPlanDays('2:255', 1, 0)).toEqual(['Al-Baqarah 2:255']);
		expect(() => fillPlanDays('Nowhere', 1, 0)).toThrow();
		expect(() => fillPlanDays('Al-Fatiha 1-9', 1, 0)).toThrow();
	});

	it('tracks progress and custom plans', () => {
		const { s, clock } = store();
		s.startPlan('khatm-30', 100);
		s.setPlanRead('khatm-30', 1, 0, true);
		s.setPlanRead('khatm-30', 1, 1, true);
		s.setPlanRead('khatm-30', 1, 0, false);
		expect(s.planReads('khatm-30')).toEqual([[1, 1]]);
		s.finishPlan('khatm-30', 500);
		expect(s.plans()).toEqual([{ id: 'khatm-30', started: 100, finished: 500 }]);
		clock.t += 1000;
		s.startPlan('khatm-30', 200);
		expect(s.planReads('khatm-30')).toEqual([]);

		const info = s.saveCustomPlan({ title: ' Weekend ', description: 'two days', days: ['Al-Kahf', '', 'Maryam, Taha'] });
		expect(info).toMatchObject({ title: 'Weekend', days: 2, custom: true, icon: 'note' });
		expect(s.lookupPlanDays(info.id).map((d) => d.label)).toEqual(['Al-Kahf 18', 'Maryam 19 – Taha 20']);
		const copy = s.duplicateCustomPlan(info.id);
		expect(copy.title).toBe('Weekend (copy)');
		expect(s.customPlans()).toHaveLength(2);
		expect(() => s.saveCustomPlan({ title: 'x', days: ['Nope'] })).toThrow(/Day 1/);
		s.startPlan(info.id, 300);
		s.deleteCustomPlan(info.id);
		expect(s.customPlans().map((p) => p.id)).toEqual([copy.id]);
		expect(s.plans().map((p) => p.id)).toEqual(['khatm-30']);
		expect(() => s.lookupPlanDays(info.id)).toThrow();
	});
});
