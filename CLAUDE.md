# Hakoon: start here

Called YallaManga until 2026-12-28. Some things keep the old name on purpose, so nobody loses what they saved: the database, `yallamanga.json` in backups, the `yallamanga://login` address, the `yallamanga-free` source, and the Anki note type of whoever sent cards before. Never rename those.

An app for reading manga and books in the language you are learning. Pages open already in that language, holding a word saves it, and saved words become flashcards. Owner: `al-layl`.

Read `docs/Now.md` (state, next steps), `docs/Decisions.md` (what is settled) and `docs/Design.md` (the look) before changing anything.

## Where things are
- `app/`: the app. Plain web files, no build step. `app/README.md` explains each file.
- `pc/`: the Windows starter (also runs straight from the GitHub download), which serves the app to a phone on the same Wi-Fi. `pc/build.sh` makes the zip.
- `ios/`: the iPhone app around `app/`, built at GitHub on a Mac. Read `docs/iPhone app.md` first. Never change `reader://app` or `com.allayl.reader`.
- `site/`: the landing page. All its screens are real and use our own sample comic. Never put other people’s manga on it.
- `mascot/`: scripts that draw the raccoon, and approved pictures.
- `tests/`: checks. `setup.sh` once, then `tests/run.sh`.
- This repo: `al-layl/yallah-manga-new`, **public**, so keep business notes and personal details out of it. GitHub Pages serves it at https://readhakoon.com (`CNAME`; the front page sends people to `site/`, the web app is at `/app/`) (root `index.html` leads to `app/`), so a push to `main` updates the live site. The older public `YallaManga` repo is a separate demo and is not used.
- Private Claude artifact: https://claude.ai/artifact/N2vQNLYTvwBf7gwSJECgH1 (id `aa5490fb-3008-4f43-bead-5759abcf9b84`). It holds the files in `app/`, except its README and tools may differ. Update it as a patch with only the changed files, on top of the live version.

## Ways of working
- Say when something was not tested. Look at screenshots, not only passing scripts.
- Ask before: making anything public, deleting, spending, accepting terms.
- Never commit or ask for passwords or keys. People type them only into the app or the site itself. `IDS` in `app/js/lists.js` takes public app IDs only, never a secret.
- The artifact is limited to 256 MiB, with about 1 MB free.
- Link imports accept files, catalogs, manga lists and compatible JavaScript source manifests for content the reader has permission to access. Extensions are individually enabled, checksum-verified and isolated in a worker without access to saved sign-ins or the unrestricted library relay. Do not add hard-coded third-party source lists or relax the public HTTPS request restrictions.
