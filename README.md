# Goucher

A gift card wallet that runs in [Scriptable](https://scriptable.app) on iPhone.

- **Cards:** every gift card with its balance and a bar of what's left, plus the total across all of them and a map of your stores: each store's rectangle is sized by the money on its cards. Tap a store to see only its cards; tap it again to see them all.
- **A card's page:** its barcode to scan at the till (Code 128, PDF417, QR, Data Matrix, Aztec, Code 39, ITF, EAN-13, UPC-A, or just the number), the number (tap to copy), the PIN (tap to show), and **Spend** / **Add Money**. Tap an entry in its history to undo it.
- **Archive:** a card that reaches $0 moves here by itself. Adding money to an archived card brings it back.
- **New Gift Card:** Scan Barcode takes or picks a photo and reads the number and barcode type from it. You type in the balance. Notes are optional.
- **Search** finds cards by store, notes, number or balance, allowing for typos and missing letters (`hmdpt` finds Home Depot).
- **Settings:** sort by recently used, store (one store's cards grouped together) or balance, and Software Update.

Card numbers and PINs are kept in the iOS **Keychain**, not in `data.json`. Everything else is in `iCloud Drive/Scriptable/Goucher/data.json`, and a copy (`data-backup.json`) is made each time the app opens.

> **Keep in mind:** the Keychain belongs to Scriptable on this phone. If Scriptable is deleted, the numbers and PINs go with it; the cards and balances stay in iCloud.

## Installing

The app is about 750 KB (it includes the barcode reader and writer), which is too big to paste by hand. Instead:

1. In Scriptable, tap **+**, paste in everything from [`Install Goucher.js`](Install%20Goucher.js), and run it.
2. It downloads the newest release and adds **Goucher** to your scripts. Delete the installer afterwards.
3. Updates: Settings (the gear) → **Software Update**.

## Development

```sh
npm ci
npx playwright install chromium   # once, for the tests
npm test                          # builds, type-checks, runs every test
npm run screenshots               # screenshots/ in light and dark
npm run mock                      # http://localhost:4173: the real app in the browser
```

The mock needs the shared [`scriptable-mock`](../scriptable-mock) folder next to this project. It runs the app in a phone-sized frame:
- mouse drags work like a finger
- "Pretend it's" sets a date, and "No internet" cuts the connection
- the Keychain panel shows what the app stores
- the pretend camera offers sample card photos, or takes an image from this computer
- it restarts when files in `src/` change

### Files

| | |
|---|---|
| `src/script/` | The Scriptable side: storage, Keychain (`secrets.js`), photos (`photo.js`), Software Update, the message loop (`main.js`) |
| `src/page/` | The app inside the web view: list, card sheet, spend/add, new/edit card, barcode drawing (`barcode.js`, bwip-js), photo reading (`scan.js`, @zxing/library), fuzzy search |
| `src/shared/` | Rules both sides use, and the data model (`types.d.ts`) |
| `scripts/` | Build (`dist/Goucher.js`), comment stripper, screenshots |
| `test/` | Playwright tests that run the real script with Scriptable stand-ins |
| `mock/` | Goucher's plugin for the shared interactive mock (`../scriptable-mock`) |
| `Install Goucher.js` | The first-time installer |
