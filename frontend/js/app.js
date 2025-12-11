const DAYS = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes"];
const STATUS_OPTIONS = {
    P: "Presente",
    A: "Ausente",
    L: "Licencia"
};
const MAX_TECHNICIANS = 9;
const API_BASE_URL = 'http://127.0.0.1:5000/api'; // URL de tu servidor Flask

function buildDefaultPabellones() {
    return DAYS.reduce((acc, day) => {
        acc[day] = "P1";
        return acc;
    }, {});
}

function buildDefaultLocks() {
    return DAYS.reduce((acc, day) => {
        acc[day] = "";
        return acc;
    }, {});
}

const state = {
    technicians: [],
    pabellonesByDay: buildDefaultPabellones(),
    locksByDay: buildDefaultLocks(),
    lastSchedule: null,
    lastRelaxed: false
};

let techIdCounter = 0;

const techListEl = document.getElementById("tech-list");
const techCountEl = document.getElementById("tech-count");
const newTechInput = document.getElementById("new-tech-name");
const addTechBtn = document.getElementById("add-tech");
const pabellonesFormEl = document.getElementById("pabellones-form");
const generateBtn = document.getElementById("generate");
const resetBtn = document.getElementById("reset");
const messagesEl = document.getElementById("messages");
const resultCard = document.getElementById("result-card");
const resultNoteEl = document.getElementById("result-note");
const scheduleEl = document.getElementById("schedule");
const copyTextBtn = document.getElementById("copy-text");
const downloadCsvBtn = document.getElementById("download-csv");

function updateExportAvailability() {
    const hasSchedule = Boolean(state.lastSchedule);
    copyTextBtn.disabled = !hasSchedule;
    downloadCsvBtn.disabled = !hasSchedule;
}

function clearScheduleDisplay() {
    scheduleEl.innerHTML = "";
    resultNoteEl.textContent = "";
    resultCard.hidden = true;
    state.lastSchedule = null;
    state.lastRelaxed = false;
    updateExportAvailability();
}

function showMessage(message, options = {}) {
    const preserve = Boolean(options.preserve);
    messagesEl.textContent = message;
    if (message) {
        messagesEl.dataset.tone = "error";
        if (!preserve) {
            clearScheduleDisplay();
        }
    } else {
        delete messagesEl.dataset.tone;
    }
}

function showInfo(message) {
    messagesEl.textContent = message;
    if (message) {
        messagesEl.dataset.tone = "info";
        const stamp = Date.now();
        showInfo.lastStamp = stamp;
        setTimeout(() => {
            if (showInfo.lastStamp === stamp) {
                messagesEl.textContent = "";
                delete messagesEl.dataset.tone;
            }
        }, 3500);
    } else {
        delete messagesEl.dataset.tone;
    }
}

function createTechnician(name) {
    return {
        id: ++techIdCounter,
        name,
        statuses: DAYS.reduce((acc, day) => {
            acc[day] = "P";
            return acc;
        }, {})
    };
}

function renderTechList() {
    techListEl.innerHTML = "";
    if (state.technicians.length === 0) {
        const row = document.createElement("tr");
        row.className = "empty";
        const cell = document.createElement("td");
        cell.colSpan = 7;
        cell.textContent = "Agrega hasta nueve tecnicos para comenzar.";
        row.appendChild(cell);
        techListEl.appendChild(row);
        updateTechCount();
        return;
    }

    const fragment = document.createDocumentFragment();

    state.technicians.forEach((tech) => {
        const row = document.createElement("tr");
        row.dataset.id = tech.id;

        const nameCell = document.createElement("td");
        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.className = "tech-name-input";
        nameInput.value = tech.name;
        nameInput.maxLength = 40;
        nameInput.addEventListener("change", () => handleNameChange(tech.id, nameInput));
        nameCell.appendChild(nameInput);
        row.appendChild(nameCell);

        DAYS.forEach((day) => {
            const statusCell = document.createElement("td");
            const select = document.createElement("select");
            select.className = "status-select";
            for (const [value, label] of Object.entries(STATUS_OPTIONS)) {
                const option = document.createElement("option");
                option.value = value;
                option.textContent = label;
                if (value === tech.statuses[day]) {
                    option.selected = true;
                }
                select.appendChild(option);
            }
            select.addEventListener("change", () => handleStatusChange(tech.id, day, select.value));
            statusCell.appendChild(select);
            row.appendChild(statusCell);
        });

        const actionsCell = document.createElement("td");
        const removeBtn = document.createElement("button");
        removeBtn.className = "danger";
        removeBtn.textContent = "Eliminar";
        removeBtn.addEventListener("click", () => removeTechnician(tech.id));
        actionsCell.appendChild(removeBtn);
        row.appendChild(actionsCell);

        fragment.appendChild(row);
    });

    techListEl.appendChild(fragment);
    updateTechCount();
}

