# IG Highlights Manager

**by angelomagg_**

A lightweight Chrome / Edge extension (Manifest V3) to visually manage and reorder your **Instagram Story Highlights** directly from a native browser Side Panel.

> **Note:** This tool is intended for personal use. It runs directly inside your authenticated `instagram.com` browser session—no passwords, external servers, or third-party apps required.

## Features

- **Move stories between highlights:** drag and drop story thumbnails from one highlight collection to another.
- **Reorder highlight collections on your profile:** use the **"Highlights order"** section at the top of the panel to drag collections into a new order, automatically computing the **minimum number** of API calls needed.
- **Safe queued execution:** changes are accumulated locally and sent sequentially only when you click **Apply**, with randomized delays (1.5s–2.8s) between requests to reduce rate-limiting risk.
- **Bilingual UI (EN / IT):** English by default, with a quick **IT / EN** toggle button in the header.
- **Zero dependencies / no build step:** pure HTML, CSS, and Vanilla JavaScript.
- **Privacy-first:** no data leaves your browser to any external server; all requests go directly from your active `instagram.com` tab.

## Installation (Developer Mode)

1. Download or clone this repository.
2. Open Chrome or Edge and navigate to `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the `ig-highlights-manager` folder.

## Usage

1. Open [instagram.com](https://www.instagram.com) and make sure you are logged in.
2. Click the **IG Highlights Manager** icon in the extensions toolbar (or puzzle menu) to open the Side Panel.
3. Click **Load** to fetch your highlight collections and their stories.
4. Reorder collections at the top and/or drag stories between collections.
5. Click **Apply** and wait for the queue to finish.
6. Refresh your Instagram profile (`F5`) to see the updated highlights.

## Project Structure

- `manifest.json` — Manifest V3 configuration, permissions, icons, and Side Panel setup.
- `background.js` — Opens the Side Panel when the extension icon is clicked.
- `content.js` — Reads session tokens from the page (`csrftoken`, `ds_user_id`, `fb_dtsg`, `lsd`, `jazoest`) and sends GraphQL/REST requests to Instagram.
- `panel.html` — Side Panel UI layout and styles.
- `panel.js` — Local state management, drag-and-drop, change diffing, and optimal reorder calculation.
- `icon.png` — Extension icon.

## Known Limitations

- The **internal order** of stories inside a single highlight cannot be changed: Instagram always sorts stories chronologically on the server side.
- Meta periodically updates internal endpoints and GraphQL `doc_id` values. If loading or saving stops working, update `TRAY_QUERY_DOC_ID` / `REELS_QUERY_DOC_ID` (and/or the `edit_reel/` endpoint) in `content.js` by inspecting the requests in DevTools → Network (`Fetch/XHR`).

## Disclaimer

This project is not affiliated with, endorsed by, or supported by Meta or Instagram. Using unofficial internal web APIs may violate Instagram's Terms of Service—use it responsibly and at your own risk.

## License

Licensed under the [MIT License](LICENSE).
