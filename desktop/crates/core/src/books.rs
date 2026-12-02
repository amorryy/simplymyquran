//! The Quran's 114 surahs, each a one-chapter book of the grid.
//!
//! Every translation — bundled, imported or fetched — is mapped onto this grid of
//! 66 books and 1,189 chapters, which is what makes parallel and compare views line up.

use std::sync::OnceLock;

/// A verse number. 16 bits: the Quran has surahs of up to 286 verses.
pub type VerseNum = u16;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct BookId(pub u8);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Testament {
    Old,
    New,
}

#[derive(Debug)]
pub struct BookInfo {
    /// Paratext/USFM three-letter code (`GEN`, `1CO`, …); also used by API.Bible.
    pub code: &'static str,
    /// OSIS book name (`Gen`, `1Cor`, …).
    pub osis: &'static str,
    /// Display name.
    pub name: &'static str,
    /// Compact display abbreviation.
    pub abbrev: &'static str,
    pub chapters: u8,
    /// Extra lookup aliases (lower-case, already normalized: no dots or spaces).
    pub aliases: &'static [&'static str],
}

macro_rules! book {
    ($code:literal, $osis:literal, $name:literal, $abbrev:literal, $ch:literal, [$($a:literal),*]) => {
        BookInfo { code: $code, osis: $osis, name: $name, abbrev: $abbrev, chapters: $ch, aliases: &[$($a),*] }
    };
}

