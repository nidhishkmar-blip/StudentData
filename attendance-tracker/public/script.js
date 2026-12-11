const form = document.getElementById("subjectForm");
const listEl = document.getElementById("subjectsList");
const overallPctEl = document.getElementById("overallPct");
const overallCountEl = document.getElementById("overallCount");

let subjects = JSON.parse(localStorage.getItem("subjects") || "[]");

async function calculateWithC(subject) {
  const res = await fetch("/api/calculate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subject),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Calculation failed");
  return data;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const attended = parseInt(document.getElementById("attended").value, 10);
  const held = parseInt(document.getElementById("held").value, 10);

  if (attended > held) {
    alert("Classes attended cannot be greater than total classes held!");
    return;
  }

  const input = {
    name: document.getElementById("name").value.trim(),
    credits: parseInt(document.getElementById("credits").value, 10),
    attended,
    held,
    remaining_weeks: parseInt(document.getElementById("remaining_weeks").value, 10),
    target_pct: parseFloat(document.getElementById("target_pct").value),
  };

  try {
    const result = await calculateWithC(input);
    subjects.push(result);
    saveAndRender();
    form.reset();
    document.getElementById("credits").value = 4;
    document.getElementById("remaining_weeks").value = 6;
    document.getElementById("target_pct").value = 75;
  } catch (err) {
    alert(err.message);
  }
});

async function markClass(index, didAttend) {
  const s = subjects[index];
  s.held += 1;
  if (didAttend) s.attended += 1;

  try {
    subjects[index] = await calculateWithC(s);
    saveAndRender();
  } catch (err) {
    alert(err.message);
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

  subjects.forEach((s, index) => {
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
          <strong>${s.name}</strong> (${s.credits} Credits · ${s.credits} classes/wk)
        </div>
        <span class="badge ${s.is_safe ? "safe" : "shortage"}">
          ${s.current_pct}% (${s.attended}/${s.held})
        </span>
      </div>
      <p>${immediateMsg}</p>
      <p>${semMsg}</p>
      <div class="actions">
        <button class="btn-small" onclick="markClass(${index}, true)">+ Attended</button>
        <button class="btn-small btn-miss" onclick="markClass(${index}, false)">+ Missed</button>
        <button class="btn-small btn-del" onclick="removeSubject(${index})">Delete</button>
      </div>
    `;
    listEl.appendChild(card);
  });

  const overall = totalHeld > 0 ? ((totalAttended / totalHeld) * 100).toFixed(2) : "0.00";
  overallPctEl.textContent = `${overall}%`;
  overallCountEl.textContent = `${totalAttended} / ${totalHeld}`;
}

render();