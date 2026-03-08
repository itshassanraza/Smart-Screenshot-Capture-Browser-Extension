# Advanced Screenshot — Chrome Extension

A feature-rich Chrome extension for capturing, editing, and exporting screenshots with a professional dark UI.

## Features

### Capture Modes

- **Full Page** — Captures the entire scrollable page by automatically scrolling and stitching screenshots together.
- **Visible Area** — Captures only the currently visible viewport.
- **Select Element** — Hover over any element on the page and click to capture just that element (powered by html2canvas). Press `ESC` to cancel.
- **Delayed Capture** — Set a 1–10 second countdown timer before capturing. A visual countdown overlay is displayed on the page.

### Editing Tools

After capturing a screenshot, an inline canvas editor appears with the following tools:

- **Crop** — *(coming soon)*
- **Annotate** — Freehand draw on the screenshot in red ink.
- **Add Text** — *(coming soon)*
- **Blur** — Paint over sensitive areas to obscure them.

### Export Options

| Format | Action |
|--------|--------|
| **PNG** | Download or copy to clipboard |
| **JPEG** | Download or copy to clipboard |
| **PDF** | Download (via jsPDF) |

- **Copy to Clipboard** — Copies the (optionally edited) screenshot to your clipboard.
- **Download** — Saves the file with an auto-generated timestamped filename (e.g. `screenshot_2026-03-09T12-00-00.png`).

## Installation

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the extension folder.
5. The extension icon will appear in the toolbar — click it to open the popup.

## Usage

1. Navigate to the page you want to capture.
2. Click the extension icon to open the popup.
3. Choose a capture mode:
   - **Full Page** / **Visible Area** — captures immediately; a preview appears in the editor.
   - **Select Element** — the popup closes and the page enters selection mode. Hover over an element and click to capture it.
   - **Delayed Capture** — adjust the delay slider, then click **Start Countdown**. The popup closes and a countdown overlay appears on the page.
4. Once captured, use the editing tools to annotate or blur areas as needed.
5. Select an export format (PNG, JPEG, or PDF) and click **Copy** or **Download**.

## Permissions

| Permission | Reason |
|---|---|
| `activeTab` | Access the current tab for capturing |
| `scripting` | Inject scripts for full-page scrolling, element selection, and countdown UI |
| `storage` | Persist extension state |
| `downloads` | Save screenshots to disk |
| `clipboardWrite` | Copy screenshots to the clipboard |
| `<all_urls>` (host) | Content script runs on all pages for element selection and countdown overlays |

## Tech Stack

- **Manifest V3** Chrome Extension APIs
- **html2canvas** for element-level captures
- **jsPDF** for PDF export
- **Font Awesome 6** for icons
- Vanilla JavaScript, HTML, and CSS (dark theme)