function updateTechCount() {
    techCountEl.textContent = `${state.technicians.length}/${MAX_TECHNICIANS}`;
}

function addTechnician() {
    const rawName = newTechInput.value.trim();
    if (!rawName) {
        showMessage("Escribe un nombre de tecnico.");
        return;
    }
    if (state.technicians.length >= MAX_TECHNICIANS) {
        showMessage(`El maximo permitido es ${MAX_TECHNICIANS} tecnicos.`);
        return;
    }
    const exists = state.technicians.some((tech) => tech.name.toLowerCase() === rawName.toLowerCase());
    if (exists) {
        showMessage("Ese tecnico ya esta en la lista.");
        return;
    }
    state.technicians.push(createTechnician(rawName));
    newTechInput.value = "";
    messagesEl.textContent = "";
    delete messagesEl.dataset.tone;
    renderTechList();
}

function removeTechnician(id) {
    state.technicians = state.technicians.filter((tech) => tech.id !== id);
    messagesEl.textContent = "";
    delete messagesEl.dataset.tone;
    renderTechList();
}

function handleNameChange(id, inputEl) {
    const newName = inputEl.value.trim();
    const technician = state.technicians.find((tech) => tech.id === id);
    if (!technician) {
        return;
    }
    if (!newName) {
        inputEl.value = technician.name;
        showMessage("El nombre no puede quedar vacio.");
        return;
    }
    const duplicate = state.technicians.some(
        (tech) => tech.id !== id && tech.name.toLowerCase() === newName.toLowerCase()
    );
    if (duplicate) {
        inputEl.value = technician.name;
        showMessage("Ya existe otro tecnico con ese nombre.");
        return;
    }
    technician.name = newName;
    messagesEl.textContent = "";
    delete messagesEl.dataset.tone;
}

function handleStatusChange(id, day, value) {
    const technician = state.technicians.find((tech) => tech.id === id);
    if (!technician) {
        return;
    }
    technician.statuses[day] = value;
}

function renderPabellonInputs() {
    pabellonesFormEl.innerHTML = "";
    const fragment = document.createDocumentFragment();

    DAYS.forEach((day, index) => {
        const card = document.createElement("div");
        card.className = "pab-card";

        const header = document.createElement("header");
        const title = document.createElement("span");
        title.textContent = day;
        const helper = document.createElement("span");
        helper.className = "helper";
        helper.textContent = "Separar por comas";
        header.append(title, helper);
        card.appendChild(header);

        const pabLabel = document.createElement("label");
        pabLabel.className = "field-label";
        pabLabel.htmlFor = `pabellones-${index}`;
        pabLabel.textContent = "Pabellones disponibles";
        card.appendChild(pabLabel);

        const pabTextarea = document.createElement("textarea");
        pabTextarea.id = `pabellones-${index}`;
        pabTextarea.value = state.pabellonesByDay[day];
        pabTextarea.addEventListener("change", () => {
            state.pabellonesByDay[day] = pabTextarea.value;
        });
        card.appendChild(pabTextarea);

        const lockLabel = document.createElement("label");
        lockLabel.className = "field-label";
        lockLabel.htmlFor = `locks-${index}`;
        lockLabel.textContent = "Bloqueos manuales (opcional)";
        card.appendChild(lockLabel);

        const lockHelper = document.createElement("span");
        lockHelper.className = "field-helper";
        lockHelper.textContent = "Formato: Pabellon:Tecnico1,Tecnico2; ...";
        card.appendChild(lockHelper);

        const lockTextarea = document.createElement("textarea");
        lockTextarea.id = `locks-${index}`;
        lockTextarea.className = "manual-textarea";
        lockTextarea.placeholder = "Ej: P1:T1,T2; P2:T3";
        lockTextarea.value = state.locksByDay[day];
        lockTextarea.addEventListener("change", () => {
            state.locksByDay[day] = lockTextarea.value;
        });
        card.appendChild(lockTextarea);

        fragment.appendChild(card);
    });

    pabellonesFormEl.appendChild(fragment);
}

