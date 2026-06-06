# Productivity Suite

Productivity Suite is a Manifest V3 Chrome extension that bundles tab session management, synced website blocking, persistent notes, a custom new tab page, data export, and a context menu action.

## Requirements

- Node.js 20+
- Chrome or Chromium with extension support

## Install

```bash
npm install
```

## Build

```bash
npm run build
```

The build writes a loadable unpacked extension to `dist/` and refreshes the root `background.js` bundle used by the manifest.

## Local API For Postman

Run this command to start a small development API you can inspect with Postman:

```bash
npm run dev:api
```

The server listens on `http://localhost:3000` by default.

Available endpoints:

- `GET /health`
- `GET /api/state`
- `PUT /api/state`
- `GET /api/sessions`
- `POST /api/sessions`
- `GET /api/notes`
- `PUT /api/notes`
- `GET /api/blocked-sites`
- `PUT /api/blocked-sites`

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click Load unpacked.
4. Select the `dist/` folder.

## Features

- Save and restore named tab sessions from the popup.
- Persist notes in `chrome.storage.local`.
- Sync blocked hostnames in `chrome.storage.sync`.
- Block matching pages with service-worker-driven injection.
- Override the new tab page with a custom dashboard.
- Export all stored data as `productivity_suite_export.json` from the options page.
- Add the current page to notes from the right-click context menu.
- Use keyboard shortcuts to open the popup or save a session.

## Data Model

- `sessions`: object mapping session names to arrays of tab URLs in `chrome.storage.local`
- `notes`: markdown-friendly string in `chrome.storage.local`
- `blockedSites`: array of hostnames in `chrome.storage.sync`

## Project Layout

- `manifest.json` - MV3 manifest.
- `background.js` - Service worker entry point used by Chrome.
- `popup.html`, `options.html`, `newtab.html` - Extension entry pages.
- `src/` - Source modules for the service worker, popup, options page, new tab page, and shared utilities.
- `dist/` - Build output copied from the source tree.

## Development Notes

- `blockedSites` is stored in `chrome.storage.sync`.
- `sessions` and `notes` are stored in `chrome.storage.local`.
- The website blocker replaces the page body with a blocked message when a matching host loads.
- The popup supports both an explicit session name field and a prompt fallback for session saving.
