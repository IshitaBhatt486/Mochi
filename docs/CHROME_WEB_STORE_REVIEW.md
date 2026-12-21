# Chrome Web Store review metadata

## Single purpose

Mochi captures user-selected regions of web pages and organizes them into collections, entirely inside the browser.

## Permission justifications

- `activeTab`: grants temporary access to the current tab only after the user clicks the toolbar button, uses the context-menu item or presses the capture shortcut. Used for `tabs.captureVisibleTab` and to inject the selection overlay.
- `scripting`: injects the selection overlay (`assets/content.js`) into the active tab after a capture is requested. No script is injected otherwise.
- `contextMenus`: adds the user-invoked “Save to Mochi” menu item.
- `storage`: local storage for captures, collections and settings.

No host permissions are requested.

## Keyboard commands

- `_execute_action` (Alt+Shift+L): opens the popup.
- `start-capture` (Alt+Shift+N): starts a region capture on the current tab.

## Privacy

The extension has no backend, analytics, advertising, account system or remote data transfer. Captures and metadata remain in the browser's IndexedDB unless the user exports a local backup file.

## Store listing screenshots

Generated with `npm run build && npm run e2e` into `docs/screenshots/` (popup, library, capture overlay, item detail, share card, settings, dark mode). Chrome Web Store screenshots must be 1280×800 or 640×400; crop or resize the full-page shots accordingly.