pub static BOOKS: [BookInfo; 114] = [
    book!("Q001", "Q1", "Al-Faatiha", "Al-Faatiha", 1, ["1", "alfaatiha", "faatiha", "alfatiha", "fatiha", "fatihah"]),
    book!("Q002", "Q2", "Al-Baqara", "Al-Baqara", 1, ["2", "albaqara", "baqara"]),
    book!("Q003", "Q3", "Aal-i-Imraan", "Aal-i-Imraan", 1, ["3", "aaliimraan", "iimraan"]),
    book!("Q004", "Q4", "An-Nisaa", "An-Nisaa", 1, ["4", "annisaa", "nisaa"]),
    book!("Q005", "Q5", "Al-Maaida", "Al-Maaida", 1, ["5", "almaaida", "maaida"]),
    book!("Q006", "Q6", "Al-An'aam", "Al-An'aam", 1, ["6", "alanaam", "anaam"]),
    book!("Q007", "Q7", "Al-A'raaf", "Al-A'raaf", 1, ["7", "alaraaf", "araaf"]),
    book!("Q008", "Q8", "Al-Anfaal", "Al-Anfaal", 1, ["8", "alanfaal", "anfaal"]),
    book!("Q009", "Q9", "At-Tawba", "At-Tawba", 1, ["9", "attawba", "tawba"]),
    book!("Q010", "Q10", "Yunus", "Yunus", 1, ["10", "yunus"]),
    book!("Q011", "Q11", "Hud", "Hud", 1, ["11", "hud"]),
    book!("Q012", "Q12", "Yusuf", "Yusuf", 1, ["12", "yusuf"]),
    book!("Q013", "Q13", "Ar-Ra'd", "Ar-Ra'd", 1, ["13", "arrad", "rad"]),
    book!("Q014", "Q14", "Ibrahim", "Ibrahim", 1, ["14", "ibrahim"]),
    book!("Q015", "Q15", "Al-Hijr", "Al-Hijr", 1, ["15", "alhijr", "hijr"]),
    book!("Q016", "Q16", "An-Nahl", "An-Nahl", 1, ["16", "annahl", "nahl"]),
    book!("Q017", "Q17", "Al-Israa", "Al-Israa", 1, ["17", "alisraa", "israa"]),
    book!("Q018", "Q18", "Al-Kahf", "Al-Kahf", 1, ["18", "alkahf", "kahf"]),
    book!("Q019", "Q19", "Maryam", "Maryam", 1, ["19", "maryam"]),
    book!("Q020", "Q20", "Taa-Haa", "Taa-Haa", 1, ["20", "taahaa"]),
    book!("Q021", "Q21", "Al-Anbiyaa", "Al-Anbiyaa", 1, ["21", "alanbiyaa", "anbiyaa"]),
    book!("Q022", "Q22", "Al-Hajj", "Al-Hajj", 1, ["22", "alhajj", "hajj"]),
    book!("Q023", "Q23", "Al-Muminoon", "Al-Muminoon", 1, ["23", "almuminoon", "muminoon"]),
    book!("Q024", "Q24", "An-Noor", "An-Noor", 1, ["24", "annoor", "noor"]),
    book!("Q025", "Q25", "Al-Furqaan", "Al-Furqaan", 1, ["25", "alfurqaan", "furqaan"]),
    book!("Q026", "Q26", "Ash-Shu'araa", "Ash-Shu'araa", 1, ["26", "ashshuaraa", "hshuaraa"]),
    book!("Q027", "Q27", "An-Naml", "An-Naml", 1, ["27", "annaml", "naml"]),
    book!("Q028", "Q28", "Al-Qasas", "Al-Qasas", 1, ["28", "alqasas", "qasas"]),
    book!("Q029", "Q29", "Al-Ankaboot", "Al-Ankaboot", 1, ["29", "alankaboot", "ankaboot"]),
    book!("Q030", "Q30", "Ar-Room", "Ar-Room", 1, ["30", "arroom", "room"]),
    book!("Q031", "Q31", "Luqman", "Luqman", 1, ["31", "luqman"]),
    book!("Q032", "Q32", "As-Sajda", "As-Sajda", 1, ["32", "assajda", "sajda"]),
    book!("Q033", "Q33", "Al-Ahzaab", "Al-Ahzaab", 1, ["33", "ahzaab", "alahzaab"]),
    book!("Q034", "Q34", "Saba", "Saba", 1, ["34", "saba"]),
    book!("Q035", "Q35", "Faatir", "Faatir", 1, ["35", "faatir"]),
    book!("Q036", "Q36", "Yaseen", "Yaseen", 1, ["36", "yaseen"]),
    book!("Q037", "Q37", "As-Saaffaat", "As-Saaffaat", 1, ["37", "assaaffaat", "saaffaat"]),
    book!("Q038", "Q38", "Saad", "Saad", 1, ["38", "saad"]),
    book!("Q039", "Q39", "Az-Zumar", "Az-Zumar", 1, ["39", "azzumar", "zumar"]),
    book!("Q040", "Q40", "Ghafir", "Ghafir", 1, ["40", "ghafir"]),
    book!("Q041", "Q41", "Fussilat", "Fussilat", 1, ["41", "fussilat"]),
    book!("Q042", "Q42", "Ash-Shura", "Ash-Shura", 1, ["42", "ashshura", "hshura"]),
    book!("Q043", "Q43", "Az-Zukhruf", "Az-Zukhruf", 1, ["43", "azzukhruf", "zukhruf"]),
    book!("Q044", "Q44", "Ad-Dukhaan", "Ad-Dukhaan", 1, ["44", "addukhaan", "dukhaan"]),
    book!("Q045", "Q45", "Al-Jaathiya", "Al-Jaathiya", 1, ["45", "aljaathiya", "jaathiya"]),
    book!("Q046", "Q46", "Al-Ahqaf", "Al-Ahqaf", 1, ["46", "ahqaf", "alahqaf"]),
    book!("Q047", "Q47", "Muhammad", "Muhammad", 1, ["47", "muhammad"]),
    book!("Q048", "Q48", "Al-Fath", "Al-Fath", 1, ["48", "alfath", "fath"]),
    book!("Q049", "Q49", "Al-Hujuraat", "Al-Hujuraat", 1, ["49", "alhujuraat", "hujuraat"]),
    book!("Q050", "Q50", "Qaaf", "Qaaf", 1, ["50", "qaaf"]),
    book!("Q051", "Q51", "Adh-Dhaariyat", "Adh-Dhaariyat", 1, ["51", "adhdhaariyat", "hdhaariyat"]),
    book!("Q052", "Q52", "At-Tur", "At-Tur", 1, ["52", "attur", "tur"]),
    book!("Q053", "Q53", "An-Najm", "An-Najm", 1, ["53", "annajm", "najm"]),
    book!("Q054", "Q54", "Al-Qamar", "Al-Qamar", 1, ["54", "alqamar", "qamar"]),
    book!("Q055", "Q55", "Ar-Rahmaan", "Ar-Rahmaan", 1, ["55", "arrahmaan", "rahmaan"]),
    book!("Q056", "Q56", "Al-Waaqia", "Al-Waaqia", 1, ["56", "alwaaqia", "waaqia"]),
    book!("Q057", "Q57", "Al-Hadid", "Al-Hadid", 1, ["57", "alhadid", "hadid"]),
    book!("Q058", "Q58", "Al-Mujaadila", "Al-Mujaadila", 1, ["58", "almujaadila", "mujaadila"]),
    book!("Q059", "Q59", "Al-Hashr", "Al-Hashr", 1, ["59", "alhashr", "hashr"]),
    book!("Q060", "Q60", "Al-Mumtahana", "Al-Mumtahana", 1, ["60", "almumtahana", "mumtahana"]),
    book!("Q061", "Q61", "As-Saff", "As-Saff", 1, ["61", "assaff", "saff"]),
    book!("Q062", "Q62", "Al-Jumu'a", "Al-Jumu'a", 1, ["62", "aljumua", "jumua"]),
    book!("Q063", "Q63", "Al-Munaafiqoon", "Al-Munaafiqoon", 1, ["63", "almunaafiqoon", "munaafiqoon"]),
    book!("Q064", "Q64", "At-Taghaabun", "At-Taghaabun", 1, ["64", "attaghaabun", "taghaabun"]),
    book!("Q065", "Q65", "At-Talaaq", "At-Talaaq", 1, ["65", "attalaaq", "talaaq"]),
    book!("Q066", "Q66", "At-Tahrim", "At-Tahrim", 1, ["66", "attahrim", "tahrim"]),
    book!("Q067", "Q67", "Al-Mulk", "Al-Mulk", 1, ["67", "almulk", "mulk"]),
    book!("Q068", "Q68", "Al-Qalam", "Al-Qalam", 1, ["68", "alqalam", "qalam"]),
    book!("Q069", "Q69", "Al-Haaqqa", "Al-Haaqqa", 1, ["69", "alhaaqqa", "haaqqa"]),
    book!("Q070", "Q70", "Al-Ma'aarij", "Al-Ma'aarij", 1, ["70", "almaaarij", "maaarij"]),
    book!("Q071", "Q71", "Nooh", "Nooh", 1, ["71", "nooh"]),
    book!("Q072", "Q72", "Al-Jinn", "Al-Jinn", 1, ["72", "aljinn", "jinn"]),
    book!("Q073", "Q73", "Al-Muzzammil", "Al-Muzzammil", 1, ["73", "almuzzammil", "muzzammil"]),
    book!("Q074", "Q74", "Al-Muddaththir", "Al-Muddaththir", 1, ["74", "almuddaththir", "muddaththir"]),
    book!("Q075", "Q75", "Al-Qiyaama", "Al-Qiyaama", 1, ["75", "alqiyaama", "qiyaama"]),
    book!("Q076", "Q76", "Al-Insaan", "Al-Insaan", 1, ["76", "alinsaan", "insaan"]),
    book!("Q077", "Q77", "Al-Mursalaat", "Al-Mursalaat", 1, ["77", "almursalaat", "mursalaat"]),
    book!("Q078", "Q78", "An-Naba", "An-Naba", 1, ["78", "annaba", "naba"]),
    book!("Q079", "Q79", "An-Naazi'aat", "An-Naazi'aat", 1, ["79", "annaaziaat", "naaziaat"]),
    book!("Q080", "Q80", "Abasa", "Abasa", 1, ["80", "abasa"]),
    book!("Q081", "Q81", "At-Takwir", "At-Takwir", 1, ["81", "attakwir", "takwir"]),
    book!("Q082", "Q82", "Al-Infitaar", "Al-Infitaar", 1, ["82", "alinfitaar", "infitaar"]),
    book!("Q083", "Q83", "Al-Mutaffifin", "Al-Mutaffifin", 1, ["83", "almutaffifin", "mutaffifin"]),
    book!("Q084", "Q84", "Al-Inshiqaaq", "Al-Inshiqaaq", 1, ["84", "alinshiqaaq", "inshiqaaq"]),
    book!("Q085", "Q85", "Al-Burooj", "Al-Burooj", 1, ["85", "alburooj", "burooj"]),
    book!("Q086", "Q86", "At-Taariq", "At-Taariq", 1, ["86", "attaariq", "taariq"]),
    book!("Q087", "Q87", "Al-A'laa", "Al-A'laa", 1, ["87", "alaa", "alalaa"]),
    book!("Q088", "Q88", "Al-Ghaashiya", "Al-Ghaashiya", 1, ["88", "alghaashiya", "ghaashiya"]),
    book!("Q089", "Q89", "Al-Fajr", "Al-Fajr", 1, ["89", "alfajr", "fajr"]),
    book!("Q090", "Q90", "Al-Balad", "Al-Balad", 1, ["90", "albalad", "balad"]),
    book!("Q091", "Q91", "Ash-Shams", "Ash-Shams", 1, ["91", "ashshams", "hshams"]),
    book!("Q092", "Q92", "Al-Lail", "Al-Lail", 1, ["92", "allail", "lail"]),
    book!("Q093", "Q93", "Ad-Dhuhaa", "Ad-Dhuhaa", 1, ["93", "addhuhaa", "dhuhaa"]),
    book!("Q094", "Q94", "Ash-Sharh", "Ash-Sharh", 1, ["94", "ashsharh", "hsharh"]),
    book!("Q095", "Q95", "At-Tin", "At-Tin", 1, ["95", "attin", "tin"]),
    book!("Q096", "Q96", "Al-Alaq", "Al-Alaq", 1, ["96", "alalaq", "alaq"]),
    book!("Q097", "Q97", "Al-Qadr", "Al-Qadr", 1, ["97", "alqadr", "qadr"]),
    book!("Q098", "Q98", "Al-Bayyina", "Al-Bayyina", 1, ["98", "albayyina", "bayyina"]),
    book!("Q099", "Q99", "Az-Zalzala", "Az-Zalzala", 1, ["99", "azzalzala", "zalzala"]),
    book!("Q100", "Q100", "Al-Aadiyaat", "Al-Aadiyaat", 1, ["100", "aadiyaat", "alaadiyaat"]),
    book!("Q101", "Q101", "Al-Qaari'a", "Al-Qaari'a", 1, ["101", "alqaaria", "qaaria"]),
    book!("Q102", "Q102", "At-Takaathur", "At-Takaathur", 1, ["102", "attakaathur", "takaathur"]),
    book!("Q103", "Q103", "Al-Asr", "Al-Asr", 1, ["103", "alasr", "asr"]),
    book!("Q104", "Q104", "Al-Humaza", "Al-Humaza", 1, ["104", "alhumaza", "humaza"]),
    book!("Q105", "Q105", "Al-Fil", "Al-Fil", 1, ["105", "alfil", "fil"]),
    book!("Q106", "Q106", "Quraish", "Quraish", 1, ["106", "quraish"]),
    book!("Q107", "Q107", "Al-Maa'un", "Al-Maa'un", 1, ["107", "almaaun", "maaun"]),
    book!("Q108", "Q108", "Al-Kawthar", "Al-Kawthar", 1, ["108", "alkawthar", "kawthar"]),
    book!("Q109", "Q109", "Al-Kaafiroon", "Al-Kaafiroon", 1, ["109", "alkaafiroon", "kaafiroon"]),
    book!("Q110", "Q110", "An-Nasr", "An-Nasr", 1, ["110", "annasr", "nasr"]),
    book!("Q111", "Q111", "Al-Masad", "Al-Masad", 1, ["111", "almasad", "masad"]),
    book!("Q112", "Q112", "Al-Ikhlaas", "Al-Ikhlaas", 1, ["112", "alikhlaas", "ikhlaas"]),
    book!("Q113", "Q113", "Al-Falaq", "Al-Falaq", 1, ["113", "alfalaq", "falaq"]),
    book!("Q114", "Q114", "An-Naas", "An-Naas", 1, ["114", "annaas", "naas"]),
];

