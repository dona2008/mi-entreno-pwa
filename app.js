const STORAGE_KEY = "gymlog_state_v1";

const DEFAULT_DAYS = [
  { id: "d-lun", name: "Lunes", title: "Día 1" },
  { id: "d-mar", name: "Martes", title: "Día 2" },
  { id: "d-mie", name: "Miércoles", title: "Día 3" },
  { id: "d-jue", name: "Jueves", title: "Día 4" },
  { id: "d-vie", name: "Viernes", title: "Día 5" },
  { id: "d-sab", name: "Sábado", title: "Día 6" }
];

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

// --- NAVEGACION ENTRE VISTAS ---
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`view-${btn.dataset.view}`).classList.add("active");
    if (btn.dataset.view === "history") renderHistoryView();
  });
});

// --- ELEMENTOS VISTA PLAN ---
const planSelect = document.getElementById("plan-select");
const daysBar = document.getElementById("days-bar");
const dayHeader = document.getElementById("day-header");
const exercisesList = document.getElementById("exercises-list");
const exerciseForm = document.getElementById("exercise-form");
const exEditId = document.getElementById("ex-edit-id");
const exName = document.getElementById("ex-name");
const exSets = document.getElementById("ex-sets");
const exWeight = document.getElementById("ex-weight");
const exReps = document.getElementById("ex-reps");
const exNote = document.getElementById("ex-note");

function renderPlanView() {
  const plan = getActivePlan();
  state.activePlanId = plan.id;

  planSelect.innerHTML = "";
  state.plans.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === plan.id) opt.selected = true;
    planSelect.appendChild(opt);
  });

  if (!plan.days.length) {
    plan.days = [{ id: "d-" + Date.now(), name: "Día 1", title: "Sin título" }];
  }

  const day = getActiveDay(plan);
  state.activeDayId = day.id;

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

  dayHeader.innerHTML = `<strong>${day.name}</strong> · ${day.title || "Sin título"}`;

  const dayExercises = plan.exercises[day.id] || [];
  exercisesList.innerHTML = "";

  if (!dayExercises.length) {
    exercisesList.innerHTML = '<p class="muted">Todavía no cargaste ejercicios para este día.</p>';
    return;
  }

  dayExercises.forEach((ex) => {
    const item = document.createElement("div");
    item.className = "ex-card";
    item.innerHTML = `
      <div>
        <div class="ex-title">${ex.name}</div>
        <div class="ex-metrics">${ex.sets} series · ${ex.weight} kg · ${ex.reps} reps${ex.note ? " · " + ex.note : ""}</div>
      </div>
      <div class="ex-actions">
        <button type="button" class="btn-ghost" data-edit="${ex.id}">Editar</button>
        <button type="button" class="btn-ghost danger-text" data-del="${ex.id}">Borrar</button>
      </div>
    `;

    item.querySelector("[data-edit]").addEventListener("click", () => {
      exEditId.value = ex.id;
      exName.value = ex.name;
      exSets.value = ex.sets;
      exWeight.value = ex.weight;
      exReps.value = ex.reps;
      exNote.value = ex.note || "";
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
  const name = prompt("Nombre del nuevo plan (ej: Descarga, Torso/Pierna):");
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
  const next = prompt("Nuevo nombre para el plan:", plan.name);
  if (!next || !next.trim()) return;
  plan.name = normalizeText(next);
  saveState();
  renderPlanView();
});

document.getElementById("btn-del-plan").addEventListener("click", () => {
  if (state.plans.length <= 1) {
    alert("Necesitás tener al menos un plan.");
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
  const title = prompt("Título o enfoque del día (ej: Cardio / Movilidad):", "Entrenamiento") || "";
  const plan = getActivePlan();
  const newDay = {
    id: "d-" + Date.now(),
    name: normalizeText(name),
    title: normalizeText(title)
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
  if (!confirm(`¿Quitar "${day.name}" de este plan?`)) return;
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
  });
});

exerciseForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = normalizeText(exName.value);
  const sets = Math.max(1, Number(exSets.value) || 1);
  const weight = Math.max(0, Number(exWeight.value) || 0);
  const reps = Math.max(1, Number(exReps.value) || 1);
  const note = exNote.value.trim();

  if (!name) return;

  const plan = getActivePlan();
  const day = getActiveDay(plan);
  if (!plan.exercises[day.id]) plan.exercises[day.id] = [];

  if (exEditId.value) {
    const target = plan.exercises[day.id].find((item) => item.id === exEditId.value);
    if (target) {
      Object.assign(target, { name, sets, weight, reps, note });
    }
  } else {
    plan.exercises[day.id].push({
      id: "ex-" + Date.now(),
      name,
      sets,
      weight,
      reps,
      note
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
  state.sessions.unshift({
    id: "ses-" + Date.now(),
    date: today,
    planName: plan.name,
    dayName: day.name,
    dayTitle: day.title || "",
    exercises: structuredClone(list)
  });

  saveState();
  alert(`Sesión de ${day.name} (${today}) guardada en el historial.`);
});

// --- CRONOMETRO / DESCANSO ---
let timerMode = "countdown";
let remainingSec = 90;
let elapsedSec = 0;
let timerInterval = null;

const timerDisplay = document.getElementById("timer-display");
const timerStatus = document.getElementById("timer-status");
const presetsBox = document.getElementById("presets-box");
const modeCountdownBtn = document.getElementById("mode-countdown");
const modeStopwatchBtn = document.getElementById("mode-stopwatch");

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
    timerStatus.textContent = `Descanso configurado: ${remainingSec}s`;
    updateTimerUI();
  });
});

