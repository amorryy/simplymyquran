//! Parsing human-typed references: "jn 3:16", "Rom 8", "1co13:4-7", "ii kings 2", "song 2",
//! "revalation 21" (typo-tolerant), "jude 3" (single-chapter books take a verse).

use crate::books::{BOOKS, BookId, ChapterIdx, VerseRef};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Reference {
    pub book: BookId,
    pub chapter: u8,
    pub verse: Option<u16>,
    pub verse_end: Option<u16>,
}

impl Reference {
    pub fn chapter_idx(&self) -> ChapterIdx {
        ChapterIdx::new(self.book, self.chapter).unwrap_or(self.book.first_chapter())
    }

    pub fn verse_ref(&self) -> VerseRef {
        VerseRef::new(self.book, self.chapter, self.verse.unwrap_or(1))
    }

    pub fn display(&self) -> String {
        let mut s = format!("{} {}", self.book.ref_name(), self.book.0 as u16 + 1);
        if let Some(v) = self.verse {
            s.push_str(&format!(":{v}"));
            if let Some(e) = self.verse_end.filter(|&e| e > v) {
                s.push_str(&format!("–{e}"));
            }
        }
        s
    }
}

/// Formats a contiguous verse range: "John 3:16", "John 3:16–18".
pub fn format_range(from: VerseRef, to: VerseRef) -> String {
    if from == to || from.book != to.book || from.chapter != to.chapter {
        if from.book == to.book && from.chapter != to.chapter {
            return format!(
                "{} {}:{}–{}:{}",
                from.book.name(),
                from.chapter,
                from.verse,
                to.chapter,
                to.verse
            );
        }
        return from.to_string();
    }
    format!("{} {}:{}–{}", from.book.ref_name(), from.book.0 as u16 + 1, from.verse, to.verse)
}

/// The best single interpretation of `input`, if any.
pub fn parse(input: &str) -> Option<Reference> {
    suggest(input, 1).into_iter().next()
}

/// The book `input` names, when no chapter or verse is typed ("John", "1 John", "1co").
pub fn parse_book(input: &str) -> Option<BookId> {
    let parts = split(input)?;
    if !parts.nums.is_empty() {
        return None;
    }
    book_candidates(&parts.book_key, parts.ordinal).into_iter().next().map(|(b, _)| b)
}

/// Ranked interpretations of `input` (book candidates combined with the typed numbers).
pub fn suggest(input: &str, limit: usize) -> Vec<Reference> {
    // Numbers alone name a surah by its number: "2:255", "2:255-257", "36".
    let t = input.trim();
    if !t.is_empty() && t.chars().all(|c| c.is_ascii_digit() || ":.-–— ".contains(c)) {
        let nums: Vec<u32> = t.split(|c: char| !c.is_ascii_digit()).filter_map(|n| n.parse().ok()).collect();
        return match nums.first() {
            Some(&n @ 1..=114) if limit > 0 => in_book(BookId(n as u8 - 1), &nums).into_iter().collect(),
            _ => Vec::new(),
        };
    }
    let Some(parts) = split(input) else { return Vec::new() };
    let mut out = Vec::new();
    for (book, _score) in book_candidates(&parts.book_key, parts.ordinal) {
        if let Some(r) = in_book(book, &parts.nums) {
            out.push(r);
            if out.len() >= limit {
                break;
            }
        }
    }
    out
}

/// The typed chapter and verses (`nums`) read in `book`, if it has that chapter.
fn in_book(book: BookId, nums: &[u32]) -> Option<Reference> {
    match (nums.first(), nums.get(1), nums.get(2)) {
        (None, _, _) => Some(Reference { book, chapter: 1, verse: None, verse_end: None }),
        // The surah's own number, as references write it: "Al-Baqara 2:255", "Al-Baqara 2".
        (Some(&c), v, e) if c == book.0 as u32 + 1 => Some(Reference {
            book,
            chapter: 1,
            verse: v.and_then(|&v| u16::try_from(v).ok()).filter(|&v| v > 0),
            verse_end: e.and_then(|&e| u16::try_from(e).ok()),
        }),
        // Single-chapter books: "jude 3" means verse 3.
        (Some(&n), None, _) if book.chapters() == 1 && n > 1 && n <= u16::MAX as u32 => {
            Some(Reference { book, chapter: 1, verse: Some(n as u16), verse_end: None })
        }
        (Some(&c), v, e) if c >= 1 && c <= book.chapters() as u32 => Some(Reference {
            book,
            chapter: c as u8,
            verse: v.and_then(|&v| u16::try_from(v).ok()).filter(|&v| v > 0),
            verse_end: e.and_then(|&e| u16::try_from(e).ok()),
        }),
        _ => None,
    }
}

