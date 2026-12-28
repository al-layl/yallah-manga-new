# Now
Updated 2026-12-28

## Built
- Manga (CBZ, CBR, ZIP, images) and books (EPUB, PDF, TXT), read and translated on the device
- Full-screen reader, swipe direction, hold a word for its core and colored endings
- Reader panel: one page, two pages or scroll, hands-free, next chapter by itself, screen stays on, text size, spacing and page color for books, chapter list
- "How far have you read?", where the anime stops, new-chapter bell, downloads page with saving ahead and clearing
- First steps on Home, backup and restore, translation reports, privacy page
- Vocab, FSRS flashcards, card designer with preview, Anki deck file, full AnkiConnect support: own note types, two-way changes, studying any deck. See [[Anki]]
- Every dialect labelled ready, beta or wait for release
- Discover: Top 10, Hot, Most read and Best in each genre, from AniList. No rows by source, no title twice. Search with filters
- Title page: synopsis, chapters, characters, similar titles, tracking, change source, downloads, read marks, level worked out from the words
- Every dialect without Claude: spoken Arabic model for four dialects, rules for the rest. Gulf, Iraqi, Moroccan and Tunisian show standard Arabic for now
- Import your own Yomitan dictionary
- Extensions read long lists in a few steps (1,130 chapters tested). Enable all, except mature ones
- Libraries: Komga, Kavita, Suwayomi, Calibre, OPDS, links, lists of sources. Free sources built in (`app/sources/free.json`). User-selected compatible JavaScript source manifests, verified against their checksums and isolated from app storage.
- Finishing a chapter raises progress on MyAnimeList, AniList, MangaUpdates, Kitsu and Bangumi
- Soft light look, dark option, the Sneak raccoon, transitions, matching dropdowns
- English lettering read by a stronger on-device reader; idioms, names, shouts and numbers handled before translating
- Bubbles lettered to fit in comic fonts, names from AniList, spoken words looked up first
- PC version for Windows, opened on a phone by QR code
- Home shows one card per manga with the place last read; copies of a chapter are merged
- Vocab: the raccoon's rocket to Anki, words stolen today and in all, a daily goal, the week as bars
- AniList and MyAnimeList lists come in whole and stay in step. A page shows what came in
- Suggestion box under You, Help (`js/suggest.js`), opens a Google Form with the words, kind and device filled in
- Only the strokes of the old letters are erased (`js/clean.js`), so the drawing under and around them stays
- MyAnimeList and AniList sign in without typing an ID when `app/app-ids.json` is there: `{ "mal", "anilist", "anilistReturns" }`. **That file is ignored by git and must never be published**; MyAnimeList asks to keep its ID private. Without it the ID is asked for
- Scores, dates, volumes, notes, tags and rereads come in with a list and show on the title page. Lists are checked whenever the app opens
- Terms page (`terms.html`) and privacy page
- Held English words have meanings, from WordNet (`tools/make-english.py`)
- Hosted copy on GitHub Pages. Extension sources and libraries at home need the PC version

- Known words: a ring on chapters, the series sheet, Home and in the reader shows how much of a chapter is made of words the reader logged (`js/known.js`). "I know this" marks a word without a card
- Page turn: flip, slide, fade or none, and Animations: match this device, on, only fades or off, both under You (`js/turn.js`, `js/motion.js`)
- iPhone app in `ios/`, built at GitHub: the web files in a web view, with reading and spoken Arabic done by the app's own engine. See [[iPhone app]]
- Landing page in `site/`, plain files. Not the front page yet: the root `index.html` still leads to `app/`

## Never tried for real
- The iPhone app has never been built. Its rules, relay and engine pass their checks on Linux, its screens were only type-checked, and the page works with the engine in a browser. The first run at GitHub is the real test
- iPhone: pages read and translate in Safari, but take 1 to 3 minutes. Speed waits for the native app
- MyAnimeList sign-in works for real. AniList, Kitsu, MangaUpdates and Bangumi were only tried with stand-ins
- Real tracking accounts, real Komga, Kavita or Suwayomi. MangaUpdates was asked for real for anime endings, never signed in to
- Real scanned manga. Korean and Chinese text reading. Live third-party extension catalogs have not been verified; format compatibility and the synthetic runtime tests are checked.
- Free sources: Pepper&Carrot was opened for real. The Black Jack files are probably very large
- Calibre was tested with a real server

## Limits
- Inside Claude the app cannot contact other sites. Libraries, free sources and tracking need the PC version. Standalone browser extension access also depends on the source allowing CORS; the updated PC starter provides its restricted relay.
- The app no longer fits the Claude artifact's 256 MiB limit. The PC version is the main one

## Next
1. Build the iPhone app at GitHub, fix what comes up, then TestFlight: the steps are in [[iPhone app]]. Then time a page on a real iPhone
2. The app's own buttons and texts in more languages. They are English only, which a native iPhone app should fix first
3. Only in an iPhone app: widgets, Siri, notifications while closed, saving in the background, locking the rotation
4. More legal sources. Ask which languages first
5. AniList and MyAnimeList app IDs, which the owner has to register (AniList redirect: `https://anilist.co/api/v2/oauth/pin`)
6. Later: own website, iPhone and Android versions, mascot name, Bangumi logo
7. Before any public release: email info@densho810.com about Black Jack. Project Gutenberg's current catalog format is expected to end in 2027
