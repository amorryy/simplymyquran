//! Recitation: a surah read aloud verse by verse, from the verse the reader starts at to the end.
//! Each verse's recording is fetched from the Islamic Network CDN (cached on disk) and queued in
//! one audio player, so the verses follow each other without a gap.
//!
//! TODO(licence): the recordings' terms of use are not yet checked; settle them before release.

use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

use bible_core::books::{BookId, KJV_VERSES, VerseRef};

/// `(id, name, kbit/s)`: not every reciter is published at 128 kbit/s.
pub const RECITERS: &[(&str, &str, u16)] = &[
    ("ar.alafasy", "Mishary Alafasy", 128),
    ("ar.husary", "Mahmoud Khalil Al-Husary", 128),
    ("ar.abdulsamad", "Abdul Basit Abdul Samad", 64),
    ("ar.abdurrahmaansudais", "Abdurrahmaan As-Sudais", 64),
    ("ar.minshawi", "Mohamed Siddiq Al-Minshawi", 128),
    ("ar.saoodshuraym", "Saood Ash-Shuraym", 64),
    ("ar.mahermuaiqly", "Maher Al-Muaiqly", 128),
    ("ar.ahmedajamy", "Ahmed Al-Ajamy", 128),
];

#[derive(Default)]
struct State {
    current: Option<VerseRef>,
    loading: bool,
    error: Option<String>,
}

#[derive(Default)]
pub struct Recitation {
    state: Arc<Mutex<State>>,
    /// Bumped by every play and stop; a playing thread stops when it no longer matches.
    run: Arc<AtomicU64>,
    /// The playing run's player, so a stop silences it at once, even while its thread is busy.
    player: Arc<Mutex<Option<Arc<rodio::Player>>>>,
    /// Where the playing run started.
    started: Option<VerseRef>,
    /// Index into [`RECITERS`].
    pub reciter: usize,
}

/// The verse's number counted through the whole Quran (1–6236), as the CDN names its files.
fn ayah(book: BookId, verse: u16) -> u32 {
    KJV_VERSES[..book.index()].iter().map(|&n| n as u32).sum::<u32>() + verse as u32
}

static COUNTER: AtomicU64 = AtomicU64::new(0);

fn cached(reciter: usize, ayah: u32) -> Result<PathBuf, String> {
    let (id, _, rate) = RECITERS[reciter];
    let dir = std::env::temp_dir().join("simplymyquran-audio").join(id);
    let path = dir.join(format!("{ayah}.mp3"));
    if path.exists() {
        return Ok(path);
    }
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let url = format!("https://cdn.islamic.network/quran/audio/{rate}/{id}/{ayah}.mp3");
    let mut resp = bible_core::online::http_agent().get(&url).call().map_err(|e| e.to_string())?;
    if resp.status() != 200 {
        return Err(format!("HTTP {}", resp.status()));
    }
    let bytes = resp.body_mut().with_config().limit(20 << 20).read_to_vec().map_err(|e| e.to_string())?;
    // Written whole, then renamed, so a half-fetched file is never played.
    let part = path.with_extension(format!("{}.part", std::process::id() ^ ayah ^ COUNTER.fetch_add(1, Ordering::Relaxed) as u32));
    std::fs::write(&part, bytes).map_err(|e| e.to_string())?;
    // Another run may have fetched the same verse meanwhile: then its file is as good.
    if let Err(e) = std::fs::rename(&part, &path)
        && !path.exists()
    {
        return Err(e.to_string());
    }
    Ok(path)
}

impl Recitation {
    pub fn new(reciter: usize) -> Self {
        let mut r = Self::default();
        r.reciter = reciter.min(RECITERS.len() - 1);
        r
    }

    /// The verse being recited, if any.
    pub fn current(&self) -> Option<VerseRef> {
        self.state.lock().unwrap().current
    }

    /// Playing, or fetching the verse it will start with.
    pub fn is_playing(&self) -> bool {
        let s = self.state.lock().unwrap();
        s.current.is_some() || s.loading
    }

    pub fn is_loading(&self) -> bool {
        self.state.lock().unwrap().loading
    }

    /// Why the last recitation stopped early, once.
    pub fn take_error(&self) -> Option<String> {
        self.state.lock().unwrap().error.take()
    }