/// What `input` means read in `book` rather than the book it names: "jo 3" in Job is Job 3. For a
/// type-ahead book filter whose highlight has moved off the best match. `None` when no chapter is
/// typed after the name or `book` has no such chapter.
pub fn parse_in(input: &str, book: BookId) -> Option<Reference> {
    let parts = split(input)?;
    if parts.nums.is_empty() {
        return None;
    }
    in_book(book, &parts.nums)
}

/// The books a type-ahead book filter offers for what's typed, best first: every book in order
/// when nothing is, the books named with an ordinal for a bare "1"–"3", and otherwise the book
/// candidates of a typed reference ("jn", "1co", "song", "revalation"), so the filter and the
/// jump palette read names the same way. Chapter and verse numbers after the name are ignored.
pub fn filter_books(input: &str) -> Vec<BookId> {
    let s = input.trim();
    if s.is_empty() {
        return BookId::all().collect();
    }
    match split(s) {
        Some(parts) => book_candidates(&parts.book_key, parts.ordinal).into_iter().map(|(b, _)| b).collect(),
        None => match s.parse::<u8>() {
            Ok(n @ 1..=3) => BookId::all().filter(|b| b.name().starts_with(char::from(b'0' + n))).collect(),
            _ => Vec::new(),
        },
    }
}

struct Parts {
    ordinal: Option<u8>,
    book_key: String,
    nums: Vec<u32>,
}

fn split(input: &str) -> Option<Parts> {
    let s = input.trim().to_lowercase();
    let mut rest = s.as_str();
    let mut ordinal = None;
    // Leading ordinal: "1", "1st", "first", "i", "ii", "iii".
    for (prefix, n) in [
        ("first ", 1),
        ("second ", 2),
        ("third ", 3),
        ("1st", 1),
        ("2nd", 2),
        ("3rd", 3),
        ("iii ", 3),
        ("ii ", 2),
        ("i ", 1),
        ("1", 1),
        ("2", 2),
        ("3", 3),
    ] {
        if let Some(r) = rest.strip_prefix(prefix) {
            // "1" alone or "1 3" is not an ordinal; "1co", "1 cor" are.
            if r.trim_start().starts_with(|c: char| c.is_alphabetic()) {
                ordinal = Some(n);
                rest = r.trim_start();
                break;
            }
        }
    }
    let letters_end = rest.find(|c: char| c.is_ascii_digit()).unwrap_or(rest.len());
    let book_key: String = rest[..letters_end].chars().filter(|c| c.is_alphanumeric()).collect();
    if book_key.is_empty() {
        return None;
    }
    let nums: Vec<u32> = rest[letters_end..]
        .split(|c: char| !c.is_ascii_digit())
        .filter(|p| !p.is_empty())
        .filter_map(|p| p.parse().ok())
        .take(3)
        .collect();
    Some(Parts { ordinal, book_key, nums })
}

fn normalized_name(b: &crate::books::BookInfo) -> String {
    b.name.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect()
}

/// Book candidates for a typed key, best first.
/// `s` with each doubled vowel written once ("naas" → "nas").
fn single_vowels(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        if "aeiou".contains(c) && out.ends_with(c) {
            continue;
        }
        out.push(c);
    }
    out
}

