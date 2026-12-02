//! Reading plans: a catalogue of day-by-day readings, generated from the canon's chapter lists.
//! Progress (which plans are under way, which passages are read) lives in the study store.

use std::sync::OnceLock;

use serde::{Deserialize, Serialize};

use crate::books::{BookId, ChapterIdx};
use crate::reference;

/// One reading: a whole chapter, or verses of it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Passage {
    pub chapter: ChapterIdx,
    pub verses: Option<(u16, u16)>,
}

impl Passage {
    pub fn whole(chapter: ChapterIdx) -> Self {
        Self { chapter, verses: None }
    }

    /// Verses `start` through `end` of a chapter, inclusive.
    pub fn verses(chapter: ChapterIdx, start: u16, end: u16) -> Self {
        let (a, b) = if end < start { (end, start) } else { (start, end) };
        Self { chapter, verses: Some((a, b)) }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PlanIcon {
    Calendar,
    Book,
    Quote,
    History,
    Flame,
    Note,
}

#[derive(Debug)]
pub struct Plan {
    pub id: &'static str,
    pub title: &'static str,
    /// Length and pace ("90 days · ~3 chapters a day").
    pub meta: &'static str,
    pub description: &'static str,
    pub icon: PlanIcon,
    pub days: Vec<Vec<Passage>>,
}

impl Plan {
    pub fn len(&self) -> usize {
        self.days.len()
    }

    pub fn is_empty(&self) -> bool {
        self.days.is_empty()
    }

    /// The passages for day `n` (1-based).
    pub fn day(&self, n: usize) -> &[Passage] {
        n.checked_sub(1).and_then(|i| self.days.get(i)).map_or(&[], Vec::as_slice)
    }
}

fn book_chapters(books: impl IntoIterator<Item = u8>) -> Vec<ChapterIdx> {
    books
        .into_iter()
        .flat_map(|b| {
            let b = BookId(b);
            let first = b.first_chapter();
            (0..b.chapters() as u16).map(move |i| ChapterIdx(first.0 + i))
        })
        .collect()
}

/// Chapters spread evenly over `days` days, in order.
fn spread(chapters: &[ChapterIdx], days: usize) -> Vec<Vec<Passage>> {
    let n = chapters.len();
    (0..days)
        .map(|d| chapters[d * n / days..(d + 1) * n / days].iter().map(|c| Passage::whole(*c)).collect())
        .collect()
}

/// Where each of the 30 juz begins: (surah, verse), 1-based.
pub const JUZ_STARTS: [(u8, u16); 30] = [
    (1, 1), (2, 142), (2, 253), (3, 93), (4, 24), (4, 148), (5, 82), (6, 111), (7, 88), (8, 41),
    (9, 93), (11, 6), (12, 53), (15, 1), (17, 1), (18, 75), (21, 1), (23, 1), (25, 21), (27, 56),
    (29, 46), (33, 31), (36, 28), (39, 32), (41, 47), (46, 1), (51, 31), (58, 1), (67, 1), (78, 1),
];

/// Every verse of surahs `first..=last` (1-based), in order.
fn verses_of(first: u8, last: u8) -> Vec<(ChapterIdx, u16)> {
    (first..=last)
        .flat_map(|n| {
            let c = BookId(n - 1).first_chapter();
            (1..=c.kjv_verses()).map(move |v| (c, v))
        })
        .collect()
}

/// A run of verses as passages: whole surahs where the run covers them, verse ranges elsewhere.
fn passages(run: &[(ChapterIdx, u16)]) -> Vec<Passage> {
    let mut out: Vec<Passage> = Vec::new();
    for &(c, v) in run {
        match out.last_mut() {
            Some(Passage { chapter, verses: Some((_, end)) }) if *chapter == c && *end + 1 == v => *end = v,
            _ => out.push(Passage::verses(c, v, v)),
        }
    }
    for p in &mut out {
        if p.verses == Some((1, p.chapter.kjv_verses())) {
            p.verses = None;
        }
    }
    out
}

/// The verses of surahs `first..=last` in `days` days of about the same number of verses.
fn even(first: u8, last: u8, days: usize) -> Vec<Vec<Passage>> {
    let all = verses_of(first, last);
    let n = all.len();
    (0..days).map(|d| passages(&all[d * n / days..(d + 1) * n / days])).collect()
}

/// Surahs `first..=last` (1-based) spread over `days` days, whole surahs only.
fn surahs(first: u8, last: u8, days: usize) -> Vec<Vec<Passage>> {
    let chapters: Vec<ChapterIdx> = (first..=last).map(|n| BookId(n - 1).first_chapter()).collect();
    spread(&chapters, days)
}

fn build() -> Vec<Plan> {
    let all = verses_of(1, 114);
    let at = |(s, v): (u8, u16)| all.iter().position(|&(c, n)| c.book() == BookId(s - 1) && n == v);
    let juz_days: Vec<Vec<Passage>> = (0..30)
        .map(|j| {
            let start = at(JUZ_STARTS[j]).expect("juz start");
            let end = if j + 1 < 30 { at(JUZ_STARTS[j + 1]).expect("juz start") } else { all.len() };
            passages(&all[start..end])
        })
        .collect();
    let manzils = [(1, 4), (5, 9), (10, 16), (17, 25), (26, 36), (37, 49), (50, 114)];
    vec![
        Plan {
            id: "quran-30",
            title: "The Quran in 30 Days",
            meta: "30 days · one juz a day",
            description: "The whole Quran in a month, one juz each day.",
            icon: PlanIcon::Calendar,
            days: juz_days,
        },
        Plan {
            id: "quran-week",
            title: "The Quran in a Week",
            meta: "7 days · one manzil a day",
            description: "The seven manzils, the traditional weekly reading.",
            icon: PlanIcon::Flame,
            days: manzils.iter().map(|&(a, b)| surahs(a, b, 1).remove(0)).collect(),
        },
        Plan {
            id: "quran-90",
            title: "The Quran in 90 Days",
            meta: "90 days · ~70 verses a day",
            description: "The whole Quran at a steady pace.",
            icon: PlanIcon::Book,
            days: even(1, 114, 90),
        },
        Plan {
            id: "quran-year",
            title: "The Quran in a Year",
            meta: "365 days · ~17 verses a day",
            description: "Al-Fatiha to An-Nas, a little every day.",
            icon: PlanIcon::History,
            days: even(1, 114, 365),
        },
        Plan {
            id: "juz-amma",
            title: "Juz ‘Amma",
            meta: "14 days · the short surahs",
            description: "The 30th juz, An-Naba to An-Nas.",
            icon: PlanIcon::Note,
            days: surahs(78, 114, 14),
        },
    ]
}

/// Every plan, in the order they're offered.
pub fn catalogue() -> &'static [Plan] {
    static PLANS: OnceLock<Vec<Plan>> = OnceLock::new();
    PLANS.get_or_init(build)
}

pub fn get(id: &str) -> Option<&'static Plan> {
    catalogue().iter().find(|p| p.id == id)
}

