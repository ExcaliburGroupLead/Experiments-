# Challenge Tracker v1 release candidate

Version: **1.0.0-rc.2**. Goal: a finished, usable local-first tracker. Implementation is ready for release acceptance; the persistent goal remains open until browser/device acceptance and authorized launch. No deployment or merge has occurred.

## Finite v1 contract

- Start the existing 75 Hard or 75 Soft preset, or create custom daily goals. Custom preset building is outside v1.
- Track today's tasks, water, weekly Soft recovery day, goals and progress photos; revisit run history.
- Preserve existing strict restart prompts and flexible continuation. Day 75 remains editable until the next local midnight. Archive retains history/photos; restart clears that run after confirmation.
- Keep data in browser storage with validated backup import/export, conservative recovery, migration and a single editing tab. Photos are resized. Backups are portable and unencrypted.
- Provide keyboard/dialog/reflow support, useful empty/completed/archived states and honest storage guidance.
- Deliver a versioned static build and documented release/rollback route.

Accounts, backend, sync, RPG features, custom preset builders, offline startup and app-store/PWA installation are deferred. No health outcomes are promised.

## Logging after a missed Hard day

In a strict 75 Hard attempt, an incomplete day keeps the missed-day reminder visible while ordinary same-day check-ins remain available. Restart begins a new uninterrupted attempt and clears that run’s log and photos after confirmation; archive first to keep them. The optional “Keep going (soft mode)” control continues the same Hard run without strict reminders; the separate 75 Soft preset is unchanged. After day 75 ends, an attempt with any incomplete day shows “Round over” with its completed-day count, rather than a “Challenge complete” win. Logging after a miss does not erase the earlier miss or automatically switch modes.

## Build and preview

Use Node 24 and npm. From `challenge-app/` on `codex/challenge-app-reliability`:

```bash
npm ci
npm run typecheck
npm run lint
npm run release
npm run preview -- --host 127.0.0.1 --port 4173
```

Open http://127.0.0.1:4173 on the same machine. Keep a stable hostname and port when using real data. Do not open index.html directly. In the managed workspace, add `--cache /tmp/challenge-npm-cache` to `npm ci` if needed.

`release/` contains an ignored, uniquely named candidate folder with `site/`, this guide and `manifest.json`. The manifest records source commit, dirty-tree status and SHA-256 for every site file. Use a **clean committed tree** for a launch candidate. Run the checks in ACCEPTANCE.md before promotion. Version changes belong in package.json and package-lock.json together.

## Launch gates and exact steps

1. Complete the browser/device checklist in [ACCEPTANCE.md](ACCEPTANCE.md). Target current desktop Chrome, Firefox and Safari, plus mobile Chrome and Safari. Chromium on Linux is automated here; it does not establish Safari/Firefox or physical-device support.
2. Obtain approval to merge PR11 and publish, plus an authorized hosting destination. A static HTTPS host is sufficient; no server runtime, database, credentials in the bundle, or paid service is required by the app. An existing static host is preferred; GitHub Pages or another static host are choices only after account/visibility/cost approval. A private source repository does not imply a private deployed site.
3. Build from the approved clean commit with `npm ci && npm run release`. Retain the manifest and candidate folder. Check `dirty: false` and record the commit in the release record.
4. Upload **only the contents of site/** to the chosen static document root. Support ordinary asset files and index.html; there are no server-side routes. Use HTTPS. Serve index.html with revalidation/no-cache, and hashed assets with long-lived immutable caching. Do not configure a service worker or third-party scripts.
5. Open the final address in a fresh synthetic-data profile. Start a challenge, save a task/photo/goal, reload, export, cancel an import, then confirm an import and verify the data. Test editing-tab takeover. Confirm no unexpected outbound requests. Record destination, source SHA, date, browser versions and acceptance result.
6. Tell users to export before moving to a different origin. Data does not automatically follow a domain, port or browser change. Keep the launch origin stable.

## Storage upgrade

rc.2 migrates valid local data to atomic IndexedDB transactions while retaining backup v2 compatibility. Read [photo-capacity evidence and upgrade behavior](PHOTO_STORAGE.md) before promotion. Keep a pre-upgrade backup.

## Rollback

Retain the previous static artifact and its manifest. **In-place rollback from rc.2 to pre-IndexedDB builds is unsupported.** Keep the current compatible bundle and export; see PHOTO_STORAGE.md. The following file rollback steps apply only between compatible IndexedDB builds. Before a rollback, export a backup from an editing tab. Restore the previous static files at the **same origin**, revalidate index.html and reload. Do not clear browser storage or automatically downgrade/migrate saved data. If the previous app cannot read current data, keep the backup and restore the current candidate until a compatible recovery path is verified. Stop release for any reproduced data-loss defect.

## Remaining acceptance

Linux desktop Firefox 157 passed 13 targeted backup, incoming-photo recovery and editing-tab checks. Broader Firefox coverage, Safari/WebKit, physical mobile/camera/keyboard, native menu zoom, screen readers and private-mode lifecycle remain open. In particular, the [iPhone Safari and Files backup check](ACCEPTANCE.md#iphone-safari--files-backup-check) is pending; do not count desktop tests or emulation as device acceptance. See [acceptance evidence](ACCEPTANCE.md) and [development evidence](DEVELOPMENT.md).
