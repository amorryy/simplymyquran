//! Formatting verses for the clipboard: text with its reference and translation.

use crate::books::VerseRef;
use crate::highlight::TextSpan;
use crate::model::Translation;
use crate::reference::format_range;

/// The words a text selection covers, its verses' parts joined by spaces.
pub fn span_text(t: &Translation, span: &TextSpan) -> Option<String> {
    let parts: Vec<String> = span
        .refs()
        .into_iter()
        .filter_map(|r| t.find(r).map(|v| v.plain_slice(span.range_of(r))))
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    (!parts.is_empty()).then(|| parts.join(" "))
}

/// A text selection with its reference: `“so loved the world” — John 3:16 (KJV)`.
pub fn format_span(t: &Translation, span: &TextSpan) -> Option<String> {
    let text = span_text(t, span)?;
    Some(format!("“{text}” — {} ({})", format_range(span.first, span.last), t.meta.abbrev))
}

/// One verse: `“text” — John 3:16 (KJV)`. Several: a reference line, then numbered verses.
pub fn format_verses(t: &Translation, refs: &[VerseRef]) -> Option<String> {
    let mut verses: Vec<(VerseRef, String)> =
        refs.iter().filter_map(|r| t.find(*r).map(|v| (v.reference(), v.plain_text()))).collect();
    verses.dedup_by_key(|(r, _)| *r);
    let first = verses.first()?.0;
    let last = verses.last()?.0;
    let abbrev = &t.meta.abbrev;
    if verses.len() == 1 {
        return Some(format!("“{}” — {} ({abbrev})", verses[0].1, first));
    }
    let body: Vec<String> = verses.iter().map(|(r, text)| format!("{} {text}", r.verse)).collect();
    Some(format!("{} ({abbrev})\n{}", format_range(first, last), body.join(" ")))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::books::BookId;
    use crate::model::{TranslationBuilder, TranslationMeta};

    #[test]
    fn single_and_range() {
        let mut b = TranslationBuilder::new(TranslationMeta { abbrev: "SAHIH".into(), ..Default::default() });
        b.begin_book(BookId(1));
        b.begin_chapter(1);
        b.begin_verse(255, 255);
        b.text("alpha beta gamma delta.");
        b.begin_verse(256, 256);
        b.text("epsilon zeta eta.");
        let t = b.finish();
        let va = VerseRef::new(BookId(1), 1, 255);
        let vb = VerseRef::new(BookId(1), 1, 256);
        assert_eq!(format_verses(&t, &[va]).unwrap(), "“alpha beta gamma delta.” — Al-Baqara 2:255 (SAHIH)");
        assert_eq!(
            format_verses(&t, &[va, vb]).unwrap(),
            "Al-Baqara 2:255–256 (SAHIH)\n255 alpha beta gamma delta. 256 epsilon zeta eta."
        );
        assert!(format_verses(&t, &[VerseRef::new(BookId(0), 1, 1)]).is_none());
        let span = TextSpan { first: va, start: 6, last: vb, end: 13 };
        assert_eq!(span_text(&t, &span).unwrap(), "beta gamma delta. epsilon zeta");
        assert_eq!(
            format_span(&t, &span).unwrap(),
            "“beta gamma delta. epsilon zeta” — Al-Baqara 2:255–256 (SAHIH)"
        );
        let one = TextSpan { first: va, start: 6, last: va, end: 16 };
        assert_eq!(format_span(&t, &one).unwrap(), "“beta gamma” — Al-Baqara 2:255 (SAHIH)");
    }

    #[test]
    fn a_line_break_in_the_words_is_a_space() {
        let mut b = TranslationBuilder::new(TranslationMeta { abbrev: "SAHIH".into(), ..Default::default() });
        b.begin_book(BookId(1));
        b.begin_chapter(1);
        b.begin_verse(1, 1);
        b.text("first line;");
        b.mark(crate::model::MarkKind::Poetry, 2);
        b.text("second line.");
        let t = b.finish();
        let v = VerseRef::new(BookId(1), 1, 1);
        let span = TextSpan { first: v, start: 6, last: v, end: 18 };
        assert_eq!(span_text(&t, &span).unwrap(), "line; second");
    }
}