/// A day's passages as a short label: "Luke 5–6", "Psalms 1, 31", "Matthew 5:1–16".
pub fn label(passages: &[Passage], name: impl Fn(BookId) -> String) -> String {
    let mut parts: Vec<String> = Vec::new();
    let mut i = 0;
    while i < passages.len() {
        let p = passages[i];
        let book = p.chapter.book();
        if let Some((a, b)) = p.verses {
            parts.push(format!("{} {}:{a}–{b}", name(book), book.0 as u16 + 1));
            i += 1;
            continue;
        }
        // A run of whole, consecutive chapters of one book.
        let mut j = i;
        while j + 1 < passages.len()
            && passages[j + 1].verses.is_none()
            && passages[j + 1].chapter.book() == book
            && passages[j + 1].chapter.0 == passages[j].chapter.0 + 1
        {
            j += 1;
        }
        let first = p.chapter.chapter();
        let last = passages[j].chapter.chapter();
        let range = if j > i { format!("{first}–{last}") } else { first.to_string() };
        match parts.last_mut() {
            // Further runs of the same book join the previous part: "Psalms 1, 31".
            Some(prev)
                if i > 0 && passages[i - 1].chapter.book() == book && passages[i - 1].verses.is_none() =>
            {
                prev.push_str(&format!(", {range}"));
            }
            // Each surah is one chapter: a whole surah is its name alone.
            _ => parts.push(if book.chapters() == 1 { name(book) } else { format!("{} {range}", name(book)) }),
        }
        i = j + 1;
    }
    parts.join(" · ")
}

