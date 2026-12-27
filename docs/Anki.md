---
tags:
  - yallamanga
  - anki
updated: 2026-12-26
---

# Anki

AnkiWeb has no login for other apps. Three ways in:

| Way | Sends | Studies in our app | Limits |
|---|---|---|---|
| AnkiConnect on a computer | Yes, with pictures | Yes, answers go back | Anki must be open. Blocked inside Claude |
| AnkiMobile links | One card at a time, no pictures | No | Nothing comes back |
| Deck file | Everything | No | Inside Claude it saves as .zip, rename to .apkg on iPhone |

- Add-on code: `2055492159`. Address: `http://127.0.0.1:8765`.
- Study calls: `getDeckStats`, `findCards`, `cardsInfo`, `answerCards`, then `sync`.
- Our note type is `YallaManga`. The `Id` field stops duplicates.
- Cards from Anki are shown in a frame where scripts cannot run.

> [!warning] Not tested against the real thing
> The deck file was opened with Anki's own importer. AnkiConnect was only tested with `mockanki.py`, see [[Test the app]].
