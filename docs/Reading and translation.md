---
tags:
  - yallamanga
  - ocr
updated: 2026-12-27
---

# Reading and translation

- English text reading: PP-OCRv6 (`line-reader.js`, `reading-worker.js`), 7 MB, run by ONNX Runtime. On 15 real pages (171 lines) 98% of lines came out usable; the old reader managed 78% on 10 of them.
- Japanese, Korean and Chinese text reading: still Tesseract with our own bubble finder. Tesseract also steps in when the new reader fails.
- Finding text: closed bubbles in `ocr.js`; captions, open bubbles and white on black in `text-finder.js`. `read-fix.js` mends misread English. Lines are laid side by side before reading, because short last lines were dropped.
- Lettering: `letterer.js` shapes lines to the bubble, at the size of the original lettering.
- Names come from AniList (`names.js`), are swapped for plain ones before translating and put back after. Shouts and stutters: `speech.js`.
- `EDITION` in `translate.js` and `PAGE_VERSION` in `reader.js` go up when results improve, so old pages are done again.
- Idioms (*bunch of chickens*) are put in plain English first, and set phrases (*damn it*) have each dialect's own words: `plain-words.js`.
- Holding a word: `spoken-words.js` and `everyday-words.js` first, then the dictionary. Names say they are names. Where bubbles overlap, the nearest word wins.
- Translation: Mozilla's offline models. From Japanese, Korean and Chinese to English, and from English to Arabic, Spanish, French and Portuguese. Others go through English.
- No offline route (Spanish to English, for example): the original is shown, and words can still be looked up.
- German, Japanese, Korean and Chinese output: the same kind of model, fetched from jsDelivr the first time.
- Spoken Arabic: English2Dialect (MIT), run by ONNX Runtime. Letters P, S, L, E pick the dialect. Asked one sentence at a time, following the 4 likeliest wordings.
- Short lines said all the time (*damn it*, *shut up*) are fixed phrases in every language: `setPhrase` in `plain-words.js`.
- Whole comic lines whose words mislead (*that was close*, *count me in*) are in `comic-lines.js`, one row per line with every language.
- Bubbles are translated a sentence at a time. English has one *you*: when the answer speaks to a stranger or a crowd and the line does not (no *sir*, no *you guys*), it is asked again with a friend's name in front (*Dude, …*), which is then taken off. Spanish, French, German and Arabic. Japanese and Korean still mix polite and plain endings.
- Tried and left out: bigger search in the same models (new mistakes, twice as slow), larger open models (dropped sentences), and small chat models on the phone (wrong meanings, very slow).
- Names in Japanese, Korean and Chinese: stand-ins such as Tom go through the translator and are swapped back, with the Korean ending that fits.
- Stages: `stageOf` in `dialects.js`. No label is ready, beta reads well but nobody who speaks it has judged it, wait is not good enough. Translating into Japanese, Korean and Chinese is beta as a whole.
- Other dialects: `dialect-rules.js`, swaps after the standard translation.
- Dictionaries: JMdict and Langle word data, CC BY-SA. Keep the credits.
