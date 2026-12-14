# Validation

Verified on **15 December 2026** with Python 3.12.14 on Windows and Node.js 24.22.3. Regression fixtures use independent SQLite databases and temporary attachments. Production uses MySQL.

## Automated checks

| Suite | Result | Covered behavior |
| :--- | ---: | :--- |
| Backend pytest | **48 passed** | Identity, long passwords, revocation, membership, message retries, history, replies, recalls, uploads, live events, and migration |
| Frontend Vitest | **35 passed** | Composition, drafts, retries, staged files, upload cancellation, search, registration, unread state, recovery, history, recall and demo isolation |
| Snapshot unittest | **4 passed** | Connection options, password handling, incomplete backups, and gzip verification |
| Frontend production build | **Passed** | Locked dependencies and Vite build |

The migration test upgrades twice, compares existing columns and timestamps, and preserves legacy accounts, messages, and attachments. Upload checks cover anonymous and nonmember requests, ownership, signed links, recalls, path containment, and rejected file types.

From the root, with the backend virtual environment activated:

```bash
python -m pytest -q backend/tests
python -m unittest discover -s deploy -p 'test_*.py' -q
python scripts/check_public_content.py
cd frontend
npm ci
npm test
npm run build
```

GitHub Actions runs regression suites, public-content checks, and the frontend build. Counts reflect individual test cases.

## Browser checks

- Edge loaded the production build locally. Checked login, reload at `/register`, entry to the fictional workspace, account menu, theme changes and reset.
- An isolated account connected over WebSocket, opened the quote from message 126 to message 5, returned to the original position, sent a message and recalled it. Repeating the jump from a 24-message initial window filled all 127 rows, including the recall. The 430 × 932 viewport showed the complete image conversation.
- Search for 物料 returned three hits in the initial demo history. Checked highlighting, earlier history, result navigation and draft retention across rooms.
- At **390 × 640 CSS pixels**, member search, selection, private chat and Escape focus return worked. At 390 × 334 the dialog body scrolled between the header and action bar. These are browser viewports. Physical device keyboards were outside this run.
- File selection through the browser extension was unavailable. Vitest covered file input, staging, sending, removal on recall, cancellation and retry. Pytest checked upload ownership, downloads and authorization.

## Layout and build measurements

| Message area in CSS pixels | Previous build | Current build |
| :--- | ---: | ---: |
| 1280 × 720 | 476 | 553 |
| 390 × 640 | 369 | 513 |
| 390 × 640 with a reply | 302 | 469 |

Measured the message section with a single-line draft. Compared with commit `5ca9511`, the initial JavaScript and CSS for entering chat changed from 89,279 to 87,908 bytes. Each production file was gzip-compressed independently at the same compression level. Opening search and conversation creation adds 5,753 compressed bytes across both features. The three new WebP files total 93,364 bytes and are counted separately. These measurements describe layout and asset sizes only.

## Local interaction timings

The previous and current production builds ran in Edge at 1280 × 720 on the same computer, served over loopback with HTTP caching disabled. Five runs per build opened login, entered the demo, typed five characters, followed a quote, opened a private chat and returned. The workspace contained the same conversation history. The first window now loads 24 messages, down from 50. Older pages still load 50 at a time.

| Milliseconds | Samples per build | Previous median / max | Current median / max |
| --- | ---: | ---: | ---: |
| Navigation to login form layout | 5 | 154.9 / 158.7 | 166.4 / 168.0 |
| Demo click to messages and composer layout | 5 | 109.5 / 138.6 | 126.2 / 133.2 |
| Switch to conversation layout | 10 | 15.65 / 1003.5 | 22.65 / 36.4 |
| Quote click to highlight layout | 5 | 7.2 / 46.2 | 7.8 / 11.1 |
| Text input event to layout | 25 | 5.4 / 11.1 | 0.7 / 1.3 |

The measurement page observed DOM updates and read layout after each action. Median demo entry took 16.7 ms longer. Input processing shortened, with the nearest-rank 95th percentile going from 10.3 to 1.2 ms. The browser batched frame callbacks at intervals approaching a second. These samples cannot establish input-to-paint latency, sustained scrolling frame rate or production network performance.

The screenshots use the fictional workspace.

![Desktop demo](assets/demo-desktop.png)

![Search in the fictional workspace](assets/search.jpg)

<p align="center"><img src="assets/mobile-reply.jpg" alt="Mobile reply and composer" width="320"> <img src="assets/mobile-group.png" alt="Mobile group dialog after selecting a member" width="320"></p>

## Release checks

Deployment confirms database health and the exact commit in `/release.json`. It compares `/`, `/login`, `/register`, `/chat`, `/demo`, and `/demo/` with the built `index.html`, then compares demo resources with their build files. This catches directory redirects and incorrect fallbacks as well as HTTP errors.

Backups and migration checks run before accepting the new application. Production records and attachments are not used as fixtures or published evidence.
