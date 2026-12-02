//! The Quran's Arabic, set with Amiri Quran. egui lays out text one glyph per character, without
//! joining or right-to-left order, so Arabic is shaped here with rustybuzz (HarfBuzz), broken into
//! lines between words, and drawn with tiny-skia into a coverage mask that egui tints.

use eframe::egui;
use std::sync::OnceLock;

use rustybuzz::ttf_parser::{GlyphId, OutlineBuilder};
use rustybuzz::{Direction, Face, UnicodeBuffer};

const AMIRI_QURAN: &[u8] = include_bytes!("../assets/fonts/AmiriQuran-Regular.ttf");

fn face() -> &'static Face<'static> {
    static FACE: OnceLock<Face<'static>> = OnceLock::new();
    FACE.get_or_init(|| Face::from_slice(AMIRI_QURAN, 0).expect("Amiri Quran"))
}

/// One shaped word: glyphs in visual order with their pen offsets, in font units.
struct Word {
    glyphs: Vec<(u16, i32, i32)>,
    advance: i32,
}

fn shape(word: &str) -> Word {
    let face = face();
    let mut buffer = UnicodeBuffer::new();
    buffer.push_str(word);
    buffer.set_direction(Direction::RightToLeft);
    buffer.guess_segment_properties();
    let out = rustybuzz::shape(face, &[], buffer);
    let mut glyphs = Vec::with_capacity(out.len());
    let mut pen = 0;
    for (info, pos) in out.glyph_infos().iter().zip(out.glyph_positions()) {
        glyphs.push((info.glyph_id as u16, pen + pos.x_offset, pos.y_offset));
        pen += pos.x_advance;
    }
    Word { glyphs, advance: pen }
}

/// A line of Arabic laid out at a size: the words it holds, right to left, and its width in points.
pub struct Line {
    words: Vec<usize>,
    pub width: f32,
    /// Ink above and below the baseline, in points, measured from the glyphs' outlines.
    pub ascent: f32,
    pub descent: f32,
}

impl Line {
    pub fn height(&self) -> f32 {
        self.ascent + self.descent
    }
}

/// Arabic text shaped once and laid out into lines for a width.
pub struct Laid {
    words: Vec<Word>,
    pub lines: Vec<Line>,
    pub size: f32,
    space: f32,
}

/// Room left of a line for letters whose tails reach past their word, as a share of the size.
const OVERHANG: f32 = 0.5;
/// Room right of a line for the first letter's overhang, as a share of the size.
const RIGHT_PAD: f32 = 0.15;

/// Shapes `text` at `size` points and breaks it into lines no wider than `max_width`.
pub fn lay_out(text: &str, size: f32, max_width: f32) -> Laid {
    let face = face();
    let scale = size / face.units_per_em() as f32;
    // Pause marks (ۖ ۗ ۚ …) stand apart between spaces in the text: they stay with the word before
    // them, so a line never starts with one.
    let is_mark = |c: char| matches!(c, '\u{0610}'..='\u{061A}' | '\u{064B}'..='\u{065F}' | '\u{0670}' | '\u{06D6}'..='\u{06DC}' | '\u{06DF}'..='\u{06ED}');
    let mut tokens: Vec<String> = Vec::new();
    for t in text.split_whitespace() {
        match tokens.last_mut() {
            Some(prev) if t.chars().all(is_mark) => {
                prev.push(' ');
                prev.push_str(t);
            }
            _ => tokens.push(t.to_string()),
        }
    }
    let words: Vec<Word> = tokens.iter().map(|t| shape(t)).collect();
    let space = face.glyph_hor_advance(face.glyph_index(' ').unwrap_or(GlyphId(0))).unwrap_or(0) as f32 * scale;
    let mut lines = Vec::new();
    let blank = || Line { words: Vec::new(), width: 0.0, ascent: 0.0, descent: 0.0 };
    let mut current = blank();
    for (i, w) in words.iter().enumerate() {
        let wide = w.advance as f32 * scale;
        let next = if current.words.is_empty() { wide } else { current.width + space + wide };
        if next > max_width && !current.words.is_empty() {
            lines.push(std::mem::replace(&mut current, Line { words: vec![i], width: wide, ..blank() }));
        } else {
            current.words.push(i);
            current.width = next;
        }
    }
    if !current.words.is_empty() {
        lines.push(current);
    }
    // Amiri Quran's marks reach far above and below the letters: measure each line's ink.
    for line in &mut lines {
        let (mut top, mut bottom) = (0i32, 0i32);
        for &wi in &line.words {
            for &(glyph, _, y) in &words[wi].glyphs {
                if let Some(b) = face.glyph_bounding_box(GlyphId(glyph)) {
                    top = top.max(b.y_max as i32 + y);
                    bottom = bottom.min(b.y_min as i32 + y);
                }
            }
        }
        line.ascent = top as f32 * scale + size * 0.1;
        line.descent = -bottom as f32 * scale + size * 0.1;
    }
    Laid { words, lines, size, space }
}