/// A day's passages as typed references that parse back: each passage keeps its book name
/// ("Psalms 1 · Psalms 3"), so an editor can save the label `label` would show as "Psalms 1, 3".
pub fn edit_label(passages: &[Passage], name: impl Fn(BookId) -> String + Copy) -> String {
    passages.iter().map(|p| label(std::slice::from_ref(p), name)).collect::<Vec<_>>().join(" · ")
}

/// How many days a plan you create may run (about five and a half years).
pub const MAX_DAYS: usize = 2000;
/// How many passages one day may hold.
pub const MAX_PASSAGES_PER_DAY: usize = 32;
pub const MAX_TITLE: usize = 120;
pub const MAX_DESCRIPTION: usize = 2000;

/// A book, chapter, and optional verse range, named so it can be stored and synced without tying
/// the data to this build's chapter-index numbering.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PassageRef {
    pub book: String,
    pub chapter: u8,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub verses: Option<(u16, u16)>,
}

impl PassageRef {
    pub fn from_passage(p: Passage) -> Self {
        Self {
            book: p.chapter.book().info().code.to_string(),
            chapter: p.chapter.chapter(),
            verses: p.verses,
        }
    }

    pub fn to_passage(&self) -> Option<Passage> {
        let book = BookId::from_code(&self.book)?;
        let chapter = ChapterIdx::new(book, self.chapter)?;
        Some(match self.verses {
            Some((a, b)) => Passage::verses(chapter, a, b),
            None => Passage::whole(chapter),
        })
    }
}

/// How to turn a list of passages into days.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Pace {
    /// This many passages (usually whole chapters) each day.
    ChaptersPerDay(u16),
    /// Spread the passages over this many days.
    InDays(u16),
}

/// A plan the reader wrote: title, optional description, and an ordered list of days.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CustomPlan {
    pub id: String,
    pub title: String,
    pub description: String,
    pub days: Vec<Vec<Passage>>,
    /// Unix seconds, when it was first saved.
    pub created: i64,
}

impl CustomPlan {
    pub fn meta(&self) -> String {
        pace_label(&self.days)
    }

    pub fn resolved(&self) -> ResolvedPlan {
        ResolvedPlan {
            id: self.id.clone(),
            title: self.title.clone(),
            meta: self.meta(),
            description: self.description.clone(),
            icon: PlanIcon::Note,
            days: self.days.clone(),
            custom: true,
        }
    }

    pub fn days_as_refs(&self) -> Vec<Vec<PassageRef>> {
        self.days.iter().map(|d| d.iter().copied().map(PassageRef::from_passage).collect()).collect()
    }

    pub fn from_refs(
        id: String,
        title: String,
        description: String,
        days: &[Vec<PassageRef>],
        created: i64,
    ) -> Option<Self> {
        let days: Option<Vec<Vec<Passage>>> =
            days.iter().map(|d| d.iter().map(PassageRef::to_passage).collect()).collect();
        let days = days?;
        if days.iter().any(|d| d.is_empty()) {
            return None;
        }
        Some(Self { id, title, description, days, created })
    }
}