pub const BOOK_COUNT: usize = 114;

/// Each surah's Arabic name.
pub static ARABIC_NAMES: [&str; BOOK_COUNT] = [
    "ٱلْفَاتِحَةِ",
    "البَقَرَةِ",
    "آلِ عِمۡرَانَ",
    "النِّسَاءِ",
    "المَائـِدَةِ",
    "الأَنۡعَامِ",
    "الأَعۡرَافِ",
    "الأَنفَالِ",
    "التَّوۡبَةِ",
    "يُونُسَ",
    "هُودٍ",
    "يُوسُفَ",
    "الرَّعۡدِ",
    "إِبۡرَاهِيمَ",
    "الحِجۡرِ",
    "النَّحۡلِ",
    "الإِسۡرَاءِ",
    "الكَهۡفِ",
    "مَرۡيَمَ",
    "طه",
    "الأَنبِيَاءِ",
    "الحَجِّ",
    "المُؤۡمِنُونَ",
    "النُّورِ",
    "الفُرۡقَانِ",
    "الشُّعَرَاءِ",
    "النَّمۡلِ",
    "القَصَصِ",
    "العَنكَبُوتِ",
    "الرُّومِ",
    "لُقۡمَانَ",
    "السَّجۡدَةِ",
    "الأَحۡزَابِ",
    "سَبَإٍ",
    "فَاطِرٍ",
    "يسٓ",
    "الصَّافَّاتِ",
    "صٓ",
    "الزُّمَرِ",
    "غَافِرٍ",
    "فُصِّلَتۡ",
    "الشُّورَىٰ",
    "الزُّخۡرُفِ",
    "الدُّخَانِ",
    "الجَاثِيَةِ",
    "الأَحۡقَافِ",
    "مُحَمَّدٍ",
    "الفَتۡحِ",
    "الحُجُرَاتِ",
    "قٓ",
    "الذَّارِيَاتِ",
    "الطُّورِ",
    "النَّجۡمِ",
    "القَمَرِ",
    "الرَّحۡمَٰن",
    "الوَاقِعَةِ",
    "الحَدِيدِ",
    "المُجَادلَةِ",
    "الحَشۡرِ",
    "المُمۡتَحنَةِ",
    "الصَّفِّ",
    "الجُمُعَةِ",
    "المُنَافِقُونَ",
    "التَّغَابُنِ",
    "الطَّلَاقِ",
    "التَّحۡرِيمِ",
    "المُلۡكِ",
    "القَلَمِ",
    "الحَاقَّةِ",
    "المَعَارِجِ",
    "نُوحٍ",
    "الجِنِّ",
    "المُزَّمِّلِ",
    "المُدَّثِّرِ",
    "القِيَامَةِ",
    "الإِنسَانِ",
    "المُرۡسَلَاتِ",
    "النَّبَإِ",
    "النَّازِعَاتِ",
    "عَبَسَ",
    "التَّكۡوِيرِ",
    "الانفِطَارِ",
    "المُطَفِّفِينَ",
    "الانشِقَاقِ",
    "البُرُوجِ",
    "الطَّارِقِ",
    "الأَعۡلَىٰ",
    "الغَاشِيَةِ",
    "الفَجۡرِ",
    "البَلَدِ",
    "الشَّمۡسِ",
    "اللَّيۡلِ",
    "الضُّحَىٰ",
    "الشَّرۡحِ",
    "التِّينِ",
    "العَلَقِ",
    "القَدۡرِ",
    "البَيِّنَةِ",
    "الزَّلۡزَلَةِ",
    "العَادِيَاتِ",
    "القَارِعَةِ",
    "التَّكَاثُرِ",
    "العَصۡرِ",
    "الهُمَزَةِ",
    "الفِيلِ",
    "قُرَيۡشٍ",
    "المَاعُونِ",
    "الكَوۡثَرِ",
    "الكَافِرُونَ",
    "النَّصۡرِ",
    "المَسَدِ",
    "الإِخۡلَاصِ",
    "الفَلَقِ",
    "النَّاسِ",
];

