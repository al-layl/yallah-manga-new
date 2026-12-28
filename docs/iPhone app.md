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
- `ios/Engine/engine.cpp`: C++ around ONNX Runtime. `app/js/native.js` calls it. If it fails, the app falls back to the web engine by itself.
- What people keep is filed by iOS under `reader://app`. **Never change that address**, or everyone's library is gone. The same goes for `com.allayl.reader`. The name under the icon is `READER_NAME` in `ios/project.yml` and can change.
- The reading engine comes from Microsoft's package at nuget.org, because their own download address broke in November 2026. Its checksum is in `ios/prepare.sh`, and the build refuses any other file.

## Checks

- `ios/Check/check.sh`: rules, relay and engine, in real Swift, on Linux or a Mac.
- `ios/Check/serve.py` with `page.py` and `same.py`: the page with the app's engine, in a browser, and against the web engine.
- `ios/Tests`: the whole app on a simulated iPhone, at GitHub.