/// A built-in or custom plan, owned, so the same UI can show both.
#[derive(Debug, Clone)]
pub struct ResolvedPlan {
    pub id: String,
    pub title: String,
    pub meta: String,
    pub description: String,
    pub icon: PlanIcon,
    pub days: Vec<Vec<Passage>>,
    pub custom: bool,
}

impl ResolvedPlan {
    pub fn from_builtin(p: &Plan) -> Self {
        Self {
            id: p.id.to_string(),
            title: p.title.to_string(),
            meta: p.meta.to_string(),
            description: p.description.to_string(),
            icon: p.icon,
            days: p.days.clone(),
            custom: false,
        }
    }

    pub fn len(&self) -> usize {
        self.days.len()
    }

    pub fn is_empty(&self) -> bool {
        self.days.is_empty()
    }

    /// The passages for day `n` (1-based).
    pub fn day(&self, n: usize) -> &[Passage] {
        n.checked_sub(1).and_then(|i| self.days.get(i)).map_or(&[], Vec::as_slice)
    }
}

/// An id reserved for a plan the reader created (`custom-` and a unique suffix).
pub fn is_custom_id(id: &str) -> bool {
    id.starts_with("custom-") && id.len() > "custom-".len()
}

/// A fresh id that will not collide with the catalogue.
pub fn new_custom_id() -> String {
    format!("custom-{}", crate::sync::new_device_id())
}

/// Length and pace, e.g. "12 days · ~1 surah a day".
pub fn pace_label(days: &[Vec<Passage>]) -> String {
    let n = days.len();
    if n == 0 {
        return "No days".into();
    }
    let passages = days.iter().map(Vec::len).sum::<usize>();
    let avg = (passages as f32 / n as f32).round().max(1.0) as usize;
    let whole = days.iter().all(|d| d.iter().all(|p| p.verses.is_none()));
    let unit = match (whole, avg) {
        (true, 1) => "surah",
        (true, _) => "surahs",
        (false, 1) => "passage",
        (false, _) => "passages",
    };
    format!("{n} days · ~{avg} {unit} a day")
}

/// Split `items` into `days` groups, in order, the way built-in plans spread chapters.
pub fn spread_items<T: Clone>(items: &[T], days: usize) -> Vec<Vec<T>> {
    let n = items.len();
    if n == 0 || days == 0 {
        return Vec::new();
    }
    let days = days.min(n);
    (0..days)
        .map(|d| items[d * n / days..(d + 1) * n / days].to_vec())
        .filter(|day| !day.is_empty())
        .collect()
}

/// Turn a flat list of passages into days at the given pace.
pub fn schedule(items: &[Passage], pace: Pace) -> Result<Vec<Vec<Passage>>, String> {
    if items.is_empty() {
        return Err("Add some books or passages first".into());
    }
    let days = match pace {
        Pace::ChaptersPerDay(0) => return Err("Pace has to be at least one passage a day".into()),
        Pace::ChaptersPerDay(n) => items.chunks(n as usize).map(|c| c.to_vec()).collect(),
        Pace::InDays(0) => return Err("A plan needs at least one day".into()),
        Pace::InDays(d) => spread_items(items, d as usize),
    };
    if days.is_empty() {
        return Err("That schedule has no days".into());
    }
    if days.len() > MAX_DAYS {
        return Err("That would be more than 2,000 days".into());
    }
    if days.iter().any(|d| d.len() > MAX_PASSAGES_PER_DAY) {
        return Err("A day can hold at most 32 passages".into());
    }
    Ok(days)
}

