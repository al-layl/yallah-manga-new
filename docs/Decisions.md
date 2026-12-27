---
tags:
  - yallamanga
  - decisions
updated: 2026-12-27
---

# Decisions

| Decision | Why |
|---|---|
| Plain web app, no build step | Runs anywhere, easy to move |
| Reading and translation on the device | It has to be free |
| Page stays in the language being learned while a word is held | The page used to flash back to the original |
| Save the core word, color its endings | Asked for in every language |
| Yomitan is a reference for behavior only | It is GPL, so no code was copied |
| Source-neutral manifest support | Readers may add compatible repositories for content they have permission to access. No built-in third-party repositories. |
| Kuma is a layout reference only | No copied branding |
| Discover is rows: hot, popular, new, genres, levels | The level picker on top was not wanted |
| Impeccable installed as text, hooks off | Its advice is useful without running its program on every edit |
| Tracking page replaces "Link a reading list" | Laid out like Kuma's Tracking page, as asked |
| Raccoon mascot, the chibi Sneak in a hoodie | Chosen over a koala and the old cat. Inky and flat versions felt AI made |
| Soft light look with a fading cover, replacing doodles and tilts | Picked from three pitches, then "a little simpler", plus the fade from the third |
| Explicitly enabled extensions execute in an isolated worker | Checksum verification, limited public HTTPS requests and a separate PC relay keep saved sign-ins and local services outside the extension runtime |
| Finishing a chapter updates tracking sites | It should push progress, not only read lists |
| Code lives in a private GitHub repo, new and separate from the old public one | So any chat can pick it up |
