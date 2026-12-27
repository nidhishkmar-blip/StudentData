// UniTrack Client Application — Home, Attendance, CGPA & Target Planner

const GRADE_POINTS = {
  "A+": 10,
  A: 9,
  B: 8,
  C: 7,
  D: 6,
  E: 5,
  F: 0,
};

const MUJ_COMMON_BREAKS = [
  { label: "Winter Break", start: "2026-12-03", end: "2027-01-03" },
  { label: "Summer Break", start: "2027-05-06", end: "2027-07-21" },
];

const DEFAULT_MUJ_CALENDAR_PRESETS = {
  "odd-higher": {
    id: "odd-higher",
    label: "MUJ Academic Calendar 2026–27 · Odd Sem (Higher Semesters)",
    startDate: "2026-07-22",
    endDate: "2026-11-13",
    holidays: [
      { date: "2026-08-15", reason: "Independence Day" },
      { date: "2026-08-28", reason: "Raksha Bandhan" },
      { date: "2026-09-04", reason: "Janmashtami" },
      { date: "2026-10-02", reason: "Gandhi Jayanti" },
      { date: "2026-10-20", reason: "Dussehra" },
      { date: "2026-11-08", reason: "Diwali" },
      { date: "2026-11-09", reason: "Govardhan Puja" },
      { date: "2026-11-11", reason: "Bhai Dooj" },
    ],
    breaks: MUJ_COMMON_BREAKS,
  },
  "odd-first": {
    id: "odd-first",
    label: "MUJ Academic Calendar 2026–27 · Odd Sem (1st Semester)",
    startDate: "2026-07-27",
    endDate: "2026-11-13",
    holidays: [
      { date: "2026-08-15", reason: "Independence Day" },
      { date: "2026-08-28", reason: "Raksha Bandhan" },
      { date: "2026-09-04", reason: "Janmashtami" },
      { date: "2026-10-02", reason: "Gandhi Jayanti" },
      { date: "2026-10-20", reason: "Dussehra" },
      { date: "2026-11-08", reason: "Diwali" },
      { date: "2026-11-09", reason: "Govardhan Puja" },
      { date: "2026-11-11", reason: "Bhai Dooj" },
    ],
    breaks: MUJ_COMMON_BREAKS,
  },
  even: {
    id: "even",
    label: "MUJ Academic Calendar 2026–27 · Even Semester",
    startDate: "2027-01-04",
    endDate: "2027-04-20",
    holidays: [
      { date: "2027-01-14", reason: "Makar Sankranti" },
      { date: "2027-01-26", reason: "Republic Day" },
      { date: "2027-03-22", reason: "Holi" },
    ],
    breaks: MUJ_COMMON_BREAKS,
  },
};

function getRecommendedMujPresetId(now = new Date()) {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const dk = `${yyyy}-${mm}-${dd}`;
  if (dk >= "2026-12-03" && dk <= "2027-06-30") {
    return "even";
  }
  return "odd-higher";
}

function createDefaultCalendarState(presetId = getRecommendedMujPresetId()) {
  const preset = DEFAULT_MUJ_CALENDAR_PRESETS[presetId] || DEFAULT_MUJ_CALENDAR_PRESETS["odd-higher"];
  return {
    active: true,
    isDefault: true,
    presetId: preset.id,
    fileName: preset.label,
    startDate: preset.startDate,
    endDate: preset.endDate,
    includeToday: new Date().getHours() >= 17,
    holidays: preset.holidays.map((h) => ({ ...h })),
    breaks: preset.breaks.map((b) => ({ ...b })),
  };
}

// State
let subjects = safeLoad("subjects", []);
let editingAttendanceIndex = null;
let editingCourseIndex = null;
let calendarState = safeLoad("unitrack_calendar_v2", null) || createDefaultCalendarState();
if (!Array.isArray(calendarState.breaks)) {
  calendarState.breaks = calendarState.isDefault ? MUJ_COMMON_BREAKS.map((b) => ({ ...b })) : [];
}
let cgpaState = safeLoad("unitrack_cgpa_v2", {
  courses: [],
  sgpaCalculated: false,
  wantCgpa: null,
  olderSems: [""],
  cgpaCalculated: false,
  finalCgpa: null,
});
let plannerState = safeLoad("unitrack_planner_v2", null);
let timetableState = safeLoad("unitrack_timetable_v1", {
  slots: [], // [{ id, day: 1..5, subjectName, startTime, endTime, room }]
  marks: {}, // { "YYYY-MM-DD": { [slotId]: "present" | "absent" } }
});
if (!Array.isArray(timetableState.slots)) timetableState.slots = [];
if (!timetableState.marks || typeof timetableState.marks !== "object") timetableState.marks = {};

let outletPrefs = safeLoad("unitrack_outlet_prefs_v1", {
  favorites: [],
  details: {}, // { [key]: { hours, location } }
  customOutlets: [], // [{ id, name, category, tag, icon, phones, hours, location }]
});
if (!Array.isArray(outletPrefs.favorites)) outletPrefs.favorites = [];
if (!outletPrefs.details || typeof outletPrefs.details !== "object") outletPrefs.details = {};
if (!Array.isArray(outletPrefs.customOutlets)) outletPrefs.customOutlets = [];

function safeLoad(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function notifyCloudSync() {
  window.dispatchEvent(new Event("unitrack:data-changed"));
}

window.unitrackGetLocalWorkspace = () => ({
  subjects,
  calendar: calendarState,
  cgpa: cgpaState,
  planner: plannerState,
  timetable: timetableState,
  outletPrefs,
});

window.unitrackApplyCloudWorkspace = (data) => {
  if (!data || typeof data !== "object") return;
  if (Array.isArray(data.subjects)) {
    subjects = data.subjects;
    localStorage.setItem("subjects", JSON.stringify(subjects));
  }
  if (data.calendar && typeof data.calendar === "object") {
    calendarState = data.calendar;
    if (!Array.isArray(calendarState.breaks)) {
      calendarState.breaks = calendarState.isDefault ? MUJ_COMMON_BREAKS.map((b) => ({ ...b })) : [];
    }
    localStorage.setItem("unitrack_calendar_v2", JSON.stringify(calendarState));
  }
  if (data.cgpa && typeof data.cgpa === "object") {
    cgpaState = {
      courses: Array.isArray(data.cgpa.courses) ? data.cgpa.courses : [],
      sgpaCalculated: Boolean(data.cgpa.sgpaCalculated),
      wantCgpa: data.cgpa.wantCgpa ?? null,
      olderSems: Array.isArray(data.cgpa.olderSems) && data.cgpa.olderSems.length ? data.cgpa.olderSems : [""],
      cgpaCalculated: Boolean(data.cgpa.cgpaCalculated),
      finalCgpa: data.cgpa.finalCgpa ?? null,
    };
    localStorage.setItem("unitrack_cgpa_v2", JSON.stringify(cgpaState));
  }
  if (data.planner && typeof data.planner === "object") {
    plannerState = data.planner;
    localStorage.setItem("unitrack_planner_v2", JSON.stringify(plannerState));
  }
  if (data.timetable && typeof data.timetable === "object") {
    timetableState = {
      slots: Array.isArray(data.timetable.slots) ? data.timetable.slots : [],
      marks: data.timetable.marks && typeof data.timetable.marks === "object" ? data.timetable.marks : {},
      ...(data.timetable.remainingDecrements && typeof data.timetable.remainingDecrements === "object"
        ? { remainingDecrements: data.timetable.remainingDecrements }
        : {}),
    };
    localStorage.setItem("unitrack_timetable_v1", JSON.stringify(timetableState));
  }
  if (data.outletPrefs && typeof data.outletPrefs === "object") {
    outletPrefs = {
      favorites: Array.isArray(data.outletPrefs.favorites) ? data.outletPrefs.favorites : [],
      details: data.outletPrefs.details && typeof data.outletPrefs.details === "object" ? data.outletPrefs.details : {},
      customOutlets: Array.isArray(data.outletPrefs.customOutlets) ? data.outletPrefs.customOutlets : [],
    };
    localStorage.setItem("unitrack_outlet_prefs_v1", JSON.stringify(outletPrefs));
  }

  renderCalendar();
  renderAttendance();
  renderTimetable();
  renderCgpa();
  renderPlanner();
  renderOutlets();
  renderHomeSnapshot();
};

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showInlineError(el, msg) {
  if (!el) return;
  if (msg) {
    el.textContent = msg;
    el.hidden = false;
  } else {
    el.textContent = "";
    el.hidden = true;
  }
}

// ==========================================
// NAVIGATION & ROUTING
// ==========================================
const views = {
  home: document.getElementById("view-home"),
  attendance: document.getElementById("view-attendance"),
  cgpa: document.getElementById("view-cgpa"),
  planner: document.getElementById("view-planner"),
  outlets: document.getElementById("view-outlets"),
};

function navigateTo(viewName) {
  const target = views[viewName] ? viewName : "home";
  Object.entries(views).forEach(([key, section]) => {
    const isActive = key === target;
    section.hidden = !isActive;
    section.classList.toggle("active", isActive);
  });

  document.querySelectorAll(".nav-link[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === target);
  });

  if (window.location.hash !== `#${target}`) {
    history.replaceState(null, "", `#${target}`);
  }
  window.scrollTo({ top: 0, behavior: "auto" });
}

document.addEventListener("click", (e) => {
  const navEl = e.target.closest("[data-nav]");
  if (navEl) {
    e.preventDefault();
    navigateTo(navEl.dataset.nav);
    return;
  }

  const goEl = e.target.closest("[data-go]");
  if (goEl) {
    e.preventDefault();
    navigateTo(goEl.dataset.go);
    if (goEl.dataset.go === "attendance" && goEl.dataset.goTab) {
      switchAttendanceTab(goEl.dataset.goTab);
    }
  }
});

window.addEventListener("hashchange", () => {
  const hash = window.location.hash.replace("#", "");
  navigateTo(hash || "home");
});

// ==========================================
// ATTENDANCE CALCULATOR
// ==========================================
const subjectForm = document.getElementById("subjectForm");
const subjectsListEl = document.getElementById("subjectsList");
const overallPctEl = document.getElementById("overallPct");
const overallCountEl = document.getElementById("overallCount");
const formErrorEl = document.getElementById("formError");
const loadSampleBtn = document.getElementById("loadSampleBtn");
const attendanceClockEl = document.getElementById("attendanceClock");

function getAccessDateTime(now = new Date()) {
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const dateKey = `${yyyy}-${mm}-${dd}`;
  const weekdayName = now.toLocaleDateString(undefined, { weekday: "short" });
  const formattedDate = now.toLocaleDateString(undefined, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const formattedTime = now.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return {
    now,
    iso: now.toISOString(),
    dateKey,
    dayOfWeek,
    weekdayName,
    isWeekday: dayOfWeek >= 1 && dayOfWeek <= 5,
    formattedDate,
    formattedTime,
    formattedFull: `${formattedDate} · ${formattedTime}`,
  };
}

function updateAttendanceClock() {
  if (!attendanceClockEl) return;
  const info = getAccessDateTime();
  attendanceClockEl.textContent = info.formattedFull;
}

// ==========================================
// ACADEMIC CALENDAR ANALYZER & TEACHING DAYS
// ==========================================
const calendarFileInput = document.getElementById("calendarFileInput");
const togglePasteCalBtn = document.getElementById("togglePasteCalBtn");
const manualCalBtn = document.getElementById("manualCalBtn");
const resetDefaultCalBtn = document.getElementById("resetDefaultCalBtn");
const clearCalendarBtn = document.getElementById("clearCalendarBtn");
const pasteCalendarBox = document.getElementById("pasteCalendarBox");
const calendarTextInput = document.getElementById("calendarTextInput");
const analyzeTextCalBtn = document.getElementById("analyzeTextCalBtn");
const calendarStatusEl = document.getElementById("calendarStatus");
const calendarErrorEl = document.getElementById("calendarError");
const calendarSummaryBox = document.getElementById("calendarSummaryBox");
const calPresetWrap = document.getElementById("calPresetWrap");
const calPresetSelect = document.getElementById("calPresetSelect");
const calBreakNoticeEl = document.getElementById("calBreakNotice");
const calStartDateInput = document.getElementById("calStartDate");
const calEndDateInput = document.getElementById("calEndDate");
const calIncludeTodayInput = document.getElementById("calIncludeToday");
const calDaysDoneEl = document.getElementById("calDaysDone");
const calDaysLeftEl = document.getElementById("calDaysLeft");
const calDaysTotalEl = document.getElementById("calDaysTotal");
const calHolidaysCountEl = document.getElementById("calHolidaysCount");
const newHolidayDateInput = document.getElementById("newHolidayDate");
const newHolidayReasonInput = document.getElementById("newHolidayReason");
const addHolidayBtn = document.getElementById("addHolidayBtn");
const holidaysListEl = document.getElementById("holidaysList");
const manualTimingFields = document.getElementById("manualTimingFields");
const heldInputEl = document.getElementById("held");
const remainingWeeksInputEl = document.getElementById("remaining_weeks");
const creditsInputEl = document.getElementById("credits");
const attendedInputEl = document.getElementById("attended");
const calSubjectPreview = document.getElementById("calSubjectPreview");
const calSubjectPreviewText = document.getElementById("calSubjectPreviewText");

const MONTHS_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function toDateKeyUTC(ms) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseDateKeyUTC(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ""));
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const ms = Date.UTC(y, m - 1, d);
  const verify = new Date(ms);
  if (verify.getUTCFullYear() !== y || verify.getUTCMonth() !== m - 1 || verify.getUTCDate() !== d) {
    return null;
  }
  return ms;
}

function addDaysToKey(dateKey, delta) {
  const ms = parseDateKeyUTC(dateKey);
  if (ms === null) return null;
  return toDateKeyUTC(ms + delta * 86400000);
}