pub fn book_candidates(key: &str, ordinal: Option<u8>) -> Vec<(BookId, i32)> {
    let full_key = match ordinal {
        Some(n) => format!("{n}{key}"),
        None => key.to_string(),
    };
    let mut scored: Vec<(BookId, i32)> = Vec::new();
    for (i, info) in BOOKS.iter().enumerate() {
        let book = BookId(i as u8);
        let book_ordinal = info.name.chars().next().and_then(|c| c.to_digit(10)).map(|d| d as u8);
        if ordinal.is_some() && ordinal != book_ordinal {
            continue;
        }
        let name = normalized_name(info);
        // Name without its ordinal digit, compared against the typed letters.
        let bare = name.trim_start_matches(|c: char| c.is_ascii_digit());
        let popularity = info.chapters.min(40) as i32 / 4 + if book.0 >= 39 { 3 } else { 0 };
        let mut best = i32::MIN;
        // Surah names are spelt with long vowels doubled ("naas", "faatiha"); "nas" and "fatiha"
        // name them as well.
        let short = single_vowels(&full_key);
        if info.aliases.contains(&full_key.as_str())
            || name == full_key
            || info.aliases.iter().any(|a| single_vowels(a) == short)
        {
            best = 1000;
        } else if bare.starts_with(key) {
            best = 900 - (bare.len() as i32 - key.len() as i32) + popularity;
        } else if info
            .aliases
            .iter()
            .any(|a| {
                let a = a.trim_start_matches(|c: char| c.is_ascii_digit());
                a.starts_with(key) || single_vowels(a).starts_with(&single_vowels(key))
            })
        {
            best = 800 + popularity;
        } else if key.len() >= 2 && is_subsequence(key, bare) && bare.starts_with(&key[..1]) {
            best = 600 - (bare.len() as i32 - key.len() as i32) + popularity;
        } else if key.len() >= 4 {
            let d = damerau_levenshtein(key, bare)
                .min(damerau_levenshtein(key, &bare[..bare.len().min(key.len())]));
            if d <= 2 {
                best = 500 - 60 * d as i32 + popularity;
            }
        }
        if best > i32::MIN {
            scored.push((book, best));
        }
    }
    scored.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    scored
}

fn is_subsequence(needle: &str, hay: &str) -> bool {
    let mut it = hay.chars();
    needle.chars().all(|c| it.any(|h| h == c))
}