function parseList(rawText) {
    return rawText
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}

function parseLocks(rawText) {
    const normalized = rawText.replace(/\r/g, "");
    const tokens = normalized.split(/[\n;]+/).map((item) => item.trim()).filter(Boolean);
    const locks = {};
    for (const token of tokens) {
        const parts = token.split(":");
        if (parts.length !== 2) {
            return { ok: false, error: `Bloqueo invalido: "${token}". Usa el formato Pabellon: Tecnico1, Tecnico2.` };
        }
        const pab = parts[0].trim();
        const techs = parts[1]
            .split(",")
            .map((t) => t.trim())
            .filter((t) => t.length > 0);
        if (!pab || techs.length === 0) {
            return { ok: false, error: `Bloqueo invalido: "${token}".` };
        }
        if (locks[pab]) {
            return { ok: false, error: `El pabellon ${pab} tiene mas de un bloqueo.` };
        }
        const uniqueTechs = Array.from(new Set(techs));
        if (uniqueTechs.length !== techs.length) {
            return { ok: false, error: `No repitas tecnicos en el bloqueo de ${pab}.` };
        }
        locks[pab] = uniqueTechs;
    }
    return { ok: true, value: locks };
}

/**
 * Recolecta y valida los inputs del frontend antes de enviarlos al backend.
 * Nota: Las validaciones complejas de cupos se delegan al backend.
 */
function collectInputs() {
    if (state.technicians.length === 0) {
        showMessage("Agrega al menos un tecnico.");
        return null;
    }
    if (state.technicians.some((tech) => !tech.name.trim())) {
        showMessage("Asegurate de que todos los tecnicos tengan nombre.");
        return null;
    }

    const technicianNames = state.technicians.map((tech) => tech.name);
    const statusesByDay = DAYS.map((day) => {
        const record = {};
        state.technicians.forEach((tech) => {
            record[tech.name] = tech.statuses[day];
        });
        return record;
    });

    const pabellonesByDay = [];
    const locksByDay = [];

    for (let dayIndex = 0; dayIndex < DAYS.length; dayIndex += 1) {
        const day = DAYS[dayIndex];
        const rawPabellones = state.pabellonesByDay[day];
        const pabellones = parseList(rawPabellones);

        if (pabellones.length === 0) {
            showMessage(`Debes ingresar al menos un pabellon para ${day}.`);
            return null;
        }
        const uniquePabellones = Array.from(new Set(pabellones));
        if (uniquePabellones.length !== pabellones.length) {
            showMessage(`Hay pabellones repetidos en ${day}.`);
            return null;
        }
        if (!pabellones.includes("P1")) {
            showMessage(`P1 debe estar presente en ${day}.`);
            return null;
        }

        const parseResult = parseLocks(state.locksByDay[day]);
        if (!parseResult.ok) {
            showMessage(parseResult.error);
            return null;
        }
        const dayLocks = parseResult.value || {};

        // Validaciones ligeras de bloqueos
        const present = new Set(
            technicianNames.filter((name) => statusesByDay[dayIndex][name] === "P")
        );
        const usedTechnicians = new Set();
        
        for (const [pab, team] of Object.entries(dayLocks)) {
            if (!pabellones.includes(pab)) {
                 showMessage(`El pabellon ${pab} bloqueado no está disponible en ${day}.`);
                 return null;
            }
            for (const tech of team) {
                if (!technicianNames.includes(tech)) {
                    showMessage(`El tecnico ${tech} bloqueado no existe en la lista.`);
                    return null;
                }
                if (!present.has(tech)) {
                    showMessage(`El tecnico ${tech} bloqueado no está presente el ${day}.`);
                    return null;
                }
                if (usedTechnicians.has(tech)) {
                    showMessage(`El tecnico ${tech} está fijado en más de un pabellón el ${day}.`);
                    return null;
                }
                usedTechnicians.add(tech);
            }
        }

        pabellonesByDay.push(pabellones);
        locksByDay.push(dayLocks);
    }

    // Retorna la estructura de datos que el backend necesita
    return { 
        technicianNames, 
        statusesByDay, 
        pabellonesByDay, 
        locksByDay 
    };
}

