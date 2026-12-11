const form = document.getElementById("subjectForm");
const listEl = document.getElementById("subjectsList");
const overallPctEl = document.getElementById("overallPct");
const overallCountEl = document.getElementById("overallCount");
const formErrorEl = document.getElementById("formError");

let subjects = JSON.parse(localStorage.getItem("subjects") || "[]");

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

function showError(msg) {
  if (!formErrorEl) return;
  if (msg) {
    formErrorEl.textContent = msg;
    formErrorEl.hidden = false;
  } else {
    formErrorEl.textContent = "";
    formErrorEl.hidden = true;
  }
}

function calculateAttendance(input) {
  const name = String(input.name || "Subject").trim().slice(0, 63) || "Subject";
  let credits = parseInt(input.credits, 10);
  const attended = parseInt(input.attended, 10);
  const held = parseInt(input.held, 10);
  let remainingWeeks = parseInt(input.remaining_weeks, 10);
  let targetPct = parseFloat(input.target_pct);

  if (
    Number.isNaN(credits) ||
    Number.isNaN(attended) ||
    Number.isNaN(held) ||
    Number.isNaN(remainingWeeks) ||
    Number.isNaN(targetPct)
  ) {
    throw new Error("Please enter valid numbers for all fields.");
  }

  if (attended < 0 || held < 0) {
    throw new Error("Attended and held classes cannot be negative.");
  }

  if (attended > held) {
    throw new Error("Classes attended cannot be greater than total classes held!");
  }

  if (credits <= 0) credits = 1;
  if (remainingWeeks < 0) remainingWeeks = 0;
  if (targetPct < 0.0) targetPct = 0.0;
  if (targetPct > 100.0) targetPct = 100.0;

  const P = targetPct / 100.0;
  const currentPct = held > 0 ? (attended / held) * 100.0 : 0.0;

  let isSafe = true;
  let classesNeeded = 0;
  let classesSkippable = 0;
  let weeksImpact = 0.0;

  // 1. Immediate Status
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

  // 2. Semester-End Projection (Mon-Fri => credits classes per week)
  const remainingClasses = credits * remainingWeeks;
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
    remaining_weeks: remainingWeeks,
    target_pct: round2(targetPct),
    current_pct: round2(currentPct),
    is_safe: isSafe,
    classes_needed: classesNeeded,
    classes_skippable: classesSkippable,
    weeks_impact: round2(weeksImpact),
    remaining_classes: remainingClasses,
    must_attend_remaining: mustAttendRemaining,
    can_skip_remaining: canSkipRemaining,
    sem_possible: semPossible,
    max_possible_pct: round2(maxPossiblePct),
  };
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  showError("");

  const input = {
    name: document.getElementById("name").value.trim(),
    credits: parseInt(document.getElementById("credits").value, 10),
    attended: parseInt(document.getElementById("attended").value, 10),
    held: parseInt(document.getElementById("held").value, 10),
    remaining_weeks: parseInt(document.getElementById("remaining_weeks").value, 10),
    target_pct: parseFloat(document.getElementById("target_pct").value),
  };

  try {
    const result = calculateAttendance(input);
    subjects.push(result);
    saveAndRender();
    form.reset();
    document.getElementById("credits").value = 4;
    document.getElementById("remaining_weeks").value = 6;
    document.getElementById("target_pct").value = 75;
  } catch (err) {
    showError(err.message);
  }
});

function markClass(index, didAttend) {
  const s = { ...subjects[index] };
  s.held += 1;
  if (didAttend) s.attended += 1;

  try {
    subjects[index] = calculateAttendance(s);
    saveAndRender();
  } catch (err) {
    showError(err.message);
  }
}

function removeSubject(index) {
  subjects.splice(index, 1);
  saveAndRender();
}

function saveAndRender() {
  localStorage.setItem("subjects", JSON.stringify(subjects));
  render();
}

function render() {
  let totalAttended = 0;
  let totalHeld = 0;

  listEl.innerHTML = "";

  subjects.forEach((raw, index) => {
    const s = calculateAttendance(raw);
    totalAttended += s.attended;
    totalHeld += s.held;

    const immediateMsg = s.is_safe
      ? `Safe: You can skip <strong>${s.classes_skippable}</strong> consecutive classes (~${s.weeks_impact} weeks).`
      : s.classes_needed === -1
      ? `Shortage: Impossible to hit 100% after a missed class.`
      : `Shortage: Attend next <strong>${s.classes_needed}</strong> classes in a row (~${s.weeks_impact} weeks).`;

    const semMsg = s.sem_possible
      ? `Semester (${s.remaining_weeks} wks = ${s.remaining_classes} left): Must attend <strong>${s.must_attend_remaining}</strong>, can skip <strong>${s.can_skip_remaining}</strong>.`
      : `Semester Warning: Even if you attend all ${s.remaining_classes} left, max is <strong>${s.max_possible_pct}%</strong>.`;

    const card = document.createElement("div");
    card.className = `subject-card ${s.is_safe ? "" : "shortage"}`;
    card.innerHTML = `
      <div class="subject-header">
        <div>
          <strong>${escapeHtml(s.name)}</strong> (${s.credits} Credits · ${s.credits} classes/wk)
        </div>
        <span class="badge ${s.is_safe ? "safe" : "shortage"}">
          ${s.current_pct}% (${s.attended}/${s.held})
        </span>
      </div>
      <p>${immediateMsg}</p>
      <p>${semMsg}</p>
      <div class="actions">
        <button class="btn-small" data-action="attend" data-index="${index}">+ Attended</button>
        <button class="btn-small btn-miss" data-action="miss" data-index="${index}">+ Missed</button>
        <button class="btn-small btn-del" data-action="delete" data-index="${index}">Delete</button>
      </div>
    `;
    listEl.appendChild(card);
  });

  const overall = totalHeld > 0 ? ((totalAttended / totalHeld) * 100).toFixed(2) : "0.00";
  overallPctEl.textContent = `${overall}%`;
  overallCountEl.textContent = `${totalAttended} / ${totalHeld}`;
}

listEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const index = parseInt(btn.dataset.index, 10);
  const action = btn.dataset.action;
  if (action === "attend") markClass(index, true);
  else if (action === "miss") markClass(index, false);
  else if (action === "delete") removeSubject(index);
});

render();
