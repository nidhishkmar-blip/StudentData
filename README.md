# Student Attendance Tracker

A lightweight, credit-based (Mon–Fri) student attendance calculator and semester projection tracker.

## Features

- **Subject Tracking**: Add subjects with weekly credits (classes/week), classes attended, total classes held, remaining weeks in the semester, and your minimum target percentage.
- **Immediate Status**: Shows whether you are safe—and how many consecutive classes (and weeks) you can skip—or how many consecutive classes you need to attend to recover.
- **Semester Projection**: Calculates how many of the remaining classes you must attend and how many you can still skip by the end of the semester, or warns if the target is unreachable.
- **Quick Updates & Persistence**: Increment attended or missed classes with one click, track overall attendance across all subjects, and save data automatically in `localStorage`.

## How to Run

### Option 1: Open Directly in Browser
Open `index.html` in any web browser (or use VS Code's **Live Server** extension). No backend server is required.

### Option 2: Run with Node.js
```bash
npm install
npm run dev
```
Then open `http://localhost:3000`.

## Project Structure

- `index.html` — Main page structure and subject input form
- `app.js` — Attendance calculation logic, DOM rendering, and `localStorage` persistence
- `styles.css` — Dark-themed responsive styling
- `server.js` — Minimal Express static server for port 3000