function makeValidDateKey(y, m, d) {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const ms = Date.UTC(y, m - 1, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return toDateKeyUTC(ms);
}

function expandDateRange(startKey, endKey, maxDays = 35) {
  const startMs = parseDateKeyUTC(startKey);
  const endMs = parseDateKeyUTC(endKey);
  if (startMs === null || endMs === null || endMs < startMs) return [];
  const diffDays = Math.round((endMs - startMs) / 86400000);
  if (diffDays > maxDays) return [];
  const out = [];
  for (let i = 0; i <= diffDays; i += 1) {
    out.push(toDateKeyUTC(startMs + i * 86400000));
  }
  return out;
}

function extractDatesFromLine(line, defaultYear) {
  const found = [];
  let cleaned = line;

  // 1. Compact month range like "12-16 Oct 2026" or "12 - 16 Oct"
  const compactDayRange = /\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:-|–|to)\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)(?:\s*,?\s*(\d{4}))?/gi;
  cleaned = cleaned.replace(compactDayRange, (full, d1, d2, monStr, yrStr) => {
    const mon = MONTHS_MAP[monStr.toLowerCase()];
    if (!mon) return full;
    const yr = yrStr ? Number(yrStr) : defaultYear;
    const k1 = makeValidDateKey(yr, mon, Number(d1));
    const k2 = makeValidDateKey(yr, mon, Number(d2));
    if (k1 && k2) {
      found.push(k1, k2);
      return " ";
    }
    return full;
  });

  // 2. "Oct 12 - 16, 2026"
  const compactMonthFirstRange = /\b([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\s*(?:-|–|to)\s*(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?/gi;
  cleaned = cleaned.replace(compactMonthFirstRange, (full, monStr, d1, d2, yrStr) => {
    const mon = MONTHS_MAP[monStr.toLowerCase()];
    if (!mon) return full;
    const yr = yrStr ? Number(yrStr) : defaultYear;
    const k1 = makeValidDateKey(yr, mon, Number(d1));
    const k2 = makeValidDateKey(yr, mon, Number(d2));
    if (k1 && k2) {
      found.push(k1, k2);
      return " ";
    }
    return full;
  });

  // 3. ISO YYYY-MM-DD
  const isoRegex = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g;
  cleaned = cleaned.replace(isoRegex, (full, yrStr, mStr, dStr) => {
    const k = makeValidDateKey(Number(yrStr), Number(mStr), Number(dStr));
    if (k) {
      found.push(k);
      return " ";
    }
    return full;
  });

  // 4. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const numericRegex = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/g;
  cleaned = cleaned.replace(numericRegex, (full, p1, p2, p3) => {
    const a = Number(p1);
    const b = Number(p2);
    let yr = Number(p3);
    if (yr < 100) yr += 2000;
    let day = a;
    let mon = b;
    if (b > 12 && a <= 12) {
      mon = a;
      day = b;
    }
    const k = makeValidDateKey(yr, mon, day);
    if (k) {
      found.push(k);
      return " ";
    }
    return full;
  });

  // 5. "14 Aug 2026", "14th August, 2026", "14-Aug-2026", "14 Aug"
  const dayMonthRegex = /\b(\d{1,2})(?:st|nd|rd|th)?[\s\-]+([A-Za-z]+)(?:[\s,\-]+(\d{4}))?/gi;
  cleaned = cleaned.replace(dayMonthRegex, (full, dStr, monStr, yrStr) => {
    const mon = MONTHS_MAP[monStr.toLowerCase()];
    if (!mon) return full;
    const yr = yrStr ? Number(yrStr) : defaultYear;
    const k = makeValidDateKey(yr, mon, Number(dStr));
    if (k) {
      found.push(k);
      return " ";
    }
    return full;
  });

  // 6. "August 14, 2026", "Aug 14"
  const monthDayRegex = /\b([A-Za-z]+)[\s\-]+(\d{1,2})(?:st|nd|rd|th)?(?:[\s,\-]+(\d{4}))?/gi;
  cleaned.replace(monthDayRegex, (full, monStr, dStr, yrStr) => {
    const mon = MONTHS_MAP[monStr.toLowerCase()];
    if (!mon) return full;
    const yr = yrStr ? Number(yrStr) : defaultYear;
    const k = makeValidDateKey(yr, mon, Number(dStr));
    if (k) {
      found.push(k);
    }
    return full;
  });

  return Array.from(new Set(found)).sort();
}

function cleanEventReason(line) {
  let reason = line
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s*(?:-|–|to)\s*\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:\s*,?\s*\d{4})?/gi, " ")
    .replace(/\b(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:st|nd|rd|th)?\s*(?:-|–|to)\s*\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?/gi, " ")
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, " ")
    .replace(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/g, " ")
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?[\s\-]+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:[\s,\-]+\d{4})?/gi, " ")
    .replace(/\b(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)[\s\-]+\d{1,2}(?:st|nd|rd|th)?(?:[\s,\-]+\d{4})?/gi, " ")
    .replace(/\b(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, " ")
    .replace(/^(?:[\s:\-–|,.;]+|\b(?:to|from|till)\b\s*)+|[\s:\-–|,.;]+$/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!reason) reason = "University Holiday / Break";
  return reason.slice(0, 60);
}

function getBreakMeta(line) {
  if (/winter/i.test(line)) return { key: "winter", label: "Winter Break" };
  if (/summer/i.test(line)) return { key: "summer", label: "Summer Break" };
  if (/mid[\s\-]*sem|midterm/i.test(line)) return { key: "midsem", label: "Mid-Sem Break" };
  if (/diwali|deepavali/i.test(line)) return { key: "diwali", label: "Diwali Break" };
  if (/autumn/i.test(line)) return { key: "autumn", label: "Autumn Break" };
  if (/spring/i.test(line)) return { key: "spring", label: "Spring Break" };
  if (/puja/i.test(line)) return { key: "puja", label: "Puja Break" };
  return { key: "break", label: "Semester Break" };
}

function parseCalendarText(rawText) {
  const yearMatches = rawText.match(/\b(20\d{2})\b/g);
  const currentYear = new Date().getFullYear();
  const baseYear = yearMatches && yearMatches.length > 0 ? Number(yearMatches[0]) : currentYear;

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const startCandidates = [];
  const endCandidates = [];
  let examStartFallback = "";
  const holidayMap = new Map();
  const allDates = [];
  const breakStarts = new Map();
  const breakEnds = new Map();
  const breaks = [];

  const startRx = /\b(commencement\s+of\s+(?:the\s+)?(?:classes|even\s+sem(?:ester)?|odd\s+sem(?:ester)?|semester|1st\s+sem(?:ester)?|higher\s+sem(?:ester)?)|classes?\s*(?:commence|begin|start)|instruction\s*(?:begins?|starts?)|teaching\s*(?:begins?|starts?)|first\s+day\s+of\s+class|reopening|academic\s+session\s*(?:begins?|starts?))\b/i;
  const endRx = /\b(last\s*(?:working|teaching|instruction|instructional)\s*day|last\s+day\s+of\s+class|classes?\s*end|teaching\s*ends?|end\s+of\s+class|instruction\s*ends?)\b/i;
  const examStartRx = /\b((?:commencement|start)\s+of\s+ete|end[\s\-]*(?:sem|semester|term)\s*exam|final\s*exam|university\s*exam|ese\s*begins?)\b/i;
  const breakStartRx = /(?:start\s+of|commencement\s+of|beginning\s+of)\s+(?:[\w-]+\s+){0,3}(?:break|vacation|recess)|\b(?:winter|summer|autumn|spring|mid[\s\-]*sem(?:ester)?|diwali|puja|semester)?\s*(?:break|vacation|recess)\s+(?:begins?|starts?|commences?)/i;
  const breakEndRx = /(?:end\s+of|conclusion\s+of|close\s+of)\s+(?:[\w-]+\s+){0,3}(?:break|vacation|recess)|\b(?:winter|summer|autumn|spring|mid[\s\-]*sem(?:ester)?|diwali|puja|semester)?\s*(?:break|vacation|recess)\s+(?:ends?|concludes?|over)/i;

  // Festival names alone mark holidays even when the word "holiday" is absent
  const holidayRx = /\b(holiday|holidays|vacation|recess|closed|no\s*class|mid[\s\-]*sem(?:ester)?|midterm|preparatory|study\s*leave|convocation|(?:winter|summer|autumn|spring|mid[\s\-]*sem(?:ester)?|diwali|puja|semester)\s*break|diwali|deepavali|dhanteras|govardhan\s*puja|bhai\s*dooj|bhaidooj|bhaiya\s*dooj|holi|dhulandi|holika\s*dahan|rangpanchami|dussehra|dasara|vijayadashami|navratri|durga\s*puja|maha\s*navami|maha\s*ashtami|janmashtami|raksha\s*bandhan|rakhi|ganesh\s*chaturthi|vinayaka\s*chaturthi|makar\s*sankranti|sankranti|pongal|lohri|uttarayan|bihu|onam|vishu|ugadi|gudi\s*padwa|baisakhi|vaisakhi|chhath|basant\s*panchami|vasant\s*panchami|ram\s*navami|rama\s*navami|hanuman\s*jayanti|maha\s*shivaratri|shivaratri|mahavir\s*jayanti|buddha\s*purnima|guru\s*nanak|guru\s*purnima|valmiki\s*jayanti|ambedkar\s*jayanti|parshuram\s*jayanti|eid|id[\s\-]*ul|id[\s\-]*e[\s\-]*milad|milad[\s\-]*un[\s\-]*nabi|bakrid|bakra\s*eid|muharram|ashura|ramzan|christmas|xmas|good\s*friday|easter|republic\s*day|independence\s*day|gandhi\s*jayanti)\b/i;

  lines.forEach((line) => {
    const dates = extractDatesFromLine(line, baseYear);
    if (dates.length === 0) return;
    allDates.push(...dates);

    const isBreakStart = breakStartRx.test(line);
    const isBreakEnd = breakEndRx.test(line);
    const hasStart = !isBreakStart && startRx.test(line);
    const hasEnd = !isBreakEnd && endRx.test(line);
    const hasExam = examStartRx.test(line);
    const hasHoliday = holidayRx.test(line);

    if (isBreakStart || isBreakEnd) {
      const meta = getBreakMeta(line);
      if (isBreakStart && isBreakEnd && dates.length >= 2) {
        breaks.push({ label: meta.label, start: dates[0], end: dates[dates.length - 1] });
      } else if (isBreakStart) {
        breakStarts.set(meta.key, { label: meta.label, date: dates[0] });
      } else if (isBreakEnd) {
        breakEnds.set(meta.key, { label: meta.label, date: dates[dates.length - 1] });
      }
      return;
    }

    if (hasStart) {
      startCandidates.push(dates[0]);
      if (dates.length >= 2 && /semester|term|session/i.test(line)) {
        const span = expandDateRange(dates[0], dates[dates.length - 1], 220);
        if (span.length > 35) {
          endCandidates.push(dates[dates.length - 1]);
        }
      }
    }

    if (hasEnd) {
      endCandidates.push(dates[dates.length - 1]);
    } else if (hasExam && !examStartFallback) {
      const prev = addDaysToKey(dates[0], -1);
      if (prev) examStartFallback = prev;
    }

    if (hasHoliday && !hasStart && !hasEnd && !hasExam) {
      const reason = cleanEventReason(line);
      if (dates.length >= 2 && /(?:-|–|to|through|till|from)/i.test(line)) {
        const range = expandDateRange(dates[0], dates[dates.length - 1], 90);
        if (range.length > 0) {
          range.forEach((dk) => holidayMap.set(dk, reason));
          return;
        }
      }
      dates.forEach((dk) => holidayMap.set(dk, reason));
    }
  });

  // Pair break starts and break ends (e.g. Start of Winter Break .. End of Winter Break)
  breakStarts.forEach((startObj, key) => {
    const endObj = breakEnds.get(key);
    if (endObj && endObj.date >= startObj.date) {
      breaks.push({ label: startObj.label, start: startObj.date, end: endObj.date });
      const range = expandDateRange(startObj.date, endObj.date, 90);
      range.forEach((dk) => holidayMap.set(dk, startObj.label));
    } else {
      const openEnd = addDaysToKey(startObj.date, 60) || startObj.date;
      breaks.push({ label: startObj.label, start: startObj.date, end: openEnd });
      holidayMap.set(startObj.date, startObj.label);
    }
  });

  breakEnds.forEach((endObj, key) => {
    if (!breakStarts.has(key)) {
      holidayMap.set(endObj.date, `${endObj.label} (End)`);
    }
  });

  let startDate = "";
  let endDate = "";
  const sortedStarts = Array.from(new Set(startCandidates)).sort();
  const sortedEnds = Array.from(new Set(endCandidates)).sort();

  // If the text covers multiple semesters (e.g. Odd & Even in one academic year), pick the active/closest window
  const windows = [];
  sortedStarts.forEach((s) => {
    const matchingEnd = sortedEnds.find((e) => {
      const span = expandDateRange(s, e, 210);
      return span.length >= 35;
    });
    if (matchingEnd) {
      windows.push({ start: s, end: matchingEnd });
    }
  });

  if (windows.length > 1) {
    const todayKey = getAccessDateTime().dateKey;
    const activeWin =
      windows.find((w) => todayKey >= w.start && todayKey <= w.end) ||
      windows.find((w) => w.start > todayKey) ||
      windows[windows.length - 1];
    startDate = activeWin.start;
    endDate = activeWin.end;
  } else if (windows.length === 1) {
    startDate = windows[0].start;
    endDate = windows[0].end;
  } else {
    if (sortedStarts.length > 0) startDate = sortedStarts[0];
    if (sortedEnds.length > 0) endDate = sortedEnds[sortedEnds.length - 1];
  }

  if (!endDate && examStartFallback) {
    endDate = examStartFallback;
  }

  allDates.sort();
  if (!startDate && allDates.length >= 1) startDate = allDates[0];
  if (!endDate && allDates.length >= 2) endDate = allDates[allDates.length - 1];

  if (!startDate || !endDate) {
    throw new Error("Could not detect semester start and end dates. Try Paste Text or Set Dates manually.");
  }

  if (endDate < startDate) {
    const tmp = startDate;
    startDate = endDate;
    endDate = tmp;
  }

  // Expand any open-ended break (e.g. Summer Break starting before endDate) inside [startDate, endDate]
  breaks.forEach((b) => {
    if (b.start <= endDate && b.end >= startDate) {
      const clippedStart = b.start < startDate ? startDate : b.start;
      const clippedEnd = b.end > endDate ? endDate : b.end;
      expandDateRange(clippedStart, clippedEnd, 90).forEach((dk) => {
        if (!holidayMap.has(dk)) holidayMap.set(dk, b.label);
      });
    }
  });

  const holidays = Array.from(holidayMap.entries())
    .filter(([dk]) => dk >= startDate && dk <= endDate)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, reason]) => ({ date, reason }));

  return { startDate, endDate, holidays, breaks };
}

function parseIcsText(icsRaw) {
  const unfolded = icsRaw.replace(/\r?\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);
  const syntheticLines = [];
  let inEvent = false;
  let dtStart = "";
  let dtEnd = "";
  let summary = "";

  const formatIcsDate = (val) => {
    const m = /^(\d{4})(\d{2})(\d{2})/.exec(val.trim());
    return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
  };

  lines.forEach((line) => {
    if (line.startsWith("BEGIN:VEVENT")) {
      inEvent = true;
      dtStart = "";
      dtEnd = "";
      summary = "";
    } else if (line.startsWith("END:VEVENT")) {
      if (inEvent && dtStart) {
        let rangeEnd = dtEnd;
        if (rangeEnd && rangeEnd > dtStart) {
          rangeEnd = addDaysToKey(rangeEnd, -1) || dtStart;
        }
        if (rangeEnd && rangeEnd > dtStart) {
          syntheticLines.push(`${dtStart} to ${rangeEnd} ${summary}`);
        } else {
          syntheticLines.push(`${dtStart} ${summary}`);
        }
      }
      inEvent = false;
    } else if (inEvent) {
      if (line.startsWith("DTSTART")) {
        const val = line.split(":").slice(1).join(":");
        dtStart = formatIcsDate(val);
      } else if (line.startsWith("DTEND")) {
        const val = line.split(":").slice(1).join(":");
        dtEnd = formatIcsDate(val);
      } else if (line.startsWith("SUMMARY")) {
        summary = line.split(":").slice(1).join(":").trim();
      }
    }
  });

  if (syntheticLines.length === 0) {
    throw new Error("No calendar events found inside the .ics file.");
  }
  return parseCalendarText(syntheticLines.join("\n"));
}

function extractGridCalendarLinesFromItems(rawItems) {
  const monthNames = new Set([
    "january", "february", "march", "april", "may", "june",
    "july", "august", "september", "october", "november", "december",
  ]);

  const tokens = rawItems
    .filter((it) => it.str && it.str.trim())
    .map((it) => ({
      x: it.transform[4],
      y: it.transform[5],
      str: it.str.replace(/\s+/g, " ").trim(),
    }));

  const monthHeaders = tokens.filter((t) => monthNames.has(t.str.toLowerCase()));
  if (monthHeaders.length < 4) return [];

  // Deduplicate month headers if needed and sort left-to-right
  monthHeaders.sort((a, b) => a.x - b.x || b.y - a.y);

  // Detect years in header area (including spaced years like "2 0 2 6")
  const headerYMin = Math.min(...monthHeaders.map((m) => m.y)) - 15;
  const headerLine = tokens
    .filter((t) => t.y >= headerYMin)
    .sort((a, b) => a.x - b.x)
    .map((t) => t.str)
    .join(" ");
  const compactYears = headerLine.replace(/(\d)\s+(?=\d)/g, "$1").match(/\b20\d{2}\b/g) || [];
  const baseYear = compactYears.length > 0 ? Number(compactYears[0]) : new Date().getFullYear();

  const syntheticLines = [];
  let inferredYear = baseYear;
  let prevMon = 0;

  for (let i = 0; i < monthHeaders.length; i += 1) {
    const mh = monthHeaders[i];
    const monNum = MONTHS_MAP[mh.str.toLowerCase()];
    if (i > 0 && monNum < prevMon) {
      inferredYear += 1;
    }
    prevMon = monNum;

    const xLeft = mh.x - 16;
    const xRight = i + 1 < monthHeaders.length ? monthHeaders[i + 1].x - 10 : mh.x + 180;
    const colItems = tokens.filter((t) => t.x >= xLeft && t.x < xRight && t.y < mh.y - 4);

    // Group column items by horizontal row within 6pt
    const rows = [];
    colItems.forEach((it) => {
      let row = rows.find((r) => Math.abs(r.y - it.y) <= 5);
      if (!row) {
        row = { y: it.y, items: [] };
        rows.push(row);
      }
      row.items.push(it);
    });
    rows.sort((a, b) => b.y - a.y);

    let currentDay = null;
    rows.forEach((r) => {
      r.items.sort((a, b) => a.x - b.x);
      const dayToken = r.items.find((it) => /^\d{1,2}$/.test(it.str) && it.x < mh.x + 18);
      if (dayToken) {
        const d = Number(dayToken.str);
        if (d >= 1 && d <= 31) currentDay = d;
      }
      if (!currentDay) return;

      const textParts = r.items
        .filter((it) => it !== dayToken && !/^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)$/i.test(it.str))
        .map((it) => it.str)
        .join(" ")
        .trim();

      if (textParts) {
        const dk = makeValidDateKey(inferredYear, monNum, currentDay);
        if (dk) syntheticLines.push(`${dk} ${textParts}`);
      }
    });
  }

  return syntheticLines;
}