/// Each surah's name in English.
pub static MEANINGS: [&str; BOOK_COUNT] = [
    "The Opening",
    "The Cow",
    "The Family of Imraan",
    "The Women",
    "The Table",
    "The Cattle",
    "The Heights",
    "The Spoils of War",
    "The Repentance",
    "Jonas",
    "Hud",
    "Joseph",
    "The Thunder",
    "Abraham",
    "The Rock",
    "The Bee",
    "The Night Journey",
    "The Cave",
    "Mary",
    "Taa-Haa",
    "The Prophets",
    "The Pilgrimage",
    "The Believers",
    "The Light",
    "The Criterion",
    "The Poets",
    "The Ant",
    "The Stories",
    "The Spider",
    "The Romans",
    "Luqman",
    "The Prostration",
    "The Clans",
    "Sheba",
    "The Originator",
    "Yaseen",
    "Those drawn up in Ranks",
    "The letter Saad",
    "The Groups",
    "The Forgiver",
    "Explained in detail",
    "Consultation",
    "Ornaments of gold",
    "The Smoke",
    "Crouching",
    "The Dunes",
    "Muhammad",
    "The Victory",
    "The Inner Apartments",
    "The letter Qaaf",
    "The Winnowing Winds",
    "The Mount",
    "The Star",
    "The Moon",
    "The Beneficent",
    "The Inevitable",
    "The Iron",
    "The Pleading Woman",
    "The Exile",
    "She that is to be examined",
    "The Ranks",
    "Friday",
    "The Hypocrites",
    "Mutual Disillusion",
    "Divorce",
    "The Prohibition",
    "The Sovereignty",
    "The Pen",
    "The Reality",
    "The Ascending Stairways",
    "Noah",
    "The Jinn",
    "The Enshrouded One",
    "The Cloaked One",
    "The Resurrection",
    "Man",
    "The Emissaries",
    "The Announcement",
    "Those who drag forth",
    "He frowned",
    "The Overthrowing",
    "The Cleaving",
    "Defrauding",
    "The Splitting Open",
    "The Constellations",
    "The Morning Star",
    "The Most High",
    "The Overwhelming",
    "The Dawn",
    "The City",
    "The Sun",
    "The Night",
    "The Morning Hours",
    "The Consolation",
    "The Fig",
    "The Clot",
    "The Power, Fate",
    "The Evidence",
    "The Earthquake",
    "The Chargers",
    "The Calamity",
    "Competition",
    "The Declining Day, Epoch",
    "The Traducer",
    "The Elephant",
    "Quraysh",
    "Almsgiving",
    "Abundance",
    "The Disbelievers",
    "Divine Support",
    "The Palm Fibre",
    "Sincerity",
    "The Dawn",
    "Mankind",
];

