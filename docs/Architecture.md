---
tags:
  - yallamanga
  - code
updated: 2026-12-26
---

# Architecture

| File | Job |
|---|---|
| `js/app.js` | Library, Vocab, study, You, all forms |
| `js/reader.js` | Full-screen reader, holding words, swiping |
| `js/files.js` | Opens every file type, cuts books into pages |
| `js/ocr.js`, `translate.js`, `dialects.js` | See [[Reading and translation]] |
| `js/words.js`, `affixes.js`, `parts.js`, `dict.js` | Dictionary form and colored parts |
| `js/cards.js` | Card fields, order and look, shared by app, preview and Anki |
| `js/anki.js`, `deck-file.js` | See [[Anki]] |
| `js/sources.js`, `lists.js`, `discover.js` | See [[Libraries and reading lists]] |
| `js/db.js` | IndexedDB, version 4 |

## Things that bite
- Total size limit is 256 MiB and about 1.2 MiB is free.
- iPhones can lose stored Blobs, so pictures are saved as bytes.
- EPUB pages are XML: `<title/>` read as HTML swallows the page.
- `vendor/worker.min.js` has a local fix (`t.data` to `t.code`).
- Anything from a file or website is escaped or set as text, never as HTML.

`YallaManga source.zip` in this folder has the code without the translation models, dictionaries and vendor files. Those are in the live app.
