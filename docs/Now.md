# Now
Updated 2026-12-27

## Built
- Manga (CBZ, ZIP, images) and books (EPUB, PDF, TXT), read and translated on the device
- Full-screen reader, swipe direction, hold a word for its core and colored endings
- Vocab, FSRS flashcards, card designer with preview, Anki deck file, AnkiConnect
- Discover rows: hot, popular, new, genres, levels. These are sample titles
- Libraries: Komga, Kavita, Calibre, OPDS, links, lists of sources. Free sources built in (`app/sources/free.json`). User-selected compatible JavaScript source manifests, verified against their checksums and isolated from app storage.
- Finishing a chapter raises progress on MyAnimeList, AniList, Kitsu and Bangumi
- Soft light look, dark option, the Sneak raccoon, transitions, matching dropdowns
- PC version for Windows, opened on a phone by QR code

## Never tried for real
- Windows itself, an iPhone, real tracking accounts, real AnkiConnect, real Komga or Kavita
- Real scanned manga. Korean and Chinese text reading. Live third-party extension catalogs have not been verified; format compatibility and the synthetic runtime tests are checked.
- Downloads from the free sources (their addresses were checked). The Black Jack files are probably very large
- Calibre was tested with a real server

## Limits
- Inside Claude the app cannot contact other sites. Libraries, free sources and tracking need the PC version. Standalone browser extension access also depends on the source allowing CORS; the updated PC starter provides its restricted relay.
- Dialects and German need Claude, so they do not translate in the PC version

## Next
1. Hear how the PC version runs on Windows and the phone, and fix what breaks
2. Next chapter: finishing one goes straight to the next (offered, not started)
3. More legal sources. Ask which languages first
4. AniList and MyAnimeList app IDs, which the owner has to register (AniList redirect: `https://anilist.co/api/v2/oauth/pin`)
5. Later: own website, iPhone and Android versions, mascot name, Bangumi logo
6. Before any public release: email info@densho810.com about Black Jack. Project Gutenberg's current catalog format is expected to end in 2027
