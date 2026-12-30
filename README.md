# Pratham Tiwari portfolio

**Open it:** double-click `site/index.html`.

**Change it:** open `site/content.js` in Notepad, edit, save, refresh the page. Every word, project and link is in that one file.

## The intro
The pixel hand, the visitor's one click, the typed words and the portal play once per page load. The words are in `site/content.js`, under INTRO. The typewriter is a real recording, cut into `src/assets/typewriter.mp3` and played by `src/lib/typewriter.ts`. Both hero reels then arrive together and start with their sound on. Browsers keep a page silent until its visitor has clicked. That is why the words are typed after the click and not before it. A link to a section, such as `/#work`, goes straight there without the intro, and `?nointro` at the end of the address leaves it out while you work on the site.

## Change the hero reels
The hero shows two films together: the short one (upright, "Short Form") and the long one (wide, "Long Form"), with a neon line between them. On a computer they stand side by side, on an upright phone one above the other. Both live in one web file with one sound, so they can never drift apart.
1. Run `npm run pair "short film.mp4" "long film.mp4"`. Both films need the same length and the same sound; the sound is taken from the long one. The originals are only read. It makes `pair.mp4`, the lighter `pair-phone.mp4` for phones and `pair.webp`, their first picture, in `site/media/hero-reels`.
2. Raise the `?v=` numbers under HERO REELS in `site/content.js`, so browsers fetch the new films.
3. Run `npm run stills`, so the 3D room shows the new first picture.
- **The names under the films** are `names` in the same place.
- **Where everything stands** is measured in `src/lib/pair.ts`; the 3D room and the page both follow it.
- `pair.mp4` has to stay under 100 MB, GitHub's limit for one file.

## Projects
- **Hide or show:** set `show` to `false` or `true`.
- **Reorder:** move the project's block up or down.
- **Add one:** copy a block, give it a new `slug`, then add these two files named after the slug:
  - `site/media/posters/<slug>.webp`, the still picture
  - `site/media/previews/<slug>.mp4`, a short silent clip for the hover
- **Then run `npm run stills`.** It makes the pictures the 3D room uses (`site/stills.js`). Run it again whenever a film is added, replaced or renamed.
- **Renamed a film?** Change its `file` line in `content.js` to the new name.

## The film archive (Selected work)
- The ten films stand in the room in the order of `content.js`, from left to right. Move a block and the room follows.
- **Computer:** rest the mouse on a film to see it on the main screen, click to watch it with sound. Esc or "Back to archive" returns. Left and right arrows go from film to film.
- **Phone:** swipe sideways to walk along the films, tap to watch. Swiping up or down scrolls the page as usual.
- **What I do:** the film behind each line is its `project` under WHAT I DO. **My approach:** the large film is `feature`.

## The 3D version
- Computers and phones that can show 3D get it. Everyone else, and anyone who asks their device for less motion, gets the flat layout with the same films and words.
- To see the flat version yourself, open the site online or on the preview server with `?flat` at the end of the address.
- **Letters in the name:** `shots` under HERO sets which film sits in each letter.
- **Open the edit:** its layers come from the eBay to Amazon project and live in `site/media/edit`. `layers.webm` is for most browsers. `layers.mp4` is the same film packed for Safari, which cannot show a film with transparency; `?packed` at the end of the address shows that one anywhere. The words are under OPEN THE EDIT in `content.js`.
- **Go back:** `backup-v2` holds the version before the film archive, `backup-v1` the very first one. Copy the contents over this folder. Films you have renamed since then need their new names in its `content.js`.

## Where the films are
The site plays smaller 1080p copies in `site/media/films`. Phones play lighter 720p copies in `site/media/films/phone`, named after the slug. Run `npm run phone` after adding a film, or `npm run phone <slug>` after replacing one. A film without a phone copy plays its 1080p one. Your large originals stay in `Pratham Portfolio` and are never changed or sent online. If you replace a film there, make a new web copy with the same name (keep it under 100 MB, GitHub's limit for one file).

## Online
- **Live address:** https://prathamedits.vercel.app
- **Vercel project:** `prathamtiwariedits`, connected to the GitHub repository `prathamtiwarii/Pratham-Editor-Portfolio`.
- **`main`** is the live site. Any other branch only makes a private preview.
- **`old-site-backup-2026-12-27`** keeps the website from before this one.

## Change the design
The source is in `src`. Run `npm install` once, `npm run dev` to work on it, and `npm run build` to update `site`.
