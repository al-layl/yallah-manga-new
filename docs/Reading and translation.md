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

## Whole pages, by the large model on the phone (iPhone app only, optional download)
- What: Gemma 4 (Apache 2.0) run by llama.cpp (MIT), in `ios/Engine/brain.cpp` and `ios/Sources/Brain.swift`. **Best** is E4B at Q4_K_M, 5.0 GB, for phones with 8 GB of memory. **Light** is E2B, 3.1 GB, from 6 GB. Both are fetched once from Hugging Face at a fixed commit and checked by SHA-256. After that nothing uses the network.
- Who does what: `brain.js` asks, `scene.js` builds the question and checks the answer, `localize.js` holds the voice, one example page and the giveaway words of every dialect, `idioms.js` explains sayings, `localizer.js` keeps the names of a series (`glossary:` in the `catalog` store).
- The question: rules and example (kept in the model's memory between pages), title, names with who is a man or a woman, the last lines of the page before, what the sayings mean, the numbered bubbles.
- The answer has a fixed shape (GBNF): every number once, one line each, limited length, and no Latin letters in Arabic, Japanese, Korean or Chinese.
- Every bubble has an `id`. Lines are shown as they are written.
- Checks without a model (`faults`): missing, not translated, wrong script, wrong dialect, *vous* to a friend, names written another way, repeats, copied from the example. Only failed lines are asked again, once, with the reason. What still fails goes to the small translators.
- From Japanese, Korean and Chinese it goes straight to the language wanted, not by way of English. The small translators still go through English.
- Two pages ahead, not three. A hot phone or low memory means the small translators; saving power means Light or the small ones. The model is let go after 90 seconds, in the background, and when memory runs short.
- Tried and left out: a second pass where the model proofreads its own page (18 scenes: no change or damage), and the 2-bit “mobile” files of the same model (copied the English or the example).
- `inOrder` and `panelsOf` in `order.js`: panels are cut out along the gaps, then read in the book's direction. Sentences that run on (“SO YOU WERE…” “…GOING TO”) show which direction that is.
- Without the large model, a sentence over two or three bubbles is still translated as one and shared out: `translateTogether`.
- When memory runs short with Best, Light takes over if it is there, then the small translators. A warm phone reads one page ahead instead of two.
- **Not tried on a real iPhone yet**: speed, heat, battery, and whether Best fits in 8 GB. You → Better translations → Test this phone measures it (see `iPhone app.md`).

## The benchmark (`tests/quality/`)

- `scenes.json`: eight short scenes of our own, six lines each, six from English and two from Japanese, into nine languages and dialects, with a reference translation for each line. **The references were written by Claude and no native speaker has checked them.** Four scenes are `tune`. The other four are `unseen`: they only show whether a change helps in general. Never put a line from either into prompts, sayings or examples.
- `score.mjs`: likeness to the reference in letters (chrF, 0 to 100), and flaws that need no opinion: wrong dialect, wrong script, a capital in the middle of a sentence that runs on, marks lost or added, much longer or shorter than the original, and known word-for-word renderings of sayings. A good translation in other words also scores low, so likeness only tells better from worse over many lines.
- `measure.mjs`: runs it against a model and compares with `baseline.json`. A fall of more than 5 points or 2 flaws in a language fails. `--keep` stores new marks.
- `pages.py`: draws the English scenes as pages in four styles (plain, tiny letters, white on black, bubbles run together), and checks that every bubble is found, whole, in order and with an id of its own. It also runs the small translators for `measure.mjs --answers`.
- Marks on 2026-12-28, likeness on tune and unseen scenes: Best 56.7 and 56.6, small translators 44.5 and 46.2. Before and after the general changes of that day (more sayings explained, who a line is said to, nothing added), Light went from 53.0 to 53.1 and from 52.8 to 53.4: no harm, and no gain that this measure can show.
- Slips that remain: Light still takes some sayings word for word, and Best likes to end a line with a question that was not there (*¿verdad?*, *non ?*).
- `refs.mjs`: the references have to pass the app's own rules, or a rule is wrong.
