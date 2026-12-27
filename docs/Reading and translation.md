---
tags:
  - yallamanga
  - ocr
updated: 2026-12-27
---

# Reading and translation

- Text reading: Tesseract with our own bubble finder. Japanese, Korean, Chinese and English pictures.
- Finding text: closed bubbles in `ocr.js`; captions, open bubbles and white on black in `text-finder.js`. `read-fix.js` mends misread English. Lines are laid side by side before reading, because short last lines were dropped.
- Lettering: `letterer.js` shapes lines to the bubble, at the size of the original lettering.
- Names come from AniList (`names.js`), are swapped for plain ones before translating and put back after. Shouts and stutters: `speech.js`.
- `EDITION` in `translate.js` and `PAGE_VERSION` in `reader.js` go up when results improve, so old pages are done again.
- Translation: Mozilla's offline models. From Japanese, Korean and Chinese to English, and from English to Arabic, Spanish, French and Portuguese. Others go through English.
- No offline route (Spanish to English, for example): the original is shown, and words can still be looked up.
- German, Japanese, Korean and Chinese output: the same kind of model, fetched from jsDelivr the first time.
- Spoken Arabic: English2Dialect (MIT), run by ONNX Runtime. Letters P, S, L, E pick the dialect. Asked one sentence at a time, following the 4 likeliest wordings.
- Other dialects: `dialect-rules.js`, swaps after the standard translation.
- Dictionaries: JMdict and Langle word data, CC BY-SA. Keep the credits.