async function extractTextFromPdf(arrayBuffer) {
  try {
    const pdfjsLib = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs");
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs";

    const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pageTexts = [];

    for (let p = 1; p <= doc.numPages; p += 1) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const gridLines = extractGridCalendarLinesFromItems(content.items);
      if (gridLines.length >= 10) {
        pageTexts.push(gridLines.join("\n"));
        continue;
      }

      const rows = [];

      content.items.forEach((item) => {
        if (!item.str || !item.str.trim()) return;
        const y = Math.round(item.transform[5] / 4) * 4;
        const x = item.transform[4];
        let row = rows.find((r) => Math.abs(r.y - y) <= 4);
        if (!row) {
          row = { y, items: [] };
          rows.push(row);
        }
        row.items.push({ x, str: item.str });
      });

      rows.sort((a, b) => b.y - a.y);
      const lines = rows.map((r) =>
        r.items
          .sort((a, b) => a.x - b.x)
          .map((it) => it.str)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
      );
      pageTexts.push(lines.join("\n"));
    }

    const combined = pageTexts.join("\n").trim();
    if (combined.length > 20) return combined;
  } catch {
    // Fallback below if external CDN cannot be reached
  }

  const rawLatin = new TextDecoder("latin1").decode(arrayBuffer);
  const literalChunks = [];
  const tjRx = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let m;
  while ((m = tjRx.exec(rawLatin)) !== null) {
    literalChunks.push(m[1].replace(/\\([()\\])/g, "$1"));
  }
  const fallbackText = literalChunks.join(" ").trim();
  if (fallbackText.length > 20) return fallbackText;

  throw new Error("Could not extract readable text from this PDF. Try Paste Text or upload a clear screenshot.");
}

async function extractTextFromImage(file) {
  if (!window.Tesseract) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("Image OCR library could not be loaded offline. Try Paste Text or PDF."));
      document.head.appendChild(script);
    });
  }
  const result = await window.Tesseract.recognize(file, "eng");
  const text = result?.data?.text?.trim() || "";
  if (text.length < 10) {
    throw new Error("No readable dates found in the image. Try a sharper screenshot or Paste Text.");
  }
  return text;
}

function getCalendarTeachingStats() {
  if (!calendarState.active || !calendarState.startDate || !calendarState.endDate) {
    return null;
  }
  const startMs = parseDateKeyUTC(calendarState.startDate);
  const endMs = parseDateKeyUTC(calendarState.endDate);
  if (startMs === null || endMs === null || endMs < startMs) return null;

  const holidaySet = new Set((calendarState.holidays || []).map((h) => h.date));
  const breaks = Array.isArray(calendarState.breaks) ? calendarState.breaks : [];
  const todayKey = getAccessDateTime().dateKey;
  const includeToday = Boolean(calendarState.includeToday);

  let daysDone = 0;
  let daysLeft = 0;
  let holidaysExcluded = 0;

  for (let ms = startMs; ms <= endMs; ms += 86400000) {
    const dt = new Date(ms);
    const dow = dt.getUTCDay();
    if (dow === 0 || dow === 6) continue; // Sat & Sun are non-teaching holidays
    const dk = toDateKeyUTC(ms);
    const inBreak = breaks.some((b) => dk >= b.start && dk <= b.end);
    if (holidaySet.has(dk) || inBreak) {
      holidaysExcluded += 1;
      continue;
    }
    if (dk < todayKey || (dk === todayKey && includeToday)) {
      daysDone += 1;
    } else {
      daysLeft += 1;
    }
  }

  return {
    daysDone,
    daysLeft,
    totalDays: daysDone + daysLeft,
    holidaysExcluded,
  };
}

function getClassesFromCalendar(credits, calStats) {
  const c = Math.max(1, parseInt(credits, 10) || 1);
  const totalClasses = Math.round((calStats.totalDays * c) / 5);
  const done = Math.min(totalClasses, Math.round((calStats.daysDone * c) / 5));
  const left = Math.max(0, totalClasses - done);
  return {
    done,
    left,
    totalClasses,
    remainingWeeksApprox: round2(calStats.daysLeft / 5),
  };
}

function calculateAttendance(input) {
  const name = String(input.name || "Subject").trim().slice(0, 63) || "Subject";
  let credits = parseInt(input.credits, 10);
  const attended = parseInt(input.attended, 10);
  const held = parseInt(input.held, 10);
  let remainingWeeks = parseFloat(input.remaining_weeks);
  const hasRemainingOverride =
    input.remaining_classes_override !== undefined && input.remaining_classes_override !== null;
  const remainingOverride = hasRemainingOverride ? parseInt(input.remaining_classes_override, 10) : null;
  let targetPct = parseFloat(input.target_pct);

  if (
    Number.isNaN(credits) ||
    Number.isNaN(attended) ||
    Number.isNaN(held) ||
    (Number.isNaN(remainingWeeks) && !hasRemainingOverride) ||
    Number.isNaN(targetPct)
  ) {
    throw new Error("Please enter valid numbers for all fields.");
  }

  if (attended < 0 || held < 0) {
    throw new Error("Attended and held classes cannot be negative.");
  }

  if (attended > held) {
    throw new Error(`Classes attended (${attended}) cannot exceed classes held (${held}).`);
  }

  if (credits <= 0) credits = 1;
  if (Number.isNaN(remainingWeeks) || remainingWeeks < 0) remainingWeeks = 0;
  if (targetPct < 0.0) targetPct = 0.0;
  if (targetPct > 100.0) targetPct = 100.0;

  const P = targetPct / 100.0;
  const currentPct = held > 0 ? (attended / held) * 100.0 : 0.0;

  let isSafe = true;
  let classesNeeded = 0;
  let classesSkippable = 0;
  let weeksImpact = 0.0;

  if (held === 0) {
    isSafe = true;
    classesNeeded = 0;
    classesSkippable = 0;
    weeksImpact = 0.0;
  } else if (currentPct + 1e-9 < targetPct) {
    isSafe = false;
    if (P >= 1.0) {
      classesNeeded = -1;
      weeksImpact = 0.0;
    } else {
      const needed = Math.ceil((P * held - attended) / (1.0 - P) - 1e-9);
      classesNeeded = needed < 0 ? 0 : needed;
      weeksImpact = classesNeeded / credits;
    }
  } else {
    isSafe = true;
    if (P <= 0.0) {
      classesSkippable = 9999;
    } else {
      const skip = Math.floor((attended - P * held) / P + 1e-9);
      classesSkippable = skip < 0 ? 0 : skip;
    }
    weeksImpact = classesSkippable / credits;
  }

  const remainingClasses = hasRemainingOverride
    ? Math.max(0, remainingOverride)
    : Math.max(0, Math.round(credits * remainingWeeks));
  const totalEndClasses = held + remainingClasses;

  let minRequiredTotal = 0;
  let mustAttendRemaining = 0;
  let maxPossiblePct = 0.0;

  if (totalEndClasses > 0) {
    minRequiredTotal = Math.ceil(P * totalEndClasses - 1e-9);
    mustAttendRemaining = minRequiredTotal - attended;
    maxPossiblePct = ((attended + remainingClasses) / totalEndClasses) * 100.0;
  }

  let semPossible = true;
  let canSkipRemaining = 0;

  if (mustAttendRemaining > remainingClasses) {
    semPossible = false;
    canSkipRemaining = 0;
  } else {
    semPossible = true;
    if (mustAttendRemaining < 0) mustAttendRemaining = 0;
    canSkipRemaining = remainingClasses - mustAttendRemaining;
  }

  return {
    name,
    credits,
    attended,
    held,
    remaining_weeks: round2(remainingWeeks),
    target_pct: round2(targetPct),
    current_pct: round2(currentPct),
    is_safe: isSafe,
    classes_needed: classesNeeded,
    classes_skippable: classesSkippable,
    weeks_impact: round2(weeksImpact),
    remaining_classes: remainingClasses,
    remaining_classes_override: hasRemainingOverride ? remainingClasses : null,
    calendar_synced: Boolean(input.calendar_synced),
    must_attend_remaining: mustAttendRemaining,
    can_skip_remaining: canSkipRemaining,
    sem_possible: semPossible,
    max_possible_pct: round2(maxPossiblePct),
  };
}

function updateCalendarSubjectPreview() {
  const calStats = getCalendarTeachingStats();
  if (!calStats) {
    manualTimingFields.hidden = false;
    heldInputEl.required = true;
    remainingWeeksInputEl.required = true;
    calSubjectPreview.hidden = true;
    return;
  }
  manualTimingFields.hidden = true;
  heldInputEl.required = false;
  remainingWeeksInputEl.required = false;
  calSubjectPreview.hidden = false;

  const credits = parseInt(creditsInputEl.value, 10) || 4;
  const counts = getClassesFromCalendar(credits, calStats);
  calSubjectPreviewText.textContent = `${counts.done} classes done · ${counts.left} classes left (${counts.totalClasses} total)`;

  if (!attendedInputEl.dataset.userEdited) {
    const currentVal = parseInt(attendedInputEl.value, 10);
    if (Number.isNaN(currentVal) || currentVal > counts.done) {
      attendedInputEl.value = String(counts.done);
    }
  }
}

function syncSubjectsWithCalendar() {
  const calStats = getCalendarTeachingStats();
  if (!calStats) return;
  subjects = subjects.map((s) => {
    const counts = getClassesFromCalendar(s.credits, calStats);
    const clampedAttended = Math.min(s.attended, counts.done);
    return calculateAttendance({
      ...s,
      attended: clampedAttended,
      held: counts.done,
      remaining_weeks: counts.remainingWeeksApprox,
      remaining_classes_override: counts.left,
      calendar_synced: true,
    });
  });
}

function saveCalendarAndRender(statusText = "") {
  localStorage.setItem("unitrack_calendar_v2", JSON.stringify(calendarState));
  notifyCloudSync();
  if (statusText) {
    calendarStatusEl.textContent = statusText;
    calendarStatusEl.hidden = false;
  }
  renderCalendar();
  syncSubjectsWithCalendar();
  saveSubjectsAndRender();
}

function formatDayTag(dateKey) {
  const ms = parseDateKeyUTC(dateKey);
  if (ms === null) return "";
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dow = new Date(ms).getUTCDay();
  return names[dow] || "";
}

function renderCalendar() {
  const calStats = getCalendarTeachingStats();
  const isActive = Boolean(calendarState.active);
  const isDefault = Boolean(isActive && calendarState.isDefault);

  clearCalendarBtn.hidden = !isActive;
  resetDefaultCalBtn.hidden = isDefault;
  calendarSummaryBox.hidden = !isActive;
  calPresetWrap.hidden = !isDefault;
  updateCalendarSubjectPreview();

  if (!isActive) {
    calendarStatusEl.hidden = true;
    calBreakNoticeEl.hidden = true;
    return;
  }

  if (isDefault && calendarState.presetId) {
    calPresetSelect.value = calendarState.presetId;
  }

  calStartDateInput.value = calendarState.startDate || "";
  calEndDateInput.value = calendarState.endDate || "";
  calIncludeTodayInput.checked = Boolean(calendarState.includeToday);

  if (calStats) {
    calDaysDoneEl.textContent = String(calStats.daysDone);
    calDaysLeftEl.textContent = String(calStats.daysLeft);
    calDaysTotalEl.textContent = String(calStats.totalDays);
    calHolidaysCountEl.textContent = String(calStats.holidaysExcluded);
  }

  const breakParts = (calendarState.breaks || []).map((b) =>
    b.end && b.end > b.start ? `${b.label} (${b.start} to ${b.end})` : `${b.label} (from ${b.start})`
  );
  const todayKey = getAccessDateTime().dateKey;
  let datePhaseNote = "";
  if (calendarState.startDate && todayKey < calendarState.startDate) {
    datePhaseNote = `Current date (${todayKey}) is before term start.`;
  } else if (calendarState.endDate && todayKey > calendarState.endDate) {
    datePhaseNote = `Current date (${todayKey}) is after Last Instruction Day.`;
  }
  const noticeSegments = [
    isDefault ? "Default: MUJ 2026–27" : `Active: ${calendarState.fileName || "Custom Calendar"}`,
    "Sat & Sun excluded",
    breakParts.length > 0 ? `Breaks: ${breakParts.join(" · ")}` : "",
    datePhaseNote,
  ].filter(Boolean);
  calBreakNoticeEl.textContent = noticeSegments.join(" · ");
  calBreakNoticeEl.hidden = false;

  holidaysListEl.innerHTML = "";
  if (!calendarState.holidays || calendarState.holidays.length === 0) {
    holidaysListEl.innerHTML = `<p class="holidays-empty">No weekday festival or break holidays inside this window. Add any off-days above.</p>`;
  } else {
    calendarState.holidays.forEach((h, idx) => {
      const dayTag = formatDayTag(h.date);
      const isWeekend = dayTag === "Sat" || dayTag === "Sun";
      const dateLabel = dayTag ? `${h.date} · ${dayTag}${isWeekend ? " (Weekend)" : ""}` : h.date;
      const row = document.createElement("div");
      row.className = "holiday-row";
      row.innerHTML = `
        <div class="holiday-row-info">
          <span class="holiday-row-date mono">${escapeHtml(dateLabel)}</span>
          <span class="holiday-row-reason" title="${escapeHtml(h.reason)}">${escapeHtml(h.reason)}</span>
        </div>
        <button type="button" class="holiday-remove-btn" data-remove-holiday="${idx}">Remove</button>
      `;
      holidaysListEl.appendChild(row);
    });
  }
}

async function applyParsedCalendar(parsed, sourceLabel) {
  calendarState.active = true;
  calendarState.isDefault = false;
  calendarState.presetId = "";
  calendarState.fileName = sourceLabel;
  calendarState.startDate = parsed.startDate;
  calendarState.endDate = parsed.endDate;
  calendarState.holidays = parsed.holidays;
  calendarState.breaks = Array.isArray(parsed.breaks) ? parsed.breaks : [];
  calendarState.includeToday = getAccessDateTime().now.getHours() >= 17;
  pasteCalendarBox.hidden = true;
  saveCalendarAndRender(
    `Analyzed "${sourceLabel}": ${parsed.startDate} to ${parsed.endDate} · ${parsed.holidays.length} holiday/break date(s) detected.`
  );
}

calendarFileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  showInlineError(calendarErrorEl, "");
  calendarStatusEl.textContent = `Analyzing "${file.name}"...`;
  calendarStatusEl.hidden = false;

  try {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    let parsed;
    if (ext === "ics") {
      const text = await file.text();
      parsed = parseIcsText(text);
    } else if (ext === "pdf") {
      const buf = await file.arrayBuffer();
      const text = await extractTextFromPdf(buf);
      parsed = parseCalendarText(text);
    } else if (["png", "jpg", "jpeg", "webp"].includes(ext)) {
      calendarStatusEl.textContent = `Reading text from "${file.name}"...`;
      const text = await extractTextFromImage(file);
      parsed = parseCalendarText(text);
    } else {
      const text = await file.text();
      parsed = parseCalendarText(text);
    }
    await applyParsedCalendar(parsed, file.name);
  } catch (err) {
    calendarStatusEl.hidden = true;
    showInlineError(calendarErrorEl, err.message);
  } finally {
    calendarFileInput.value = "";
  }
});

