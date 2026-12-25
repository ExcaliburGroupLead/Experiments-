# Summit Mobile

[Try Summit 2027 in Expo Go](https://snack.expo.dev/?name=Summit+2027&platform=mydevice&sdkVersion=58.0.0&theme=dark&preview=true&deviceAppearance=dark&supportedPlatforms=mydevice%2Cios%2Candroid&sourceUrl=https%3A%2F%2Fraw.githubusercontent.com%2FExcaliburGroupLead%2FExperiments-%2F761a413ee117955b797a099c3488f8f8cf5e5ec8%2Fchallenge-app%2Fsummit-mobile%2Fpreview%2FApp.js&dependencies=%40react-native-community%2Fdatetimepicker%2Cexpo-asset%2Cexpo-constants%2Cexpo-crypto%2Cexpo-document-picker%2Cexpo-file-system%2Cexpo-font%2Cexpo-haptics%2Cexpo-image-manipulator%2Cexpo-image-picker%2Cexpo-linear-gradient%2Cexpo-notifications%2Cexpo-sharing%2Cexpo-sqlite%2Cexpo-status-bar%2Creact-native-safe-area-context) · [See the phone layouts](#phone-layouts) · [Expo Go setup](https://docs.expo.dev/get-started/start-developing/)

Summit is a React Native app for iPhone and Android. The initial 75 Hard attempt runs from January 1 through March 16, 2027. Practice starts December 13, 2026. Your personal goals are yours to choose. No sample completions are saved.

## Planning your week

- Open **Today → Daily plan**. Try “Read 10 pages tomorrow at 8am” or add details for a main task, a priority, a tag, a linked goal and smaller steps. Move overdue work forward when ready. Planning a future day leaves completion locked until it arrives.
- Start **Focus** on a task due today. Pick 15 to 90 minutes. Pause or resume as needed, then confirm the elapsed session. You can choose a personal counter measured in minutes. Task completion, numeric goals and the 75 Hard workout checklist remain separate.
- In **Goals**, make a wish or an answer in **Vision** into a goal. Save a snapshot to compare later. Open a personal goal to add milestone tasks. To plan rest, open a recurring habit and select **Plan a rest day**. A rest day is neutral for this habit’s streak. It never waives a program rule.
- In **Journal**, rate a day from 1 to 10 or keep a note and mood. **Notebook** has searchable pages and subpages that save as you type. In **Insights**, expand **Habit history** for a full year, zoom and select a week, or tap a day. The weekly recap compares two seven-day windows. The levels panel contains private achievements and monthly records.

On a timed task, open **Reminders** for an optional local phone alert. The lock screen shows generic text. Changing the task time, moving the task, completing it or deleting it cancels the old alert. Turn it on again after moving the task. Sharing a calendar file sends a copy with the task title, wall time and a request for a reminder ten minutes before it starts. Your calendar controls delivery. The copy is independent of later edits.

### Plan four milestones

1. Open **Goals → Add goal** and choose **Milestones**. Name it “Finish a first draft” and save. Choose **Number** instead if you want to measure pages.
2. In the task editor, enter “Write a chapter”. Set the first date, choose **Repeat → Weekly** and enter **4**. Check the last date before saving. Daily, weekday and monthly schedules are available too. Each series has 2–365 tasks including the first.
3. Open **Calendar → Task agenda**. Tap a date to open the plan. Complete a chapter on or after its due date. The goal now shows **1 of 4 · 25%**. Every linked task counts equally, including any you move outside the goal dates. Adding or removing a task changes the total.
4. Select a later task. Edit that date alone or choose **This and following** to change shared details such as time or priority. Dates, checklists and main tasks stay individual. Bulk removal keeps past work, completed tasks, checked steps and focus history. Alerts and calendar exports are per task.

Use this version on each device before importing a backup that contains series or milestone goals. Older preview builds may reject the new fields. Keep a private backup before switching versions.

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
npm run preview -- --planner
```

The earlier `--challenges` alias also works. Omit the flag for the ordinary tracker. The launch scripts start the ordinary tracker by default. You can also run `Start-Summit.command` on macOS or `Start-Summit.cmd` on Windows. The launcher installs locked dependencies if needed and starts the Expo development server. For a physical iPhone, sign in to the CLI and Expo Go with the same Expo account. If necessary run `npx expo login` in the project directory. Keep your phone and computer on the same Wi-Fi, leave the terminal open and scan the displayed QR code. An Expo Go warning about remote notifications may appear. Summit only schedules local reminders.

## Use Summit

- **Today** shows the checklist, streak, seven-day strip and daily completion. Check a photo manually or open the photo row to save an image. The 45-minute countdown keeps time across backgrounding. Reopen the timer to log a finished workout. It never checks a task for you.
- **Calendar** lets you correct a past day or preview a future date. **Goals** holds active and archived attempts, recurring habits, counters and cumulative targets. Link an annual total to an existing routine or 75 Hard. Practice does not add to linked 75 Hard totals.
- **Insights** shows 7-, 30-, 90-day and 2027 performance. **Journal** holds searchable reflections, moods and progress photos. In **Settings**, choose a daily reminder, set your book and diet, or change the day cutoff between midnight and 6 a.m.
- **75 Hard** flags missed past days. Restarting takes confirmation and preserves the old attempt. **75 Soft** allows one weekly rest day. Timing and workout conditions are self-reported.

## Protect your records

The app uses local SQLite. There is no automatic sync with the website, cloud account or another phone. Preview environments can clear their storage. Expo Go and a later standalone app have different local storage.

- For transfers, export JSON from Summit and open **Settings → Backups & transfer → Choose backup to restore** on the receiving phone. The web app accepts the same Summit JSON. Legacy v1 and v2 backups can also be imported.
- Review counts before restoring. A restore replaces records, retains existing photos that match the imported attempts and creates one local undo point. Undo removes changes since that restore. The planner timer is part of the backup. Workout timers and reminders stay device-specific.
- Photos are excluded from exports by default. A JSON export may contain journal entries, tasks, notes, vision answers and optional photos. CSV includes task titles, focus minutes and rest days. Files are readable in plain text. Store them privately. CSV exports are for analysis only.

## Phone layouts

These 393-point layouts show the generated app in React Native Web with simulated services. The examples use synthetic activity and notes. The preview starts with no sample entries.

<img alt="Repeating a weekly writing task" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/761a413ee117955b797a099c3488f8f8cf5e5ec8/challenge-app/summit-mobile/preview/Repeats.png" width="230" />
<img alt="Goal progress after one of four chapters" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/761a413ee117955b797a099c3488f8f8cf5e5ec8/challenge-app/summit-mobile/preview/Milestones.png" width="230" />
<img alt="January task agenda" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/761a413ee117955b797a099c3488f8f8cf5e5ec8/challenge-app/summit-mobile/preview/Agenda.png" width="230" />

<img alt="Summit Plan" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/5195a4d7446760d7e32add7142a4ab374a104406/challenge-app/summit-mobile/preview/Plan.png" width="230" />
<img alt="Summit Focus" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/5195a4d7446760d7e32add7142a4ab374a104406/challenge-app/summit-mobile/preview/Focus.png" width="230" />
<img alt="Summit Year" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/5195a4d7446760d7e32add7142a4ab374a104406/challenge-app/summit-mobile/preview/Year.png" width="230" />
<img alt="Summit Vision" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/5195a4d7446760d7e32add7142a4ab374a104406/challenge-app/summit-mobile/preview/Vision.png" width="230" />
<img alt="Summit Rating" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/5195a4d7446760d7e32add7142a4ab374a104406/challenge-app/summit-mobile/preview/Rating.png" width="230" />
<img alt="Summit Rewards" src="https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/5195a4d7446760d7e32add7142a4ab374a104406/challenge-app/summit-mobile/preview/Rewards.png" width="230" />

## Pilot safeguards

The launch flag sets both `EXPO_PUBLIC_SUMMIT_V4_WRITE=1` and `EXPO_PUBLIC_SUMMIT_SANDBOX=1`. Normal builds leave these off. Starting a custom challenge, saving a new planning feature, entering a rating or restoring an upgraded backup creates a version 4 record. This preview uses a separate SQLite file from the earlier challenge preview and the ordinary tracker. Use the same preview to reopen these backups. For a recovery rehearsal, export both the pre-upgrade record and a regular backup with images. Test on disposable data before a phone transfer. Automatic HealthKit reading and account sync are not enabled.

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


### Quick-entry scheduling cues

Use “on Monday” or “next Monday” to schedule a weekday; a bare weekday stays in the title. Use “at 10”, “10am” or “by 9:30 AM” for a clock time. A bare “by 10” stays in the title so quantities such as “Increase weekly reading by 10 pages” are preserved. Review the title and date before saving, or choose task details to set them explicitly.
