const STORAGE_KEY = "gymlog_pro_state_v1";

const FOCUS_LABELS = {
  strength: "Fuerza / Gym",
  plyo: "Potencia / Pliometría",
  cardio: "Cardio / Básquet",
  recovery: "Movilidad / Descanso"
};

const DEFAULT_DAYS = [
  { id: "d-lun", name: "Lunes", title: "Día 1", focus: "strength" },
  { id: "d-mar", name: "Martes", title: "Día 2", focus: "strength" },
  { id: "d-mie", name: "Miércoles", title: "Día 3", focus: "strength" },
  { id: "d-jue", name: "Jueves", title: "Día 4", focus: "strength" },
  { id: "d-vie", name: "Viernes", title: "Día 5", focus: "strength" },
  { id: "d-sab", name: "Sábado", title: "Día 6", focus: "strength" }
];

function buildSets(count, weight, reps) {
  const safeCount = Math.max(1, Math.min(15, Number(count) || 1));
  return Array.from({ length: safeCount }, (_, idx) => ({
    id: `s-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    weight: Number(weight) || 0,
    reps: Number(reps) || 1,
    done: false
  }));
}

function createDefaultState() {
  return {
    activePlanId: "plan-main",
    activeDayId: "d-lun",
    plans: [
      {
        id: "plan-main",
        name: "Plan Principal (L-S)",
        days: structuredClone(DEFAULT_DAYS),
        exercises: {}
      }
    ],
    sessions: []
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed.plans || !parsed.plans.length) return createDefaultState();
    return parsed;
  } catch {
    return createDefaultState();
  }
}

let state = loadState();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getActivePlan() {
  return state.plans.find((p) => p.id === state.activePlanId) || state.plans[0];
}

function getActiveDay(plan) {
  return plan.days.find((d) => d.id === state.activeDayId) || plan.days[0];
}

function normalizeText(str) {
  const clean = str.trim().replace(/\s+/g, " ");
  if (!clean) return "";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

// --- NAVEGACION INFERIOR ---
function switchView(viewName) {
  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === viewName);
  });
  document.querySelectorAll(".view").forEach((v) => {
    v.classList.toggle("active", v.id === `view-${viewName}`);
  });
  if (viewName === "history") renderHistoryView();
}

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

// --- CALCULADORA DE DISCOS (BARRA 20 KG) ---
const exWeight = document.getElementById("ex-weight");
const plateResult = document.getElementById("plate-result");

function updatePlateCalculator() {
  const total = Number(exWeight.value) || 0;
  const bar = 20;
  if (total <= bar) {
    plateResult.textContent = total === 0 ? "—" : "Solo barra o liviano";
    return;
  }
  const perSide = (total - bar) / 2;
  plateResult.textContent = `${perSide} kg por lado`;
}

exWeight.addEventListener("input", updatePlateCalculator);

// --- ELEMENTOS VISTA PLAN ---
const planSelect = document.getElementById("plan-select");
const daysBar = document.getElementById("days-bar");
const dayHeader = document.getElementById("day-header");
const dayCard = document.getElementById("day-card");
const exercisesList = document.getElementById("exercises-list");
const exerciseForm = document.getElementById("exercise-form");
const exEditId = document.getElementById("ex-edit-id");
const exName = document.getElementById("ex-name");
const exSets = document.getElementById("ex-sets");
const exReps = document.getElementById("ex-reps");
const exNote = document.getElementById("ex-note");
const streakPill = document.getElementById("streak-pill");

function renderStreak(plan) {
  const now = new Date();
  const monday = new Date(now);
  const diff = (now.getDay() + 6) % 7;
  monday.setDate(now.getDate() - diff);
  monday.setHours(0, 0, 0, 0);

  const weekSessions = state.sessions.filter((s) => new Date(s.date + "T00:00:00") >= monday);
  const uniqueDays = new Set(weekSessions.map((s) => s.date)).size;
  const targetDays = plan.days.length || 6;
  streakPill.textContent = `Semana: ${uniqueDays}/${targetDays}`;
}

function renderPlanView() {
  const plan = getActivePlan();
  state.activePlanId = plan.id;
  renderStreak(plan);

  planSelect.innerHTML = "";
  state.plans.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === plan.id) opt.selected = true;
    planSelect.appendChild(opt);
  });

  if (!plan.days.length) {
    plan.days = [{ id: "d-" + Date.now(), name: "Día 1", title: "Sin título", focus: "strength" }];
  }

  const day = getActiveDay(plan);
  state.activeDayId = day.id;
  const focus = day.focus || "strength";

  dayCard.classList.remove("focus-strength", "focus-cardio", "focus-plyo", "focus-recovery");
  dayCard.classList.add(`focus-${focus}`);

  daysBar.innerHTML = "";
  plan.days.forEach((d) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = `day-pill ${d.id === day.id ? "active" : ""}`;
    pill.textContent = d.name;
    pill.addEventListener("click", () => {
      state.activeDayId = d.id;
      saveState();
      renderPlanView();
    });
    daysBar.appendChild(pill);
  });

  dayHeader.innerHTML = `
    <strong>${day.name} · ${day.title || "Sin título"}</strong>
    <span class="focus-badge ${focus}">${FOCUS_LABELS[focus] || "Fuerza / Gym"}</span>
  `;

  const dayExercises = plan.exercises[day.id] || [];
  exercisesList.innerHTML = "";

  if (!dayExercises.length) {
    exercisesList.innerHTML = '<p class="muted">Todavía no hay ejercicios en este día. Tocá "+ Ejercicio".</p>';
    return;
  }

  dayExercises.forEach((ex) => {
    const setsArr = Array.isArray(ex.setsData) && ex.setsData.length
      ? ex.setsData
      : buildSets(ex.sets || 3, ex.weight || 0, ex.reps || 8);
    ex.setsData = setsArr;

    const doneCount = setsArr.filter((s) => s.done).length;
    const allDone = setsArr.length > 0 && doneCount === setsArr.length;

    const item = document.createElement("div");
    item.className = `ex-card ${allDone ? "completed" : ""}`;
    item.innerHTML = `
      <div class="ex-top">
        <div>
          <div class="ex-title">${ex.name}</div>
          <div class="ex-sub">${doneCount}/${setsArr.length} series hechas${ex.note ? " · " + ex.note : ""}</div>
        </div>
        <div class="ex-actions">
          <button type="button" class="btn-ghost" data-edit="${ex.id}">Editar</button>
          <button type="button" class="btn-ghost danger-text" data-del="${ex.id}">Borrar</button>
        </div>
      </div>
      <div class="sets-table"></div>
    `;

    const setsTable = item.querySelector(".sets-table");

    setsArr.forEach((s, index) => {
      const row = document.createElement("div");
      row.className = `set-row ${s.done ? "done" : ""}`;
      row.innerHTML = `
        <span class="set-num">S${index + 1}</span>
        <input type="number" class="set-input" inputmode="decimal" step="0.5" min="0" value="${s.weight}" aria-label="Peso serie ${index + 1}" />
        <input type="number" class="set-input" inputmode="numeric" min="1" value="${s.reps}" aria-label="Reps serie ${index + 1}" />
        <button type="button" class="set-check ${s.done ? "checked" : ""}" aria-label="Marcar serie ${index + 1}">${s.done ? "✓" : ""}</button>
      `;

      const [wInput, rInput] = row.querySelectorAll("input");
      const checkBtn = row.querySelector(".set-check");

      wInput.addEventListener("change", () => {
        s.weight = Math.max(0, Number(wInput.value) || 0);
        saveState();
      });

      rInput.addEventListener("change", () => {
        s.reps = Math.max(1, Number(rInput.value) || 1);
        saveState();
      });

      checkBtn.addEventListener("click", () => {
        const wasDone = s.done;
        s.done = !s.done;
        saveState();
        renderPlanView();
        if (!wasDone && s.done) {
          showRestPrompt();
        }
      });

      setsTable.appendChild(row);
    });

    item.querySelector("[data-edit]").addEventListener("click", () => {
      const firstSet = setsArr[0] || { weight: 0, reps: 8 };
      exEditId.value = ex.id;
      exName.value = ex.name;
      exSets.value = setsArr.length;
      exWeight.value = firstSet.weight;
      exReps.value = firstSet.reps;
      exNote.value = ex.note || "";
      updatePlateCalculator();
      exerciseForm.classList.remove("hidden");
      exName.focus();
    });

    item.querySelector("[data-del]").addEventListener("click", () => {
      plan.exercises[day.id] = (plan.exercises[day.id] || []).filter((e) => e.id !== ex.id);
      saveState();
      renderPlanView();
    });

    exercisesList.appendChild(item);
  });
}

// CRUD Planes
planSelect.addEventListener("change", () => {
  state.activePlanId = planSelect.value;
  const plan = getActivePlan();
  state.activeDayId = plan.days[0]?.id || "";
  saveState();
  renderPlanView();
});

document.getElementById("btn-new-plan").addEventListener("click", () => {
  const name = prompt("Nombre del nuevo plan (ej: Fuerza / Hipertrofia, Descarga):");
  if (!name || !name.trim()) return;
  const newPlan = {
    id: "plan-" + Date.now(),
    name: normalizeText(name),
    days: structuredClone(DEFAULT_DAYS),
    exercises: {}
  };
  state.plans.push(newPlan);
  state.activePlanId = newPlan.id;
  state.activeDayId = newPlan.days[0].id;
  saveState();
  renderPlanView();
});

document.getElementById("btn-rename-plan").addEventListener("click", () => {
  const plan = getActivePlan();
  const next = prompt("Nuevo nombre del plan:", plan.name);
  if (!next || !next.trim()) return;
  plan.name = normalizeText(next);
  saveState();
  renderPlanView();
});

document.getElementById("btn-del-plan").addEventListener("click", () => {
  if (state.plans.length <= 1) {
    alert("Debe existir al menos un plan.");
    return;
  }
  const plan = getActivePlan();
  if (!confirm(`¿Borrar el plan "${plan.name}"?`)) return;
  state.plans = state.plans.filter((p) => p.id !== plan.id);
  state.activePlanId = state.plans[0].id;
  state.activeDayId = state.plans[0].days[0]?.id || "";
  saveState();
  renderPlanView();
});

// CRUD Dias
document.getElementById("btn-add-day").addEventListener("click", () => {
  const name = prompt("Nombre del día (ej: Domingo, Día 7):");
  if (!name || !name.trim()) return;
  const title = prompt("Título del día (ej: Pierna Potencia, Básquet/Cardio):", "Entrenamiento") || "";
  const plan = getActivePlan();
  const newDay = {
    id: "d-" + Date.now(),
    name: normalizeText(name),
    title: normalizeText(title),
    focus: "strength"
  };
  plan.days.push(newDay);
  state.activeDayId = newDay.id;
  saveState();
  renderPlanView();
});

document.getElementById("btn-edit-day").addEventListener("click", () => {
  const plan = getActivePlan();
  const day = getActiveDay(plan);
  const nextTitle = prompt(`Título para ${day.name}:`, day.title || "");
  if (nextTitle === null) return;
  day.title = normalizeText(nextTitle);

  const focusChoice = prompt(
    "Color/enfoque del día:\n1 = Fuerza / Gym (ámbar)\n2 = Potencia / Pliometría (violeta)\n3 = Cardio / Básquet (cian)\n4 = Movilidad / Descanso (verde)",
    day.focus === "plyo" ? "2" : day.focus === "cardio" ? "3" : day.focus === "recovery" ? "4" : "1"
  );
  if (focusChoice === "2") day.focus = "plyo";
  else if (focusChoice === "3") day.focus = "cardio";
  else if (focusChoice === "4") day.focus = "recovery";
  else if (focusChoice === "1") day.focus = "strength";

  saveState();
  renderPlanView();
});

document.getElementById("btn-del-day").addEventListener("click", () => {
  const plan = getActivePlan();
  if (plan.days.length <= 1) {
    alert("El plan debe tener al menos un día.");
    return;
  }
  const day = getActiveDay(plan);
  if (!confirm(`¿Quitar "${day.name}" del plan?`)) return;
  plan.days = plan.days.filter((d) => d.id !== day.id);
  delete plan.exercises[day.id];
  state.activeDayId = plan.days[0].id;
  saveState();
  renderPlanView();
});

// CRUD Ejercicios
document.getElementById("btn-toggle-ex-form").addEventListener("click", () => {
  exEditId.value = "";
  exerciseForm.reset();
  exSets.value = 4;
  exReps.value = 8;
  updatePlateCalculator();
  exerciseForm.classList.remove("hidden");
  exName.focus();
});

document.getElementById("btn-cancel-ex").addEventListener("click", () => {
  exerciseForm.classList.add("hidden");
  exerciseForm.reset();
});

document.querySelectorAll("[data-adjust]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.adjust);
    const step = Number(btn.dataset.step);
    const current = Number(input.value) || 0;
    const updated = Math.max(0, current + step);
    input.value = btn.dataset.adjust === "ex-weight" ? Number(updated.toFixed(1)) : Math.round(updated);
    if (btn.dataset.adjust === "ex-weight") updatePlateCalculator();
  });
});

exerciseForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = normalizeText(exName.value);
  const setsCount = Math.max(1, Math.min(15, Number(exSets.value) || 1));
  const baseWeight = Math.max(0, Number(exWeight.value) || 0);
  const baseReps = Math.max(1, Number(exReps.value) || 1);
  const note = exNote.value.trim();

  if (!name) return;

  const plan = getActivePlan();
  const day = getActiveDay(plan);
  if (!plan.exercises[day.id]) plan.exercises[day.id] = [];

  if (exEditId.value) {
    const target = plan.exercises[day.id].find((item) => item.id === exEditId.value);
    if (target) {
      const oldSets = target.setsData || [];
      const nextSets = Array.from({ length: setsCount }, (_, idx) => {
        if (oldSets[idx]) {
          return { ...oldSets[idx] };
        }
        return {
          id: `s-${Date.now()}-${idx}`,
          weight: baseWeight,
          reps: baseReps,
          done: false
        };
      });
      target.name = name;
      target.note = note;
      target.setsData = nextSets;
    }
  } else {
    plan.exercises[day.id].push({
      id: "ex-" + Date.now(),
      name,
      note,
      setsData: buildSets(setsCount, baseWeight, baseReps)
    });
  }

  saveState();
  exerciseForm.classList.add("hidden");
  exerciseForm.reset();
  renderPlanView();
});

// Guardar sesion en historial mensual
document.getElementById("btn-save-session").addEventListener("click", () => {
  const plan = getActivePlan();
  const day = getActiveDay(plan);
  const list = plan.exercises[day.id] || [];
  if (!list.length) {
    alert("Agregá al menos un ejercicio en este día antes de registrar la sesión.");
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const snapshot = list.map((ex) => {
    const setsArr = ex.setsData || [];
    const maxWeight = setsArr.length ? Math.max(...setsArr.map((s) => Number(s.weight) || 0)) : 0;
    const avgReps = setsArr.length
      ? Math.round(setsArr.reduce((acc, s) => acc + (Number(s.reps) || 0), 0) / setsArr.length)
      : 0;
    const volume = setsArr.reduce(
      (acc, s) => acc + (Number(s.weight) || 0) * (Number(s.reps) || 0),
      0
    );
    return {
      name: ex.name,
      setsCount: setsArr.length,
      maxWeight,
      avgReps,
      volume,
      setsData: structuredClone(setsArr)
    };
  });

  state.sessions.unshift({
    id: "ses-" + Date.now(),
    date: today,
    planName: plan.name,
    dayName: day.name,
    dayTitle: day.title || "",
    exercises: snapshot
  });

  saveState();
  renderStreak(plan);
  alert(`Sesión de ${day.name} (${today}) registrada en el historial.`);
});

// --- CRONOMETRO + PREGUNTA DE DESCANSO ---
let timerMode = "countdown";
let remainingSec = 90;
let elapsedSec = 0;
let timerInterval = null;

const timerDisplay = document.getElementById("timer-display");
const timerStatus = document.getElementById("timer-status");
const presetsBox = document.getElementById("presets-box");
const modeCountdownBtn = document.getElementById("mode-countdown");
const modeStopwatchBtn = document.getElementById("mode-stopwatch");
const restPrompt = document.getElementById("rest-prompt");

function formatTime(totalSec) {
  const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function updateTimerUI() {
  timerDisplay.textContent = formatTime(timerMode === "countdown" ? remainingSec : elapsedSec);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

function startCountdownWithSeconds(sec) {
  stopTimer();
  timerMode = "countdown";
  modeCountdownBtn.classList.add("active");
  modeStopwatchBtn.classList.remove("active");
  presetsBox.classList.remove("hidden");
  remainingSec = sec;
  updateTimerUI();
  timerStatus.textContent = `Descanso corriendo (${sec}s)...`;
  timerInterval = setInterval(() => {
    if (remainingSec > 0) {
      remainingSec -= 1;
      updateTimerUI();
    } else {
      stopTimer();
      timerStatus.textContent = "¡Descanso terminado!";
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
  }, 1000);
}

function showRestPrompt() {
  restPrompt.classList.remove("hidden");
}

function hideRestPrompt() {
  restPrompt.classList.add("hidden");
}

document.getElementById("btn-rest-yes-90").addEventListener("click", () => {
  hideRestPrompt();
  switchView("timer");
  startCountdownWithSeconds(90);
});

document.getElementById("btn-rest-yes-60").addEventListener("click", () => {
  hideRestPrompt();
  switchView("timer");
  startCountdownWithSeconds(60);
});

document.getElementById("btn-rest-no").addEventListener("click", hideRestPrompt);

modeCountdownBtn.addEventListener("click", () => {
  stopTimer();
  timerMode = "countdown";
  modeCountdownBtn.classList.add("active");
  modeStopwatchBtn.classList.remove("active");
  presetsBox.classList.remove("hidden");
  timerStatus.textContent = "Temporizador de descanso";
  updateTimerUI();
});

modeStopwatchBtn.addEventListener("click", () => {
  stopTimer();
  timerMode = "stopwatch";
  modeStopwatchBtn.classList.add("active");
  modeCountdownBtn.classList.remove("active");
  presetsBox.classList.add("hidden");
  timerStatus.textContent = "Cronómetro libre";
  updateTimerUI();
});

document.querySelectorAll("[data-sec]").forEach((btn) => {
  btn.addEventListener("click", () => {
    stopTimer();
    remainingSec = Number(btn.dataset.sec);
    timerStatus.textContent = `Descanso listo: ${remainingSec}s`;
    updateTimerUI();
  });
});

document.getElementById("btn-timer-start").addEventListener("click", () => {
  if (timerInterval) {
    stopTimer();
    timerStatus.textContent = "Pausado";
    return;
  }
  if (timerMode === "countdown") {
    startCountdownWithSeconds(remainingSec > 0 ? remainingSec : 90);
  } else {
    timerStatus.textContent = "Cronómetro corriendo...";
    timerInterval = setInterval(() => {
      elapsedSec += 1;
      updateTimerUI();
    }, 1000);
  }
});

document.getElementById("btn-timer-reset").addEventListener("click", () => {
  stopTimer();
  if (timerMode === "countdown") remainingSec = 90;
  else elapsedSec = 0;
  timerStatus.textContent = "Reiniciado";
  updateTimerUI();
});

// --- HISTORIAL MENSUAL, PROGRESO Y RESPALDO ---
const monthFilter = document.getElementById("month-filter");
const monthSummary = document.getElementById("month-summary");
const progressExSelect = document.getElementById("progress-ex-select");
const progressDetail = document.getElementById("progress-detail");
const sessionsList = document.getElementById("sessions-list");

monthFilter.value = new Date().toISOString().slice(0, 7);

function sessionVolume(ses) {
  return ses.exercises.reduce((sum, ex) => {
    if (typeof ex.volume === "number") return sum + ex.volume;
    const setsArr = ex.setsData || [];
    return sum + setsArr.reduce((acc, s) => acc + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);
  }, 0);
}

function renderHistoryView() {
  const selectedMonth = monthFilter.value;
  const monthSessions = selectedMonth
    ? state.sessions.filter((s) => s.date.startsWith(selectedMonth))
    : state.sessions;

  const totalExercises = monthSessions.reduce((acc, s) => acc + s.exercises.length, 0);
  const totalVolume = monthSessions.reduce((acc, s) => acc + sessionVolume(s), 0);

  monthSummary.innerHTML = `
    <div class="stat-box"><div class="stat-num">${monthSessions.length}</div><div class="stat-lbl">Sesiones</div></div>
    <div class="stat-box"><div class="stat-num">${totalExercises}</div><div class="stat-lbl">Ejercicios</div></div>
    <div class="stat-box"><div class="stat-num">${Math.round(totalVolume)}</div><div class="stat-lbl">Volumen (kg)</div></div>
  `;

  const exNames = new Set();
  state.sessions.forEach((s) => s.exercises.forEach((ex) => exNames.add(ex.name)));
  state.plans.forEach((p) =>
    Object.values(p.exercises || {}).forEach((arr) => arr.forEach((ex) => exNames.add(ex.name)))
  );

  const currentEx = progressExSelect.value;
  progressExSelect.innerHTML = '<option value="">Elegí un ejercicio</option>';
  [...exNames]
    .sort((a, b) => a.localeCompare(b, "es"))
    .forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      if (name === currentEx) opt.selected = true;
      progressExSelect.appendChild(opt);
    });

  renderExerciseProgress();

  sessionsList.innerHTML = "";
  if (!monthSessions.length) {
    sessionsList.innerHTML = '<p class="muted">No hay sesiones registradas en este mes.</p>';
    return;
  }

  monthSessions.forEach((ses) => {
    const card = document.createElement("div");
    card.className = "history-item";
    const summaryText = ses.exercises
      .map((e) => `${e.name} (${e.maxWeight ?? e.weight ?? 0} kg máx)`)
      .join(" · ");

    card.innerHTML = `
      <div>
        <div class="ex-title">${ses.date} · ${ses.dayName}${ses.dayTitle ? " (" + ses.dayTitle + ")" : ""}</div>
        <div class="ex-sub">${summaryText}</div>
      </div>
      <button type="button" class="btn-ghost danger-text" data-del-ses="${ses.id}">Borrar</button>
    `;
    card.querySelector("[data-del-ses]").addEventListener("click", () => {
      state.sessions = state.sessions.filter((item) => item.id !== ses.id);
      saveState();
      renderHistoryView();
      renderStreak(getActivePlan());
    });
    sessionsList.appendChild(card);
  });
}

function renderExerciseProgress() {
  const targetName = progressExSelect.value;
  progressDetail.innerHTML = "";
  if (!targetName) return;

  const history = [];
  state.sessions.forEach((s) => {
    s.exercises.forEach((ex) => {
      if (ex.name === targetName) {
        const setsArr = ex.setsData || [];
        const maxW = setsArr.length
          ? Math.max(...setsArr.map((st) => Number(st.weight) || 0))
          : Number(ex.maxWeight ?? ex.weight) || 0;
        const detailSets = setsArr.length
          ? setsArr.map((st, i) => `S${i + 1}: ${st.weight}kg×${st.reps}`).join(" · ")
          : `${ex.setsCount || ex.sets || 1} series`;
        history.push({ date: s.date, maxW, detailSets });
      }
    });
  });

  if (!history.length) {
    progressDetail.innerHTML = '<p class="muted">Sin registros históricos para este ejercicio.</p>';
    return;
  }

  const bestWeight = Math.max(...history.map((h) => h.maxW));
  progressDetail.innerHTML = `<p class="muted">Marca máxima registrada: <strong style="color:var(--amber)">${bestWeight} kg</strong></p>`;

  history.slice(0, 10).forEach((h) => {
    const row = document.createElement("div");
    row.className = "history-item";
    row.innerHTML = `
      <div>
        <div class="ex-title">${h.date} · Máx ${h.maxW} kg</div>
        <div class="ex-sub">${h.detailSets}</div>
      </div>
    `;
    progressDetail.appendChild(row);
  });
}

monthFilter.addEventListener("change", renderHistoryView);
progressExSelect.addEventListener("change", renderExerciseProgress);

// Exportar / Importar JSON
document.getElementById("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `gymlog-pro-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("file-import").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    if (!imported || !Array.isArray(imported.plans)) throw new Error("Formato inválido");
    state = imported;
    saveState();
    renderPlanView();
    renderHistoryView();
    alert("Respaldo importado correctamente.");
  } catch {
    alert("No se pudo importar el archivo. Verificá que sea un JSON válido.");
  } finally {
    e.target.value = "";
  }
});

renderPlanView();
updateTimerUI();
updatePlateCalculator();