togglePasteCalBtn.addEventListener("click", () => {
  showInlineError(calendarErrorEl, "");
  pasteCalendarBox.hidden = !pasteCalendarBox.hidden;
});

analyzeTextCalBtn.addEventListener("click", async () => {
  showInlineError(calendarErrorEl, "");
  const text = calendarTextInput.value.trim();
  if (!text) {
    showInlineError(calendarErrorEl, "Paste your academic calendar text first.");
    return;
  }
  try {
    const parsed = parseCalendarText(text);
    await applyParsedCalendar(parsed, "Pasted Calendar");
  } catch (err) {
    showInlineError(calendarErrorEl, err.message);
  }
});

calPresetSelect.addEventListener("change", () => {
  showInlineError(calendarErrorEl, "");
  calendarState = createDefaultCalendarState(calPresetSelect.value);
  saveCalendarAndRender(`Switched to ${calendarState.fileName}.`);
});

resetDefaultCalBtn.addEventListener("click", () => {
  showInlineError(calendarErrorEl, "");
  calendarState = createDefaultCalendarState();
  saveCalendarAndRender(`Default calendar restored: ${calendarState.fileName}.`);
});

manualCalBtn.addEventListener("click", () => {
  showInlineError(calendarErrorEl, "");
  const now = getAccessDateTime().now;
  const year = now.getFullYear();
  if (!calendarState.active) {
    calendarState.active = true;
    calendarState.isDefault = false;
    calendarState.presetId = "";
    calendarState.fileName = "Manual Dates";
    calendarState.startDate = `${year}-08-01`;
    calendarState.endDate = `${year}-12-15`;
    calendarState.includeToday = now.getHours() >= 17;
    calendarState.holidays = [];
    calendarState.breaks = [];
  }
  saveCalendarAndRender("Manual semester calendar dates active.");
});

clearCalendarBtn.addEventListener("click", () => {
  showInlineError(calendarErrorEl, "");
  calendarState = {
    active: false,
    isDefault: false,
    presetId: "",
    fileName: "",
    startDate: "",
    endDate: "",
    includeToday: getAccessDateTime().now.getHours() >= 17,
    holidays: [],
    breaks: [],
  };
  subjects = subjects.map((s) => ({ ...s, calendar_synced: false, remaining_classes_override: null }));
  saveCalendarAndRender();
});

[calStartDateInput, calEndDateInput].forEach((input) => {
  input.addEventListener("change", () => {
    showInlineError(calendarErrorEl, "");
    const start = calStartDateInput.value;
    const end = calEndDateInput.value;
    if (start && end && end < start) {
      showInlineError(calendarErrorEl, "Last teaching day must be on or after the start date.");
      return;
    }
    calendarState.startDate = start;
    calendarState.endDate = end;
    saveCalendarAndRender();
  });
});

calIncludeTodayInput.addEventListener("change", () => {
  calendarState.includeToday = calIncludeTodayInput.checked;
  saveCalendarAndRender();
});

addHolidayBtn.addEventListener("click", () => {
  showInlineError(calendarErrorEl, "");
  const date = newHolidayDateInput.value;
  const reason = newHolidayReasonInput.value.trim() || "Holiday";
  if (!date) {
    showInlineError(calendarErrorEl, "Choose a holiday date to add.");
    return;
  }
  if (!calendarState.holidays.some((h) => h.date === date)) {
    calendarState.holidays.push({ date, reason });
    calendarState.holidays.sort((a, b) => a.date.localeCompare(b.date));
  }
  newHolidayDateInput.value = "";
  newHolidayReasonInput.value = "";
  saveCalendarAndRender();
});

holidaysListEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-remove-holiday]");
  if (!btn) return;
  const idx = parseInt(btn.dataset.removeHoliday, 10);
  calendarState.holidays.splice(idx, 1);
  saveCalendarAndRender();
});

creditsInputEl.addEventListener("input", updateCalendarSubjectPreview);
attendedInputEl.addEventListener("input", () => {
  attendedInputEl.dataset.userEdited = "1";
});

subjectForm.addEventListener("submit", (e) => {
  e.preventDefault();
  showInlineError(formErrorEl, "");

  const name = document.getElementById("name").value.trim();
  const credits = parseInt(creditsInputEl.value, 10);
  const attended = parseInt(attendedInputEl.value, 10);
  const target_pct = parseFloat(document.getElementById("target_pct").value);
  const calStats = getCalendarTeachingStats();

  let input;
  if (calStats) {
    const counts = getClassesFromCalendar(credits, calStats);
    input = {
      name,
      credits,
      attended,
      held: counts.done,
      remaining_weeks: counts.remainingWeeksApprox,
      remaining_classes_override: counts.left,
      calendar_synced: true,
      target_pct,
    };
  } else {
    input = {
      name,
      credits,
      attended,
      held: parseInt(heldInputEl.value, 10),
      remaining_weeks: parseInt(remainingWeeksInputEl.value, 10),
      target_pct,
    };
  }

  try {
    const result = calculateAttendance(input);
    subjects.push(result);
    saveSubjectsAndRender();
    subjectForm.reset();
    delete attendedInputEl.dataset.userEdited;
    creditsInputEl.value = 4;
    remainingWeeksInputEl.value = 6;
    document.getElementById("target_pct").value = 75;
    updateCalendarSubjectPreview();
  } catch (err) {
    showInlineError(formErrorEl, err.message);
  }
});

loadSampleBtn.addEventListener("click", () => {
  const calStats = getCalendarTeachingStats();
  const baseSample = [
    { name: "Data Structures", credits: 4, attendedRatio: 0.85, attended: 22, held: 26, remaining_weeks: 6, target_pct: 75 },
    { name: "Operating Systems", credits: 4, attendedRatio: 0.68, attended: 17, held: 25, remaining_weeks: 6, target_pct: 75 },
    { name: "Discrete Mathematics", credits: 3, attendedRatio: 0.80, attended: 16, held: 20, remaining_weeks: 6, target_pct: 75 },
  ];

  subjects = baseSample.map((item) => {
    if (calStats) {
      const counts = getClassesFromCalendar(item.credits, calStats);
      const attended = Math.min(counts.done, Math.round(counts.done * item.attendedRatio));
      return calculateAttendance({
        name: item.name,
        credits: item.credits,
        attended,
        held: counts.done,
        remaining_weeks: counts.remainingWeeksApprox,
        remaining_classes_override: counts.left,
        calendar_synced: true,
        target_pct: item.target_pct,
      });
    }
    return calculateAttendance(item);
  });
  saveSubjectsAndRender();
});

function markClass(index, didAttend) {
  const s = { ...subjects[index] };
  s.held += 1;
  if (didAttend) s.attended += 1;
  if (s.remaining_classes_override !== null && s.remaining_classes_override > 0) {
    s.remaining_classes_override -= 1;
  }
  subjects[index] = calculateAttendance(s);
  saveSubjectsAndRender();
}

function removeSubject(index) {
  subjects.splice(index, 1);
  saveSubjectsAndRender();
}

function saveSubjectsAndRender() {
  localStorage.setItem("subjects", JSON.stringify(subjects));
  notifyCloudSync();
  renderAttendance();
  renderTimetable();
  renderHomeSnapshot();
}

function renderAttendance() {
  let totalAttended = 0;
  let totalHeld = 0;
  const calActive = Boolean(getCalendarTeachingStats());

  subjectsListEl.innerHTML = "";

  if (subjects.length === 0) {
    subjectsListEl.innerHTML = `
      <div class="empty-state">
        <h3>No subjects added yet</h3>
        <p>Add a subject using the form or load sample subjects to test attendance margins.</p>
      </div>
    `;
  } else {
    subjects.forEach((raw, index) => {
      const s = calculateAttendance(raw);
      totalAttended += s.attended;
      totalHeld += s.held;

      const immediateMsg = s.is_safe
        ? `Safe to skip <strong>${s.classes_skippable}</strong> consecutive classes (~${s.weeks_impact} weeks).`
        : s.classes_needed === -1
        ? `Impossible to hit 100% after a missed class.`
        : `Attend the next <strong>${s.classes_needed}</strong> classes in a row (~${s.weeks_impact} weeks) to recover.`;

      const semMsg = s.sem_possible
        ? `Semester (${s.remaining_classes} classes left): Must attend <strong>${s.must_attend_remaining}</strong>, can skip <strong>${s.can_skip_remaining}</strong>.`
        : `Semester Warning: Attending all ${s.remaining_classes} remaining classes reaches <strong>${s.max_possible_pct}%</strong> max.`;

      const pctClamped = Math.max(0, Math.min(100, s.current_pct));
      const card = document.createElement("article");
      card.className = "subject-card";

      if (editingAttendanceIndex === index) {
        const timingEditFields = calActive
          ? ""
          : `
            <label>
              Held
              <input type="number" data-att-field="held" min="0" value="${s.held}" required />
            </label>
            <label>
              Remaining Weeks
              <input type="number" data-att-field="remaining_weeks" min="0" value="${s.remaining_weeks}" required />
            </label>
          `;
        card.innerHTML = `
          <div class="inline-edit-grid">
            <label>
              Subject Name
              <input type="text" data-att-field="name" value="${escapeHtml(s.name)}" required />
            </label>
            <label>
              Credits
              <input type="number" data-att-field="credits" min="1" max="15" value="${s.credits}" required />
            </label>
            <label>
              Attended
              <input type="number" data-att-field="attended" min="0" value="${s.attended}" required />
            </label>
            ${timingEditFields}
            <label>
              Target (%)
              <input type="number" data-att-field="target_pct" min="1" max="100" step="0.5" value="${s.target_pct}" required />
            </label>
          </div>
          <p class="form-error" data-att-error hidden></p>
          <div class="actions">
            <button type="button" class="btn-action btn-save" data-action="save-edit" data-index="${index}">Save</button>
            <button type="button" class="btn-action btn-edit" data-action="cancel-edit" data-index="${index}">Cancel</button>
            <button type="button" class="btn-action btn-del" data-action="delete" data-index="${index}">Delete</button>
          </div>
        `;
      } else {
        card.innerHTML = `
          <div class="subject-header">
            <div>
              <h3 class="subject-title">${escapeHtml(s.name)}</h3>
              <div class="subject-meta">
                <span>${s.credits} Credits</span>
                <span aria-hidden="true">·</span>
                <span>${s.held} done</span>
                <span aria-hidden="true">·</span>
                <span>${s.remaining_classes} left</span>
                <span aria-hidden="true">·</span>
                <span>Target ${s.target_pct}%</span>
              </div>
            </div>
            <div class="status-block">
              <span class="status-label ${s.is_safe ? "safe" : "shortage"}">
                ${s.is_safe ? "Safe" : "Shortage"}
              </span>
              <span class="status-pct mono">${s.current_pct.toFixed(2)}% (${s.attended}/${s.held})</span>
            </div>
          </div>
          <div class="progress-track" aria-hidden="true">
            <div class="progress-fill ${s.is_safe ? "safe" : "shortage"}" style="width: ${pctClamped}%"></div>
          </div>
          <div class="subject-details">
            <p>${immediateMsg}</p>
            <p>${semMsg}</p>
          </div>
          <div class="actions">
            <button type="button" class="btn-action btn-attend" data-action="attend" data-index="${index}">+ Attended</button>
            <button type="button" class="btn-action btn-miss" data-action="miss" data-index="${index}">+ Missed</button>
            <button type="button" class="btn-action btn-edit" data-action="edit" data-index="${index}">Edit</button>
            <button type="button" class="btn-action btn-del" data-action="delete" data-index="${index}">Delete</button>
          </div>
        `;
      }
      subjectsListEl.appendChild(card);
    });
  }

  const overall = totalHeld > 0 ? ((totalAttended / totalHeld) * 100).toFixed(2) : "0.00";
  overallPctEl.textContent = `${overall}%`;
  overallCountEl.textContent = `${totalAttended} / ${totalHeld}`;
}

subjectsListEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const index = parseInt(btn.dataset.index, 10);
  const action = btn.dataset.action;

  if (action === "attend") {
    markClass(index, true);
  } else if (action === "miss") {
    markClass(index, false);
  } else if (action === "edit") {
    editingAttendanceIndex = index;
    renderAttendance();
  } else if (action === "cancel-edit") {
    editingAttendanceIndex = null;
    renderAttendance();
  } else if (action === "save-edit") {
    const card = btn.closest(".subject-card");
    const errEl = card.querySelector("[data-att-error]");
    try {
      const name = card.querySelector('[data-att-field="name"]').value.trim();
      const credits = parseInt(card.querySelector('[data-att-field="credits"]').value, 10);
      const attended = parseInt(card.querySelector('[data-att-field="attended"]').value, 10);
      const target_pct = card.querySelector('[data-att-field="target_pct"]').value;
      const calStats = getCalendarTeachingStats();

      let updated;
      if (calStats) {
        const counts = getClassesFromCalendar(credits, calStats);
        updated = calculateAttendance({
          name,
          credits,
          attended,
          held: counts.done,
          remaining_weeks: counts.remainingWeeksApprox,
          remaining_classes_override: counts.left,
          calendar_synced: true,
          target_pct,
        });
      } else {
        updated = calculateAttendance({
          name,
          credits,
          attended,
          held: card.querySelector('[data-att-field="held"]').value,
          remaining_weeks: card.querySelector('[data-att-field="remaining_weeks"]').value,
          target_pct,
        });
      }

      subjects[index] = updated;
      editingAttendanceIndex = null;
      saveSubjectsAndRender();
    } catch (err) {
      showInlineError(errEl, err.message);
    }
  } else if (action === "delete") {
    if (editingAttendanceIndex === index) editingAttendanceIndex = null;
    else if (editingAttendanceIndex !== null && editingAttendanceIndex > index) editingAttendanceIndex -= 1;
    removeSubject(index);
  }
});

// ==========================================
// CGPA & SGPA CALCULATOR
// ==========================================
const courseForm = document.getElementById("courseForm");
const courseGradeSelect = document.getElementById("courseGrade");
const courseErrorEl = document.getElementById("courseError");
const coursesListEl = document.getElementById("coursesList");
const clearCoursesBtn = document.getElementById("clearCoursesBtn");
const calcSgpaBtn = document.getElementById("calcSgpaBtn");
const sgpaResultPanel = document.getElementById("sgpaResultPanel");
const sgpaValueEl = document.getElementById("sgpaValue");
const totalCreditsValueEl = document.getElementById("totalCreditsValue");
const totalPointsValueEl = document.getElementById("totalPointsValue");
const cgpaYesBtn = document.getElementById("cgpaYesBtn");
const cgpaNoBtn = document.getElementById("cgpaNoBtn");
const cgpaNoMessage = document.getElementById("cgpaNoMessage");
const olderSemsSection = document.getElementById("olderSemsSection");
const addOlderSemBtn = document.getElementById("addOlderSemBtn");
const olderSemsListEl = document.getElementById("olderSemsList");
const olderSemErrorEl = document.getElementById("olderSemError");
const calcCgpaBtn = document.getElementById("calcCgpaBtn");
const cgpaFinalBox = document.getElementById("cgpaFinalBox");
const cgpaSemCountEl = document.getElementById("cgpaSemCount");
const cgpaValueEl = document.getElementById("cgpaValue");

function computeCurrentSgpa() {
  let totalCredits = 0;
  let totalPoints = 0;
  cgpaState.courses.forEach((c) => {
    const pt = GRADE_POINTS[c.grade];
    if (typeof pt === "number") {
      totalCredits += c.credits;
      totalPoints += c.credits * pt;
    }
  });
  const sgpa = totalCredits > 0 ? totalPoints / totalCredits : 0;
  return { sgpa, totalCredits, totalPoints };
}