/// True for the surahs revealed in Mecca.
pub static MECCAN: [bool; BOOK_COUNT] = [
    true, false, false, false, false, true, true, false, false, true, true, true, false, true, true, true, true, true, true, true, true, false, true, false, true, true, true, true, true, true, true, true, false, true, true, true, true, true, true, true, true, true, true, true, true, true, false, false, false, true, true, true, true, true, false, true, false, false, false, false, false, false, false, false, false, false, true, true, true, true, true, true, true, true, true, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, false, false, true, true, true, true, true, true, true, true, true, true, false, true, true, true, true,
];

/// Number of chapters in the canonical grid.
pub const CHAPTER_COUNT: usize = 114;
/// First surah of the Quran's second half: Al-Kahf, where the traditional midpoint falls.
pub const FIRST_NT_BOOK: BookId = BookId(17);

/// A run of consecutive books the pickers browse by: the Pentateuch, History, the Gospels and
/// Acts, …
#[derive(Debug, PartialEq, Eq)]
pub struct BibleSection {
    pub name: &'static str,
    pub first: BookId,
    pub last: BookId,
}

/// Number of sections in [`BIBLE_SECTIONS`].
pub const SECTION_COUNT: usize = 7;

/// The seven manzils: the traditional division for reading the whole Quran in a week.
pub static BIBLE_SECTIONS: [BibleSection; SECTION_COUNT] = [
    BibleSection { name: "Manzil 1", first: BookId(0), last: BookId(3) },
    BibleSection { name: "Manzil 2", first: BookId(4), last: BookId(8) },
    BibleSection { name: "Manzil 3", first: BookId(9), last: BookId(15) },
    BibleSection { name: "Manzil 4", first: BookId(16), last: BookId(24) },
    BibleSection { name: "Manzil 5", first: BookId(25), last: BookId(35) },
    BibleSection { name: "Manzil 6", first: BookId(36), last: BookId(48) },
    BibleSection { name: "Manzil 7", first: BookId(49), last: BookId(113) },
];

