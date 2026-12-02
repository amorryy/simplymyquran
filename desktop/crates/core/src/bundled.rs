//! Public-domain translations compiled into the binary (see `LICENSES/` for provenance).
//!
//! Only the compressed `.bbl` bytes are embedded; a translation is decoded the first time it is
//! used (≈10 ms), so startup only pays for the one being read. Without the `bundled` feature (the
//! web build, which fetches the same files) only the facts about them are here.

#[cfg(feature = "bundled")]
use anyhow::Result;

#[cfg(feature = "bundled")]
use crate::format;
#[cfg(feature = "bundled")]
use crate::model::{Translation, TranslationMeta};

/// The bundled translations, in the order they are offered to the reader.
pub const IDS: &[&str] = &["sahih", "pickthall", "yusufali", "shakir", "hilali", "itani", "arberry", "wahiduddin", "ahmedali", "ahmedraza", "daryabadi", "maududi", "mubarakpuri", "qarai", "qaribullah", "sarwar", "ar", "translit"];

#[cfg(feature = "bundled")]
macro_rules! bbl {
    ($id:literal) => {
        (
            $id,
            include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"), "/../../data/translations/", $id, ".bbl"))
                as &[u8],
        )
    };
}

/// `(id, compressed bytes)`, in the order of [`IDS`].
#[cfg(feature = "bundled")]
pub static BUNDLED: &[(&str, &[u8])] =
    &[bbl!("sahih"), bbl!("pickthall"), bbl!("yusufali"), bbl!("shakir"), bbl!("hilali"), bbl!("itani"), bbl!("arberry"), bbl!("wahiduddin"), bbl!("ahmedali"), bbl!("ahmedraza"), bbl!("daryabadi"), bbl!("maududi"), bbl!("mubarakpuri"), bbl!("qarai"), bbl!("qaribullah"), bbl!("sarwar"), bbl!("ar"), bbl!("translit")];

pub const DEFAULT_ID: &str = "sahih";

/// The year of the edition a bundled text follows, shown beside its abbreviation. Not yet known
/// for the Quran texts.
pub fn year(_id: &str) -> Option<u16> {
    None
}

/// A line about each bundled text for the translation library.
pub fn description(id: &str) -> Option<&'static str> {
    Some(match id {
        "ar" => "The Arabic text · Uthmani script",
        "translit" => "The Arabic in Latin letters",
        _ => "English translation",
    })
}

#[cfg(feature = "bundled")]
pub fn bytes(id: &str) -> Option<&'static [u8]> {
    BUNDLED.iter().find(|(i, _)| *i == id).map(|(_, b)| *b)
}

#[cfg(feature = "bundled")]
pub fn load(id: &str) -> Result<Translation> {
    let b = bytes(id).ok_or_else(|| anyhow::anyhow!("no bundled translation {id:?}"))?;
    format::decode(b)
}

#[cfg(feature = "bundled")]
pub fn metas() -> Vec<TranslationMeta> {
    BUNDLED.iter().filter_map(|(_, b)| format::read_meta(b).ok()).collect()
}
