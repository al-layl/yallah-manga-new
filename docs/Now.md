# Now
Updated 2026-12-27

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
- Hosted copy on GitHub Pages. Extension sources and libraries at home need the PC version

## Never tried for real
- An iPhone with the new version. The new starter runs on the owner's Windows PC.
- Real tracking accounts, real Komga, Kavita or Suwayomi. MangaUpdates was asked for real for anime endings, never signed in to
- Real scanned manga. Korean and Chinese text reading. Live third-party extension catalogs have not been verified; format compatibility and the synthetic runtime tests are checked.
- Free sources: Pepper&Carrot was opened for real. The Black Jack files are probably very large
- Calibre was tested with a real server

## Limits
- Inside Claude the app cannot contact other sites. Libraries, free sources and tracking need the PC version. Standalone browser extension access also depends on the source allowing CORS; the updated PC starter provides its restricted relay.
- The app no longer fits the Claude artifact's 256 MiB limit. The PC version is the main one

## Next
1. Hear how the new reading feels on the phone: speed and memory
2. The app's own buttons and texts in more languages. They are English only, which a native iPhone app should fix first
3. Only in an iPhone app: widgets, Siri, notifications while closed, saving in the background, locking the rotation
4. More legal sources. Ask which languages first
5. AniList and MyAnimeList app IDs, which the owner has to register (AniList redirect: `https://anilist.co/api/v2/oauth/pin`)
6. Later: own website, iPhone and Android versions, mascot name, Bangumi logo
7. Before any public release: email info@densho810.com about Black Jack. Project Gutenberg's current catalog format is expected to end in 2027
