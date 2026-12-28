# Rachie's Goals

A simple weekly grocery tracker, one mile a day exercise tracker and daily kids checklist that opens from an iPhone Home Screen. Groceries get $100 a week, Sunday to Saturday.

- `index.html` is the blank version for real use.
- `demo/` is the same app filled with sample weeks. It saves separately and never touches real items. "Start Demo Over" puts the samples back.

Both use the same `app.js` and `app.css`, so a change to the app shows up in both. The logo is `logo.svg`, with letter shapes from the Pacifico font (SIL Open Font License). The prizes, the colors, the built-in stores, the weekly goal, the first week and the number of falling dollar bills are at the top of `app.js`. The turning trophies are `trophy-gold.webp` and `trophy-silver.webp`, 48 pictures side by side in each. The picture for weeks over the goal is `over-goal.webp`. There is nothing to build or install.

## Exercise

The opening screen and Exercise are in `more.js` and `more.css`, with sample data in `demo/sample-more.js`. Workouts save in their own place on the phone, apart from the Budgeting items. The goal is one mile a day, added up from every workout that day. The goal, the four workouts and the quick miles are at the top of `more.js`.

## Kids

Faith, New Word, Writing and Outside, every day but Sunday, which is a rest day here and in Exercise. Writing started on December 28, 2026, so days before that don't ask for it. It is also in `more.js`, with its list at the top. Any one of the four Faith choices clears Faith. New Word takes as many words a day as she likes, and the Word Book lists every one, along with words they already knew.

## Backing up Exercise and Kids

This needs the current `backup-script.gs` in the Google Sheet. If the script is already set up, paste the new one over it and save, then choose Deploy > Manage deployments > pencil > Version: New version > Deploy. That keeps the same link. The app tells the script which tabs and columns to make (`SHEETS` in `more.js`), so later additions don't need another paste.

## Weather

The background shows the current weather. The iPhone asks for location the first time the app opens. The app keeps a rough spot on the phone, and sends only that spot to [Open-Meteo](https://open-meteo.com/) (free for non-commercial use, no key). It can be turned off in Backup Data on the opening screen. All of it is in `weather.js`.

## Put it on the iPhone

Host this folder on any static site host with https. Open the link in Safari, tap Share, then Add to Home Screen.

Items are saved on the phone, so the app also opens and works with no signal.

## Turn on the backup (once, about five minutes)

Every change is copied to a Google Sheet that only you can open.

1. Make a new Google Sheet, then choose Extensions > Apps Script.
2. Replace what is there with everything in `backup-script.gs`, and save.
3. Choose Deploy > New deployment > Web app. Set "Execute as" to **Me** and "Who has access" to **Anyone**. Deploy, and allow access when asked.
4. Copy the web app link. It ends in `/exec`.
5. In the app on the phone, tap Backup Data at the bottom of the opening screen, paste the link and tap Turn On.

That link is the key to the data, so never put it in this repository. Anyone who has it can read and add items.

**New or lost phone:** open the app, paste the same link in Backup Data on the opening screen, and everything comes back.