impl BibleSection {
    pub fn contains(&self, book: BookId) -> bool {
        (self.first..=self.last).contains(&book)
    }

    pub fn books(&self) -> impl Iterator<Item = BookId> {
        (self.first.0..=self.last.0).map(BookId)
    }

    pub fn testament(&self) -> Testament {
        self.first.testament()
    }
}

impl BookId {
    pub const GENESIS: BookId = BookId(0);
    /// No surah is a psalter; kept so Bible-only code paths compile and never match.
    pub const PSALMS: BookId = BookId(u8::MAX);
    pub const REVELATION: BookId = BookId(113);

    pub fn new(index: usize) -> Option<Self> {
        (index < BOOK_COUNT).then_some(BookId(index as u8))
    }

    pub fn info(self) -> &'static BookInfo {
        &BOOKS[self.0 as usize]
    }

    pub fn index(self) -> usize {
        self.0 as usize
    }

    pub fn name(self) -> &'static str {
        self.info().name
    }

    pub fn chapters(self) -> u8 {
        self.info().chapters
    }

    /// Name used in a chapter or verse reference: "Psalm 23", otherwise the book name.
    pub fn ref_name(self) -> &'static str {
        if self == BookId::PSALMS { "Psalm" } else { self.name() }
    }

    pub fn testament(self) -> Testament {
        if self < FIRST_NT_BOOK { Testament::Old } else { Testament::New }
    }

    pub fn all() -> impl Iterator<Item = BookId> {
        (0..BOOK_COUNT as u8).map(BookId)
    }

    pub fn from_code(code: &str) -> Option<Self> {
        let code = code.trim();
        BOOKS.iter().position(|b| b.code.eq_ignore_ascii_case(code)).map(|i| BookId(i as u8))
    }

    pub fn from_osis(osis: &str) -> Option<Self> {
        BOOKS.iter().position(|b| b.osis.eq_ignore_ascii_case(osis)).map(|i| BookId(i as u8))
    }

    /// Global index of this book's first chapter in the canonical grid.
    pub fn first_chapter(self) -> ChapterIdx {
        ChapterIdx(chapter_offsets()[self.index()])
    }

    /// Is this a book whose text is mostly poetry (used for typographic defaults)?
    pub fn is_poetic(self) -> bool {
        false
    }
}

