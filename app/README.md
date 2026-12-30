# Hakoon reader

A manga and book reader for language learners. OCR, the dictionary and standard translation run on the device, with no API keys. Nothing uses Claude.

- `index.html`, `css/app.css`: screens
- `js/app.js`: library, import, vocab, study and settings screens
- `js/files.js`: opens CBZ/ZIP, CBR (`vendor/unrar`), images, EPUB, PDF and TXT; books become pages of sentences, scans become pictures
- `js/cards.js`: what a flashcard shows and how it looks, shared by the app, the preview and Anki
- `js/anki.js`: AnkiConnect on a computer (send, study, sync) and AnkiMobile links
- `js/deck-file.js`: makes an .apkg deck with sql.js
- `js/lists.js`: reading lists on AniList, MyAnimeList, MangaUpdates, Kitsu and Bangumi. `js/progress.js` decides when they move up
- `js/sources.js`: Komga, Kavita, Suwayomi, Calibre and other OPDS catalogs (optional sign-in), and manga lists added by link
- `js/catalog.js`: titles, rankings, genres and characters from AniList, kept for a day
- `js/discover.js`: Discover rows, search and filters. `js/covers.js` draws the samples shown inside Claude
- `js/title.js`: the page of one title. `js/finder.js` looks for it in every source, `js/shelves.js` keeps what was added and read
- `js/series.js`: the chapters before and after the one being read, and new ones as they come out
- `js/far.js`: "How far have you read?". `js/adaptation.js`: where the anime stops, from MangaUpdates
- `js/downloads.js`: what is saved, saving ahead, clearing. `js/backup.js`: one file out and back. `js/report.js`: translation reports
- `js/level.js`: works out a reading level from the words on a few pages
- `js/own-dictionary.js`: dictionaries the reader imports (Yomitan ZIP)
- `js/image-type.js`: tells a picture's real type from its first bytes
- `js/reader.js`: full-screen reader (one page, two, or a strip to scroll), its panel, hands-free, reading ahead, hold-to-look-up window
- `js/words.js`, `js/affixes.js`, `js/parts.js`: traces a word to its dictionary form and explains each ending
- `js/first-meanings.js`: the commonest Spanish, French, Portuguese and German words, where the dictionary's first entry misleads
- `js/gloss.js`: what a translated word means, from the sentence it came from
- `js/target.js`, `js/ui.js`, `js/picture.js`: chosen language, shared helpers, showing pictures
- `js/ocr.js`: bubble finding and text reading. Replace `recognize` to use another engine
- `js/dict.js`: Japanese dictionary lookups and verb endings
- `js/translate.js`, `js/translate-worker.js`: offline page translation
- `js/dialects.js`: target languages and how each dialect is made. `js/dialect-rules.js`: word and ending swaps. `js/dialect-worker.js`: spoken Arabic model
- `js/study.js`: flashcard scheduling (FSRS)
- `js/db.js`: on-device storage
- `lang/`: Tesseract language data as base64 JSON
- `models/reading/`: PP-OCRv6 (Apache-2.0) text finder and Latin line reader, trimmed. Used for English by `js/line-reader.js` and `js/reading-worker.js`
- `js/native.js`: talks to the iPhone app around the page, when there is one; `js/known.js`: how much of a chapter is known; `js/turn.js`: page turns
- `dict/spell.bin`: known English spellings, from wordfreq (CC BY-SA 4.0)
- `js/scene.js`, `js/localizer.js`, `js/localize.js`, `js/idioms.js`, `js/brain.js`: whole pages translated by the large model in the iPhone app. `js/meaning.js`: whether a translation still says what the original said. `js/phone-test.js`: how much memory and time it takes on the phone at hand
- `js/order.js`: panels, reading order, and sentences that run over several bubbles
- `js/comic-lines.js`: lines comics say all the time, as people say them in ten languages and dialects, and who a line speaks to
- `js/plain-words.js`: comic idioms in plain English before translating, and set phrases per dialect. `js/everyday-words.js`: spoken Arabic words and meanings
- `dict/`: built by `tools/make-dict.py` and `tools/make-words.py` from JMdict and Wiktionary data (CC BY-SA 4.0, abridged)
- `models/`: Mozilla Firefox Translations models (MPL-2.0), from the `@langle/mt-*` npm packages. German, Japanese, Korean and Chinese output, and books in Spanish, French, Portuguese, German and Arabic, download theirs from jsDelivr at a fixed version
- `models/en-ar-dialects/`: English2Dialect by Guy Mor-Lan (MIT), vocabulary trimmed and made 8-bit. Palestinian/Jordanian, Syrian, Lebanese, Egyptian
- `dict/common.bin`: 9,000 most common words each for English, Japanese, Korean and Chinese, from wordfreq (CC BY-SA 4.0)
- `vendor/`: Tesseract.js (Apache-2.0), JSZip (MIT), Bergamot (MPL-2.0), ts-fsrs (MIT), node-unrar-js (MIT) with UnRAR by Alexander Roshal (freeware: may open RAR files in any software, not make them)
- `fonts/`: Inter, Baloo 2, Playpen Sans Arabic, Comic Neue, all SIL OFL. Nothing is fetched from Google
- `privacy.html`: keep it true whenever the app contacts a new address

There is no build step. Serve the folder with `python3 -m http.server` and open it.

`vendor/worker.min.js` has one local fix: `initialize` joins language codes, not language data,
so language files can be passed in from the page.

Not built yet: Android and iPhone packages, two-way sync with Anki.

## Manga lists

Someone can share a shelf as one JSON file, and readers add it with "From a link":

```json
{ "name": "My shelf", "titles": [{ "title": "My manga", "language": "ja", "direction": "rtl", "level": 1, "genres": ["Action", "Comedy"], "cover": "cover.jpg",
  "chapters": [{ "title": "Chapter 1", "file": "chapter-1.cbz" }, { "title": "Chapter 2", "pages": ["2/01.jpg", "2/02.jpg"] }] }] }
```

`level` runs from 0 (beginner) to 4 (advanced). Addresses can be relative to the list. The server has to allow other sites to read it (CORS),
unless the app runs natively.

## JavaScript source repositories

Paste a JSON manifest in **Add from a link**. Entries are recognized by their
fields, regardless of the hosting domain or filename. A manifest can contain
open catalog entries and JavaScript extensions, for example:

```json
{
  "name": "My sources",
  "sources": [{
    "id": "my-comics",
    "name": "My comics",
    "runtime": "javascript",
    "baseUrl": "https://comics.example.org",
    "jsUrl": "https://comics.example.org/source.js",
    "sha256": "<64 hexadecimal characters>",
    "lang": "en",
    "version": 1
  }]
}
```

Enable the sources you trust and have permission to read. Discover shows their
available catalogs, searches them and offers more results when supported.
A bundle must export a synchronous `SourceBundle` with `fetchPopular(page)`,
`fetchSearch(query,page)`, `getChapterList(url)` and `getPageList(url)`.
The checksum verifies bundle integrity, rather than the identity of its author.

The runtime isolates bundles from the main app and saved credentials. The
host brokers bounded, unauthenticated GET and POST requests to the source's
declared HTTPS origin. Image requests can also use public HTTPS asset URLs.
The updated Windows PC starter has a separate public-only relay; a normal
web deployment depends on the servers' browser access (CORS). Private,
credentialed, cross-origin catalog requests and arbitrary runtime APIs
are unsupported. A source can still be temporarily unavailable or return
an incompatible result. Re-import its manifest to review a changed bundle.

Tests: `node tests/extensions-unit.mjs` and `python tests/extensions.py`
(with Python Playwright and Chromium installed).
