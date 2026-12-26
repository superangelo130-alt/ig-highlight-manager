# IG Highlights Manager

**by angelomagg_**

A lightweight Chrome / Edge extension (Manifest V3) to manage and reorder your **Instagram Story Highlights** from a native browser Side Panel. Runs directly inside your logged-in browser session—no passwords, external servers, or dependencies.

## Demo

| Open & Load | Move Stories | Reorder Highlights |
| :---: | :---: | :---: |
| ![Open and load highlights](assets/gif1-opening.gif) | ![Move stories between highlights](assets/gif2-moving.gif) | ![Reorder highlights](assets/gif3-reordering.gif) |

## Features

- **Drag & drop** stories between collections or onto the toggleable quick-drop **sidebar**.
- **Reorder highlights** from the top bar using the minimum number of API calls.
- **Create** new highlights and **remove** stories with undo (**×** → **↺**).
- **Preview** stories with a double-click.
- **Safe queue:** changes run sequentially on **Apply** with random delays (1.5–2.8s), then the Instagram tab reloads automatically. 
- **Bilingual UI:** English and Italian (**IT / EN** toggle).

## Installation

1. Clone or download this repo.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the `ig-highlights-manager` folder.

## Usage

1. Open [instagram.com](https://www.instagram.com), log in, and go to your profile.
2. Open **IG Highlights Manager** from the extensions toolbar and click **Load**.
3. Organize your highlights and stories, then click **Apply**.

## Notes

- Story order *inside* a single highlight is fixed chronologically by Instagram.
- If Meta changes internal endpoints or GraphQL `doc_id`s, update `TRAY_QUERY_DOC_ID` / `REELS_QUERY_DOC_ID` in `content.js` via DevTools → Network (`Fetch/XHR`).

## Disclaimer & License

Not affiliated with Meta or Instagram. Uses unofficial internal web APIs—use responsibly and at your own risk.

Licensed under the [MIT License](LICENSE).
