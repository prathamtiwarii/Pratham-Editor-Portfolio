/** What the visitor chose, remembered from film to film. The sound is on until they mute it. */
export const sound = { muted: false };

/**
 * For the click that opens the site: the showreel starts a moment later, and
 * some browsers only let a film speak if a click has touched that very film.
 */
export function allow(film: HTMLVideoElement | null) {
  likeFilm();
  if (!film?.paused || !film.hasAttribute("src")) return;
  film.muted = sound.muted;
  film.play().catch(() => {});
  film.pause();
}

/**
 * Starts a film nobody pressed play on, with its sound. A browser that has not
 * seen a click yet refuses that: the film then starts silent, and the first
 * click or key anywhere gives it its sound. Fails if it may not start at all.
 */
export async function begin(film: HTMLVideoElement) {
  film.muted = sound.muted;
  try {
    await film.play();
  } catch (e) {
    const refused = (e as Error).name === "NotAllowedError";
    // Stopped again before it began, by scrolling on: nothing went wrong.
    if ((e as Error).name === "AbortError") return;
    if (!refused || film.muted) throw e;
    film.muted = true;
    speakLater(film);
    await film.play();
  }
}

function speakLater(film: HTMLVideoElement) {
  // Heard last, so a press on the sound button itself has already done its work.
  const heard = () => {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    window.removeEventListener("click", heard);
    window.removeEventListener("keydown", heard);
    film.muted = sound.muted;
  };
  window.addEventListener("click", heard);
  window.addEventListener("keydown", heard);
}

/** An iPhone on silent plays films aloud but mutes a page's own sounds. This asks it to treat them alike. */
export function likeFilm() {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
}