struct Pen<'a> {
    path: &'a mut tiny_skia::PathBuilder,
    x: f32,
    y: f32,
    scale: f32,
}

impl Pen<'_> {
    fn at(&self, x: f32, y: f32) -> (f32, f32) {
        (self.x + x * self.scale, self.y - y * self.scale)
    }
}

impl OutlineBuilder for Pen<'_> {
    fn move_to(&mut self, x: f32, y: f32) {
        let (x, y) = self.at(x, y);
        self.path.move_to(x, y);
    }
    fn line_to(&mut self, x: f32, y: f32) {
        let (x, y) = self.at(x, y);
        self.path.line_to(x, y);
    }
    fn quad_to(&mut self, x1: f32, y1: f32, x: f32, y: f32) {
        let (x1, y1) = self.at(x1, y1);
        let (x, y) = self.at(x, y);
        self.path.quad_to(x1, y1, x, y);
    }
    fn curve_to(&mut self, x1: f32, y1: f32, x2: f32, y2: f32, x: f32, y: f32) {
        let (x1, y1) = self.at(x1, y1);
        let (x2, y2) = self.at(x2, y2);
        let (x, y) = self.at(x, y);
        self.path.cubic_to(x1, y1, x2, y2, x, y);
    }
    fn close(&mut self) {
        self.path.close();
    }
}

impl Laid {
    /// Room the mask leaves left of a line's words, in points: place the mask this far left.
    pub fn overhang(&self) -> f32 {
        self.size * OVERHANG
    }

    /// Room the mask leaves right of a line's words, in points: the mask ends this far right of them.
    pub fn right_pad(&self) -> f32 {
        self.size * RIGHT_PAD
    }

    /// Draws line `index` as a coverage mask (alpha per pixel, to be tinted with the ink colour)
    /// at `pixels_per_point`. The mask is the line's width plus [`Laid::overhang`] and
    /// [`Laid::right_pad`] wide, and the line's height tall.
    pub fn rasterize(&self, index: usize, pixels_per_point: f32) -> (usize, usize, Vec<u8>) {
        let face = face();
        let ppp = pixels_per_point;
        let line = &self.lines[index];
        let width = line.width + self.overhang() + self.right_pad();
        let w = (width * ppp).ceil().max(1.0) as u32;
        let h = (line.height() * ppp).ceil().max(1.0) as u32;
        let scale = self.size / face.units_per_em() as f32 * ppp;
        let mut path = tiny_skia::PathBuilder::new();
        // The first word sits at the right edge; each next word to its left.
        let mut right = w as f32 - self.right_pad() * ppp;
        for &wi in &line.words {
            let word = &self.words[wi];
            let left = right - word.advance as f32 * scale;
            for &(glyph, x, y) in &word.glyphs {
                let mut pen = Pen { path: &mut path, x: left + x as f32 * scale, y: line.ascent * ppp - y as f32 * scale, scale };
                face.outline_glyph(GlyphId(glyph), &mut pen);
            }
            right = left - self.space * ppp;
        }
        let mut pixmap = tiny_skia::Pixmap::new(w, h).expect("line pixmap");
        if let Some(path) = path.finish() {
            let mut paint = tiny_skia::Paint::default();
            paint.set_color_rgba8(0, 0, 0, 255);
            paint.anti_alias = true;
            pixmap.fill_path(&path, &paint, tiny_skia::FillRule::Winding, tiny_skia::Transform::identity(), None);
        }
        let alpha = pixmap.pixels().iter().map(|p| p.alpha()).collect();
        (w as usize, h as usize, alpha)
    }
}