/// One or more passages from typed references: "John 1", "John 1–3", "Matthew 5:1–16",
/// "Proverbs 3, James 1:2–8", or a book name for every chapter of that book. Does not invent
/// verse text — only the references.
pub fn parse_passages(input: &str) -> Result<Vec<Passage>, String> {
    let parts: Vec<&str> =
        input.split([',', ';', '\n', '·']).map(str::trim).filter(|s| !s.is_empty()).collect();
    if parts.is_empty() {
        return Err("Add a surah or a verse range".into());
    }
    let mut out = Vec::new();
    let mut last_book: Option<BookId> = None;
    for part in parts {
        let carried;
        let token = if !part.chars().any(|c| c.is_ascii_alphabetic()) {
            if let Some(book) = last_book {
                carried = format!("{} {part}", book.name());
                carried.as_str()
            } else {
                part
            }
        } else {
            part
        };
        let added = parse_one(token)?;
        if let Some(p) = added.last() {
            last_book = Some(p.chapter.book());
        }
        out.extend(added);
    }
    Ok(out)
}

fn parse_one(token: &str) -> Result<Vec<Passage>, String> {
    let token = token.trim();
    if token.is_empty() {
        return Err("Empty passage".into());
    }
    if let Some(book) = reference::parse_book(token) {
        let chapters = book_chapters([book.0]);
        if chapters.is_empty() {
            return Err(format!("Couldn't read “{token}” as a book"));
        }
        return Ok(chapters.into_iter().map(Passage::whole).collect());
    }
    // Only the numbers after the book name count: the period in "Gen." is not a separator.
    let numbers = after_book(token);
    if !numbers.contains(':')
        && !numbers.contains('.')
        && let Some((book, start, end)) = chapter_span(token)
    {
        if start < 1 || end < start {
            return Err(format!("“{token}” is not a chapter range"));
        }
        let mut out = Vec::new();
        for c in start..=end {
            let ch = ChapterIdx::new(book, c).ok_or_else(|| format!("{} has no verse range {c}", book.name()))?;
            out.push(Passage::whole(ch));
        }
        return Ok(out);
    }
    // `reference::parse` keeps only three numbers, so a second chapter:verse after the dash
    // must be handled here (or refused) rather than becoming a verse-end on the first chapter.
    if let Some(cross) = cross_chapter_verses(token) {
        return cross;
    }
    if numbers.chars().filter(|c| *c == ':' || *c == '.').count() >= 2
        && numbers.chars().any(|c| matches!(c, '-' | '–' | '—'))
    {
        return Err(format!(
            "“{token}” crosses surahs; write each surah as its own passage (e.g. Al-Baqara 2:255–286, Aal-i-Imraan 3:1–20)"
        ));
    }
    let r = reference::parse(token).ok_or_else(|| format!("Couldn't read “{token}” as a passage"))?;
    let verses = match (r.verse, r.verse_end) {
        (Some(a), Some(b)) => Some(if b >= a { (a, b) } else { (b, a) }),
        (Some(a), None) => Some((a, a)),
        (None, _) => None,
    };
    Ok(vec![Passage { chapter: r.chapter_idx(), verses }])
}

/// The part of a passage after its book name ("Gen. 1:1–5" gives "1:1–5"), so an
/// abbreviation's period is not read as a chapter:verse separator. A token with no
/// letters is all numbers already.
fn after_book(token: &str) -> &str {
    let Some((pos, c)) = token.char_indices().rfind(|(_, c)| c.is_alphabetic()) else {
        return token;
    };
    token[pos + c.len_utf8()..].trim_start_matches(|c: char| c == '.' || c.is_whitespace())
}

/// "John 3:16–4:2" (a verse range that crosses chapters) as the passages it names.
/// `reference::parse` only keeps three numbers, so without this "John 3:16–4:2" became John 3:4–16.
fn cross_chapter_verses(token: &str) -> Option<Result<Vec<Passage>, String>> {
    let pos = token.rfind(['-', '–', '—'])?;
    let dash = token[pos..].chars().next()?.len_utf8();
    let (left, right) = (token[..pos].trim(), token[pos + dash..].trim());
    let (end_ch, end_vs) = chapter_and_verse(right)?;
    let start = reference::parse(left)?;
    let start_vs = start.verse?;
    // "Al-Baqara 2:255–2:256": the number before the colon is the surah's own number, which is
    // its one chapter; any other surah's number runs past the surah.
    let end_ch = if u32::from(end_ch) == u32::from(start.book.0) + 1 {
        1
    } else if end_ch != 1 {
        return Some(Err(format!("“{token}” runs past {}", start.book.name())));
    } else {
        end_ch
    };
    Some(expand_cross_chapter(token, start.book, start.chapter, start_vs, end_ch, end_vs))
}

