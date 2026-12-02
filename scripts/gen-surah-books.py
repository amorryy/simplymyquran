"""Writes the surah grid into desktop/crates/core/src/books.rs: 114 surahs as one-chapter books,
the seven manzils as sections, and each surah's verse count. Reads data/quran.json."""
import json, re, sys

ROOT = sys.argv[1]
quran = json.load(open(f"{ROOT}/data/quran.json"))
surahs = quran["surahs"]
assert len(surahs) == 114

def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())

books, arabic, meaning, meccan, verses = [], [], [], [], []
for s in surahs:
    n, name = s["number"], s["name"]
    base = norm(name)
    aliases = {base, str(n)}
    bare = re.sub(r"^(al|an|ar|as|at|ad|adh|az|ash|aal|ql)", "", base)
    if bare and bare != base:
        aliases.add(bare)
    aliases = sorted(a for a in aliases if a)
    alias_list = ", ".join(f'"{a}"' for a in aliases)
    books.append(f'    book!("Q{n:03}", "Q{n}", "{name}", "{name}", 1, [{alias_list}]),')
    arabic.append(json.dumps(s["arabic"], ensure_ascii=False))
    meaning.append(json.dumps(s["meaning"]))
    meccan.append("true" if s["revelation"] == "Meccan" else "false")
    verses.append(str(s["verses"] if isinstance(s["verses"], int) else len(s["verses"])))

path = f"{ROOT}/desktop/crates/core/src/books.rs"
src = open(path).read()

def replace_block(src, start, end_marker, new):
    i = src.index(start)
    j = src.index(end_marker, i) + len(end_marker)
    return src[:i] + new + src[j:]

src = replace_block(src, "pub static BOOKS: [BookInfo; 66] = [", "\n];",
    "pub static BOOKS: [BookInfo; 114] = [\n" + "\n".join(books) + "\n];")
src = src.replace("pub const BOOK_COUNT: usize = 66;", "pub const BOOK_COUNT: usize = 114;")
src = src.replace("pub const CHAPTER_COUNT: usize = 1189;", "pub const CHAPTER_COUNT: usize = 114;")
src = src.replace("/// First New Testament book (Matthew).\npub const FIRST_NT_BOOK: BookId = BookId(39);",
    "/// First surah of the Quran's second half: Al-Kahf, where the traditional midpoint falls.\npub const FIRST_NT_BOOK: BookId = BookId(17);")
manzils = [(1, 4), (5, 9), (10, 16), (17, 25), (26, 36), (37, 49), (50, 114)]
sections = "\n".join(
    f'    BibleSection {{ name: "Manzil {i + 1}", first: BookId({a - 1}), last: BookId({b - 1}) }},'
    for i, (a, b) in enumerate(manzils))
src = src.replace("pub const SECTION_COUNT: usize = 8;", "pub const SECTION_COUNT: usize = 7;")
src = replace_block(src, "pub static BIBLE_SECTIONS: [BibleSection; SECTION_COUNT] = [", "\n];",
    "pub static BIBLE_SECTIONS: [BibleSection; SECTION_COUNT] = [\n" + sections + "\n];")
src = src.replace("/// The canon in eight sections, in order; every book is in exactly one. Hebrews, which tradition\n/// sometimes counts with Paul's letters, starts the General Epistles.",
    "/// The seven manzils: the traditional division for reading the whole Quran in a week.")
src = replace_block(src, "pub static KJV_VERSES: [u8; CHAPTER_COUNT] = [", "\n];",
    "pub static KJV_VERSES: [u16; CHAPTER_COUNT] = [\n    " + ", ".join(verses) + ",\n];")
src = src.replace("KJV_VERSES[self.index()] as u16", "KJV_VERSES[self.index()]")
src = src.replace("    pub const PSALMS: BookId = BookId(18);\n    pub const REVELATION: BookId = BookId(65);",
    "    /// No surah is a psalter; kept so Bible-only code paths compile and never match.\n    pub const PSALMS: BookId = BookId(u8::MAX);\n    pub const REVELATION: BookId = BookId(113);")
src = src.replace("        matches!(self.0, 17..=21 | 24)", "        false")
extra = (
    "\n/// Each surah's Arabic name.\npub static ARABIC_NAMES: [&str; BOOK_COUNT] = [\n    " + ",\n    ".join(arabic) + ",\n];\n"
    "\n/// Each surah's name in English.\npub static MEANINGS: [&str; BOOK_COUNT] = [\n    " + ",\n    ".join(meaning) + ",\n];\n"
    "\n/// True for the surahs revealed in Mecca.\npub static MECCAN: [bool; BOOK_COUNT] = [\n    " + ", ".join(meccan) + ",\n];\n"
)
marker = "pub const BOOK_COUNT: usize = 114;"
src = src.replace(marker, marker + "\n" + extra, 1)
src = src.replace("//! The canonical 66-book Protestant canon in English (KJV) versification.",
    "//! The Quran's 114 surahs, each a one-chapter book of the grid.")
open(path, "w").write(src)
print("ok", sum(int(v) for v in verses), "verses")
