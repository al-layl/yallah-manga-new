---
tags:
  - yallamanga
  - anki
updated: 2026-12-27
---

# Anki

AnkiWeb has no login for other apps. Three ways in:

| Way | Sends | Studies in our app | Limits |
|---|---|---|---|
| AnkiConnect on a computer | Yes, with pictures | Yes, answers go back | Anki must be open. Blocked inside Claude |
| AnkiMobile links | One card at a time, no pictures | No | Nothing comes back |
| Deck file | Everything | No | Inside Claude it saves as .zip, rename to .apkg on iPhone |

- Add-on code: `2055492159`. Address: `http://127.0.0.1:8765`. Version 6 of its API, which old and new add-ons both answer. The newer v1 API is not used.
- A phone that opens the app from the PC starter reaches Anki on that PC too.

## What the computer way does (`anki.js`, `anki-screen.js`)
- **Decks:** any deck, one inside it for each language if wanted, and cards already sent can be moved along
- **Note types:** our own `YallaManga` with the card design, or any of the reader's, with each field matched up. Changing it turns the cards sent before into the new type
- **Sending:** 25 at a time. An edited word updates its card, and tags added in Anki stay. When Anki has the word: add, leave or update
- **Coming back:** meanings, readings and translations edited in Anki change here. "Get my words back" rebuilds Vocab from our cards
- **Vocab:** new, learning, known, paused and due come from Anki, with counts for the deck
- **Studying:** any deck, with sounds, undo, pause, flag, start over and edit in Anki
- **Limits:** new cards and reviews a day. Our deck gets its own set of options, so other decks keep theirs
- **Sync** by hand or after sending and studying. Profiles can be switched

Left out on purpose: deleting whole decks, closing Anki, writing review history, and anything needing a path on the computer (package import and export).

## Tests
- `tests/run-anki.py` starts real Anki with the real add-on on a throwaway collection. `anki-real.py` checks the engine, `anki-look.py` clicks through the screens
- `tests/mockanki.py` stands in for an older add-on in the normal suite
- Anki refuses two sets of options with one name, and `sync` fails without an AnkiWeb account. Both are handled