courseForm.addEventListener("submit", (e) => {
  e.preventDefault();
  showInlineError(courseErrorEl, "");

  const name = document.getElementById("courseName").value.trim();
  const credits = parseFloat(document.getElementById("courseCredits").value);
  const grade = courseGradeSelect.value;

  if (!name || Number.isNaN(credits) || credits <= 0) {
    showInlineError(courseErrorEl, "Enter a subject name and positive credits.");
    return;
  }

  if (!(grade in GRADE_POINTS)) {
    showInlineError(courseErrorEl, "Select a valid grade from A+ to F.");
    return;
  }

  cgpaState.courses.push({ name, credits, grade });
  courseForm.reset();
  document.getElementById("courseCredits").value = 4;
  if (cgpaState.sgpaCalculated && cgpaState.cgpaCalculated) {
    recalculateCgpaIfValid();
  }
  saveCgpaAndRender();
});

calcSgpaBtn.addEventListener("click", () => {
  showInlineError(courseErrorEl, "");
  if (cgpaState.courses.length === 0) {
    showInlineError(courseErrorEl, "Add at least one subject before calculating SGPA.");
    return;
  }
  cgpaState.sgpaCalculated = true;
  if (cgpaState.cgpaCalculated) {
    recalculateCgpaIfValid();
  }
  saveCgpaAndRender();
});

clearCoursesBtn.addEventListener("click", () => {
  showInlineError(courseErrorEl, "");
  showInlineError(olderSemErrorEl, "");
  editingCourseIndex = null;
  cgpaState.courses = [];
  cgpaState.sgpaCalculated = false;
  cgpaState.wantCgpa = null;
  cgpaState.cgpaCalculated = false;
  cgpaState.finalCgpa = null;
  saveCgpaAndRender();
});

coursesListEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-course-action]");
  if (!btn) return;
  const idx = parseInt(btn.dataset.index, 10);
  const action = btn.dataset.courseAction;

  if (action === "edit") {
    editingCourseIndex = idx;
    renderCgpa();
  } else if (action === "cancel") {
    editingCourseIndex = null;
    renderCgpa();
  } else if (action === "save") {
    const card = btn.closest(".subject-card");
    const errEl = card.querySelector("[data-course-edit-error]");
    const name = card.querySelector('[data-course-field="name"]').value.trim();
    const credits = parseFloat(card.querySelector('[data-course-field="credits"]').value);
    const grade = card.querySelector('[data-course-field="grade"]').value;

    if (!name || Number.isNaN(credits) || credits <= 0) {
      showInlineError(errEl, "Enter a subject name and positive credits.");
      return;
    }
    if (!(grade in GRADE_POINTS)) {
      showInlineError(errEl, "Select a valid grade from A+ to F.");
      return;
    }

    cgpaState.courses[idx] = { name, credits, grade };
    editingCourseIndex = null;
    if (cgpaState.sgpaCalculated && cgpaState.cgpaCalculated) {
      recalculateCgpaIfValid();
    }
    saveCgpaAndRender();
  } else if (action === "delete") {
    if (editingCourseIndex === idx) editingCourseIndex = null;
    else if (editingCourseIndex !== null && editingCourseIndex > idx) editingCourseIndex -= 1;
    cgpaState.courses.splice(idx, 1);
    if (cgpaState.courses.length === 0) {
      cgpaState.sgpaCalculated = false;
      cgpaState.wantCgpa = null;
      cgpaState.cgpaCalculated = false;
      cgpaState.finalCgpa = null;
    } else if (cgpaState.sgpaCalculated && cgpaState.cgpaCalculated) {
      recalculateCgpaIfValid();
    }
    saveCgpaAndRender();
  }
});

cgpaYesBtn.addEventListener("click", () => {
  showInlineError(olderSemErrorEl, "");
  cgpaState.wantCgpa = "yes";
  if (!Array.isArray(cgpaState.olderSems) || cgpaState.olderSems.length === 0) {
    cgpaState.olderSems = [""];
  }
  saveCgpaAndRender();
});

cgpaNoBtn.addEventListener("click", () => {
  showInlineError(olderSemErrorEl, "");
  cgpaState.wantCgpa = "no";
  cgpaState.cgpaCalculated = false;
  cgpaState.finalCgpa = null;
  saveCgpaAndRender();
});

addOlderSemBtn.addEventListener("click", () => {
  cgpaState.olderSems.push("");
  saveCgpaAndRender();
});

olderSemsListEl.addEventListener("input", (e) => {
  const input = e.target.closest("input[data-older-sem]");
  if (!input) return;
  const idx = parseInt(input.dataset.olderSem, 10);
  cgpaState.olderSems[idx] = input.value;
  localStorage.setItem("unitrack_cgpa_v2", JSON.stringify(cgpaState));
});

olderSemsListEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-remove-sem]");
  if (!btn) return;
  const idx = parseInt(btn.dataset.removeSem, 10);
  if (cgpaState.olderSems.length > 1) {
    cgpaState.olderSems.splice(idx, 1);
  } else {
    cgpaState.olderSems[0] = "";
  }
  if (cgpaState.cgpaCalculated) {
    recalculateCgpaIfValid();
  }
  saveCgpaAndRender();
});

function recalculateCgpaIfValid() {
  const { sgpa } = computeCurrentSgpa();
  const parsed = [];
  for (let i = 0; i < cgpaState.olderSems.length; i += 1) {
    const raw = String(cgpaState.olderSems[i]).trim();
    if (raw === "") continue;
    const val = parseFloat(raw);
    if (Number.isNaN(val) || val < 0 || val > 10) {
      return { ok: false, error: `Older Semester ${i + 1} SGPA must be between 0 and 10.` };
    }
    parsed.push(val);
  }

  if (parsed.length === 0) {
    return { ok: false, error: "Enter at least one older semester SGPA." };
  }

  const allSgpas = [sgpa, ...parsed];
  const avg = allSgpas.reduce((acc, n) => acc + n, 0) / allSgpas.length;
  cgpaState.cgpaCalculated = true;
  cgpaState.finalCgpa = round2(avg);
  cgpaState.semCount = allSgpas.length;
  return { ok: true };
}

calcCgpaBtn.addEventListener("click", () => {
  showInlineError(olderSemErrorEl, "");
  const res = recalculateCgpaIfValid();
  if (!res.ok) {
    showInlineError(olderSemErrorEl, res.error);
    return;
  }
  saveCgpaAndRender();
});

function saveCgpaAndRender() {
  localStorage.setItem("unitrack_cgpa_v2", JSON.stringify(cgpaState));
  notifyCloudSync();
  renderCgpa();
  renderHomeSnapshot();
}

function renderCgpa() {
  coursesListEl.innerHTML = "";

  if (cgpaState.courses.length === 0) {
    coursesListEl.innerHTML = `
      <div class="empty-state">
        <h3>No subjects added yet</h3>
        <p>Add your subjects with credits and grades, then click Calculate SGPA.</p>
      </div>
    `;
    sgpaResultPanel.hidden = true;
    return;
  }

  cgpaState.courses.forEach((c, idx) => {
    const card = document.createElement("article");
    card.className = "subject-card";

    if (editingCourseIndex === idx) {
      const gradeOptions = Object.keys(GRADE_POINTS)
        .map((g) => `<option value="${g}" ${g === c.grade ? "selected" : ""}>${g}</option>`)
        .join("");

      card.innerHTML = `
        <div class="inline-edit-grid">
          <label>
            Subject Name
            <input type="text" data-course-field="name" value="${escapeHtml(c.name)}" required />
          </label>
          <label>
            Credits
            <input type="number" data-course-field="credits" min="1" max="15" step="0.5" value="${c.credits}" required />
          </label>
          <label>
            Grade Achieved
            <select data-course-field="grade">${gradeOptions}</select>
          </label>
        </div>
        <p class="form-error" data-course-edit-error hidden></p>
        <div class="actions">
          <button type="button" class="btn-action btn-save" data-course-action="save" data-index="${idx}">Save</button>
          <button type="button" class="btn-action btn-edit" data-course-action="cancel" data-index="${idx}">Cancel</button>
          <button type="button" class="btn-action btn-del" data-course-action="delete" data-index="${idx}">Delete</button>
        </div>
      `;
    } else {
      card.innerHTML = `
        <div class="subject-header">
          <div>
            <h3 class="subject-title">${escapeHtml(c.name)}</h3>
            <div class="subject-meta">
              <span>${c.credits} Credits</span>
              <span aria-hidden="true">·</span>
              <span>Grade ${escapeHtml(c.grade)}</span>
            </div>
          </div>
          <div class="card-row-actions">
            <button type="button" class="btn-action btn-edit" data-course-action="edit" data-index="${idx}">Edit</button>
            <button type="button" class="btn-action btn-del" data-course-action="delete" data-index="${idx}">Delete</button>
          </div>
        </div>
      `;
    }
    coursesListEl.appendChild(card);
  });

  if (!cgpaState.sgpaCalculated) {
    sgpaResultPanel.hidden = true;
    return;
  }

  sgpaResultPanel.hidden = false;
  const { sgpa, totalCredits, totalPoints } = computeCurrentSgpa();
  sgpaValueEl.textContent = sgpa.toFixed(2);
  totalCreditsValueEl.textContent = Number.isInteger(totalCredits) ? String(totalCredits) : totalCredits.toFixed(1);
  totalPointsValueEl.textContent = Number.isInteger(totalPoints) ? String(totalPoints) : totalPoints.toFixed(1);

  cgpaYesBtn.classList.toggle("active", cgpaState.wantCgpa === "yes");
  cgpaNoBtn.classList.toggle("active", cgpaState.wantCgpa === "no");

  cgpaNoMessage.hidden = cgpaState.wantCgpa !== "no";
  olderSemsSection.hidden = cgpaState.wantCgpa !== "yes";

  if (cgpaState.wantCgpa === "yes") {
    olderSemsListEl.innerHTML = "";
    cgpaState.olderSems.forEach((val, idx) => {
      const row = document.createElement("div");
      row.className = "older-sem-row";
      row.innerHTML = `
        <label>
          Semester ${idx + 1} SGPA
          <input
            type="number"
            min="0"
            max="10"
            step="0.01"
            placeholder="e.g. 8.50"
            value="${escapeHtml(val)}"
            data-older-sem="${idx}"
          />
        </label>
        <button type="button" class="btn-action btn-del" data-remove-sem="${idx}" aria-label="Remove semester ${idx + 1}">Remove</button>
      `;
      olderSemsListEl.appendChild(row);
    });

    if (cgpaState.cgpaCalculated && cgpaState.finalCgpa !== null) {
      cgpaFinalBox.hidden = false;
      cgpaSemCountEl.textContent = String(cgpaState.semCount || cgpaState.olderSems.length + 1);
      cgpaValueEl.textContent = Number(cgpaState.finalCgpa).toFixed(2);
    } else {
      cgpaFinalBox.hidden = true;
    }
  }
}

// ==========================================
// TARGET CGPA PLANNER
// ==========================================
const plannerForm = document.getElementById("plannerForm");
const plannerErrorEl = document.getElementById("plannerError");
const planRemainingSemsInput = document.getElementById("planRemainingSems");
const planCompletedSemsInput = document.getElementById("planCompletedSems");
const planCurrentCgpaInput = document.getElementById("planCurrentCgpa");
const planTargetCgpaInput = document.getElementById("planTargetCgpa");
const requiredSgpaDisplayEl = document.getElementById("requiredSgpaDisplay");
const plannerMessageEl = document.getElementById("plannerMessage");
const planLeastCgpaEl = document.getElementById("planLeastCgpa");
const planMaxCgpaEl = document.getElementById("planMaxCgpa");
const planTotalSemsEl = document.getElementById("planTotalSems");

function calculatePlan(input) {
  const scale = 10;
  const remainingSems = parseInt(input.remainingSems, 10);
  const completedSems = parseInt(input.completedSems, 10);
  const currentCgpa = parseFloat(input.currentCgpa);
  const targetCgpa = parseFloat(input.targetCgpa);

  if (
    Number.isNaN(remainingSems) ||
    Number.isNaN(completedSems) ||
    Number.isNaN(currentCgpa) ||
    Number.isNaN(targetCgpa)
  ) {
    throw new Error("Please enter valid numbers in all fields.");
  }

  if (remainingSems <= 0 || completedSems <= 0) {
    throw new Error("Semesters left and semesters completed must both be at least 1.");
  }

  if (currentCgpa < 0 || currentCgpa > scale || targetCgpa < 0 || targetCgpa > scale) {
    throw new Error(`CGPA values must be between 0 and ${scale}.`);
  }

  const totalSems = completedSems + remainingSems;
  const requiredTotalSum = targetCgpa * totalSems;
  const currentSum = currentCgpa * completedSems;
  const neededRemainingSum = requiredTotalSum - currentSum;
  const requiredAvg = neededRemainingSum / remainingSems;
  const maxPossibleCgpa = (currentSum + scale * remainingSems) / totalSems;
  const achievable = requiredAvg <= scale + 1e-9;
  const leastPerSem = achievable ? Math.max(0, round2(requiredAvg)) : null;

  return {
    scale,
    remainingSems,
    completedSems,
    totalSems,
    currentCgpa: round2(currentCgpa),
    targetCgpa: round2(targetCgpa),
    requiredAvg: round2(requiredAvg),
    leastPerSem,
    maxPossibleCgpa: round2(maxPossibleCgpa),
    achievable,
  };
}

plannerForm.addEventListener("submit", (e) => {
  e.preventDefault();
  showInlineError(plannerErrorEl, "");

  try {
    plannerState = calculatePlan({
      remainingSems: planRemainingSemsInput.value,
      completedSems: planCompletedSemsInput.value,
      currentCgpa: planCurrentCgpaInput.value,
      targetCgpa: planTargetCgpaInput.value,
    });
    localStorage.setItem("unitrack_planner_v2", JSON.stringify(plannerState));
    notifyCloudSync();
    renderPlanner();
    renderHomeSnapshot();
  } catch (err) {
    showInlineError(plannerErrorEl, err.message);
  }
});

function renderPlanner() {
  if (!plannerState) {
    if (cgpaState.cgpaCalculated && cgpaState.finalCgpa !== null) {
      planCurrentCgpaInput.value = Number(cgpaState.finalCgpa).toFixed(2);
      if (cgpaState.semCount) {
        planCompletedSemsInput.value = String(cgpaState.semCount);
      }
    }
    return;
  }

  const p = plannerState;
  planRemainingSemsInput.value = String(p.remainingSems);
  planCompletedSemsInput.value = String(p.completedSems);
  planCurrentCgpaInput.value = p.currentCgpa.toFixed(2);
  planTargetCgpaInput.value = p.targetCgpa.toFixed(2);

  planMaxCgpaEl.textContent = p.maxPossibleCgpa.toFixed(2);
  planTotalSemsEl.textContent = `${p.totalSems} (${p.completedSems} + ${p.remainingSems})`;

  if (p.requiredAvg <= 0) {
    requiredSgpaDisplayEl.textContent = "0.00 / 10";
    planLeastCgpaEl.textContent = "0.00";
    plannerMessageEl.textContent = `You have already secured enough points to reach ${p.targetCgpa.toFixed(2)} CGPA. Even 0.00 in remaining semesters keeps you at or above your goal, and scoring 10.00 gives a maximum of ${p.maxPossibleCgpa.toFixed(2)}.`;
  } else if (p.achievable) {
    requiredSgpaDisplayEl.textContent = `${p.requiredAvg.toFixed(2)} / 10`;
    planLeastCgpaEl.textContent = p.leastPerSem.toFixed(2);
    plannerMessageEl.textContent = `To reach ${p.targetCgpa.toFixed(2)} CGPA after all ${p.totalSems} semesters, you need an average of ${p.requiredAvg.toFixed(2)} across your ${p.remainingSems} remaining ${p.remainingSems === 1 ? "semester" : "semesters"} — at least ${p.leastPerSem.toFixed(2)} per semester. Maximum achievable CGPA is ${p.maxPossibleCgpa.toFixed(2)}.`;
  } else {
    requiredSgpaDisplayEl.textContent = `${p.requiredAvg.toFixed(2)} (Above 10)`;
    planLeastCgpaEl.textContent = "Not Achievable";
    plannerMessageEl.textContent = `Reaching ${p.targetCgpa.toFixed(2)} CGPA would require averaging ${p.requiredAvg.toFixed(2)} over ${p.remainingSems} remaining ${p.remainingSems === 1 ? "semester" : "semesters"}, which exceeds the 10.00 maximum. The highest CGPA you can achieve is ${p.maxPossibleCgpa.toFixed(2)}.`;
  }
}

