# Mangayomi Extensions

Custom extension repository for the [Mangayomi](https://github.com/kodjodevf/mangayomi) app.

## Add to Mangayomi
In the app: **More → Settings → Browse → Extension repos**, then add:

- Manga: `https://raw.githubusercontent.com/burga58/mysiltnimea/main/index.json`
- Anime: `https://raw.githubusercontent.com/YOUR_USER/YOUR_REPO/main/anime_index.json`
- Novel: `https://raw.githubusercontent.com/YOUR_USER/YOUR_REPO/main/novel_index.json`

## Layout
```
javascript/manga/src/<lang>/<source>.js   # one file per source
scripts/generate-index.js                 # builds the *_index.json files
.github/workflows/index.yml               # auto-rebuild on push
```

## Adding a source
1. Copy `javascript/manga/src/en/mangadex.js` and edit the `mangayomiSources` header
   (`name`, `lang`, `baseUrl`, `version`, `pkgPath`, ...).
2. Implement `getPopular`, `getLatestUpdates`, `search`, `getDetail`, `getPageList`.
3. **Bump `version`** on every change so the app offers the update.
4. Run `node scripts/generate-index.js YOUR_USER YOUR_REPO` (or just push; the workflow does it).

`itemType`: `0` manga, `1` anime, `2` novel. Dev guide: kodjodevf's `CONTRIBUTING-JS.md`.
Test sources in the desktop app first (Browse → Extensions → create/edit source).

## Notes
- The bundled sample uses MangaDex's official public API.
- Only add sources you have the right to use. Extensions just fetch from third-party sites; you're responsible for what they access.
