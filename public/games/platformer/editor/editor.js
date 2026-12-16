const canvas = document.getElementById("editorCanvas");
const ctx = canvas.getContext("2d");
const GRID = 40;
const ROWS = canvas.height / GRID;
const STORAGE_KEY = "orangePlatformerEditorSaves_v1";
const DRAFT_KEY = "orangePlatformerEditorDraft_v1";

let selectedTool = "block"; // Orange Block is selected by default.
let cameraX = 0;
let objects = [];
let levelName = "Untitled Level";
let pointerStart = null;
let didDrag = false;
let dragCameraStart = 0;

const blockTool = document.getElementById("blockTool");
const spikeTool = document.getElementById("spikeTool");
const saveModal = document.getElementById("saveModal");
const savesList = document.getElementById("savesList");

function setTool(tool) {
    selectedTool = tool;
    blockTool.classList.toggle("selected", tool === "block");
    spikeTool.classList.toggle("selected", tool === "spike");
}

blockTool.addEventListener("click", () => setTool("block"));
spikeTool.addEventListener("click", () => setTool("spike"));

function screenToWorld(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
        x: (event.clientX - rect.left) * scaleX + cameraX,
        y: (event.clientY - rect.top) * scaleY
    };
}

function addObjectAt(worldX, worldY) {
    const x = Math.floor(worldX / GRID) * GRID;
    const y = Math.floor(worldY / GRID) * GRID;
    if (y < 0 || y >= canvas.height) return;

    // Avoid stacking duplicate tiles in the exact same cell.
    objects = objects.filter(object => !(object.x === x && object.y === y));
    objects.push({ type: selectedTool, x, y, w: GRID, h: GRID });
    autosaveDraft();
}

canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointerStart = { x: event.clientX, y: event.clientY };
    dragCameraStart = cameraX;
    didDrag = false;
});

canvas.addEventListener("pointermove", event => {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    if (!didDrag && Math.hypot(dx, dy) > 6) didDrag = true;
    if (didDrag) {
        const rect = canvas.getBoundingClientRect();
        const scale = canvas.width / rect.width;
        cameraX = Math.max(0, Math.round((dragCameraStart - dx * scale) / GRID) * GRID);
        draw();
    }
});

canvas.addEventListener("pointerup", event => {
    if (!pointerStart) return;
    if (!didDrag) {
        const point = screenToWorld(event);
        addObjectAt(point.x, point.y);
    }
    pointerStart = null;
    didDrag = false;
    draw();
});

canvas.addEventListener("pointercancel", () => {
    pointerStart = null;
    didDrag = false;
});

canvas.addEventListener("contextmenu", event => {
    event.preventDefault();
    const point = screenToWorld(event);
    const x = Math.floor(point.x / GRID) * GRID;
    const y = Math.floor(point.y / GRID) * GRID;
    const before = objects.length;
    objects = objects.filter(object => !(object.x === x && object.y === y));
    if (objects.length !== before) autosaveDraft();
    draw();
});

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#24150d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-cameraX, 0);

    // Grid lines.
    ctx.strokeStyle = "#4a3020";
    ctx.lineWidth = 1;
    const firstGridX = Math.floor(cameraX / GRID) * GRID;
    for (let x = firstGridX; x <= cameraX + canvas.width + GRID; x += GRID) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += GRID) {
        ctx.beginPath(); ctx.moveTo(cameraX, y); ctx.lineTo(cameraX + canvas.width, y); ctx.stroke();
    }

    for (const object of objects) {
        if (object.type === "block") {
            ctx.fillStyle = "#f47c00";
            ctx.fillRect(object.x + 2, object.y + 2, object.w - 4, object.h - 4);
            ctx.fillStyle = "#ffad32";
            ctx.fillRect(object.x + 4, object.y + 4, object.w - 8, 5);
            ctx.strokeStyle = "#a84d00";
            ctx.strokeRect(object.x + 2, object.y + 2, object.w - 4, object.h - 4);
        } else if (object.type === "spike") {
            ctx.fillStyle = "#ff4545";
            ctx.beginPath();
            ctx.moveTo(object.x + 3, object.y + object.h - 3);
            ctx.lineTo(object.x + object.w / 2, object.y + 3);
            ctx.lineTo(object.x + object.w - 3, object.y + object.h - 3);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = "#a92323";
            ctx.stroke();
        }
    }
    ctx.restore();

    ctx.fillStyle = "#fff4df";
    ctx.font = "13px Arial";
    ctx.fillText(`Camera: ${cameraX}px  |  Objects: ${objects.length}  |  ${levelName}`, 12, 20);
}