// ==========================================
// HOME SNAPSHOT
// ==========================================
function renderHomeSnapshot() {
  const homeOverallPct = document.getElementById("homeOverallPct");
  const homeOverallDetail = document.getElementById("homeOverallDetail");
  const homeSgpa = document.getElementById("homeSgpa");
  const homeCgpaDetail = document.getElementById("homeCgpaDetail");
  const homeTargetStatus = document.getElementById("homeTargetStatus");
  const homeTargetDetail = document.getElementById("homeTargetDetail");

  let totalAttended = 0;
  let totalHeld = 0;
  subjects.forEach((s) => {
    totalAttended += Number(s.attended) || 0;
    totalHeld += Number(s.held) || 0;
  });
  const pct = totalHeld > 0 ? ((totalAttended / totalHeld) * 100).toFixed(2) : "0.00";
  homeOverallPct.textContent = `${pct}%`;
  homeOverallDetail.textContent = `${subjects.length} ${subjects.length === 1 ? "subject" : "subjects"} tracked`;

  const { sgpa } = computeCurrentSgpa();
  if (cgpaState.sgpaCalculated && cgpaState.cgpaCalculated && cgpaState.finalCgpa !== null) {
    homeSgpa.textContent = `${sgpa.toFixed(2)} · ${Number(cgpaState.finalCgpa).toFixed(2)} CGPA`;
  } else if (cgpaState.sgpaCalculated) {
    homeSgpa.textContent = sgpa.toFixed(2);
  } else {
    homeSgpa.textContent = "0.00";
  }
  homeCgpaDetail.textContent = `${cgpaState.courses.length} ${cgpaState.courses.length === 1 ? "subject" : "subjects"} added`;

  if (plannerState) {
    homeTargetStatus.textContent = plannerState.achievable
      ? `${Math.max(0, plannerState.requiredAvg).toFixed(2)} / sem`
      : `Max ${plannerState.maxPossibleCgpa.toFixed(2)}`;
    homeTargetDetail.textContent = `Target ${plannerState.targetCgpa.toFixed(2)} CGPA (${plannerState.remainingSems} sems left)`;
  } else {
    homeTargetStatus.textContent = "—";
    homeTargetDetail.textContent = "Set a target in Planner";
  }
}

// ==========================================
// CAMPUS OUTLETS (MUJ STORE)
// ==========================================
const OUTLET_CATEGORIES = [
  {
    id: "meals",
    label: "Meals & North Indian",
    shortLabel: "Meals",
    description: "Thalis, curries, tandoori grills, kebabs, and homestyle campus plates.",
    image: "src/assets/images/outlet_north_indian_1797777526541.jpg",
  },
  {
    id: "fastfood",
    label: "Pizza, Burgers & Subs",
    shortLabel: "Fast Food",
    description: "Wood-fired pizzas, smash burgers, toasted subs, and quick bites.",
    image: "src/assets/images/outlet_fast_food_1797777528330.jpg",
  },
  {
    id: "cafes",
    label: "Cafes, Tea & Shakes",
    shortLabel: "Cafes & Tea",
    description: "Hot chai, espresso brews, cold coffees, and chill campus hangouts.",
    image: "src/assets/images/outlet_cafes_drinks_1797777526216.jpg",
  },
  {
    id: "chinese",
    label: "Chinese & Street Food",
    shortLabel: "Chinese & Street",
    description: "Steaming momos, wok-tossed noodles, and tangy evening chaat.",
    image: "src/assets/images/outlet_chinese_street_1797777527893.jpg",
  },
  {
    id: "desserts",
    label: "Desserts, Sweets & Ice Cream",
    shortLabel: "Desserts",
    description: "Fresh waffles, scoops, sundaes, and classic Indian mithai.",
    image: "src/assets/images/outlet_desserts_sweets_1797777528140.jpg",
  },
  {
    id: "store",
    label: "Stores & Dairy",
    shortLabel: "Stores & Dairy",
    description: "Daily essentials, hostel groceries, fresh milk, and dairy products.",
    image: "src/assets/images/outlet_store_dairy_1797777528442.jpg",
  },
];

const MUJ_OUTLETS = [
  // Meals & North Indian (11)
  { name: "Mini Meals", category: "meals", tag: "Quick thalis & bowls", icon: "thali", phones: ["8112257659"] },
  { name: "Punjabi Tadka", category: "meals", tag: "North Indian curries", icon: "curry", phones: ["9001283566"] },
  { name: "Lotus", category: "meals", tag: "Indian dining", icon: "lotus", phones: ["8290270991"] },
  { name: "Zaika", category: "meals", tag: "Flavored meals & breads", icon: "curry", phones: ["8290682994"] },
  { name: "Bade Miya", category: "meals", tag: "Rolls & Mughlai", icon: "kebab", phones: ["9166992102"] },
  { name: "Soya Chaap Corner", category: "meals", tag: "Soya chaap & tikkas", icon: "chaap", phones: ["8290272417"] },
  { name: "Crazy Chef", category: "meals", tag: "Multi-cuisine plates", icon: "chef", phones: ["9521099336"] },
  { name: "Kebab Nation", category: "meals", tag: "Charcoal kebabs", icon: "kebab", phones: ["8306119872"] },
  { name: "Let's Go Live", category: "meals", tag: "Live counter meals", icon: "grill", phones: ["7340588261"] },
  { name: "Tandoor", category: "meals", tag: "Tandoori & naan", icon: "tandoor", phones: ["8619466778"] },
  { name: "Aladeen", category: "meals", tag: "Wraps & grill specials", icon: "lamp", phones: ["9116696972"] },

  // Pizza, Burgers & Subs (5)
  { name: "Italian Oven", category: "fastfood", tag: "Pasta & oven pizza", icon: "pizza", phones: ["8905464595", "8079063300"] },
  { name: "Stardom", category: "fastfood", tag: "Fast food & snacks", icon: "star", phones: ["9928884373"] },
  { name: "Pizza Bakers", category: "fastfood", tag: "Fresh baked pizzas", icon: "pizza", phones: ["7300042775"] },
  { name: "Burger Farm", category: "fastfood", tag: "Burgers & crispy fries", icon: "burger", phones: ["7300004401"] },
  { name: "Subway", category: "fastfood", tag: "Toasted subs & salads", icon: "sub", phones: ["7742306976"] },

  // Cafes, Tea & Shakes (5)
  { name: "Dialog Cafe", category: "cafes", tag: "Coffee & cafe bites", icon: "coffee", phones: ["9660344966"] },
  { name: "Tea Tradition", category: "cafes", tag: "Chai & hot brews", icon: "chai", phones: ["7737723632", "8690779004"] },
  { name: "Nescafe", category: "cafes", tag: "Coffee & quick maggi", icon: "coffee", phones: ["8233445723"] },
  { name: "Chilling Point", category: "cafes", tag: "Cold drinks & shakes", icon: "chill", phones: ["8005571405"] },
  { name: "Zero Degree Cafe", category: "cafes", tag: "Iced coffee & coolers", icon: "snowflake", phones: ["8233673311"] },

  // Chinese & Street Food (3)
  { name: "China Town", category: "chinese", tag: "Noodles & Manchurian", icon: "noodles", phones: ["9571645721"] },
  { name: "Momos Street", category: "chinese", tag: "Steamed & fried momos", icon: "momos", phones: ["8319941006"] },
  { name: "Chatkara", category: "chinese", tag: "Chaat & spicy snacks", icon: "chaat", phones: ["8905962406"] },

  // Desserts, Sweets & Ice Cream (3)
  { name: "Dev Sweets", category: "desserts", tag: "Mithai & namkeen", icon: "sweets", phones: ["9358387779"] },
  { name: "Havmor", category: "desserts", tag: "Ice cream & sundaes", icon: "icecream", phones: ["8058255863"] },
  { name: "Waffle n Fresh", category: "desserts", tag: "Belgian waffles", icon: "waffle", phones: ["7597538430"] },

  // Stores & Dairy (2)
  { name: "Saras", category: "store", tag: "Fresh milk & dairy", icon: "dairy", phones: ["7734930277"] },
  { name: "Sanchay Departmental Store", category: "store", tag: "Groceries & essentials", icon: "store", phones: ["8769806802"] },
];

const OUTLET_ICONS = {
  thali: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="17" r="10"/><circle cx="12.5" cy="14" r="2.2"/><circle cx="19.5" cy="14" r="2.2"/><circle cx="16" cy="20.5" r="2.4"/><path d="M5 10h22"/></svg>`,
  curry: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16h20a10 10 0 0 1-20 0Z"/><path d="M4 16h24"/><path d="M12 12c0-2 1.5-2.5 1.5-4.5"/><path d="M16 11c0-2 1.5-2.5 1.5-4.5"/><path d="M20 12c0-2 1.5-2.5 1.5-4.5"/></svg>`,
  lotus: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 6c-3 4.2-3 9.2 0 13.5 3-4.3 3-9.3 0-13.5Z"/><path d="M16 19.5c-4.5-1.2-7.8-4.2-9.5-8.5 4.2.5 7.4 2.5 9.5 6"/><path d="M16 19.5c4.5-1.2 7.8-4.2 9.5-8.5-4.2.5-7.4 2.5-9.5 6"/><path d="M6 23c3.5 1.8 6.8 2.5 10 2.5s6.5-.7 10-2.5"/></svg>`,
  kebab: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 26 26 6"/><rect x="10.5" y="13.5" width="5" height="5" rx="1.4" transform="rotate(-45 10.5 13.5)"/><rect x="15.5" y="8.5" width="5" height="5" rx="1.4" transform="rotate(-45 15.5 8.5)"/><circle cx="11" cy="21" r="2.2"/></svg>`,
  chaap: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 27V19"/><rect x="11" y="5" width="10" height="14" rx="5"/><path d="M11 10h10M11 14h10"/></svg>`,
  chef: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 17a4.5 4.5 0 0 1 1-8.8 5 5 0 0 1 12 0A4.5 4.5 0 0 1 23 17v7H9v-7Z"/><path d="M9 21h14"/></svg>`,
  grill: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15h18a9 9 0 0 1-18 0Z"/><path d="M11 23l-2 4M21 23l2 4M16 24v3"/><path d="M12 11c0-1.8 1-2.5 1-4M16 11c0-1.8 1-2.5 1-4M20 11c0-1.8 1-2.5 1-4"/></svg>`,
  tandoor: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 5c4 4.5 7 8 7 12.5a7 7 0 1 1-14 0C9 13 12 9.5 16 5Z"/><path d="M16 13c2 2.2 3 3.7 3 5.5a3 3 0 0 1-6 0c0-1.8 1-3.3 3-5.5Z"/></svg>`,
  lamp: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 24h8"/><path d="M16 21v3"/><path d="M8 17c2.5 3.5 5 4 8 4s6.5-1.5 9-6l-4-2H10l-4-3 2 7Z"/><path d="M16 13c0-2.5 2-4 2-6"/></svg>`,
  pizza: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 5 27 25a19 19 0 0 1-22 0L16 5Z"/><path d="M7.5 21.5a14 14 0 0 0 17 0"/><circle cx="15" cy="14" r="1.4"/><circle cx="19" cy="18.5" r="1.4"/><circle cx="12.5" cy="19.5" r="1.2"/></svg>`,
  burger: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 14a10 8 0 0 1 20 0H6Z"/><path d="M5 18h22"/><path d="M6 21.5h20a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 6 21.5Z"/><circle cx="12" cy="10" r=".7" fill="currentColor"/><circle cx="16" cy="9" r=".7" fill="currentColor"/><circle cx="20" cy="10.5" r=".7" fill="currentColor"/></svg>`,
  sub: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="24" height="12" rx="6"/><path d="M4 16h24"/><path d="M9 14c1.2 1 2.4-1 3.6 0s2.4-1 3.6 0 2.4-1 3.6 0 2.4-1 3.6 0"/></svg>`,
  star: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 5.5 3.1 6.4 7 .9-5.1 4.9 1.3 6.9L16 21.2l-6.3 3.4 1.3-6.9-5.1-4.9 7-.9L16 5.5Z"/></svg>`,
  coffee: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 13h14v7a7 7 0 0 1-14 0v-7Z"/><path d="M21 15h2.5a2.5 2.5 0 0 1 0 5H21"/><path d="M11 9c0-1.5 1.2-2 1.2-3.5M16 9c0-1.5 1.2-2 1.2-3.5"/></svg>`,
  chai: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 12h14l-2 13H11L9 12Z"/><path d="M10.5 17.5h11"/><path d="M13 8.5c0-1.4 1-2 1-3.5M18 8.5c0-1.4 1-2 1-3.5"/></svg>`,
  chill: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 11h12l-1.8 14h-8.4L10 11Z"/><path d="M8 11h16"/><path d="M17 11l3-6h3"/><circle cx="14.5" cy="18" r="1.6"/></svg>`,
  snowflake: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 5v22M6.5 10.5l19 11M25.5 10.5l-19 11"/><path d="m13.5 7.5 2.5 2.5 2.5-2.5M13.5 24.5 16 22l2.5 2.5"/></svg>`,
  noodles: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16h20a10 10 0 0 1-20 0Z"/><path d="M11 16c0-4 2-6 5-6s5 2 5 6"/><path d="M14 6 24 12M11 8l10 6"/></svg>`,
  momos: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21a10 9 0 0 1 20 0c0 2-2 3-10 3s-10-1-10-3Z"/><path d="M16 12c-1.5 2.2-2.2 4.5-2.2 7M16 12c1.5 2.2 2.2 4.5 2.2 7"/><path d="M16 11v2"/><path d="M11 14.5c-.5 1.8-.5 3.6 0 5.5M21 14.5c.5 1.8.5 3.6 0 5.5"/></svg>`,
  chaat: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 17h20a9 9 0 0 1-9 8h-2a9 9 0 0 1-9-8Z"/><circle cx="12.5" cy="14" r="2.2"/><circle cx="19" cy="13.5" r="2.2"/><circle cx="16" cy="11.5" r="1.8"/></svg>`,
  sweets: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 7 25 16l-9 9-9-9 9-9Z"/><path d="M16 11.5 20.5 16 16 20.5 11.5 16 16 11.5Z"/></svg>`,
  icecream: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m11 15 5 12 5-12H11Z"/><path d="M10.5 15a5.5 5.5 0 0 1 11 0"/><path d="M13 9.5a3.5 3.5 0 0 1 6.5-1"/></svg>`,
  waffle: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="18" height="18" rx="4"/><path d="M7 13h18M7 19h18M13 7v18M19 7v18"/></svg>`,
  dairy: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 6h6v4l3 5v10a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V15l3-5V6Z"/><path d="M12 6h8M10 18h12"/></svg>`,
  store: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 12h18l-2 13H9L7 12Z"/><path d="M12 12a4 4 0 0 1 8 0"/><path d="M12 17h8"/></svg>`,
};

const outletSearchInput = document.getElementById("outletSearchInput");
const outletFilterBarEl = document.getElementById("outletFilterBar");
const outletsContainerEl = document.getElementById("outletsContainer");
const outletsTotalCountEl = document.getElementById("outletsTotalCount");
const outletsCatCountEl = document.getElementById("outletsCatCount");
const toggleAddOutletBtn = document.getElementById("toggleAddOutletBtn");
const addOutletForm = document.getElementById("addOutletForm");
const newOutletNameInput = document.getElementById("newOutletName");
const newOutletCategorySelect = document.getElementById("newOutletCategory");
const newOutletPhonesInput = document.getElementById("newOutletPhones");
const newOutletTagInput = document.getElementById("newOutletTag");
const newOutletHoursInput = document.getElementById("newOutletHours");
const newOutletLocationInput = document.getElementById("newOutletLocation");
const addOutletErrorEl = document.getElementById("addOutletError");
const cancelAddOutletBtn = document.getElementById("cancelAddOutletBtn");

