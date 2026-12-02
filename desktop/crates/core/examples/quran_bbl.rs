//! Converts data/quran.json into one `.bbl` per text in data/translations: the 16 English
//! translations, the Arabic and the transliteration.
//!
//! `cargo run -p bible-core --example quran_bbl -- ../data/quran.json data/translations`

use bible_core::books::{BOOK_COUNT, BookId};
use bible_core::model::{BookTitle, Origin, TranslationBuilder};
use bible_core::{TranslationMeta, format};

/// (id, abbreviation, name, language) in the order the reader offers them.
const TEXTS: &[(&str, &str, &str, &str)] = &[
    ("sahih", "SAH", "Saheeh International", "en"),
    ("pickthall", "PIC", "Pickthall", "en"),
    ("yusufali", "YUS", "Yusuf Ali", "en"),
    ("shakir", "SHA", "Shakir", "en"),
    ("hilali", "HLK", "Hilali & Khan", "en"),
    ("itani", "CLR", "Clear Quran (Itani)", "en"),
    ("arberry", "ARB", "Arberry", "en"),
    ("wahiduddin", "WDK", "Wahiduddin Khan", "en"),
    ("ahmedali", "AAL", "Ahmed Ali", "en"),
    ("ahmedraza", "ARK", "Ahmed Raza Khan", "en"),
    ("daryabadi", "DAR", "Daryabadi", "en"),
    ("maududi", "MAU", "Maududi", "en"),
    ("mubarakpuri", "MUB", "Mubarakpuri", "en"),
    ("qarai", "QAR", "Qarai", "en"),
    ("qaribullah", "QRB", "Qaribullah & Darwish", "en"),
    ("sarwar", "SAR", "Sarwar", "en"),
    ("ar", "AR", "Arabic (Uthmani)", "ar"),
    ("translit", "TRL", "Transliteration", "en-Latn"),
];

fn main() -> anyhow::Result<()> {
    let mut args = std::env::args().skip(1);
    let input = args.next().unwrap_or_else(|| "../data/quran.json".into());
    let out = args.next().unwrap_or_else(|| "data/translations".into());
    let quran: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(&input)?)?;
    let surahs = quran["surahs"].as_array().expect("surahs");
    assert_eq!(surahs.len(), BOOK_COUNT);

    for &(id, abbrev, name, language) in TEXTS {
        let mut meta = TranslationMeta {
            id: id.into(),
            abbrev: abbrev.into(),
            name: name.into(),
            language: language.into(),
            // TODO(licence): the translations come through api.alquran.cloud and are not yet checked.
            license: "Licence not yet verified".into(),
            copyright: String::new(),
            source: "api.alquran.cloud".into(),
            origin: Origin::Bundled,
            ..Default::default()
        };
        meta.books = surahs
            .iter()
            .map(|s| BookTitle { short: s["name"].as_str().unwrap_or_default().into(), long: String::new() })
            .collect();
        let mut b = TranslationBuilder::new(meta);
        for (i, s) in surahs.iter().enumerate() {
            b.begin_book(BookId(i as u8));
            b.begin_chapter(1);
            for v in s["verses"].as_array().expect("verses") {
                let n = v["n"].as_u64().expect("n") as u32;
                let text = v[id].as_str().unwrap_or_default();
                if text.is_empty() {
                    continue;
                }
                b.begin_verse(n, n);
                b.text(text);
            }
        }
        let t = b.finish();
        let bytes = format::encode(&t, 19)?;
        std::fs::write(format!("{out}/{id}.bbl"), &bytes)?;
        println!("{id}: {} verses, {} KB", t.verse_count(), bytes.len() / 1024);
    }
    Ok(())
}