fn chapter_and_verse(s: &str) -> Option<(u8, u16)> {
    let pos = s.find([':', '.'])?;
    if s[pos + 1..].find([':', '.']).is_some() {
        return None;
    }
    let chapter: u8 = s[..pos].trim().parse().ok()?;
    let verse: u16 = s[pos + 1..].trim().parse().ok()?;
    (chapter >= 1 && verse >= 1).then_some((chapter, verse))
}

fn expand_cross_chapter(
    token: &str,
    book: BookId,
    start_ch: u8,
    start_vs: u16,
    end_ch: u8,
    end_vs: u16,
) -> Result<Vec<Passage>, String> {
    let first = ChapterIdx::new(book, start_ch)
        .ok_or_else(|| format!("{} is a single surah", book.name()))?;
    let last =
        ChapterIdx::new(book, end_ch).ok_or_else(|| format!("{} is a single surah", book.name()))?;
    if start_vs < 1 || start_vs > first.kjv_verses() {
        return Err(format!("{} {start_ch} has no verse {start_vs}", book.name()));
    }
    if end_vs < 1 || end_vs > last.kjv_verses() {
        return Err(format!("{} {end_ch} has no verse {end_vs}", book.name()));
    }
    if end_ch < start_ch {
        return Err(format!("“{token}” is not a forward range"));
    }
    if start_ch == end_ch {
        let (a, b) = if end_vs >= start_vs { (start_vs, end_vs) } else { (end_vs, start_vs) };
        return Ok(vec![Passage { chapter: first, verses: Some((a, b)) }]);
    }
    let mut out = Vec::new();
    if start_vs == 1 {
        out.push(Passage::whole(first));
    } else {
        out.push(Passage { chapter: first, verses: Some((start_vs, first.kjv_verses())) });
    }
    for c in start_ch + 1..end_ch {
        let ch = ChapterIdx::new(book, c).ok_or_else(|| format!("{} has no verse range {c}", book.name()))?;
        out.push(Passage::whole(ch));
    }
    if end_vs == last.kjv_verses() {
        out.push(Passage::whole(last));
    } else {
        out.push(Passage { chapter: last, verses: Some((1, end_vs)) });
    }
    Ok(out)
}

