# 75 Hard Tracker

A zero-install web app for running the 75 Hard challenge: check off all six daily
tasks for 75 straight days, and if you miss one, you're back to Day 1.

## Daily checklist

1. 🥗 Follow your diet (no cheat meals, no alcohol)
2. 🏋️ Workout #1 — 45 minutes
3. 🌳 Workout #2 — 45 minutes, outdoors
4. 💧 Drink 1 gallon (128 oz) of water — tracked a cup at a time
5. 📖 Read 10 pages of nonfiction
6. 📸 Take a progress photo (stored right in the app as a thumbnail)

## Features

- Day counter, completion percentage, and current streak
- 75-cell grid showing complete / missed / today at a glance
- Automatic rule enforcement: an incomplete past day prompts a restart at Day 1
  (or flip on **soft mode** to keep going with misses marked in red)
- Progress-photo gallery
- **Export / Import backup** — progress is saved in the browser's localStorage,
  so use the backup file to move your streak between laptops

## Run it

No build, no dependencies. Either:

- double-click `index.html`, or
- serve the folder: `python3 -m http.server 8000` → http://localhost:8000

> Tip: your progress lives in the browser you use it in. If you switch
> laptops or browsers, hit **Export backup** on the old one and
> **Import backup** on the new one.

## Files

```
index.html   shell
styles.css   dark theme, mobile-first
app.js       all state + logic (localStorage, no framework)
```
