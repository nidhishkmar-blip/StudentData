# UniTrack

**UniTrack** is a lightweight student academic hub featuring a styled home dashboard, a credit-based (Mon–Fri) Attendance Tracker, a CGPA & SGPA Calculator, and a Target CGPA Planner.

## Features

- **UniTrack Home Hub**: Clean overview of your overall attendance, semester SGPA, and target grade plan with quick navigation between tools.
- **Attendance Tracker**: Add subjects with weekly credits (Mon–Fri), classes attended, total classes held, remaining weeks, and target percentage to see safe skip margins, recovery streaks, and semester projections.
- **CGPA & SGPA Calculator**: Calculate semester SGPA and cumulative CGPA on either a 10-point or 4-point grading scale, with optional prior semester credits.
- **Target CGPA Planner**: Calculate the exact average SGPA needed across remaining credits to reach your desired graduation CGPA.
- **Offline Browser Persistence**: All data is saved automatically in `localStorage`—no backend server required.

## How to Run

### Option 1: Open Directly in Browser
Open `index.html` in any browser (or use VS Code's **Live Server** extension).

### Option 2: Run with Node.js
```bash
npm install
npm run dev
```
Then open `http://localhost:3000`.

## Project Structure

- `index.html` — UniTrack shell, Home hub, Attendance, CGPA, and Planner views
- `app.js` — Client-side navigation, calculations, and `localStorage` persistence
- `styles.css` — Responsive dark theme styling
- `server.js` — Minimal Express static server for port 3000