let activeOutletCategory = "all";
let outletSearchQuery = "";
let editingOutletKey = null;

function saveOutletPrefs() {
  localStorage.setItem("unitrack_outlet_prefs_v1", JSON.stringify(outletPrefs));
  notifyCloudSync();
}

function getCategoryDefaultIcon(catId) {
  const map = {
    meals: "curry",
    fastfood: "pizza",
    cafes: "coffee",
    chinese: "noodles",
    desserts: "waffle",
    store: "store",
  };
  return map[catId] || "store";
}

function getAllOutlets() {
  const builtIn = MUJ_OUTLETS.map((o) => {
    const key = `builtin:${o.name}`;
    const extra = outletPrefs.details[key] || {};
    return {
      ...o,
      key,
      isCustom: false,
      hours: extra.hours || "",
      location: extra.location || "",
      pinned: outletPrefs.favorites.includes(key),
    };
  });

  const custom = outletPrefs.customOutlets.map((o) => {
    const key = `custom:${o.id}`;
    const extra = outletPrefs.details[key] || {};
    return {
      ...o,
      key,
      isCustom: true,
      icon: o.icon || getCategoryDefaultIcon(o.category),
      tag: o.tag || "Campus outlet",
      hours: extra.hours !== undefined ? extra.hours : (o.hours || ""),
      location: extra.location !== undefined ? extra.location : (o.location || ""),
      pinned: outletPrefs.favorites.includes(key),
    };
  });

  return [...builtIn, ...custom];
}

function formatPhoneDisplay(num) {
  const digits = String(num).replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return digits;
}

async function copyPhoneNumber(phone, btnEl) {
  let ok = false;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(phone);
      ok = true;
    } catch {
      ok = false;
    }
  }
  if (!ok) {
    const temp = document.createElement("textarea");
    temp.value = phone;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(temp);
  }
  if (ok && btnEl) {
    const originalText = btnEl.textContent;
    btnEl.textContent = "Copied";
    btnEl.classList.add("copied");
    setTimeout(() => {
      btnEl.textContent = originalText;
      btnEl.classList.remove("copied");
    }, 1500);
  }
}

function populateNewOutletCategories() {
  if (!newOutletCategorySelect) return;
  newOutletCategorySelect.innerHTML = OUTLET_CATEGORIES.map(
    (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`
  ).join("");
}

function matchesOutletQuery(outlet, catLabel, query) {
  if (!query) return true;
  const compactQ = query.replace(/\s+/g, "");
  return (
    outlet.name.toLowerCase().includes(query) ||
    (outlet.tag || "").toLowerCase().includes(query) ||
    (outlet.hours || "").toLowerCase().includes(query) ||
    (outlet.location || "").toLowerCase().includes(query) ||
    catLabel.toLowerCase().includes(query) ||
    outlet.phones.some((p) => p.includes(compactQ))
  );
}

function buildOutletCardHtml(outlet) {
  const svg = OUTLET_ICONS[outlet.icon] || OUTLET_ICONS.store;
  const phonesHtml = outlet.phones
    .map(
      (num) => `
      <div class="outlet-phone-row">
        <span class="outlet-phone-num mono">${escapeHtml(formatPhoneDisplay(num))}</span>
        <div class="outlet-phone-actions">
          <a href="tel:${escapeHtml(num)}" class="btn-phone btn-call" aria-label="Call ${escapeHtml(outlet.name)} at ${escapeHtml(num)}">Call</a>
          <button type="button" class="btn-phone btn-copy" data-copy-phone="${escapeHtml(num)}" aria-label="Copy ${escapeHtml(outlet.name)} phone number">Copy</button>
        </div>
      </div>`
    )
    .join("");

  const extraParts = [outlet.hours, outlet.location].filter(Boolean);
  const extraHtml = extraParts.length
    ? `<div class="outlet-extra-meta">${extraParts.map((p) => `<span>${escapeHtml(p)}</span>`).join('<span aria-hidden="true">·</span>')}</div>`
    : "";

  const starSvg = outlet.pinned
    ? `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9-4.3-4.1 5.9-.8L12 3.5Z"/></svg>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9-4.3-4.1 5.9-.8L12 3.5Z"/></svg>`;

  const detailsFormHtml =
    editingOutletKey === outlet.key
      ? `
      <form class="outlet-details-form" data-details-form="${escapeHtml(outlet.key)}">
        <label>
          Opening Hours
          <input type="text" data-detail-field="hours" placeholder="e.g. 9 AM – 10 PM" value="${escapeHtml(outlet.hours)}" />
        </label>
        <label>
          Location / Block
          <input type="text" data-detail-field="location" placeholder="e.g. Old Mess, New Mess, B1 Gate" value="${escapeHtml(outlet.location)}" />
        </label>
        <div class="outlet-details-actions">
          <button type="button" class="btn-ghost btn-compact" data-cancel-details="1">Cancel</button>
          <button type="submit" class="btn-primary btn-compact">Save</button>
        </div>
      </form>`
      : "";

  const footerDeleteBtn = outlet.isCustom
    ? `<button type="button" class="outlet-link-btn" data-delete-outlet="${escapeHtml(outlet.id)}">Remove</button>`
    : "";

  return `
    <article class="outlet-card">
      <div class="outlet-card-head">
        <div class="outlet-pictorial" data-tone="${escapeHtml(outlet.category)}">${svg}</div>
        <div class="outlet-identity">
          <h3 class="outlet-name">${escapeHtml(outlet.name)}</h3>
          <span class="outlet-meta">${escapeHtml(outlet.tag)}${outlet.isCustom ? " · Added by you" : ""}</span>
        </div>
        <button
          type="button"
          class="outlet-pin-btn${outlet.pinned ? " pinned" : ""}"
          data-pin-outlet="${escapeHtml(outlet.key)}"
          aria-pressed="${outlet.pinned ? "true" : "false"}"
          aria-label="${outlet.pinned ? "Unpin" : "Pin"} ${escapeHtml(outlet.name)} to favorites"
          title="${outlet.pinned ? "Unpin favorite" : "Pin to favorites"}"
        >${starSvg}</button>
      </div>
      ${extraHtml}
      <div class="outlet-phones">${phonesHtml}</div>
      <div class="outlet-card-footer">
        <button type="button" class="outlet-link-btn" data-edit-details="${escapeHtml(outlet.key)}">
          ${extraParts.length ? "Edit hours & location" : "+ Hours & location"}
        </button>
        <div class="outlet-card-footer-actions">${footerDeleteBtn}</div>
      </div>
      ${detailsFormHtml}
    </article>
  `;
}

function renderOutletFilters(allOutlets) {
  if (!outletFilterBarEl) return;
  outletFilterBarEl.innerHTML = "";

  const favCount = allOutlets.filter((o) => o.pinned).length;
  const tabs = [
    { id: "all", label: `All (${allOutlets.length})` },
    { id: "favorites", label: `Favorites (${favCount})` },
    ...OUTLET_CATEGORIES.map((cat) => ({
      id: cat.id,
      label: `${cat.shortLabel} (${allOutlets.filter((o) => o.category === cat.id).length})`,
    })),
  ];

  tabs.forEach((t) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    const isActive = activeOutletCategory === t.id;
    btn.className = `outlet-filter-btn${isActive ? " active" : ""}`;
    btn.dataset.outletFilter = t.id;
    btn.setAttribute("aria-selected", String(isActive));
    btn.textContent = t.label;
    outletFilterBarEl.appendChild(btn);
  });
}

function renderOutlets() {
  if (!outletsContainerEl) return;
  const allOutlets = getAllOutlets();
  if (outletsTotalCountEl) outletsTotalCountEl.textContent = String(allOutlets.length);
  if (outletsCatCountEl) outletsCatCountEl.textContent = String(OUTLET_CATEGORIES.length);

  renderOutletFilters(allOutlets);
  const query = outletSearchQuery.trim().toLowerCase();

  if (activeOutletCategory === "favorites") {
    const favItems = allOutlets.filter((o) => {
      if (!o.pinned) return false;
      const cat = OUTLET_CATEGORIES.find((c) => c.id === o.category);
      return matchesOutletQuery(o, cat ? cat.label : "", query);
    });

    if (favItems.length === 0) {
      outletsContainerEl.innerHTML = `
        <div class="empty-state">
          <h3>${outletPrefs.favorites.length === 0 ? "No favorite outlets pinned yet" : `No favorites match "${escapeHtml(outletSearchQuery.trim())}"`}</h3>
          <p>Tap the star icon on any outlet card to pin your go-to spots here for fast access.</p>
          <div style="margin-top: 16px;">
            <button type="button" class="btn-secondary btn-compact" id="resetOutletSearchBtn">Browse All Outlets</button>
          </div>
        </div>
      `;
      const resetBtn = document.getElementById("resetOutletSearchBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          activeOutletCategory = "all";
          outletSearchQuery = "";
          if (outletSearchInput) outletSearchInput.value = "";
          renderOutlets();
        });
      }
      return;
    }

    outletsContainerEl.innerHTML = `
      <section class="outlet-category-section" aria-labelledby="cat-favorites">
        <div class="favorites-section-head">
          <h2 id="cat-favorites">Pinned Favorites</h2>
          <span>${favItems.length} ${favItems.length === 1 ? "outlet" : "outlets"}</span>
        </div>
        <div class="outlets-grid">${favItems.map(buildOutletCardHtml).join("")}</div>
      </section>
    `;
    return;
  }

  const matchingCategories = OUTLET_CATEGORIES.filter((cat) => {
    if (activeOutletCategory !== "all" && cat.id !== activeOutletCategory) return false;
    return allOutlets.some((o) => o.category === cat.id && matchesOutletQuery(o, cat.label, query));
  });

  if (matchingCategories.length === 0) {
    outletsContainerEl.innerHTML = `
      <div class="empty-state">
        <h3>No outlets match "${escapeHtml(outletSearchQuery.trim())}"</h3>
        <p>Try searching another name, location, category, or phone number.</p>
        <div style="margin-top: 16px;">
          <button type="button" class="btn-secondary btn-compact" id="resetOutletSearchBtn">Reset Filters</button>
        </div>
      </div>
    `;
    const resetBtn = document.getElementById("resetOutletSearchBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        activeOutletCategory = "all";
        outletSearchQuery = "";
        if (outletSearchInput) outletSearchInput.value = "";
        renderOutlets();
      });
    }
    return;
  }

  const pinnedBannerItems =
    activeOutletCategory === "all" && !query
      ? allOutlets.filter((o) => o.pinned)
      : [];

  const pinnedSectionHtml = pinnedBannerItems.length
    ? `
      <section class="outlet-category-section" aria-labelledby="cat-pinned-top">
        <div class="favorites-section-head">
          <h2 id="cat-pinned-top">Pinned Favorites</h2>
          <span>${pinnedBannerItems.length} ${pinnedBannerItems.length === 1 ? "outlet" : "outlets"}</span>
        </div>
        <div class="outlets-grid">${pinnedBannerItems.map(buildOutletCardHtml).join("")}</div>
      </section>
    `
    : "";

  const categoriesHtml = matchingCategories
    .map((cat) => {
      const items = allOutlets
        .filter((o) => o.category === cat.id && matchesOutletQuery(o, cat.label, query))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned));

      return `
        <section class="outlet-category-section" aria-labelledby="cat-${escapeHtml(cat.id)}">
          <div class="category-banner">
            <img
              src="${escapeHtml(cat.image)}"
              alt="${escapeHtml(cat.label)} campus food outlets"
              class="category-banner-img"
              loading="lazy"
              referrerpolicy="no-referrer"
            />
            <div class="category-banner-scrim" aria-hidden="true"></div>
            <div class="category-banner-content">
              <span class="category-meta">MUJ Store · ${items.length} ${items.length === 1 ? "outlet" : "outlets"}</span>
              <h2 id="cat-${escapeHtml(cat.id)}" class="category-title">${escapeHtml(cat.label)}</h2>
              <p class="category-desc">${escapeHtml(cat.description)}</p>
            </div>
          </div>
          <div class="outlets-grid">${items.map(buildOutletCardHtml).join("")}</div>
        </section>
      `;
    })
    .join("");

  outletsContainerEl.innerHTML = pinnedSectionHtml + categoriesHtml;
}

if (toggleAddOutletBtn && addOutletForm) {
  toggleAddOutletBtn.addEventListener("click", () => {
    showInlineError(addOutletErrorEl, "");
    addOutletForm.hidden = !addOutletForm.hidden;
    if (!addOutletForm.hidden && newOutletNameInput) {
      newOutletNameInput.focus();
    }
  });
}

if (cancelAddOutletBtn && addOutletForm) {
  cancelAddOutletBtn.addEventListener("click", () => {
    showInlineError(addOutletErrorEl, "");
    addOutletForm.reset();
    addOutletForm.hidden = true;
  });
}

if (addOutletForm) {
  addOutletForm.addEventListener("submit", (e) => {
    e.preventDefault();
    showInlineError(addOutletErrorEl, "");
    const name = newOutletNameInput.value.trim();
    const category = newOutletCategorySelect.value;
    const rawPhones = newOutletPhonesInput.value
      .split(/[,/]+/)
      .map((p) => p.replace(/\D/g, ""))
      .filter((p) => p.length >= 7 && p.length <= 15);
    const tag = newOutletTagInput.value.trim() || "Campus outlet";
    const hours = newOutletHoursInput.value.trim();
    const location = newOutletLocationInput.value.trim();

    if (!name) {
      showInlineError(addOutletErrorEl, "Enter an outlet name.");
      return;
    }
    if (rawPhones.length === 0) {
      showInlineError(addOutletErrorEl, "Enter at least one valid phone number (7–15 digits).");
      return;
    }

    const id = `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    outletPrefs.customOutlets.push({
      id,
      name,
      category,
      tag,
      icon: getCategoryDefaultIcon(category),
      phones: Array.from(new Set(rawPhones)),
      hours,
      location,
    });
    saveOutletPrefs();
    addOutletForm.reset();
    addOutletForm.hidden = true;
    activeOutletCategory = "all";
    renderOutlets();
  });
}

if (outletFilterBarEl) {
  outletFilterBarEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-outlet-filter]");
    if (!btn) return;
    activeOutletCategory = btn.dataset.outletFilter;
    renderOutlets();
  });
}

if (outletSearchInput) {
  outletSearchInput.addEventListener("input", () => {
    outletSearchQuery = outletSearchInput.value;
    renderOutlets();
  });
}

if (outletsContainerEl) {
  outletsContainerEl.addEventListener("click", (e) => {
    const copyBtn = e.target.closest("button[data-copy-phone]");
    if (copyBtn) {
      copyPhoneNumber(copyBtn.dataset.copyPhone, copyBtn);
      return;
    }

    const pinBtn = e.target.closest("button[data-pin-outlet]");
    if (pinBtn) {
      const key = pinBtn.dataset.pinOutlet;
      const idx = outletPrefs.favorites.indexOf(key);
      if (idx >= 0) outletPrefs.favorites.splice(idx, 1);
      else outletPrefs.favorites.push(key);
      saveOutletPrefs();
      renderOutlets();
      return;
    }

    const editBtn = e.target.closest("button[data-edit-details]");
    if (editBtn) {
      const key = editBtn.dataset.editDetails;
      editingOutletKey = editingOutletKey === key ? null : key;
      renderOutlets();
      return;
    }

    if (e.target.closest("button[data-cancel-details]")) {
      editingOutletKey = null;
      renderOutlets();
      return;
    }

    const delBtn = e.target.closest("button[data-delete-outlet]");
    if (delBtn) {
      const id = delBtn.dataset.deleteOutlet;
      const key = `custom:${id}`;
      outletPrefs.customOutlets = outletPrefs.customOutlets.filter((o) => o.id !== id);
      outletPrefs.favorites = outletPrefs.favorites.filter((k) => k !== key);
      delete outletPrefs.details[key];
      if (editingOutletKey === key) editingOutletKey = null;
      saveOutletPrefs();
      renderOutlets();
    }
  });

  outletsContainerEl.addEventListener("submit", (e) => {
    const form = e.target.closest("form[data-details-form]");
    if (!form) return;
    e.preventDefault();
    const key = form.dataset.detailsForm;
    const hours = form.querySelector('[data-detail-field="hours"]').value.trim();
    const location = form.querySelector('[data-detail-field="location"]').value.trim();
    if (!hours && !location) {
      delete outletPrefs.details[key];
    } else {
      outletPrefs.details[key] = { hours, location };
    }
    editingOutletKey = null;
    saveOutletPrefs();
    renderOutlets();
  });
}

