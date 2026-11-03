# Challenge Tracker acceptance handoff

Status: implementation checkpoint ready for owner/device acceptance; persistent goal OPEN. Review [draft PR11](https://github.com/ExcaliburGroupLead/Experiments-/pull/11). No merge or deployment is authorized by this handoff.

## Reproduce the preview

On a machine with access to the private repository (Node 24 was used here):

```bash
git clone --branch codex/challenge-app-reliability --single-branch https://github.com/ExcaliburGroupLead/Experiments-.git
cd Experiments-/challenge-app
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Open **http://127.0.0.1:4173/** on that machine. In this managed workspace, the existing checkout is `/workspace/Experiments-/challenge-app`; if the default npm cache is unwritable, use `npm ci --cache /tmp/challenge-npm-cache`. This is a local preview, not a published site. Serve over HTTPS or localhost; file:// editing is unsupported.

For an existing clone, fetch and switch to `codex/challenge-app-reliability`, then `git pull --ff-only` before the npm commands. Keep one editing tab open. Other tabs are read-only until the editing tab closes and they reload.

## Automated acceptance

Latest checkpoint: 7 UI checks, 37 reliability checks and 20 production smoke flows pass; zero failures. Typecheck/build pass. These results are from Chromium 154.0.8037.57 on Debian 13.

Run these sequentially inside `challenge-app/` (the browser suites rebuild dist):

```bash
npm run typecheck
npm run build
npm run lint
CHROME_BIN=/usr/bin/chromium npm run test:ui
CHROME_BIN=/usr/bin/chromium npm run test:reliability
CHROME_BIN=/usr/bin/chromium npm run smoke
```

Set `CHROME_BIN` to the installed Chromium path. UI/reliability/smoke use local ports 4176, 4174–4175, and 4173 respectively; stop a preview using a needed port first. See [development evidence](DEVELOPMENT.md) for final results and the distinction between real-browser and injected-failure checks. Lint has four inherited non-blocking warnings.

## Small owner/device checklist

Use synthetic challenges, goals and a test photo; preserve any existing browser data with an export before review.

- [ ] In the actual desktop browser, set its menu zoom to 200% and 400%. Navigate Today/Explore/Settings/detail, open and close dialogs, and reach inputs/save/close without clipped content or lost focus. Automated narrow-viewport and text-scaling proxies passed; native menu zoom was not automated.
- [ ] On each intended mobile/browser target, check portrait/landscape, the on-screen keyboard in goal dialogs, camera/file selection, photo persistence after reload, and backup export/import/cancel. Actual devices were not tested here.
- [ ] With the intended screen reader (for example VoiceOver or TalkBack), verify task/goal pressed states, edit controls, selected navigation, dialog label/focus return and storage-error announcements. No screen-reader sign-off is claimed.
- [ ] On those browsers, verify close/reload editing-tab takeover and navigation back/forward/background return. A read-only returned tab must reload before editing. Actual Chromium contention/close takeover passed; physical lifecycle/privacy modes remain unverified.
- [ ] Owner accepts the current documented behavior: local-only data, one editing tab, strict/flexible rules, and challenge completion after day 75 ends. Requests to change those behaviors are separate product decisions.

## Minimum decisions to advance

1. Is the completion target **test-ready local app** or a **live deployment**? State a deadline only if there is one. For a live stage, choose/authorize the hosting target separately; this PR has not deployed anything.
2. Name the intended browser/device targets and obtain the four manual checks above. Report any failure with the browser/device, steps and expected result.

No known necessary implementation fix remains from the bounded reliability/UI/self-review scope. Do not invent features to keep development active. Keep the goal open for these acceptance gates, and resume code work for a reproduced defect or explicitly approved scope.