/// Index of a chapter in the canonical grid: `0` is Genesis 1, `1188` is Revelation 22.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Default)]
pub struct ChapterIdx(pub u16);

impl ChapterIdx {
    pub const FIRST: ChapterIdx = ChapterIdx(0);
    pub const LAST: ChapterIdx = ChapterIdx(CHAPTER_COUNT as u16 - 1);

    pub fn new(book: BookId, chapter: u8) -> Option<Self> {
        (chapter >= 1 && chapter <= book.chapters())
            .then(|| ChapterIdx(book.first_chapter().0 + chapter as u16 - 1))
    }

    pub fn book(self) -> BookId {
        let offsets = chapter_offsets();
        // `partition_point` finds the first book whose first chapter is beyond us.
        let next = offsets[..BOOK_COUNT].partition_point(|&start| start <= self.0);
        BookId((next - 1) as u8)
    }

    /// 1-based chapter number within its book.
    pub fn chapter(self) -> u8 {
        (self.0 - self.book().first_chapter().0 + 1) as u8
    }

    pub fn index(self) -> usize {
        self.0 as usize
    }

    pub fn next(self) -> Option<Self> {
        (self.0 < Self::LAST.0).then_some(ChapterIdx(self.0 + 1))
    }

    pub fn prev(self) -> Option<Self> {
        self.0.checked_sub(1).map(ChapterIdx)
    }

    pub fn all() -> impl Iterator<Item = ChapterIdx> {
        (0..CHAPTER_COUNT as u16).map(ChapterIdx)
    }

    pub fn display(self) -> String {
        format!("{} {}", self.book().ref_name(), self.book().0 as u16 + 1)
    }
}

/// Verses per chapter in KJV versification (31,102 verses), indexed by [`ChapterIdx`].
/// Used for SWORD's KJV verse index and for validating references without loading a text.
pub static KJV_VERSES: [u16; CHAPTER_COUNT] = [
    7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];

impl ChapterIdx {
    /// Number of verses in this chapter in KJV versification.
    pub fn kjv_verses(self) -> u16 {
        KJV_VERSES[self.index()]
    }
}

/// `offsets[b]` = global index of the first chapter of book `b`; `offsets[66]` = 1189.
fn chapter_offsets() -> &'static [u16; BOOK_COUNT + 1] {
    static OFFSETS: OnceLock<[u16; BOOK_COUNT + 1]> = OnceLock::new();
    OFFSETS.get_or_init(|| {
        let mut out = [0u16; BOOK_COUNT + 1];
        for (i, b) in BOOKS.iter().enumerate() {
            out[i + 1] = out[i] + b.chapters as u16;
        }
        out
    })
}

/// A single verse in canonical coordinates.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct VerseRef {
    pub book: BookId,
    pub chapter: u8,
    pub verse: VerseNum,
}

impl VerseRef {
    pub fn new(book: BookId, chapter: u8, verse: VerseNum) -> Self {
        Self { book, chapter, verse }
    }

    pub fn chapter_idx(self) -> ChapterIdx {
        ChapterIdx::new(self.book, self.chapter).unwrap_or(ChapterIdx::FIRST)
    }

    /// Compact sortable key, handy for hash maps and the study database.
    pub fn key(self) -> u32 {
        (self.book.0 as u32) << 24 | (self.chapter as u32) << 16 | self.verse as u32
    }

    pub fn from_key(key: u32) -> Option<Self> {
        let book = BookId::new((key >> 24) as usize)?;
        Some(Self { book, chapter: (key >> 16) as u8, verse: key as u16 })
    }

    pub fn display(self) -> String {
        self.to_string()
    }
}

