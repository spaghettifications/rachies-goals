# Rachie's Goals

A simple weekly grocery tracker that opens from an iPhone Home Screen. Groceries get $100 a week, Sunday to Saturday.

- `index.html` is the blank version for real use.
- `demo/` is the same app filled with sample weeks. It saves separately and never touches real items. "Start Demo Over" puts the samples back.

Both use the same `app.js` and `app.css`, so a change to the app shows up in both. The logo is `logo.svg`, with letter shapes from the Pacifico font (SIL Open Font License). The trophy, the colors, the built-in stores, the weekly goal, the first week and the number of falling dollar bills are at the top of `app.js`. There is nothing to build or install.

## Exercise and Calories

The opening screen, Exercise and Calories are in `more.js` and `more.css`, with sample data in `demo/sample-more.js`. **Only the demo loads them for now.** To turn them on in the real app, add `more.css` after `app.css` and `more.js` after `app.js` in `index.html`, the same way `demo/index.html` does. They save in their own place on the phone, apart from the Budgeting items.

Barcodes are read on the phone by [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9 (MIT, copied into `barcode/`). The number is then looked up in [Open Food Facts](https://world.openfoodfacts.org), a free database written by volunteers (Open Database License). No key or account is needed, and only the barcode number is sent.

Backing these up needs the current `backup-script.gs` in the Google Sheet. If the script is already set up, paste the new one over it and save, then choose Deploy > Manage deployments > pencil > Version: New version > Deploy. That keeps the same link.

## Weather

The background shows the current weather. The iPhone asks for location the first time the app opens. The app keeps a rough spot on the phone, and sends only that spot to [Open-Meteo](https://open-meteo.com/) (free for non-commercial use, no key). It can be turned off in View Weeks > Backup Data. All of it is in `weather.js`.

## Put it on the iPhone

Host this folder on any static site host with https. Open the link in Safari, tap Share, then Add to Home Screen.

Items are saved on the phone, so the app also opens and works with no signal.

## Turn on the backup (once, about five minutes)

Every change is copied to a Google Sheet that only you can open.

1. Make a new Google Sheet, then choose Extensions > Apps Script.
2. Replace what is there with everything in `backup-script.gs`, and save.
3. Choose Deploy > New deployment > Web app. Set "Execute as" to **Me** and "Who has access" to **Anyone**. Deploy, and allow access when asked.
4. Copy the web app link. It ends in `/exec`.
5. In the app on the phone, go to View Weeks > Backup Data, paste the link and tap Turn On.

That link is the key to the data, so never put it in this repository. Anyone who has it can read and add items.

**New or lost phone:** open the app, paste the same link in View Weeks > Backup Data, and everything comes back.