/// Paints `text` right-aligned at `right`, from `top`, in lines no wider than `max_width`, tinted
/// `colour`, no taller than `max_height`; returns the height used. The lines' textures are kept for the next frame.
pub fn paint(
    painter: &egui::Painter,
    text: &str,
    size: f32,
    right: f32,
    top: f32,
    max_width: f32,
    max_height: f32,
    colour: egui::Color32,
) -> f32 {
    let ctx = painter.ctx();
    let ppp = ctx.pixels_per_point();
    let key = egui::Id::new(("arabic-paint", text, size.to_bits(), max_width.to_bits(), ppp.to_bits()));
    type Cached = std::sync::Arc<(Laid, Vec<egui::TextureHandle>)>;
    let cached: Cached = match ctx.data(|d| d.get_temp::<Cached>(key)) {
        Some(c) => c,
        None => {
            let laid = lay_out(text, size, max_width);
            let textures = (0..laid.lines.len())
                .map(|i| {
                    let (w, h, alpha) = laid.rasterize(i, ppp);
                    let pixels = alpha.into_iter().map(egui::Color32::from_white_alpha).collect();
                    let image =
                        egui::ColorImage { size: [w, h], pixels, source_size: egui::vec2(w as f32, h as f32) };
                    ctx.load_texture(format!("arabic-paint-{i}"), image, egui::TextureOptions::LINEAR)
                })
                .collect();
            let c: Cached = std::sync::Arc::new((laid, textures));
            ctx.data_mut(|d| d.insert_temp(key, c.clone()));
            c
        }
    };
    let (laid, textures) = &*cached;
    let mut y = top;
    for (i, (line, tex)) in laid.lines.iter().zip(textures).enumerate() {
        if i > 0 {
            y += size * 0.2;
        }
        // Only whole lines: one that would run past `max_height` and every one after is left out.
        if y + line.height() > top + max_height {
            y -= size * 0.2;
            break;
        }
        let at = egui::pos2(right - line.width - laid.overhang(), y);
        let uv = egui::Rect::from_min_max(egui::pos2(0.0, 0.0), egui::pos2(1.0, 1.0));
        painter.image(tex.id(), egui::Rect::from_min_size(at, tex.size_vec2() / ppp), uv, colour);
        y += line.height();
    }
    y - top
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Writes Al-Fatiha 1–2, wrapped at 360 pt and right-aligned, to $TMPDIR/arabic-test.png.
    #[test]
    fn draws_al_fatiha() {
        let text = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ";
        let laid = lay_out(text, 32.0, 360.0);
        assert!(laid.lines.len() >= 2, "wraps into lines");
        let canvas = 800usize;
        let mut rows: Vec<u8> = Vec::new();
        let mut height = 0;
        for i in 0..laid.lines.len() {
            let (w, h, alpha) = laid.rasterize(i, 2.0);
            assert!(w <= canvas);
            for y in 0..h {
                let mut row = vec![255u8; canvas * 4];
                for x in 0..w {
                    let a = alpha[y * w + x];
                    let at = (canvas - w + x) * 4;
                    row[at..at + 3].fill(255 - a);
                }
                rows.extend(row);
            }
            height += h;
        }
        let path = std::env::temp_dir().join("arabic-test.png");
        image::save_buffer(&path, &rows, canvas as u32, height as u32, image::ExtendedColorType::Rgba8).unwrap();
    }
}