fn damerau_levenshtein(a: &str, b: &str) -> usize {
    let a: Vec<char> = a.chars().collect();
    let b: Vec<char> = b.chars().collect();
    let (n, m) = (a.len(), b.len());
    let mut d = vec![vec![0usize; m + 1]; n + 1];
    for (i, row) in d.iter_mut().enumerate() {
        row[0] = i;
    }
    for (j, cell) in d[0].iter_mut().enumerate() {
        *cell = j;
    }
    for i in 1..=n {
        for j in 1..=m {
            let cost = usize::from(a[i - 1] != b[j - 1]);
            d[i][j] = (d[i - 1][j] + 1).min(d[i][j - 1] + 1).min(d[i - 1][j - 1] + cost);
            if i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1] {
                d[i][j] = d[i][j].min(d[i - 2][j - 2] + 1);
            }
        }
    }
    d[n][m]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn p(s: &str) -> String {
        parse(s).map(|r| r.display()).unwrap_or_else(|| "-".into())
    }

    #[test]
    fn numbers_alone_name_a_surah() {
        let d = |s: &str| parse(s).map(|r| r.display());
        assert_eq!(d("2:255").as_deref(), Some("Al-Baqara 2:255"));
        assert_eq!(d("36").as_deref(), Some("Yaseen 36"));
        assert_eq!(d("115:1"), None);
    }

    #[test]
    fn single_vowel_spellings() {
        assert_eq!(parse("nas 3").map(|r| r.display()).as_deref(), Some("An-Naas 114:3"));
        assert_eq!(parse("ikhlas 112:1").map(|r| r.display()).as_deref(), Some("Al-Ikhlaas 112:1"));
        assert_eq!(parse("fatiha 2").map(|r| r.display()).as_deref(), Some("Al-Faatiha 1:2"));
    }

    #[test]
    fn common_forms() {
        assert_eq!(p("al-baqara 2:255"), "Al-Baqara 2:255");
        assert_eq!(p("baqara 2:255"), "Al-Baqara 2:255");
        assert_eq!(p("Baqara 2.255"), "Al-Baqara 2:255");
        assert_eq!(p("baqara2:255"), "Al-Baqara 2:255");
        assert_eq!(p("baqara 2"), "Al-Baqara 2");
        assert_eq!(p("baqara"), "Al-Baqara 2");
        assert_eq!(p("2"), "Al-Baqara 2");
        assert_eq!(p("fatiha"), "Al-Faatiha 1");
        assert_eq!(p("fatiha 1:7"), "Al-Faatiha 1:7");
        assert_eq!(p("kahf 18:10-12"), "Al-Kahf 18:10–12");
        assert_eq!(p("yaseen 36:1-5"), "Yaseen 36:1–5");
        assert_eq!(p("yusuf 12"), "Yusuf 12");
        assert_eq!(p("ikhlaas"), "Al-Ikhlaas 112");
        assert_eq!(p("naas"), "An-Naas 114");
        assert_eq!(p("an-naas 114:6"), "An-Naas 114:6");
        // A lone number after a single-chapter surah's name is a verse: "ikhlaas 3".
        assert_eq!(p("ikhlaas 3"), "Al-Ikhlaas 112:3");
        assert_eq!(p("mulk 67:1"), "Al-Mulk 67:1");
        assert_eq!(p("rahmaan 55"), "Ar-Rahmaan 55");
        assert_eq!(p("aaliimraan 3:92"), "Aal-i-Imraan 3:92");
    }

    #[test]
    fn fuzzy_forms() {
        assert_eq!(p("albaqra 2"), "Al-Baqara 2");
        assert_eq!(p("fatihah 1"), "Al-Faatiha 1");
        assert_eq!(p("alikhlas 112"), "Al-Ikhlaas 112");
        assert_eq!(p("alkahaf 18"), "Al-Kahf 18");
        assert_eq!(p("yaseen"), "Yaseen 36");
    }

    #[test]
    fn invalid_and_ambiguous() {
        assert_eq!(p(""), "-");
        assert_eq!(p("3:16"), "Aal-i-Imraan 3:16");
        assert_eq!(p("xyzzy"), "-");
        // Al-Baqara is surah 2: another typed number is a verse of that one-chapter book.
        assert_eq!(p("baqara 3"), "Al-Baqara 2:3");
        // "al" starts many surah names; every candidate is a real surah.
        let s = suggest("al", 5);
        assert!(s.len() >= 3);
        assert!(s.iter().all(|r| r.chapter == 1));
    }

    #[test]
    fn book_filter() {
        let f = |s: &str| filter_books(s).iter().map(|b| b.name()).collect::<Vec<_>>();
        assert_eq!(filter_books("").len(), 114);
        assert_eq!(filter_books("   ")[0], BookId::GENESIS);
        assert_eq!(f("baqara")[0], "Al-Baqara");
        assert!(f("naas").contains(&"An-Naas"));
        assert_eq!(f("an-nas")[0], "An-Naas");
        assert_eq!(f("fatiha")[0], "Al-Faatiha");
        assert_eq!(f("Baqara 2")[0], "Al-Baqara");
        assert!(f("xyzzy").is_empty());
        // No surah name starts with a digit.
        assert!(f("1").is_empty());
        assert!(f("7").is_empty());
    }

    #[test]
    fn typed_chapter_in_another_book() {
        let baqara = BookId::all().find(|b| b.name() == "Al-Baqara").unwrap();
        let naas = BookId::all().find(|b| b.name() == "An-Naas").unwrap();
        let p = |s: &str, b| parse_in(s, b).map(|r| r.display());
        // The typed numbers are read in the surah the highlight moved to.
        assert_eq!(p("ba 2:255", baqara).as_deref(), Some("Al-Baqara 2:255"));
        assert_eq!(p("ba 2:4-6", baqara).as_deref(), Some("Al-Baqara 2:4–6"));
        // The book it names reads the same as `parse`.
        assert_eq!(parse_in("baqara 2:5", parse("baqara 2:5").unwrap().book), parse("baqara 2:5"));
        // Single-chapter books take a verse, as `parse` reads them.
        assert_eq!(p("ba 3", naas).as_deref(), Some("An-Naas 114:3"));
        // No number typed.
        assert_eq!(p("ba", baqara), None);
        // Chapter 1 is the whole surah; chapter 0 does not exist.
        assert_eq!(p("ba 1", naas).as_deref(), Some("An-Naas 114"));
        assert_eq!(p("ba 0", naas), None);
    }

    #[test]
    fn range_formatting() {
        let a = VerseRef::new(BookId(1), 1, 255);
        assert_eq!(format_range(a, a), "Al-Baqara 2:255");
        assert_eq!(format_range(a, VerseRef::new(BookId(1), 1, 257)), "Al-Baqara 2:255–257");
        // Across surahs there is no range: it falls back to the first verse.
        assert_eq!(format_range(a, VerseRef::new(BookId(2), 1, 2)), "Al-Baqara 2:255");
    }
}