impl std::fmt::Display for VerseRef {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        // Quran references name the surah and its number: "Al-Baqara 2:255".
        write!(f, "{} {}:{}", self.book.ref_name(), self.book.0 as u16 + 1, self.verse)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grid_has_114_chapters() {
        assert_eq!(BOOKS.iter().map(|b| b.chapters as usize).sum::<usize>(), CHAPTER_COUNT);
        assert_eq!(BOOK_COUNT, 114);
        assert!(BOOKS.iter().all(|b| b.chapters == 1));
        assert_eq!(BOOKS[..17].iter().map(|b| b.chapters as usize).sum::<usize>(), 17);
        assert_eq!(FIRST_NT_BOOK.name(), "Al-Kahf");
    }

    #[test]
    fn chapter_index_round_trips() {
        for c in ChapterIdx::all() {
            let back = ChapterIdx::new(c.book(), c.chapter()).unwrap();
            assert_eq!(back, c);
        }
        assert_eq!(ChapterIdx(0).display(), "Al-Faatiha 1");
        assert_eq!(ChapterIdx::LAST.display(), "An-Naas 114");
        let baqara = ChapterIdx::new(BookId::from_code("Q002").unwrap(), 1).unwrap();
        assert_eq!(baqara.display(), "Al-Baqara 2");
        assert_eq!(ChapterIdx::new(BookId(1), 2), None);
        assert_eq!(ChapterIdx::new(BookId(1), 0), None);
    }

    #[test]
    fn sections_cover_every_book_once_in_order() {
        let books: Vec<BookId> = BIBLE_SECTIONS.iter().flat_map(BibleSection::books).collect();
        assert_eq!(books, BookId::all().collect::<Vec<_>>());
        for b in BookId::all() {
            assert_eq!(BIBLE_SECTIONS.iter().filter(|s| s.contains(b)).count(), 1, "{}", b.name());
        }
    }

    #[test]
    fn sections_are_the_seven_manzils() {
        let spans: Vec<(&str, &str, &str)> =
            BIBLE_SECTIONS.iter().map(|s| (s.name, s.first.name(), s.last.name())).collect();
        assert_eq!(
            spans,
            [
                ("Manzil 1", "Al-Faatiha", "An-Nisaa"),
                ("Manzil 2", "Al-Maaida", "At-Tawba"),
                ("Manzil 3", "Yunus", "An-Nahl"),
                ("Manzil 4", "Al-Israa", "Al-Furqaan"),
                ("Manzil 5", "Ash-Shu'araa", "Yaseen"),
                ("Manzil 6", "As-Saaffaat", "Al-Hujuraat"),
                ("Manzil 7", "Qaaf", "An-Naas"),
            ]
        );
        let numbered: Vec<(usize, usize)> =
            BIBLE_SECTIONS.iter().map(|s| (s.first.index() + 1, s.last.index() + 1)).collect();
        assert_eq!(numbered, [(1, 4), (5, 9), (10, 16), (17, 25), (26, 36), (37, 49), (50, 114)]);
    }

    #[test]
    fn codes_and_osis_resolve() {
        assert_eq!(BookId::from_code("q002").unwrap().name(), "Al-Baqara");
        assert_eq!(BookId::from_osis("Q114").unwrap().name(), "An-Naas");
        assert_eq!(BookId::from_code("JHN"), None);
        for (i, b) in BOOKS.iter().enumerate() {
            assert_eq!(b.code, format!("Q{:03}", i + 1));
            assert_eq!(b.osis, format!("Q{}", i + 1));
        }
        assert!(BOOKS.iter().all(|b| b.aliases.iter().all(|a| a.chars().all(|c| c.is_ascii_alphanumeric()))));
    }

    #[test]
    fn verse_table() {
        assert_eq!(KJV_VERSES.iter().map(|&v| v as u32).sum::<u32>(), 6_236);
        assert_eq!(ChapterIdx::new(BookId(1), 1).unwrap().kjv_verses(), 286);
        assert_eq!(ChapterIdx::new(BookId(0), 1).unwrap().kjv_verses(), 7);
        assert_eq!(ChapterIdx::new(BookId(113), 1).unwrap().kjv_verses(), 6);
    }

    #[test]
    fn verse_keys_round_trip() {
        let v = VerseRef::new(BookId(1), 1, 255);
        assert_eq!(VerseRef::from_key(v.key()), Some(v));
        assert_eq!(v.to_string(), "Al-Baqara 2:255");
    }
}
