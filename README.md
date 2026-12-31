<p align="center">
  <picture>
    <source srcset="docs/art/banner.webp" type="image/webp" />
    <img src="docs/art/banner.gif" width="960" alt="Hand-drawn animation: a faceless stick figure snips a picture out of a web page with giant scissors, tosses it across, and it lands on their own Mochi board" />
  </picture>
</p>

# <img src="docs/art/icon-mascot.gif" width="56" align="center" alt=""> Mochi
<!-- stats:start --><!-- stats:end -->

A private, local-first browser extension for capturing and organizing visual inspiration — think a personal Pinterest board that never leaves your browser. There is no backend, account, analytics or remote transfer: captures live in the browser's IndexedDB.

<p align="center">
  <img src="docs/screenshots/popup.png" width="300" alt="Toolbar popup showing the Living room collection" />
  &nbsp;
  <img src="docs/screenshots/popup-dark.png" width="300" alt="Toolbar popup in dark mode" />
</p>

![Full-page library with captures, a text card and a sticky note](docs/screenshots/library.png)

## Features

- **Region capture** — drag over any part of a page and press <kbd>Enter</kbd>, or capture the whole visible page. The overlay is hidden before the screenshot is taken and crops correctly on high-DPI / scaled displays.
- **Three ways to capture** — the toolbar popup, the right-click menu, or <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>N</kbd>. Shortcut and menu captures go to the collection you last had open.
- **Collections** with optional cover images, plus **All captures** and **Unsorted** views so nothing gets lost.
- **Tags, notes, text cards and sticky notes** in one drag-to-reorder grid, with search (<kbd>/</kbd>) and tag filters.
- **Item detail** — view the full capture, open or copy the source link, download, duplicate, tag and file it.
- **Share cards** — export a capture as a PNG/JPEG card with caption, layout, background and attribution options.
- **Command palette** (<kbd>Ctrl</kbd>+<kbd>K</kbd>), full-page library tab, fullscreen mode.
- **Light / dark / system theme**, kept in sync across open extension pages.
- **Backups** — export everything to JSON and import it again (validated and sanitized on import).
- Deletes can be undone; deleting a collection or all data asks for confirmation.

| Capture overlay | Item detail |
| --- | --- |
| ![Selecting a region on a page](docs/screenshots/capture-overlay.png) | ![Item detail with note, tags and collections](docs/screenshots/item-detail.png) |
| **Share card editor** | **Command palette** |
| ![Share card editor](docs/screenshots/share-card.png) | ![Command palette](docs/screenshots/command-palette.png) |
| **Settings** | **Dark mode** |
| ![Settings page](docs/screenshots/settings.png) | ![Library in dark mode](docs/screenshots/library-dark.png) |
| **First run** | |
| ![Onboarding](docs/screenshots/onboarding.png) | |

## Install (development build)

```bash
npm install
npm run build
```

- **Chrome / Edge:** open `chrome://extensions`, turn on *Developer mode*, choose *Load unpacked* and pick the generated `dist/` folder.
- **Firefox (121+):** open `about:debugging#/runtime/this-firefox`, choose *Load Temporary Add-on* and pick `dist/manifest.json`.

Then pin the extension and click its toolbar icon on any web page.

> Browser pages such as `chrome://` URLs, the extension stores and the extension's own pages can't be captured — the extension shows a message instead.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> | Open the popup |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>N</kbd> | Capture part of the current page |
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | Command palette (inside the library) |
| <kbd>/</kbd> | Focus search (inside the library) |
| <kbd>Enter</kbd> / <kbd>Esc</kbd> | Save / cancel while selecting a region |

Browser-level shortcuts can be changed at `chrome://extensions/shortcuts` (Chrome) or *Manage Extension Shortcuts* in `about:addons` (Firefox).

## Scripts

```bash
npm run dev      # Vite dev server
npm run check    # type-check
npm test         # unit tests (Vitest + fake-indexeddb)
npm run build    # production build into dist/
npm run e2e      # after build: loads dist/ in Chrome, runs real captures, regenerates docs/screenshots
```

`npm run e2e` drives your installed Chrome with `puppeteer-core` (no browser download; set `CHROME_PATH` if Chrome isn't at the default Windows location). It loads a temporary copy of `dist/` that adds `<all_urls>` host access so the script can start a capture without a real toolbar click — the shipped manifest is unchanged. It checks that captures are saved, cropped at the right device-pixel size, that double injection doesn't stack overlays, that delete/undo and tag filters work, and that the theme syncs across pages. The demo pages it captures are synthetic and served locally.

`scripts/package.ps1` builds and zips `dist/` into `release/`; the GitHub workflow in `.github/workflows/release.yml` does the same on `v*` tags and optionally signs a Firefox build.

## Stack

React 19, TypeScript, Vite, Manifest V3 (service worker on Chrome, event page on Firefox), IndexedDB, Vitest.

## Permissions

| Permission | Why |
| --- | --- |
| `activeTab` | Capture only the tab you invoked the extension on, only when you ask. |
| `scripting` | Inject the selection overlay into that tab on demand. |
| `contextMenus` | The “Save to Mochi” right-click item. |
| `storage` | Local storage for the extension. |

No host permissions are requested; the extension cannot read pages you don't explicitly capture. See [docs/CHROME_WEB_STORE_REVIEW.md](docs/CHROME_WEB_STORE_REVIEW.md).

## In numbers

7 IndexedDB stores · 3 ways to capture · 12 automated tests passing · 4 permissions · 0 host permissions · 0 network requests to a backend

The formulas are explained in [the maths](docs/math.md).

## Licence

Open source under the [MIT Licence](LICENSE).