/**
 * Función central: Envía los datos al servidor Flask para generar el horario.
 */
async function handleGenerate() {
    showMessage("");
    generateBtn.disabled = true;

    const data = collectInputs();
    if (!data) {
        generateBtn.disabled = false;
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/generar`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data),
        });

        const result = await response.json();

        if (!response.ok) {
            // El backend retorna un error de validación o no puede encontrar solución
            showMessage(result.message || "Error desconocido al generar la planificación.");
            return;
        }

        // El backend retorna la estructura del horario final
        const schedule = result.schedule; 
        const relaxed = result.relaxed || false;
        const hasManualAdjustments = data.locksByDay.some((dayLocks) => Object.keys(dayLocks).length > 0);

        state.lastSchedule = schedule;
        state.lastRelaxed = relaxed;
        updateExportAvailability();
        renderSchedule(schedule, relaxed, hasManualAdjustments);
        showInfo("Planificación generada y registrada en el historial.");

    } catch (error) {
        console.error('Error de comunicación con el servidor:', error);
        showMessage(`Error de conexión o servidor no disponible: ${error.message}`);
    } finally {
        generateBtn.disabled = false;
    }
}

// *** Funciones que ya no necesitan lógica compleja (solo rendering/export) ***

// NOTA: Se mantiene la estructura de renderSchedule y las funciones de exportación 
//       ya que trabajan con el formato JSON que el backend debe devolver.

function createMetaTag(label, items) {
    const span = document.createElement("span");
    span.textContent = `${label}: ${items.join(", ")}`;
    return span;
}

function renderSchedule(schedule, relaxed, hasManualAdjustments) {
    scheduleEl.innerHTML = "";
    schedule.forEach((dayInfo) => {
        const dayCard = document.createElement("div");
        dayCard.className = "day-card";

        const title = document.createElement("h3");
        title.textContent = dayInfo.day;
        dayCard.appendChild(title);

        const assignmentList = document.createElement("div");
        assignmentList.className = "assignment-list";
        for (const [pab, techs] of Object.entries(dayInfo.assignments)) {
            const row = document.createElement("div");
            row.innerHTML = `<span class="label">${pab}:</span> ${techs.join(", ")}`;
            assignmentList.appendChild(row);
        }
        dayCard.appendChild(assignmentList);

        const meta = document.createElement("div");
        meta.className = "meta";
        if (dayInfo.resting.length > 0) {
            meta.appendChild(createMetaTag("Descanso", dayInfo.resting));
        }
        if (dayInfo.license.length > 0) {
            meta.appendChild(createMetaTag("Licencia", dayInfo.license));
        }
        if (dayInfo.absent.length > 0) {
            meta.appendChild(createMetaTag("Ausentes", dayInfo.absent));
        }
        if (meta.childNodes.length > 0) {
            dayCard.appendChild(meta);
        }

        scheduleEl.appendChild(dayCard);
    });

    let note = relaxed
        ? "Se permitió la repetición de duplas o asignación consecutiva a un pabellón cuando el algoritmo no encontró otra alternativa."
        : "Se evitó repetir técnicos o la misma dupla en días consecutivos, aplicando rotación histórica (Round-Robin).";
    if (hasManualAdjustments) {
        note += " Se respetaron los bloqueos manuales definidos.";
    }
    resultNoteEl.textContent = note;
    resultCard.hidden = false;
}

function resetApp() {
    state.technicians = [];
    state.pabellonesByDay = buildDefaultPabellones();
    state.locksByDay = buildDefaultLocks();
    techIdCounter = 0;
    renderTechList();
    renderPabellonInputs();
    clearScheduleDisplay();
    messagesEl.textContent = "";
    delete messagesEl.dataset.tone;
    newTechInput.value = "";
    newTechInput.focus();
}

function buildCsv(schedule) {
    const rows = [["Dia", "Bloque", "Tecnicos"]];
    schedule.forEach((dayInfo) => {
        for (const [pab, techs] of Object.entries(dayInfo.assignments)) {
            rows.push([dayInfo.day, pab, techs.join(" | ")]);
        }
        if (dayInfo.resting.length) {
            rows.push([dayInfo.day, "Descanso", dayInfo.resting.join(" | ")]);
        }
        if (dayInfo.license.length) {
            rows.push([dayInfo.day, "Licencia", dayInfo.license.join(" | ")]);
        }
        if (dayInfo.absent.length) {
            rows.push([dayInfo.day, "Ausentes", dayInfo.absent.join(" | ")]);
        }
    });
    return rows
        .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
        .join("\r\n");
}

function buildPlainText(schedule, relaxed) {
    const lines = [];
    lines.push("Planificacion semanal");
    lines.push(relaxed
        ? "* Se permitieron repeticiones consecutivas cuando no habia alternativas."
        : "* Se evito repetir tecnicos o la misma dupla en días consecutivos (sin importar el pabellón).");
    lines.push("");
    schedule.forEach((dayInfo) => {
        lines.push(dayInfo.day + ":");
        for (const [pab, techs] of Object.entries(dayInfo.assignments)) {
            lines.push(`  ${pab}: ${techs.join(", ")}`);
        }
        if (dayInfo.resting.length) {
            lines.push(`  Descanso: ${dayInfo.resting.join(", ")}`);
        }
        if (dayInfo.license.length) {
            lines.push(`  Licencia: ${dayInfo.license.join(", ")}`);
        }
        if (dayInfo.absent.length) {
            lines.push(`  Ausentes: ${dayInfo.absent.join(", ")}`);
        }
        lines.push("");
    });
    return lines.join("\n");
}

function handleCopyText() {
    if (!state.lastSchedule) {
        return;
    }
    const payload = buildPlainText(state.lastSchedule, state.lastRelaxed);
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(payload)
            .then(() => {
                showInfo("Plan copiado al portapapeles.");
            })
            .catch(() => {
                showMessage("No se pudo copiar el texto. Intentalo nuevamente.", { preserve: true });
            });
    } else {
        showMessage("El navegador no permite copiar automaticamente.", { preserve: true });
    }
}

function handleDownloadCsv() {
    if (!state.lastSchedule) {
        return;
    }
    const csv = buildCsv(state.lastSchedule);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const timestamp = new Date().toISOString().slice(0, 10);
    link.download = `planificacion-${timestamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showInfo("Archivo CSV descargado.");
}

addTechBtn.addEventListener("click", addTechnician);
newTechInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        addTechnician();
    }
});

generateBtn.addEventListener("click", handleGenerate);
resetBtn.addEventListener("click", resetApp);
copyTextBtn.addEventListener("click", handleCopyText);
downloadCsvBtn.addEventListener("click", handleDownloadCsv);

function init() {
    renderTechList();
    renderPabellonInputs();
    updateExportAvailability();
}

init();