// ==========================================
// TIMETABLE & DAILY CLASSES
// ==========================================
const DAY_NAMES = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
};

const attSubtabButtons = document.querySelectorAll("button[data-att-tab]");
const attPanelSubjects = document.getElementById("attPanelSubjects");
const attPanelTimetable = document.getElementById("attPanelTimetable");
const todayDateTagEl = document.getElementById("todayDateTag");
const todayClassesSubEl = document.getElementById("todayClassesSub");
const todayClassesListEl = document.getElementById("todayClassesList");
const timetableForm = document.getElementById("timetableForm");
const ttDaySelect = document.getElementById("ttDay");
const ttSubjectSelect = document.getElementById("ttSubjectSelect");
const ttCustomSubjectWrap = document.getElementById("ttCustomSubjectWrap");
const ttCustomSubjectInput = document.getElementById("ttCustomSubject");
const ttStartTimeInput = document.getElementById("ttStartTime");
const ttEndTimeInput = document.getElementById("ttEndTime");
const ttRoomInput = document.getElementById("ttRoom");
const ttErrorEl = document.getElementById("ttError");
const clearTimetableBtn = document.getElementById("clearTimetableBtn");
const timetableWeekGridEl = document.getElementById("timetableWeekGrid");
const homeTodaySectionEl = document.getElementById("homeTodaySection");
const homeTodayListEl = document.getElementById("homeTodayList");
const homeOpenTimetableBtn = document.getElementById("homeOpenTimetableBtn");

function switchAttendanceTab(tabName) {
  const target = tabName === "timetable" ? "timetable" : "subjects";
  if (attPanelSubjects) attPanelSubjects.hidden = target !== "subjects";
  if (attPanelTimetable) attPanelTimetable.hidden = target !== "timetable";
  attSubtabButtons.forEach((btn) => {
    const isActive = btn.dataset.attTab === target;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });
  if (target === "timetable") {
    renderTimetable();
  }
}

attSubtabButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchAttendanceTab(btn.dataset.attTab));
});

if (homeOpenTimetableBtn) {
  homeOpenTimetableBtn.addEventListener("click", () => {
    navigateTo("attendance");
    switchAttendanceTab("timetable");
  });
}

function saveTimetableAndRender() {
  localStorage.setItem("unitrack_timetable_v1", JSON.stringify(timetableState));
  notifyCloudSync();
  renderTimetable();
}

function formatTime12h(hhmm) {
  if (!hhmm || !hhmm.includes(":")) return hhmm || "";
  const [hStr, mStr] = hhmm.split(":");
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}

function populateTimetableSubjectSelect() {
  if (!ttSubjectSelect) return;
  const previous = ttSubjectSelect.value;
  const options = subjects.map(
    (s) => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`
  );
  options.push(`<option value="__custom__">Other / Custom class...</option>`);
  ttSubjectSelect.innerHTML = options.join("");

  if (previous && Array.from(ttSubjectSelect.options).some((o) => o.value === previous)) {
    ttSubjectSelect.value = previous;
  } else if (subjects.length === 0) {
    ttSubjectSelect.value = "__custom__";
  }

  const isCustom = ttSubjectSelect.value === "__custom__";
  if (ttCustomSubjectWrap) ttCustomSubjectWrap.hidden = !isCustom;
  if (ttCustomSubjectInput) ttCustomSubjectInput.required = isCustom;
}

if (ttSubjectSelect) {
  ttSubjectSelect.addEventListener("change", () => {
    const isCustom = ttSubjectSelect.value === "__custom__";
    if (ttCustomSubjectWrap) ttCustomSubjectWrap.hidden = !isCustom;
    if (ttCustomSubjectInput) ttCustomSubjectInput.required = isCustom;
  });
}

function findSubjectIndexByName(name) {
  const target = String(name || "").trim().toLowerCase();
  return subjects.findIndex((s) => s.name.trim().toLowerCase() === target);
}

function applyTimetableMark(slotId, status) {
  const slot = timetableState.slots.find((sl) => sl.id === slotId);
  if (!slot) return;
  const todayKey = getAccessDateTime().dateKey;
  if (!timetableState.marks[todayKey]) timetableState.marks[todayKey] = {};
  if (!timetableState.remainingDecrements) timetableState.remainingDecrements = {};
  if (!timetableState.remainingDecrements[todayKey]) timetableState.remainingDecrements[todayKey] = {};

  const prev = timetableState.marks[todayKey][slotId];
  if (prev === status) return;

  const subIdx = findSubjectIndexByName(slot.subjectName);
  if (subIdx >= 0) {
    const s = { ...subjects[subIdx] };
    const hasNumericRemaining = typeof s.remaining_classes_override === "number" && !Number.isNaN(s.remaining_classes_override);
    const prevDecremented = Boolean(timetableState.remainingDecrements[todayKey][slotId]);
    // Undo previous mark first if switching Present <-> Absent
    if (prev === "present") {
      s.held = Math.max(0, s.held - 1);
      s.attended = Math.max(0, s.attended - 1);
      if (hasNumericRemaining && prevDecremented) s.remaining_classes_override += 1;
    } else if (prev === "absent") {
      s.held = Math.max(0, s.held - 1);
      if (hasNumericRemaining && prevDecremented) s.remaining_classes_override += 1;
    }
    // Apply new mark
    s.held += 1;
    if (status === "present") s.attended += 1;
    let didDecrement = false;
    if (hasNumericRemaining && s.remaining_classes_override > 0) {
      s.remaining_classes_override -= 1;
      didDecrement = true;
    }
    timetableState.remainingDecrements[todayKey][slotId] = didDecrement;
    subjects[subIdx] = calculateAttendance(s);
    localStorage.setItem("subjects", JSON.stringify(subjects));
  }

  timetableState.marks[todayKey][slotId] = status;
  saveTimetableAndRender();
  renderAttendance();
  renderHomeSnapshot();
}

function undoTimetableMark(slotId) {
  const slot = timetableState.slots.find((sl) => sl.id === slotId);
  if (!slot) return;
  const todayKey = getAccessDateTime().dateKey;
  const prev = timetableState.marks[todayKey]?.[slotId];
  if (!prev) return;

  const prevDecremented = Boolean(timetableState.remainingDecrements?.[todayKey]?.[slotId]);
  const subIdx = findSubjectIndexByName(slot.subjectName);
  if (subIdx >= 0) {
    const s = { ...subjects[subIdx] };
    const hasNumericRemaining = typeof s.remaining_classes_override === "number" && !Number.isNaN(s.remaining_classes_override);
    s.held = Math.max(0, s.held - 1);
    if (prev === "present") s.attended = Math.max(0, s.attended - 1);
    if (hasNumericRemaining && prevDecremented) s.remaining_classes_override += 1;
    subjects[subIdx] = calculateAttendance(s);
    localStorage.setItem("subjects", JSON.stringify(subjects));
  }

  delete timetableState.marks[todayKey][slotId];
  if (timetableState.remainingDecrements?.[todayKey]) {
    delete timetableState.remainingDecrements[todayKey][slotId];
  }
  saveTimetableAndRender();
  renderAttendance();
  renderHomeSnapshot();
}

function renderTimetable() {
  populateTimetableSubjectSelect();
  const access = getAccessDateTime();
  const todayKey = access.dateKey;
  const dow = access.dayOfWeek;
  const todayMarks = timetableState.marks[todayKey] || {};

  if (todayDateTagEl) todayDateTagEl.textContent = access.formattedDate;
  if (clearTimetableBtn) clearTimetableBtn.hidden = timetableState.slots.length === 0;

  // Render Today's Classes panel
  if (todayClassesListEl) {
    if (!access.isWeekday) {
      if (todayClassesSubEl) {
        todayClassesSubEl.textContent = "Weekends are off days — manage your Mon–Fri classes below.";
      }
      todayClassesListEl.innerHTML = `<p class="holidays-empty">No regular classes scheduled on ${escapeHtml(access.weekdayName)}. Enjoy your weekend!</p>`;
    } else {
      const todaysSlots = timetableState.slots
        .filter((sl) => sl.day === dow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));

      if (todaysSlots.length === 0) {
        if (todayClassesSubEl) {
          todayClassesSubEl.textContent = "Add your classes below to mark Present or Absent in one tap.";
        }
        todayClassesListEl.innerHTML = `<p class="holidays-empty">No classes added for ${DAY_NAMES[dow]} yet.</p>`;
      } else {
        if (todayClassesSubEl) {
          todayClassesSubEl.textContent = "Tap Present or Absent to update your Attendance percentages automatically.";
        }
        todayClassesListEl.innerHTML = todaysSlots
          .map((sl) => {
            const mark = todayMarks[sl.id];
            const subIdx = findSubjectIndexByName(sl.subjectName);
            const linkedInfo = subIdx >= 0
              ? `Synced · ${subjects[subIdx].current_pct.toFixed(1)}% (${subjects[subIdx].attended}/${subjects[subIdx].held})`
              : "Not linked to a saved subject";
            const metaParts = [sl.room, linkedInfo].filter(Boolean);

            const controlsHtml = mark
              ? `
                <span class="today-marked-label ${mark}">${mark === "present" ? "Present" : "Absent"}</span>
                <button type="button" class="btn-action btn-edit" data-tt-undo="${escapeHtml(sl.id)}">Undo</button>
              `
              : `
                <button type="button" class="btn-action btn-attend" data-tt-mark="present" data-tt-slot="${escapeHtml(sl.id)}">Present</button>
                <button type="button" class="btn-action btn-miss" data-tt-mark="absent" data-tt-slot="${escapeHtml(sl.id)}">Absent</button>
              `;

            return `
              <div class="today-class-row">
                <div class="today-class-info">
                  <span class="today-class-time mono">${escapeHtml(formatTime12h(sl.startTime))} – ${escapeHtml(formatTime12h(sl.endTime))}</span>
                  <h3 class="today-class-title">${escapeHtml(sl.subjectName)}</h3>
                  <span class="today-class-meta">${escapeHtml(metaParts.join(" · "))}</span>
                </div>
                <div class="today-class-actions">${controlsHtml}</div>
              </div>
            `;
          })
          .join("");
      }
    }
  }

  // Render Weekly Grid (Mon–Fri)
  if (timetableWeekGridEl) {
    timetableWeekGridEl.innerHTML = [1, 2, 3, 4, 5]
      .map((dayNum) => {
        const daySlots = timetableState.slots
          .filter((sl) => sl.day === dayNum)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        const isToday = dow === dayNum;

        const bodyHtml = daySlots.length
          ? `<div class="tt-slot-list">${daySlots
              .map(
                (sl) => `
                <div class="tt-slot-row">
                  <div class="tt-slot-info">
                    <span class="tt-slot-time mono">${escapeHtml(formatTime12h(sl.startTime))} – ${escapeHtml(formatTime12h(sl.endTime))}</span>
                    <span class="tt-slot-name">${escapeHtml(sl.subjectName)}</span>
                    ${sl.room ? `<span class="tt-slot-room">${escapeHtml(sl.room)}</span>` : ""}
                  </div>
                  <button type="button" class="tt-remove-btn" data-tt-remove="${escapeHtml(sl.id)}" aria-label="Remove ${escapeHtml(sl.subjectName)} slot">Remove</button>
                </div>`
              )
              .join("")}</div>`
          : `<p class="tt-empty-day">No classes</p>`;

        return `
          <div class="tt-day-card${isToday ? " is-today" : ""}">
            <div class="tt-day-head">
              <h3>${DAY_NAMES[dayNum]}</h3>
              <span>${isToday ? "Today" : `${daySlots.length} ${daySlots.length === 1 ? "class" : "classes"}`}</span>
            </div>
            ${bodyHtml}
          </div>
        `;
      })
      .join("");
  }

  // Render Home Today's Classes strip if weekday classes exist
  const homeTodaySlots = access.isWeekday
    ? timetableState.slots
        .filter((sl) => sl.day === dow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
    : [];

  if (homeTodaySectionEl && homeTodayListEl) {
    if (homeTodaySlots.length === 0) {
      homeTodaySectionEl.hidden = true;
    } else {
      homeTodaySectionEl.hidden = false;
      homeTodayListEl.innerHTML = homeTodaySlots
        .map((sl) => {
          const mark = todayMarks[sl.id];
          const statusText = mark ? (mark === "present" ? "Marked Present" : "Marked Absent") : "Pending";
          const metaParts = [sl.room, statusText].filter(Boolean);
          return `
            <article class="home-today-card">
              <span class="home-today-time mono">${escapeHtml(formatTime12h(sl.startTime))} – ${escapeHtml(formatTime12h(sl.endTime))}</span>
              <h3 class="home-today-name">${escapeHtml(sl.subjectName)}</h3>
              <span class="home-today-meta">${escapeHtml(metaParts.join(" · "))}</span>
            </article>
          `;
        })
        .join("");
    }
  }
}

if (timetableForm) {
  timetableForm.addEventListener("submit", (e) => {
    e.preventDefault();
    showInlineError(ttErrorEl, "");

    const day = parseInt(ttDaySelect.value, 10);
    const chosen = ttSubjectSelect.value;
    const subjectName = chosen === "__custom__" ? ttCustomSubjectInput.value.trim() : chosen;
    const startTime = ttStartTimeInput.value;
    const endTime = ttEndTimeInput.value;
    const room = ttRoomInput.value.trim();

    if (!subjectName) {
      showInlineError(ttErrorEl, "Enter a class or subject name.");
      return;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      showInlineError(ttErrorEl, "End time must be after start time.");
      return;
    }

    timetableState.slots.push({
      id: `tt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      day,
      subjectName,
      startTime,
      endTime,
      room,
    });
    if (ttCustomSubjectInput) ttCustomSubjectInput.value = "";
    if (ttRoomInput) ttRoomInput.value = "";
    saveTimetableAndRender();
  });
}

if (todayClassesListEl) {
  todayClassesListEl.addEventListener("click", (e) => {
    const markBtn = e.target.closest("button[data-tt-mark]");
    if (markBtn) {
      applyTimetableMark(markBtn.dataset.ttSlot, markBtn.dataset.ttMark);
      return;
    }
    const undoBtn = e.target.closest("button[data-tt-undo]");
    if (undoBtn) {
      undoTimetableMark(undoBtn.dataset.ttUndo);
    }
  });
}

if (timetableWeekGridEl) {
  timetableWeekGridEl.addEventListener("click", (e) => {
    const removeBtn = e.target.closest("button[data-tt-remove]");
    if (!removeBtn) return;
    const id = removeBtn.dataset.ttRemove;
    timetableState.slots = timetableState.slots.filter((sl) => sl.id !== id);
    saveTimetableAndRender();
  });
}

if (clearTimetableBtn) {
  clearTimetableBtn.addEventListener("click", () => {
    timetableState = { slots: [], marks: {} };
    saveTimetableAndRender();
  });
}

// ==========================================
// INITIALIZATION
// ==========================================
updateAttendanceClock();
setInterval(updateAttendanceClock, 1000);
renderCalendar();
if (calendarState.active) {
  syncSubjectsWithCalendar();
  localStorage.setItem("subjects", JSON.stringify(subjects));
}
populateNewOutletCategories();
renderAttendance();
renderTimetable();
renderCgpa();
renderPlanner();
renderOutlets();
renderHomeSnapshot();

const initialHash = window.location.hash.replace("#", "");
navigateTo(initialHash || "home");
