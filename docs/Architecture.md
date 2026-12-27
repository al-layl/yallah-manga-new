---
tags:
  - yallamanga
  - code
updated: 2026-12-27
---

# Architecture

| File | Job |
|---|---|
| `js/app.js` | Library, Vocab, study, You, all forms, saving chapters |
| `js/reader.js` | Full-screen reader, holding words, swiping |
| `js/catalog.js` | AniList rows, search, characters. Kept for a day |
| `js/discover.js`, `title.js` | Discover, and the page of one title |
| `js/finder.js`, `shelves.js` | Looks for a title in every source; what was added and read |
| `js/level.js` | Reading level from the words on a few pages |
| `js/extensions.js` | Source scripts in a sealed worker, asked for whole lists at once |
| `js/translate.js`, `dialects.js`, `dialect-rules.js`, `dialect-worker.js` | See [[Reading and translation]] |
| `js/files.js`, `image-type.js`, `ocr.js` | Opens files, tells picture types, reads text |
| `js/text-finder.js`, `read-fix.js`, `letterer.js`, `names.js`, `speech.js`, `spoken-words.js`, `everyday-words.js`, `plain-words.js`, `line-reader.js`, `reading-worker.js` | See [[Reading and translation]] |
| `js/motion.js` | Moving between screens |
| `js/words.js`, `affixes.js`, `parts.js`, `dict.js`, `own-dictionary.js` | Dictionary form, colored parts, imported dictionaries |
| `js/cards.js`, `anki.js`, `anki-screen.js`, `deck-file.js` | See [[Anki]] |
| `js/sources.js`, `lists.js`, `progress.js` | See [[Libraries and reading lists]] |
| `js/db.js` | IndexedDB, version 5 |
| `pc/parts/Starter.cs` | Windows starter: serves the app, two relays, tells an old copy from a new one. C# 5 only |

## Things that bite
- iPhones can lose stored Blobs, so pictures are saved as bytes.
- EPUB pages are XML: `<title/>` read as HTML swallows the page.
- Data belongs to one address. `localhost:8787`, `localhost:8788` and the Wi-Fi address each have their own.
- Plain http has no `crypto.subtle`, so checksums have a fallback.
- The starter can be compiled and run on Linux with `mcs -langversion:5` and `mono`.
- `vendor/worker.min.js` has a local fix (`t.data` to `t.code`).
- Anything from a file or website is escaped or set as text, never as HTML.
