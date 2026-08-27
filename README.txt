GROVE — Daily / Weekly / Monthly Habit Tracker
================================================

HOW TO RUN IT
-------------
This is a self-contained web app. No install, no server, no account needed.

1. Unzip this folder anywhere on your computer.
2. Double-click "index.html" — it opens in your default browser (Chrome,
   Edge, Firefox, Safari all work).
3. Start using it. That's it.

Optional — if double-clicking ever shows a blank page in your browser
(some browsers restrict local file access for certain features), run a
tiny local server instead from inside the folder:

    Mac/Linux (Python installed by default on most Macs):
        python3 -m http.server 8000
        then open http://localhost:8000 in your browser

    Windows (if you have Python installed):
        py -m http.server 8000
        then open http://localhost:8000 in your browser

    Or, if you use VS Code: install the "Live Server" extension,
    right-click index.html → "Open with Live Server".

Either method works identically — double-clicking is enough for almost
everyone.

WHERE YOUR DATA LIVES
----------------------
Everything (habits, daily check-ins, notes, streak history) is saved in
your browser's local storage on this device — nothing is uploaded
anywhere. That means:
  • Your data persists across refreshes and browser restarts.
  • It is tied to this specific browser on this specific computer/file
    location. Opening index.html in a different browser, or moving the
    file to a new folder path in some browsers, can start a fresh
    local storage bucket.
  • Use Settings → Export to download a JSON backup any time, and
    Settings → Import to restore it later or move it to another device.

WHAT'S INSIDE
-------------
  index.html          the app shell + all styling
  app.js               all the tracking logic (habits, streaks, stats, charts)
  vendor/chart.umd.js  Chart.js, bundled locally so charts work fully
                        offline — no internet connection required at all
                        once you've unzipped the folder.

FEATURES
--------
  • Dashboard with overall/today completion, streaks, and monthly goal
    progress
  • Today view for a fast daily check-in (boolean, numeric, duration,
    and count habit types all supported)
  • Full Habits manager: add / edit / delete / reorder / archive
  • Monthly grid (like the classic habit-tracker wall chart) — click any
    day to toggle it, adapts automatically to 28–31 day months
  • Weekly breakdown with completed/missed/best/worst habit per week
  • Analytics: best & weakest habits, most/least consistent day of week,
    most productive week, and a month-over-month trend indicator
  • Calendar heat-map view with a day-detail modal (notes included)
  • Per-habit monthly Goals with progress bars
  • Data export/import and a full reset option in Settings

Enjoy — and don't overcrowd your grove. 🌱
