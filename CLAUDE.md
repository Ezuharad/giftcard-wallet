# Goucher — notes for Claude

A gift card wallet that runs in **Scriptable** on the owner's iPhone 13 mini. It's a smaller sibling of `../envelope-budget` (Gudget) and is built the same way: the same build, bridge, stamp line, Software Update and test harness. When in doubt, do what Gudget does. See README.md for features, commands and the file layout.

## Workflow for every change

1. Edit the files in `src/` (commented ES modules). `dist/Goucher.js` is made by `npm run build`, which runs before `npm test` together with `npm run typecheck`. It has the page minified and comments stripped from the Scriptable side. `test/dist.test.js` checks that dist/ is current and renders the same as the source. `VERSION` (in `src/script/config.js`) changes by hand **only for changes the owner can see or use**: patch for fixes, minor for features, major for data changes old versions can't read. The build stamp (`build N · hash`) is made by the build.
2. `npm test` must pass, type check included. Add or update tests in `test/` for new behaviour.
3. `npm run screenshots` and look at the PNGs (light and dark) for anything visual. The owner may try changes in `npm run mock`.
4. To get it onto the phone: release it (below), then the owner uses Settings → Software Update. A first install uses `Install Goucher.js`, because the file is too big to paste by hand. Keep explanations short and plain; the owner is not a developer.

### Releasing
Only release committed builds. Bump `VERSION`, run `npm test`, then commit (with `dist/`). The GitHub repo `Ezuharad/giftcard-wallet` must exist and must be **public**, because Software Update and the installer download `releases/latest/download/Goucher.js` without signing in. Push and tag `vX.Y.Z`. `.github/workflows/release.yml` checks that dist/ matches the commit and that its stamp matches the tag, then creates the release. If a Forgejo remote is set up like Gudget's, push there and let it mirror. No real card numbers, PINs or store accounts in code, tests, docs or commits: the fixtures use made-up stores and numbers.

## How the source is organised

- **`src/page/` never imports `src/script/`, and the other way round** (except `styles.css`); a test checks. Only `src/shared/` is used by both. The barcode libraries (`bwip-js/generic`, only the encoders in `FORMATS`; `@zxing/library`) are page-only.
- **`shared/rules.js`:** `money`, `balanceOf` (start + log), `topOf` (the most a card has held; bars and "of $X" use it), `barFrac`, `FORMATS` (id ↔ bwip encoder ↔ zxing name), `COLORS`.
- **Secrets:** card numbers and PINs live only in the Keychain under `goucher.card.<id>` as `{"number","pin"}` (`script/secrets.js`). `script/page.js` loads them into the page's boot data, and the page keeps them in `secrets` (data.js), separate from `data`. They are **never** saved to data.json. The page changes them with `setSecret` (bridge.js → `secret` request). Deleting a card removes its Keychain item.
- **Photos (`script/photo.js`):** `Photos.fromCamera()` / `fromLibrary()`. Images longer than 1600 px are shrunk with a `DrawContext`, then sent to the page as base64 JPEG. Cancelling returns null. The page reads the barcode in `scan.js` (sizes 1600/1000/640, upright and turned 90°, TRY_HARDER). The balance is always typed in by hand.
- **Bridge:** as in Gudget. The page `post()`s `save` and `copy`. Requests it waits for (`ask()`) are `secret`, `photo` and `update`, dispatched by `HANDLERS` in `script/main.js`. The message loop and its black-screen recovery are copied from Gudget; don't remove them.
- **Stores:** cards are one store when their names match ignoring case, accents and extra spaces (`storeId` in `page/model.js`). Sort by store groups them (wider gap before the next store, not while searching). The summary's store map (`page/treemap.js`, squarified treemap; drawn in `render.js`) needs two or more stores with money; tapping a store sets `state.store`, which filters the Cards list until it's tapped again or the tab changes. A search looks through every card regardless.
- **Archiving (`page/model.js`):** every balance change goes through `change()` or `undo()`, then `settle()`. Reaching ≤ $0 sets `archived`; going above $0 clears it. Edit Card can also move a card with money on it to the Archive by hand.
- **Mock (`mock/`):** built on the shared mock in `../scriptable-mock` (its README documents the plugin interface), which must be checked out next to this project. `mock/plugin.js` gives what's particular to Goucher: data path, sample cards and Keychain items (`sample-data.js`), stats line, and the pretend camera's sample photos. `mock/server.js` starts the shared server and makes those photos with bwip-js. Changes the other Scriptable apps would want too (stand-ins for Scriptable APIs, phone, panels) belong in `../scriptable-mock`, not here. If the script starts using a Scriptable API the shared mock doesn't stand in for yet, add it there (`makeEnv` and `PARAMS` in `sim.js`) and in `test/harness.js`.

### Data model (data.json)
- `cards[]`: `{ id, store, start (cents), format (FORMATS id), color (COLORS name), notes, created, used (last change; for "Recent" sort), archived? (ts), log[] }`
- `log[]`: `{ id, cents (negative = spent), kind: "spend" | "add" | "fix", note?, ts }`. `fix` is the balance typed into Edit Card.
- `settings`: `{ sort?: "store" | "balance" }` (absent = recently used)

Old files must keep loading; add new fields with defaults in `page/data.js`.

## The owner's preferences (carried over from Gudget)
- iOS look: large titles with the Settings gear on the title line, no bar above them. Sheets slide up and close when swiped down. Toasts confirm changes.
- No hint or tip text in the UI. Warnings before something irreversible are fine.
- Design for 375 pt wide screens first. Check dark mode too.

## Known limits
- No NFC: Scriptable can't use it, and iOS only lets approved payment apps act as a contactless card.
- The barcode is shown on screen. Most scanners read phone screens; some older laser scanners can't, so the number is shown large under it.
- Not yet tried on the phone: the camera and photo library opening over the web view, and the size and orientation of what `Photos` returns.
