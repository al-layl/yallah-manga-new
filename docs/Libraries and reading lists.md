---
tags:
  - yallamanga
  - connections
updated: 2026-12-27
---

# Libraries and reading lists

## Libraries
- **Komga** and **Kavita**: own API and key
- **Suwayomi**: its GraphQL, only titles in its library. Basic sign-in or none; its newer login page is not supported
- **Calibre**, Calibre-Web, Stump, Ubooquity: OPDS, optional user name and password
- **Links**: a file, an OPDS catalog, or our own list format
- **Cannot connect**: Apple Books, copy-protected Kindle and Kobo books, Libby, Hoopla, Palace
- **Audiobookshelf**: not supported, reported to have no OPDS

## Calibre, checked against a real server (7.6)
- The person has a `Calibre Library` folder on their Windows PC, so Calibre comes first.
- Its first page lists ways to sort, not books, and pages hold 30. The app follows "By Newest" and every next page.
- Series and tags come from the entry's text (`SERIES: Name [3]`). A series shows as one title with its books in order.

## Lists of sources
The person wanted lists laid out like the inkcrate community list. The app reads `{ name, sources: [{ name, baseUrl, lang, format, url }] }`.
- Formats: `opds`, `calibre`, `titles` (our own manga list, by address or written inside), `peppercarrot`.
- Any site is accepted. There is no allowed or blocked list. The site has to offer its titles itself in one of those formats.
- Compatible extension manifests use `runtime: "javascript"`, `id`, `name`, `baseUrl`, `jsUrl` and `sha256`. The reader chooses which extensions to enable. Bundles are verified and run in isolation; the PC starter offers a separate public HTTPS relay. Sources without a supported format or checksum are skipped.
- `{lang}` in an address becomes the language being learned. `search` takes `{searchTerms}`.
- A plain web page is accepted when it names an OPDS catalog in its head.

`sources/free.json` ships with the app, under Discover and You as "Free manga and books":
- **Pepper&Carrot** (CC BY 4.0), its own episode list. Japanese, Korean, Chinese or English pages, else English translated.
- **Give My Regards to Black Jack**, 13 volumes in Japanese and English from densho810.com/free. Title and author must stay visible. Terms ask for an email to info@densho810.com within a month of publishing a use, so do that before the app goes public.
- **Project Gutenberg**, by language. It says its XML catalog should end in 2027.
- **textos.info**, Spanish.
- Aozora's catalog mirror was down on 2026-12-27.
Addresses were looked at in a browser. Downloads were only tested with stand-ins.

## PC starter
A zip for Windows: `Start Hakoon.bat` runs `parts/start.ps1`, which builds `parts/Starter.cs` with what Windows already has. Source in `tools/pc-starter/` in the source zip.
- Serves the app to the home network on port 8787, and shows a code to scan.
- Relays the app's requests to the library, lists and Anki. A separate public-only relay serves enabled extensions without forwarding sign-ins. Needs a key made at each start, answers private addresses only, and refuses a request that names it by anything but a number address or localhost.
- Tested here with PowerShell 7 on Linux and the C# 5 setting, never on real Windows.
- A page over plain http has no `crypto.subtle` or clipboard, so `deck-file.js` has its own SHA-1.
- What is saved on the phone belongs to that exact address. If the PC's address changes, the phone starts empty.

## Reading lists
What the person wants: finish a chapter, and the list moves up by itself, on every site signed in to. The first version only read lists, which was a misunderstanding.

- `js/progress.js` decides when, `js/lists.js` talks to the sites. Switch: Tracking, "Update my lists as I read".
- Reaching the last page marks a book `done`. Chapter and volume come from its title, or from the library it came from.
- Nothing is queued: finished chapters are compared with what each site was told, so offline or failed updates are retried.
- Progress is never lowered. Finished when the site's own total is reached.
- An unclear title is asked about once under "Needs your help".

| Site | Sign in | Needs |
|---|---|---|
| AniList | code from its page, pasted into the app | our app ID; redirect `https://anilist.co/api/v2/oauth/pin` |
| MyAnimeList | its own page, then back to the app (PKCE plain) | an app ID, and a relay: it does not answer web pages |
| MangaUpdates | user name and password, used once, not kept | a relay. Takes one change every five seconds. Lists 0 reading, 2 complete |
| Kitsu | email and password, used once, not kept | nothing |
| Bangumi | access token from `next.bgm.tv/demo/access-token` | nothing |

- App IDs come from `app/app-ids.json`, which git ignores. Readers are never asked for one. Without the file, those two sites say that signing in is not set up in this copy. Never put a secret there.
- The relay comes from the PC starter, below. `js/relay.js` uses it for every outside request when it is there.
- None of it works inside Claude, which blocks other sites. Tested with stand-ins only, never with real accounts.
- A MyAnimeList export file can still be imported, reading only.
- MangaUpdates is not there: not checked for signing in yet.
