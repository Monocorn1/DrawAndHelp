# Draw and Help

A Draw Steel helper app for players: your character sheet, combat and campaign notes in one place. Android 8 or newer.

- For players: add as many as you like, each with a character name, a campaign name and its own notes
- Sticky notes: add, open, edit, delete, undo; hold and drag them between folders
- Options: text size, three fonts and four color themes, saved on the device
- Works offline; notes stay on your device
- NPCs: cards with a name, the location where you met them, and notes, in folders
- Places: cards with a name and notes, in folders
- Type `@` in any of them to link to the others; a link opens a preview with a button that goes there
- Sheet: import your Draw Steel hero from a Forge Steel PDF. The app reads it on the phone and shows it in collapsible sections
- Combat: Stamina, Recoveries and other resources to count, with buttons for damage, healing, Recoveries and casting, conditions, abilities, how you gain your heroic resource, potency, defenses, roll modifiers and rules, all from your sheet
- Items: copper, silver and gold, and a simple list of items with a name and a description

## Install

1. On your phone, open **Releases** in this repository and download `DrawAndHelp.apk`.
2. Open the file. If Android asks, allow your browser to install apps.

Uninstalling the app deletes its notes. Installing a newer version over it keeps them.

## Build

Open the folder in Android Studio, or run `bash gradlew assembleDebug` with the Android SDK installed.

## Where things are

`MainActivity.java` only shows the page. The whole interface is in `app/src/main/assets/www`:

- `index.html`: the screens, without styles or logic
- `css/`: `themes.css` has the colors and fonts; the others are named after the part they style
- `js/`: one file per part. They are plain scripts that share their names, loaded in the order listed in `index.html`
  - `base.js`, `storage.js`, `local-store.js`: helpers, and saving on the device
  - `characters.js`, `navigation.js`, `options.js`, `look.js`, `start.js`: the first screen, the bottom bar, settings and start-up
  - `notes.js`, `form.js`, `boards.js`, `folders.js`, `drag.js`, `links.js`: Notes, NPCs and Places
  - `sheet-import.js`, `sheet.js`, `sheet-pages.js`, `counters.js`: Sheet and Combat
  - `items.js`: coins and items
- `lib/`: reading the sheet PDF (`sheet-reader.js`, `sheet-worker.js`) and the libraries it needs

## Release a new version

1. Raise `versionCode` by one and set `versionName` in `app/build.gradle`.
2. Commit, then push a tag: `git tag v0.0.2 && git push origin v0.0.2`.

GitHub Actions then builds the signed APK and adds it to a release. Without these secrets it skips that step, and the APK is added to the release by hand. It needs two repository secrets
(**Settings > Secrets and variables > Actions**): `KEYSTORE_BASE64` and `KEYSTORE_PASSWORD`.
Always sign with the same key, or phones will refuse the update.

## Credits

Themes and logo from Dungeons and Helpers. Fonts: Almendra, Source Serif 4 and Dancing Script, SIL Open Font License. PDF reading: PDF.js, text recognition: Tesseract, both Apache License 2.0.