    /// Recites from `from` to the end of its surah. `repaint` is called whenever the verse changes.
    /// The verses are queued in one player, a couple ahead of the one heard, so one runs straight
    /// into the next; the verse shown changes when its audio starts.
    pub fn play(&mut self, from: VerseRef, repaint: impl Fn() + Send + Sync + 'static) {
        self.stop();
        self.started = Some(from);
        let run = self.run.fetch_add(1, Ordering::SeqCst) + 1;
        let (state, counter, reciter, shared) =
            (self.state.clone(), self.run.clone(), self.reciter, self.player.clone());
        let repaint: Arc<dyn Fn() + Send + Sync> = Arc::new(repaint);
        let book = from.book;
        let last = KJV_VERSES[book.index()];
        state.lock().unwrap().loading = true;
        std::thread::spawn(move || {
            let live = || counter.load(Ordering::SeqCst) == run;
            // State changes only while this run is still the live one, checked under the lock.
            let update = |f: &dyn Fn(&mut State)| {
                let mut s = state.lock().unwrap();
                if counter.load(Ordering::SeqCst) == run {
                    f(&mut s);
                    drop(s);
                    repaint();
                }
            };
            let fail = |e: String| {
                update(&|s| *s = State { error: Some(format!("The recitation could not be loaded ({e}).")), ..State::default() })
            };
            let sink = match rodio::DeviceSinkBuilder::open_default_sink() {
                Ok(s) => s,
                Err(e) => return fail(e.to_string()),
            };
            let player = Arc::new(rodio::Player::connect_new(sink.mixer()));
            {
                let mut slot = shared.lock().unwrap();
                if !live() {
                    return;
                }
                *slot = Some(player.clone());
            }
            let wait = || std::thread::sleep(std::time::Duration::from_millis(30));
            let mut error = None;
            for verse in from.verse..=last {
                // Keep about two verses queued (a marker and a recording each).
                while player.len() > 4 && live() {
                    wait();
                }
                if !live() {
                    return;
                }
                if player.empty() {
                    update(&|s| s.loading = true);
                }
                let decoder = cached(reciter, ayah(book, verse)).and_then(|file| {
                    std::fs::File::open(&file)
                        .map_err(|e| e.to_string())
                        .and_then(|f| rodio::Decoder::try_from(f).map_err(|e| e.to_string()))
                });
                let decoder = match decoder {
                    Ok(d) => d,
                    // What is queued still plays; the error shows when it ends.
                    Err(e) => {
                        error = Some(e);
                        break;
                    }
                };
                let (st, c, r) = (state.clone(), counter.clone(), repaint.clone());
                player.append(rodio::source::EmptyCallback::new(Box::new(move || {
                    let mut s = st.lock().unwrap();
                    if c.load(Ordering::SeqCst) == run {
                        s.current = Some(VerseRef::new(book, 1, verse));
                        s.loading = false;
                        drop(s);
                        r();
                    }
                })));
                player.append(decoder);
            }
            while !player.empty() && live() {
                wait();
            }
            match error {
                Some(e) => fail(e),
                None => update(&|s| *s = State::default()),
            }
            let mut slot = shared.lock().unwrap();
            if slot.as_ref().is_some_and(|p| Arc::ptr_eq(p, &player)) {
                *slot = None;
            }
        });
    }

    /// Where the playing run started, if one plays.
    pub fn started(&self) -> Option<VerseRef> {
        self.is_playing().then_some(self.started).flatten()
    }

    pub fn stop(&mut self) {
        // Under the state lock, so a playing thread cannot write after this.
        let mut s = self.state.lock().unwrap();
        self.run.fetch_add(1, Ordering::SeqCst);
        s.current = None;
        s.loading = false;
        drop(s);
        if let Some(p) = self.player.lock().unwrap().take() {
            p.stop();
        }
    }
}

impl Drop for Recitation {
    fn drop(&mut self) {
        self.stop();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ayah_numbers_run_through_the_whole_quran() {
        assert_eq!(ayah(BookId(0), 1), 1);
        assert_eq!(ayah(BookId(1), 1), 8);
        assert_eq!(ayah(BookId(113), 6), 6236);
    }
}