/// "John 1-3" / "John 1–3" as chapters 1 through 3 of John (not John 1:3).
fn chapter_span(token: &str) -> Option<(BookId, u8, u8)> {
    let pos = token.rfind(['-', '–', '—'])?;
    let (left, right) = (token[..pos].trim(), token[pos + token[pos..].chars().next()?.len_utf8()..].trim());
    let end: u8 = right.parse().ok()?;
    let r = reference::parse(left)?;
    if r.verse.is_some() {
        return None;
    }
    Some((r.book, r.chapter, end))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// How many verses a day's passages cover (whole surahs counted from the verse table).
    fn verses(day: &[Passage]) -> u32 {
        day.iter()
            .map(|p| match p.verses {
                Some((a, b)) => (b - a + 1) as u32,
                None => p.chapter.kjv_verses() as u32,
            })
            .sum()
    }

    fn total(plan: &Plan) -> u32 {
        plan.days.iter().map(|d| verses(d)).sum()
    }

    #[test]
    fn plans_cover_what_they_say() {
        // Every plan that reads the whole Quran covers each of its 6,236 verses exactly once.
        for id in ["quran-30", "quran-week", "quran-90", "quran-year"] {
            assert_eq!(total(get(id).unwrap()), 6_236, "{id}");
        }
        let juz = get("quran-30").unwrap();
        assert_eq!(juz.len(), 30);
        let name = |b: BookId| b.name().to_string();
        assert_eq!(label(juz.day(1), name), "Al-Faatiha · Al-Baqara 2:1–141");
        assert_eq!(label(juz.day(2), name), "Al-Baqara 2:142–252");
        assert_eq!(label(juz.day(3), name), "Al-Baqara 2:253–286 · Aal-i-Imraan 3:1–92");
        assert_eq!(juz.day(30).first().unwrap().chapter.book().name(), "An-Naba");
        assert_eq!(juz.day(30).last().unwrap().chapter.book().name(), "An-Naas");
        let week = get("quran-week").unwrap();
        assert_eq!(week.len(), 7);
        assert_eq!(week.days.iter().map(Vec::len).sum::<usize>(), 114);
        assert_eq!(week.day(1).len(), 4);
        assert_eq!(week.day(7).len(), 65);
        assert_eq!(label(week.day(1), name), "Al-Faatiha · Al-Baqara · Aal-i-Imraan · An-Nisaa");
        assert_eq!(get("quran-90").unwrap().len(), 90);
        assert_eq!(get("quran-year").unwrap().len(), 365);
        let amma = get("juz-amma").unwrap();
        assert_eq!(amma.len(), 14);
        assert_eq!(amma.days.iter().map(Vec::len).sum::<usize>(), 37);
        assert!(get("bible-year").is_none());
        let a = ChapterIdx::new(BookId(1), 1).unwrap();
        let b = ChapterIdx::new(BookId(2), 1).unwrap();
        assert_eq!(label(&[Passage::whole(a), Passage::whole(b)], name), "Al-Baqara · Aal-i-Imraan");
    }

    #[test]
    fn a_range_may_repeat_the_surah_number() {
        let p = parse_passages("Al-Baqara 2:255–2:257").unwrap();
        assert_eq!(p.len(), 1);
        assert_eq!(p[0].verses, Some((255, 257)));
        assert!(parse_passages("Al-Baqara 2:255–3:2").is_err());
    }

    #[test]
    fn typed_passages_become_days() {
        let whole = parse_passages("Al-Baqara").unwrap();
        assert_eq!(whole.len(), 1);
        assert!(whole[0].verses.is_none() && whole[0].chapter.book().name() == "Al-Baqara");
        let numbered = parse_passages("Al-Baqara 2").unwrap();
        assert_eq!(numbered, whole);
        let range = parse_passages("Al-Baqara 2:255–256").unwrap();
        assert_eq!(range.len(), 1);
        assert_eq!(range[0].verses, Some((255, 256)));
        let mixed = parse_passages("Al-Baqara 2:255–256, Yaseen").unwrap();
        assert_eq!(mixed.len(), 2);
        assert_eq!(mixed[0].verses, Some((255, 256)));
        assert!(mixed[1].verses.is_none());
        let many = parse_passages("Al-Kahf 18 · Yaseen 36:1–5").unwrap();
        assert_eq!(many.len(), 2);
        assert_eq!(many[1].verses, Some((1, 5)));
        assert!(parse_passages("xyzzy").is_err());
        assert!(parse_passages("").is_err());

        // A verse range that names two surahs must not collapse to one surah's verses.
        let cross = parse_passages("Al-Baqara 2:255–3:2");
        assert!(cross.is_err(), "{cross:?}");
        // An abbreviation's period is part of the surah name, not a verse separator.
        let dotted = parse_passages("Baq. 2:255–260").unwrap();
        assert_eq!(dotted.len(), 1);
        assert_eq!(dotted[0].chapter.book().name(), "Al-Baqara");
        assert_eq!(dotted[0].verses, Some((255, 260)));
        // A bare number after a surah carries its name: a verse of the same surah.
        let carried = parse_passages("Al-Baqara 2:255, 260").unwrap();
        assert_eq!(carried.len(), 2);
        assert_eq!(carried[1].chapter, carried[0].chapter);
        assert_eq!(carried[1].verses, Some((260, 260)));
        // Backwards verse ranges are put in order.
        assert_eq!(parse_passages("Al-Baqara 2:260–255").unwrap()[0].verses, Some((255, 260)));
    }

    #[test]
    fn pace_spreads_chapters_without_empty_days() {
        let amma: Vec<Passage> = get("juz-amma").unwrap().days.iter().flatten().copied().collect();
        assert_eq!(amma.len(), 37);
        let one = schedule(&amma, Pace::ChaptersPerDay(1)).unwrap();
        assert_eq!(one.len(), 37);
        assert!(one.iter().all(|d| d.len() == 1));
        let three = schedule(&amma, Pace::ChaptersPerDay(3)).unwrap();
        assert_eq!(three.len(), 13);
        assert_eq!(three.last().unwrap().len(), 1);
        let ten = schedule(&amma, Pace::InDays(10)).unwrap();
        assert_eq!(ten.len(), 10);
        assert_eq!(ten.iter().map(Vec::len).sum::<usize>(), 37);
        // More days than surahs: one surah a day, no empty days.
        let stretched = schedule(&amma, Pace::InDays(80)).unwrap();
        assert_eq!(stretched.len(), 37);
        assert!(stretched.iter().all(|d| !d.is_empty()));
        assert!(pace_label(&one).starts_with("37 days"));
        assert!(pace_label(&one).ends_with("~1 surah a day"));
        assert!(schedule(&[], Pace::InDays(3)).is_err());
        assert!(schedule(&amma, Pace::InDays(0)).is_err());
    }

    #[test]
    fn compact_labels_parse_back() {
        let a = parse_passages("Al-Faatiha, Al-Baqara").unwrap();
        assert_eq!(a.len(), 2);
        assert_eq!(a[0].chapter.book().name(), "Al-Faatiha");
        assert_eq!(a[1].chapter.book().name(), "Al-Baqara");
        let label = label(&a, |b| b.ref_name().to_string());
        assert_eq!(label, "Al-Faatiha · Al-Baqara");
        let again = parse_passages(&label).unwrap();
        assert_eq!(again, a);
        let edit = edit_label(&a, |b| b.ref_name().to_string());
        assert!(edit.contains("Al-Baqara"), "{edit}");
        assert_eq!(parse_passages(&edit).unwrap(), a);
        // Verse ranges keep the surah number and parse back.
        let v = parse_passages("Al-Baqara 2:255–256, Yaseen 36:1–5").unwrap();
        let text = label_of(&v);
        assert_eq!(text, "Al-Baqara 2:255–256 · Yaseen 36:1–5");
        assert_eq!(parse_passages(&text).unwrap(), v);
    }

    fn label_of(p: &[Passage]) -> String {
        label(p, |b| b.ref_name().to_string())
    }

    #[test]
    fn every_surah_name_is_one_whole_chapter() {
        // There are no numbered books: each surah is one chapter, so its name is one passage.
        for b in BookId::all() {
            let p = parse_passages(b.name()).unwrap();
            assert_eq!(p.len(), 1, "{}", b.name());
            assert_eq!(p[0].chapter.book(), b, "{}", b.name());
            assert!(p[0].verses.is_none());
            let only = parse_passages(&format!("{} {}", b.name(), b.0 as u16 + 1)).unwrap();
            assert_eq!(only, p, "{}", b.name());
        }
    }

    #[test]
    fn passage_refs_round_trip() {
        let p = parse_passages("Al-Baqara 2:255–256").unwrap()[0];
        let r = PassageRef::from_passage(p);
        assert_eq!(r.book, "Q002");
        assert_eq!(r.chapter, 1);
        assert_eq!(r.verses, Some((255, 256)));
        assert_eq!(r.to_passage(), Some(p));
        assert!(is_custom_id(&new_custom_id()));
        assert!(!is_custom_id("quran-30"));
        assert!(!is_custom_id("custom-"));
    }
}
