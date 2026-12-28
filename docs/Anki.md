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
| iPhone or iPad | The word bank as one deck file, with pictures. AnkiMobile opens it, then Import. Or one card at a time by link, without pictures | No | In our own iPhone app the share list says that Anki took the file, and a link comes back by itself. Neither says whether Import was pressed |
| Deck file | Everything | No | Inside Claude it saves as .zip, rename to .apkg on iPhone |

- Add-on code: `2055492159`. Address: `http://127.0.0.1:8765`. Version 6 of its API, which old and new add-ons both answer. The newer v1 API is not used.
- A phone that opens the app from the PC starter reaches Anki on that PC too.

## Two decks and a word bank
- Every saved word stays in our own deck, scheduled here with FSRS. Anki gets a copy. The two schedules are separate
- Vocab has **Study here** and **Study in Anki**. "I mostly study in" picks which comes first, and whose counts and badge show
- Saved words wait in the word bank in Vocab until they are sent in one pass. A word can be kept out of Anki. Sending each word right away is a setting
- The rocket has two drawings: ready for takeoff, and parked when there is nothing to send. Without a connected Anki nothing is counted
- In the iPhone app a deck that Anki took empties the bank at once. "Put them back" undoes it, for when Import was not pressed
- A deck file marks words `file:`, a link `phone:`, a computer `computer:`. A word sent by link is never sent again, since it would double

## What the computer way does (`anki.js`, `anki-screen.js`)
- **Decks:** any deck, one inside it for each language if wanted, and cards already sent can be moved along
- **Note types:** our own `Hakoon` with the card design (`YallaManga` for whoever sent cards under the old name), or any of the reader's, with each field matched up. Changing it turns the cards sent before into the new type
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
- Anki refuses an answer ("not at top of queue") while the same deck is open in it. Asking again works, see `answer` in `anki.js`
- A deck file brought into an Anki that already has our note type from AnkiConnect makes a second one, with a `+` after its name. The cards are fine, but the app does not find them by note type
- Anki refuses two sets of options with one name, and `sync` fails without an AnkiWeb account. Both are handled
