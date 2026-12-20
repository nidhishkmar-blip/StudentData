# UniTrack

**UniTrack** is a lightweight, offline-friendly student companion hub featuring a styled Home dashboard, an academic-calendar-aware **Attendance Tracker**, a **CGPA & SGPA Calculator**, a semester-based **Target CGPA Planner**, and a visual **MUJ Store Campus Outlets** directory.

## Features

- **UniTrack Home Hub**: Clean overview of your overall attendance, calculated SGPA/CGPA, and next target plan with quick launch cards for every tool.
- **Attendance Tracker (MUJ Academic Calendar 2026–2027)**:
  - Displays live local date and time so class counts automatically reflect the current day.
  - Preloaded with the **Manipal University Jaipur Academic Calendar 2026–2027** as the default calendar, with quick switching between **Odd Sem 2026 (Higher Semesters)**, **Odd Sem 2026 (1st Semester)**, and **Even Sem 2027**.
  - Supports uploading custom calendars (PDF, image screenshot via OCR, `.ics`, `.csv`, `.txt`), pasting text, or entering dates manually—plus a **Use Default Calendar** restore button and manual holiday management.
  - Automatically excludes Saturdays and Sundays, detects standalone festival names as holidays (ignoring regular campus events), and excludes every day inside multi-day break ranges (such as Winter Break and Summer Break).
  - Calculates classes done, classes left, safe skip margins, recovery streaks, and semester-end feasibility from subject credits, with one-tap `+ Attended` / `+ Missed` updates and inline **Edit / Save / Delete**.
- **CGPA & SGPA Calculator**:
  - Enter subjects with credits and achieved letter grades (`A+` through `F`) to compute your credit-weighted SGPA.
  - Inline **Edit / Save / Cancel / Delete** for every added subject so credits or grades can be changed anytime.
  - After computing SGPA, optionally choose **Yes** to `"Do you want CGPA too?"` and enter older semester SGPAs directly to calculate your cumulative average CGPA.
- **Target CGPA Planner**:
  - Enter **Semesters Left in Course**, **Semesters Completed So Far**, **Current CGPA**, and **Desired Final CGPA**.
  - Shows the exact average required across all remaining semesters, the **Least CGPA Needed** in every remaining semester to hit your goal, and the **Maximum Achievable CGPA** (assuming 10.00 in remaining semesters).
- **Campus Outlets (MUJ Store)**:
  - Organized visual directory of 29 campus outlets across 6 illustrated categories (**Meals & North Indian**, **Pizza, Burgers & Subs**, **Cafes, Tea & Shakes**, **Chinese & Street Food**, **Desserts, Sweets & Ice Cream**, and **Stores & Dairy**, including Soya Chaap Corner).
  - Features category photography, custom food and store emblems, live search (by name, item, or phone number), category filter tabs, one-tap **Call**, and **Copy** buttons.
- **Offline Browser Persistence**: All attendance, grade, calendar, and planner data is saved automatically in `localStorage`—no backend database required.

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

- `index.html` — UniTrack shell, Home hub, Attendance, CGPA, Planner, and Outlets views
- `app.js` — Client-side routing, academic calendar analyzer, attendance/SGPA/CGPA/planner math, MUJ Outlets directory, and `localStorage` persistence
- `styles.css` — Responsive dark theme styling and card/layout system
- `src/assets/images/` — Editorial category photography for the Campus Outlets section
- `server.js` — Minimal Express static server serving the app and image assets on port 3000

