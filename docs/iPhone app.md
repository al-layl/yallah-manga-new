# The iPhone app

The app in `app/` runs inside a small iPhone app, in `ios/`. Finding and reading lettering, and spoken Arabic, are done by a part written for the phone itself (`ios/Engine`), on several cores. The rest is the same as everywhere else.

It is built on a Mac at GitHub, so no Mac is needed at home.

## From buying the account to a build on a phone

Each step is done once. Only step 6 is repeated for each new version.

1. **Join the Apple Developer Program** at developer.apple.com/programs ($99 a year). Turn on two-step sign-in for the Apple account first. Approval can take a day or two.
2. **Register the app's ID.** developer.apple.com/account, Identifiers, +, App IDs, App. Description: Reader. Bundle ID: Explicit, `com.allayl.reader`. No capabilities need ticking.
3. **Create the app.** appstoreconnect.apple.com, Apps, +, New App. Platform iOS, any free name (it can change until release), English, Bundle ID `com.allayl.reader`, SKU `reader`.
4. **Make a key and give it to GitHub.** App Store Connect, Users and Access, Integrations, App Store Connect API, Team Keys, +. Name: GitHub. Access: **Admin** (signing in Apple's cloud needs it). Download the file. Apple gives it only once.
   On GitHub open the repository, Settings, Secrets and variables, Actions, New repository secret, and add these. Type them there only, never in a chat or a file here.

   | Name | What goes in it |
   |---|---|
   | `APPLE_KEY` | everything in the downloaded `.p8` file, opened in Notepad |
   | `APPLE_KEY_ID` | the Key ID beside the key |
   | `APPLE_ISSUER_ID` | the Issuer ID above the list of keys |
   | `APPLE_TEAM_ID` | the Team ID, at developer.apple.com/account under Membership details |
   | `APP_IDS` | `{"mal":"…","anilistReturns":"…"}` with the client IDs of the reading-list sites (step 5) |

5. **Let the reading-list sites send people back to the app.**
   - MyAnimeList, Account settings, API, Edit: App Redirect URL needs one line for each address: `http://localhost:8787/` and `yallamanga://login`. An address that is not listed gives `invalid_client`.
   - AniList takes one address per client: make a second client with the redirect `yallamanga://login`. Its ID is the `anilistReturns` one.
6. **Send a build.** On GitHub: Actions, iPhone app, Run workflow, tick Send to TestFlight, Run. About half an hour. Apple then checks it for a few minutes to an hour.
7. **Install it.** App Store Connect, the app, TestFlight, Internal Testing, +, add yourself. Install TestFlight from the App Store and open the invitation.

**Internal testers** (up to 100, each needs a role in App Store Connect) get builds without a review. **External testers** (up to 10,000, by link) need Apple's beta review for the first build, and a contact, a description and the privacy policy's address.

## If it goes wrong

- *Cloud signing permission error*: the key is not an Admin key. Make another.
- *No profiles for com.allayl.reader*: step 2 is missing, or the ID was typed differently.
- *Agreements*: App Store Connect, Business, accept the newest agreement.
- The self-test failed: open the run, download `iphone-check`. The line that starts with `CHECK` in `test.log` says what.

## What Apple may object to

- Extensions are JavaScript that people add by address (guidelines 2.5.2 and 4.7). Fine for internal testers. Before a public release either leave them out of the iPhone app or be ready to argue for them.
- Content: the app ships with none, and lists no outside sources by itself. Keep it so, and say it in the review notes.
- The app is about 350 MB, so the App Store asks before downloading it over a mobile network.

## How it fits together

- `ios/Sources/Rules.swift`: which addresses the app answers to and goes to. `Relay.swift`: the same two doors as the PC starter. `AppFiles.swift`: answers the page. `Screen.swift`: the web view, sign-in, sharing.
- `ios/Engine/brain.cpp` and `ios/Sources/Brain.swift`: the optional large model, run by llama.cpp. `prepare.sh` builds llama.cpp from one fixed commit, about ten minutes the first time, and the build keeps it after that.
- `ios/Sources/Memory.swift`: what the app takes (`phys_footprint`, the number iOS judges by), what is left (`os_proc_available_memory`), and how warm the phone is.

## Heat

One place decides: `PACE` in `js/brain.js`, by what iOS says. Warmer counts at once, cooler only after 20 to 90 seconds.

| iOS says | Pages ahead | Rest before each | The model |
|---|---|---|---|
| nominal | 2 | 0.8 s | full speed |
| fair | 1 | 4 s | idles a quarter of the time |
| serious | none, and a page has to stay 1.2 s | | idles half of the time |
| critical | none | | off: the quick translator, and the page is done again when it is cool |

- Reading and translating take turns when the large model is there, except for the page in view. Before, they ran side by side, three pages ahead, whatever the heat.
- Turning the page stops the answer in the engine itself, also while it reads the question (`yalla_brain_hush`, between pieces of 256 tokens). Lines that are done are kept and not asked again. A model that is being loaded is loaded to the end, because the next page needs it.
- A question that is taken back before its turn never starts, and never stops the one after it (`Brain.cancel`).
- Two threads instead of four beside the graphics chip. **A guess: not measured on an iPhone.**
- `tests/heat.py` tries all of this on a made-up phone. How warm a real one gets, only Test this phone can tell.

## The large model and memory

- The size of the file says little. Light is a 3.1 GB file. On Linux it held 0.25 GB of its own and looked into 1.5 GB of the file, which the system can take back; a table of 1.6 GB is only read a few rows at a time. Best, a 5.0 GB file, held 0.4 GB and looked into 3.0 GB. The first guess counts all of it: 1.9 GB for Light, 3.5 GB for Best.
- **Measured on an iPhone with 6 GB (2026-12-29, build 7.1, Light):** iOS lets the app use 3.22 GB, and counted only 0.28 GB for the model, so the file does not count. Loading 2.4 s, 21.7 tokens a second written, first page 6.9 s, the next 2.8 s, warm at the start. The heat test has not been run yet. The reading speed it gave was wrong: the graphics chip says yes before it is done, so `llama_synchronize` now comes before every time that is taken.
- The guess for Best is still not offered on that phone. It would fit by this count, but its 3 GB have to stay in real memory while it works, and twice the work is twice the heat.
- Before loading: what is left has to cover that, plus 450 MB. After the first answer the guess is replaced by what was measured on that phone (`models/seen.json`). A model that can never fit in what iOS allows the app is not offered.
- While loading it looks every 10 ms and stops under 450 MB left. While writing, every 50 ms and under 250 MB. Then the model is let go and the next smaller translator does the page. It also stops when iOS calls the phone critically hot.
- A mark on disk (`models/working`) is there only while the model works. If the app finds it when it starts, it was ended in the middle, and that model waits for 600 MB more than there was then.
- Every one of these was tried on Linux with a made-up shortage (`check.sh`), not with a real one on an iPhone.
- You → Better translations → **Test this phone** translates two pages of its own and shows memory, speed and heat. The **10-minute heat test** turns a page every 15 seconds, as in reading, with the same rests, and stops when the phone is far too hot. Keep the app open and off the charger.
- `ios/Engine/engine.cpp`: C++ around ONNX Runtime. `app/js/native.js` calls it. If it fails, the app falls back to the web engine by itself.
- What people keep is filed by iOS under `reader://app`. **Never change that address**, or everyone's library is gone. The same goes for `com.allayl.reader`. The name under the icon is `READER_NAME` in `ios/project.yml` and can change.
- The reading engine comes from Microsoft's package at nuget.org, because their own download address broke in November 2026. Its checksum is in `ios/prepare.sh`, and the build refuses any other file.

## Checks

- `ios/Check/check.sh`: rules, relay and engine, in real Swift, on Linux or a Mac.
- `ios/Check/serve.py` with `page.py` and `same.py`: the page with the app's engine, in a browser, and against the web engine.
- `ios/Tests`: the whole app on a simulated iPhone, at GitHub.
