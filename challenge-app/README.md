# Challenge Tracker

A local-first tracker for 75 Hard, 75 Soft and custom daily goals. Start a preset, check in on Today, and review progress and photos in each run's history. Archive a run to keep its history; restart clears that run after confirmation.

Progress is stored only in this browser and site. There are no accounts or cloud sync. Export backups regularly in Settings, especially before switching devices, browsers or site addresses. Backups include photos and are unencrypted. Keep one editing tab open; close it and reload another tab to transfer editing access.

## 75 Hard check-ins

The app groups check-ins by your device’s local calendar date, ending at midnight. Workout timing and reading are self-reported, not verified. The [organizer’s 75 Hard FAQ](https://help.andyfrisella.com/en-US/75-hard-154492) describes a wake-to-bedtime day and workout spacing; this tracker does not enforce those requirements. Check the FAQ for the organizer’s guidance.

## Run locally

Node 24 was used for validation.

```bash
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Open http://127.0.0.1:4173. Development: `npm run dev`. Serve via localhost or HTTPS; file URLs and offline startup are unsupported. Clearing site data or using private browsing can lose progress.

## Release and continuation

Current version: **1.0.0-rc.2**. The product goal remains open through browser/device acceptance and approved launch; no merge or deployment is implied.

- [Release contract, packaging, launch and rollback](docs/RELEASE.md)
- [Acceptance checks and browser/device gates](docs/ACCEPTANCE.md)
- [Development notes, decisions and regression evidence](docs/DEVELOPMENT.md)
- [Draft PR11](https://github.com/ExcaliburGroupLead/Experiments-/pull/11)

Continue on `codex/challenge-app-reliability`: fetch/pull, read the notes, record each session's goal/current state/plan/blockers, make bounded changes, run relevant checks, then commit and push coherent checkpoints. Verify the remote SHA. Do not merge or deploy without approval. PR10's separate handoff branch must remain untouched.

React, TypeScript, Vite, Tailwind and Zustand power the static app. Existing preset rules and completion timing are preserved: the last day remains editable until local midnight. Backend/accounts, RPG expansion and custom preset building are outside v1.
