# Summit Mobile

[Try the challenge pilot in Expo Go](https://snack.expo.dev/?name=Summit+Challenges&platform=mydevice&sdkVersion=58.0.0&theme=dark&preview=true&deviceAppearance=dark&supportedPlatforms=mydevice%2Cios%2Candroid&sourceUrl=https%3A%2F%2Fraw.githubusercontent.com%2FExcaliburGroupLead%2FExperiments-%2Fe1b44f120b79028d914495a9a8eb6f8e94ac8e65%2Fchallenge-app%2Fsummit-mobile%2Fpreview%2FApp.js&dependencies=%40react-native-community%2Fdatetimepicker%2Cexpo-asset%2Cexpo-constants%2Cexpo-crypto%2Cexpo-document-picker%2Cexpo-file-system%2Cexpo-font%2Cexpo-haptics%2Cexpo-image-manipulator%2Cexpo-image-picker%2Cexpo-linear-gradient%2Cexpo-notifications%2Cexpo-sharing%2Cexpo-sqlite%2Cexpo-status-bar%2Creact-native-safe-area-context) · [See the phone layouts](#phone-layouts) · [Expo Go setup](https://docs.expo.dev/get-started/start-developing/)

Summit is a React Native app for iPhone and Android. The initial 75 Hard attempt runs from January 1 through March 16, 2027. Practice starts December 13, 2026. Your personal goals are yours to choose. No sample completions are saved.

## Custom challenge preview

This preview uses a separate local test database. Open **Goals → Challenges → Build a challenge**. Choose Walk 28, Read 30 or Focus 14, customize a 75-day plan or begin with a blank challenge. Review the schedule and miss rule before selecting **Start challenge**. A custom copy of a 75-day plan is a self-reported routine. The original 75 Hard and 75 Soft programs retain their own rules and actions.

For a quick test, log a 47-minute walk. To credit a goal, create a manual total measured in sessions or minutes whose dates include the walk. An outdoor credit can be offered during the official 75 Hard attempt. On practice days, use the new challenge and personal goal on their own. A 30-minute walk qualifies toward one of three separate days per seven-day block.

## Try it on your phone

1. Install [Expo Go](https://expo.dev/go) on your phone. Open the preview link on a computer and select **My Device**. Keep that page open while testing.
2. On iPhone, scan the QR with Camera. On Android, use the scanner in Expo Go. Allow any requested camera or notification access only when you want those features.
3. Start with a practice check-in. Tap a workout timer, add water in eight-ounce steps, or tap the water label to log an exact amount. Tap the mountain to review rules or change Day 1. Tap **+** to make a habit or annual goal.

The Snack preview fetches the application, fonts and mountain image from pinned public commits. It uses pre-rendered Lucide icons to avoid a Snack build issue with SVG. The regular Expo project bundles its assets and uses native SVG. Use test data in preview sessions and keep a private backup before switching environments.

## Run the full project locally

Install [Node.js 24 LTS](https://nodejs.org/) (24.3 or later) and open this directory in a terminal. From the repository root it is `challenge-app/summit-mobile`. From the ZIP, extract the folder first.

```sh
npm run preview -- --challenges
```

Omit the flag to run the original tracker without the pilot. You can also run `Start-Summit.command` on macOS or `Start-Summit.cmd` on Windows. The launcher installs locked dependencies if needed and starts the Expo development server. For a physical iPhone, sign in to the CLI and Expo Go with the same Expo account. If necessary run `npx expo login` in the project directory. Keep your phone and computer on the same Wi-Fi, leave the terminal open and scan the displayed QR code. An Expo Go warning about remote notifications may appear. Summit only schedules local reminders.

## Use Summit

- **Today** shows the checklist, streak, seven-day strip and daily completion. Check a photo manually or open the photo row to save an image. The 45-minute countdown keeps time across backgrounding. Reopen the timer to log a finished workout. It never checks a task for you.
- **Calendar** lets you correct a past day or preview a future date. **Goals** holds active and archived attempts, recurring habits, counters and cumulative targets. Link an annual total to an existing routine or 75 Hard. Practice does not add to linked 75 Hard totals.
- **Insights** shows 7-, 30-, 90-day and 2027 performance. **Journal** holds searchable reflections, moods and progress photos. In **Settings**, choose a daily reminder, set your book and diet, or change the day cutoff between midnight and 6 a.m.
- **75 Hard** flags missed past days. Restarting takes confirmation and preserves the old attempt. **75 Soft** allows one weekly rest day. Timing and workout conditions are self-reported.

## Protect your records

The app uses local SQLite. There is no automatic sync with the website, cloud account or another phone. Preview environments can clear their storage. Expo Go and a later standalone app have different local storage.

- For transfers, export JSON from Summit and open **Settings → Backups & transfer → Choose backup to restore** on the receiving phone. The web app accepts the same Summit JSON. Legacy v1 and v2 backups can also be imported.
- Review counts before restoring. A restore replaces records, retains existing photos that match the imported attempts and creates one local undo point. Undo removes changes since that restore. Timers and reminders stay device-specific.
- Photos are excluded from exports by default. A JSON export may contain journal entries and optional photos. Files are readable in plain text. Store them privately. CSV exports are for analysis only.

## Phone layouts

These are 393-point browser layout checks of the app components with native services simulated.

<img alt="Today" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/eaffdcee198a0f3fe244f43c6e22850202915281/challenge-app/summit-mobile/preview/Today.png" width="230" />
<img alt="Goals" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/eaffdcee198a0f3fe244f43c6e22850202915281/challenge-app/summit-mobile/preview/Goals.png" width="230" />
<img alt="Insights" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/eaffdcee198a0f3fe244f43c6e22850202915281/challenge-app/summit-mobile/preview/Insights.png" width="230" />
<img alt="Calendar" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/eaffdcee198a0f3fe244f43c6e22850202915281/challenge-app/summit-mobile/preview/Calendar.png" width="230" />
<img alt="Journal" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/eaffdcee198a0f3fe244f43c6e22850202915281/challenge-app/summit-mobile/preview/Journal.png" width="230" />

## Pilot safeguards

The launch flag sets both `EXPO_PUBLIC_SUMMIT_V4_WRITE=1` and `EXPO_PUBLIC_SUMMIT_SANDBOX=1`. Normal builds leave these off. Only a confirmed start or approved compatible import creates a version 4 record. Use the same preview to reopen these backups. For a recovery rehearsal, export both the pre-upgrade record and a regular backup with images. Test on disposable data before a phone transfer. Automatic HealthKit reading and account sync are not enabled.

## Development and checks

```sh
npm ci
npm run typecheck
npm test
npx expo install --check
npm run bundle
```

- The source of the native app is `App.tsx`, `src/` and `lib/`. The shared Summit rules are a mobile copy of the web logic so the ZIP runs independently. Keep changes to either copy covered by the same regression cases.
- `npm run snack` regenerates the single-file preview and prints a Snack link. After committing that file, run `npm run snack -- <commit-sha>` for an immutable link. Update the asset commit in the generator if the underlying photos or fonts change.
- `npx expo prebuild --no-install` generates native projects on demand. Signing and distribution are separate. No certificates, signing secrets, user records or store accounts are bundled.
- Before signing, confirm both phones can reload an offline check-in, resume a workout timer, take and remove a test photo, handle denied permissions, deliver a reminder, share and restore a JSON file and undo that restore. Verify font scaling, safe areas and keyboards on hardware.