function getSavedLevels() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function autosaveDraft() {
    const draft = { name: levelName, objects, cameraX, updatedAt: Date.now() };
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (error) { console.warn("Could not autosave draft", error); }
}

function saveLevel() {
    const proposedName = prompt("Name this level:", levelName);
    if (proposedName === null) return;
    levelName = proposedName.trim() || "Untitled Level";
    const saves = getSavedLevels();
    const existingIndex = saves.findIndex(save => save.name === levelName);
    const entry = { id: existingIndex >= 0 ? saves[existingIndex].id : `${Date.now()}-${Math.random().toString(16).slice(2)}`, name: levelName, objects, updatedAt: Date.now() };
    if (existingIndex >= 0) saves[existingIndex] = entry;
    else saves.push(entry);
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
        autosaveDraft();
        alert(`Saved "${levelName}"!`);
    } catch (error) {
        alert("Could not save this level. Browser storage may be full.");
    }
}

document.getElementById("saveButton").addEventListener("click", saveLevel);
document.getElementById("newLevelButton").addEventListener("click", () => {
    if (objects.length && !confirm("Start a new empty level? Your current work is kept in the autosave draft.")) return;
    autosaveDraft();
    objects = [];
    cameraX = 0;
    levelName = "Untitled Level";
    draw();
});

document.getElementById("openSavesButton").addEventListener("click", openSaves);
document.getElementById("closeSavesButton").addEventListener("click", () => saveModal.style.display = "none");
saveModal.addEventListener("click", event => { if (event.target === saveModal) saveModal.style.display = "none"; });

function openSaves() {
    const saves = getSavedLevels().sort((a, b) => b.updatedAt - a.updatedAt);
    savesList.innerHTML = "";
    if (!saves.length) {
        savesList.innerHTML = '<p id="emptySaves">No saved levels yet. Use Save Level to save your first one.</p>';
    } else {
        for (const save of saves) {
            const row = document.createElement("div");
            row.className = "save-entry";
            const label = document.createElement("span");
            label.textContent = `${save.name} · ${save.objects.length} objects`;
            const actions = document.createElement("div");
            actions.style.display = "flex";
            actions.style.gap = "6px";
            const loadButton = document.createElement("button");
            loadButton.textContent = "Load";
            loadButton.addEventListener("click", () => {
                if (objects.length && !confirm("Load this save? Your current level is kept in the autosave draft.")) return;
                autosaveDraft();
                objects = Array.isArray(save.objects) ? save.objects : [];
                levelName = save.name || "Untitled Level";
                cameraX = 0;
                saveModal.style.display = "none";
                autosaveDraft();
                draw();
            });
            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "secondary";
            deleteButton.addEventListener("click", () => {
                if (!confirm(`Delete "${save.name}"?`)) return;
                const updated = getSavedLevels().filter(item => item.id !== save.id);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                openSaves();
            });
            actions.append(loadButton, deleteButton);
            row.append(label, actions);
            savesList.appendChild(row);
        }
    }
    saveModal.style.display = "flex";
}

function restoreDraft() {
    try {
        const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
        if (draft && Array.isArray(draft.objects)) {
            objects = draft.objects;
            levelName = draft.name || "Untitled Level";
            cameraX = Math.max(0, Number(draft.cameraX) || 0);
        }
    } catch (error) {
        console.warn("Could not restore editor draft", error);
    }
}

// Save on tab hide, page navigation, and closing the page.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") autosaveDraft(); });
window.addEventListener("pagehide", autosaveDraft);
window.addEventListener("beforeunload", autosaveDraft);

restoreDraft();
setTool("block");
draw();
