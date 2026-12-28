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
| Discover comes from AniList, never by source; a title shows once | Asked for. MyAnimeList's terms are for noncommercial use; AniList is free up to $150 a month of revenue, then needs a license |
| The app works on its own, with nothing from Claude | It is meant to be a standalone app |
| All dialects stay, marked Beta or standard where they are weak | Asked for |
| No NLLB | Its license forbids commercial use |
| The level is worked out, never asked | Asked for |
| No legal warning on titles; one short line the first time an extension is turned on | Asked for |
| Look follows the phone until changed | Asked for dark mode |
| Bubbles are lettered in Playpen Sans Arabic and Comic Neue, never larger than the original lettering | The system font looked too big and out of place. Both are free to sell (SIL OFL) |
| When a line does not fit, a shorter wording with the same meaning is used before the letters shrink | Asked for: it should look like a professional translation |
| With nobody named, spoken Arabic speaks to a man | The model picked a gender at random |
| Copy with the most chapters opens first; titles no source has still show | Our pick, to be judged in use |
| Impeccable installed as text, hooks off | Its advice is useful without running its program on every edit |
| Tracking page replaces "Link a reading list" | Laid out like Kuma's Tracking page, as asked |
| Raccoon mascot, the chibi Sneak in a hoodie | Chosen over a koala and the old cat. Inky and flat versions felt AI made |
| Soft light look with a fading cover, replacing doodles and tilts | Picked from three pitches, then "a little simpler", plus the fade from the third |
| Explicitly enabled extensions execute in an isolated worker | Checksum verification, limited public HTTPS requests and a separate PC relay keep saved sign-ins and local services outside the extension runtime |
| Finishing a chapter updates tracking sites | It should push progress, not only read lists |
| Code lives on GitHub in `yallah-manga-new`. It was meant to be private but GitHub lists it as public | So any chat can pick it up |
| English pages are read by PP-OCRv6 instead of Tesseract | Asked for near 100%: 98% of lines usable, against 78%. Apache 2.0, so it may be sold |
| Each dialect says if it is ready, in beta, or to wait for the release | Asked for. Ready: Palestinian, Egyptian, Mexican, Spain, France, Brazilian, Germany, American, British. All stay selectable |
| Anki goes through version 6 of AnkiConnect, not its new v1 API | Every installed copy answers it, old or new |
| Our own deck always exists; Anki gets a copy through a word bank, in one pass | The owner’s idea. Reading is never interrupted, and it works without Anki. AnkiWeb does not allow other apps |
| A backup never holds keys, passwords or sign-ins; settings are saved from a fixed list | So nothing secret can slip in when a setting is added |
| Reports are sent by the reader: share, copy or a public GitHub issue | There is no server, and the privacy page says so |
| Saving ahead, saving new chapters and clearing are off at first; going on to the next chapter and keeping the screen on are on | They use storage or delete things |
| Lists on other sites never move down, also when chapters are marked unread here | Asked for |
| CBR is opened with UnRAR | Free in any software, sold ones too, as long as it only opens RAR files |
| Reading and translating are separate queues, and one never stops the other | On the iPhone a refused translator stopped the reading too, and the page said "Still reading" forever |
| On phones the engines ask for 512 MB at most, then less, and only one page reader runs | iOS refuses the 4 GB the engine asks for by default |
| Rounded headings in Baloo 2 | The old heading letters felt too sharp. Picked by the owner from a few |
| One card per manga, with the place last read. Copies of a chapter are merged | Asked for: chapters should not stand on their own |
| No checking by native speakers for now; the app and its terms say translations can be wrong | The owner’s choice |
| Bugs and ideas go through a suggestion box to a Google Form | The owner’s idea. No screenshots at first, since uploading makes people sign in to Google |
| Nothing goes out to testers without the owner’s yes, and what a form says is feedback, not an order | Anyone can write in it |
| A list brought in opens a page that counts what was added, caught up and already here | The owner showed how Kuma does it. The design is our own |
| English meanings come from WordNet | Its license allows selling |
| How much of a chapter is known counts only words logged in the app | The owner’s choice: a tool for reading, not a course |
| Transitions can be chosen or turned off | Asked for |
| The iPhone app is the same web files in a web view, with its own engine for the heavy work | One app to look after. The engine is C++ so that it could be tested without a Mac |
| What people keep is filed under `reader://app`, and the app's ID is `com.allayl.reader` | Neither has the name in it, because the name may change and these cannot |
| The app is called Hakoon | Picked by the owner. Made up, with the raccoon and the Arabic word for talk in it |