document.getElementById("btn-timer-start").addEventListener("click", () => {
  if (timerInterval) {
    stopTimer();
    timerStatus.textContent = "Pausado";
    return;
  }
  timerStatus.textContent = "Corriendo...";
  timerInterval = setInterval(() => {
    if (timerMode === "countdown") {
      if (remainingSec > 0) {
        remainingSec -= 1;
        updateTimerUI();
      } else {
        stopTimer();
        timerStatus.textContent = "¡Tiempo cumplido!";
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      }
    } else {
      elapsedSec += 1;
      updateTimerUI();
    }
  }, 1000);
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

function renderHistoryView() {
  const selectedMonth = monthFilter.value;
  const monthSessions = selectedMonth
    ? state.sessions.filter((s) => s.date.startsWith(selectedMonth))
    : state.sessions;

  const totalExercises = monthSessions.reduce((acc, s) => acc + s.exercises.length, 0);
  const totalVolume = monthSessions.reduce(
    (acc, s) =>
      acc +
      s.exercises.reduce((sum, ex) => sum + ex.sets * ex.weight * ex.reps, 0),
    0
  );

  monthSummary.innerHTML = `
    <div class="stat-box"><div class="stat-num">${monthSessions.length}</div><div class="stat-lbl">Sesiones</div></div>
    <div class="stat-box"><div class="stat-num">${totalExercises}</div><div class="stat-lbl">Ejercicios</div></div>
    <div class="stat-box"><div class="stat-num">${Math.round(totalVolume)}</div><div class="stat-lbl">Vol. (kg)</div></div>
  `;

  // Recolectar nombres de ejercicios registrados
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
    card.className = "ex-card";
    card.innerHTML = `
      <div>
        <div class="ex-title">${ses.date} · ${ses.dayName}${ses.dayTitle ? " (" + ses.dayTitle + ")" : ""}</div>
        <div class="ex-metrics">${ses.exercises.map((e) => `${e.name} ${e.weight}kg×${e.reps}`).join(" · ")}</div>
      </div>
      <button type="button" class="btn-ghost danger-text" data-del-ses="${ses.id}">Borrar</button>
    `;
    card.querySelector("[data-del-ses]").addEventListener("click", () => {
      state.sessions = state.sessions.filter((item) => item.id !== ses.id);
      saveState();
      renderHistoryView();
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
        history.push({ date: s.date, weight: ex.weight, reps: ex.reps, sets: ex.sets });
      }
    });
  });

  if (!history.length) {
    progressDetail.innerHTML = '<p class="muted">Sin registros históricos para este ejercicio.</p>';
    return;
  }

  const maxWeight = Math.max(...history.map((h) => h.weight));
  progressDetail.innerHTML = `<p class="muted">Mejor peso registrado: <strong>${maxWeight} kg</strong></p>`;

  history.slice(0, 10).forEach((h) => {
    const row = document.createElement("div");
    row.className = "ex-card";
    row.innerHTML = `
      <div class="ex-title">${h.date}</div>
      <div class="ex-metrics">${h.sets} series · ${h.weight} kg · ${h.reps} reps</div>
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
  a.download = `gymlog-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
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
