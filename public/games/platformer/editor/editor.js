const canvas = document.getElementById("editorCanvas");
const ctx = canvas.getContext("2d");
const GRID = 40;
const FLOOR_Y = canvas.height - GRID * 2;
// How far above the starting view a level can reach (in pixels). The camera never goes below the floor.
const MAX_HEIGHT = GRID * 100;
const STORAGE_KEY = "orangePlatformerEditorSaves_v1";
const DRAFT_KEY = "orangePlatformerEditorDraft_v1";
const GRID_KEY = "orangePlatformerEditorGrid_v1";
const EDIT_MENU_KEY = "orangePlatformerEditorEditMenu_v1";

let selectedTool = "block";
let cameraX = 0;
// When the grid is off, objects are placed exactly where you click (centered on the cursor) instead of snapping to tiles.
let gridEnabled = true;
try { gridEnabled = localStorage.getItem(GRID_KEY) !== "off"; } catch (error) { /* keep the default */ }
// Layers let blocks overlap: each object lives on one layer (1, 2, 3, ...). Viewing one layer hides all the others, and
// layer 0 ("All") shows everything but is view-only for placing.
const MAX_LAYERS = 30;
let activeLayer = 1;
let layerCount = 1;
const layerOf = object => Number.isInteger(object.layer) && object.layer >= 1 ? object.layer : 1;
// While playing every layer is visible; in the editor only the active layer (or all of them on "All") is.
// Only objects on the layer being edited (or any layer, on "All") can be clicked, selected, erased or painted over.
const isEditableObject = object => activeLayer === 0 || layerOf(object) === activeLayer;
// How the layers you are NOT editing are drawn: "visible" (normal), "transparent" (faded) or "hidden".
const OTHER_LAYERS_KEY = "orangePlatformerEditorOtherLayers_v1";
let otherLayersMode = "transparent";
try {
    const saved = localStorage.getItem(OTHER_LAYERS_KEY);
    if (["visible", "transparent", "hidden"].includes(saved)) otherLayersMode = saved;
} catch (error) { /* keep the default */ }
const OTHER_LAYER_FADE = 0.3;
const isOtherLayerObject = object => !playMode && activeLayer !== 0 && layerOf(object) !== activeLayer;
// Extra transparency applied to an object because it sits on a layer that is not being edited.
const layerDim = object => isOtherLayerObject(object) && otherLayersMode === "transparent" ? OTHER_LAYER_FADE : 1;
// Objects to draw, in drawing order: higher layers on top. While fading other layers, the layer being edited is drawn last
// so it stays clear.
function visibleObjects() {
    const list = objects.filter(object => !(isOtherLayerObject(object) && otherLayersMode === "hidden"));
    const rank = object => isOtherLayerObject(object) || otherLayersMode !== "transparent" || activeLayer === 0 ? layerOf(object) : 1e9;
    return list.sort((a, b) => rank(a) - rank(b));
}
// When the edit menu is off, clicking an existing object places the selected block instead of opening its settings.
let editMenuEnabled = true;
try { editMenuEnabled = localStorage.getItem(EDIT_MENU_KEY) !== "off"; } catch (error) { /* keep the default */ }
let cameraY = 0; // 0 = floor view; negative = scrolled up
let objects = [];
let levelName = "Untitled Level";
let currentSaveId = null;
let pointerStart = null;
let selectedObjects = new Set();
let didDrag = false;
let dragCameraStart = 0;
let dragCameraStartY = 0;
let isCtrlSelecting = false;
let selectionRect = null;
let playMode = false;
let keys = {};
let lastFrame = 0;
let player = { x: 40, y: FLOOR_Y - 32, w: 32, h: 32, vx: 0, vy: 0, grounded: false, rotation: 0 };

const blockTool = document.getElementById("blockTool");
const spikeTool = document.getElementById("spikeTool");
const doorTool = document.getElementById("doorTool");
const startTool = document.getElementById("startTool");
const sawTool = document.getElementById("sawTool");
const teleportTool = document.getElementById("teleportTool");
let sawSpin = 0; // current blade angle, advanced every animation frame
const SAW_SIZE = GRID * 2; // a saw covers 2x2 tiles
const saveModal = document.getElementById("saveModal");
const savesList = document.getElementById("savesList");
const playButton = document.getElementById("playButton");
const saveButton = document.getElementById("saveButton");
const exportCurrentButton = document.getElementById("exportCurrentButton");
const importLevelButton = document.getElementById("importLevelButton");
const importLevelInput = document.getElementById("importLevelInput");
const saveNameForm = document.getElementById("saveNameForm");
const saveNameInput = document.getElementById("saveNameInput");
const objectEditModal = document.getElementById("objectEditModal");
const objectRotationInput = document.getElementById("objectRotationInput");
const objectEditTitle = document.getElementById("objectEditTitle");
let editingObject = null;
let editingOriginalOpacity = null;
// Settings the player actually touched in the open dialog; only these get applied.
const dirtyFields = new Set();
const objectHideOutlinesInput = document.getElementById("objectHideOutlinesInput");
const objectOutlineToggle = document.getElementById("objectOutlineToggle");
const collisionSettings = document.getElementById("collisionSettings");
const collisionCaption = document.getElementById("collisionCaption");
const collisionInputs = {
    left: document.getElementById("collisionLeftInput"),
    right: document.getElementById("collisionRightInput"),
    top: document.getElementById("collisionTopInput"),
    bottom: document.getElementById("collisionBottomInput")
};

// Each object type has a base color; an object only stores `color` when it was changed.
const DEFAULT_COLORS = { block: "#f47c00", spike: "#ff4545", door: "#55dd55", start: "#f47c00", saw: "#c9ced6", teleport: "#9b5cff" };
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
function objectColor(object) {
    return HEX_COLOR.test(object.color || "") ? object.color.toLowerCase() : DEFAULT_COLORS[object.type];
}
function darken(hex, factor) {
    const channel = i => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * factor).toString(16).padStart(2, "0");
    return `#${channel(0)}${channel(1)}${channel(2)}`;
}
// Shaded accents keep their original look for the default color and are derived from the custom color otherwise.
function accentColor(object, original, factor) {
    const color = objectColor(object);
    return color === DEFAULT_COLORS[object.type] ? original : darken(color, factor);
}
const objectColorInput = document.getElementById("objectColorInput");
const objectIdInput = document.getElementById("objectIdInput");
const objectLayerInput = document.getElementById("objectLayerInput");
const objectTargetIdRow = document.getElementById("objectTargetIdRow");
const objectTargetIdInput = document.getElementById("objectTargetIdInput");
const objectVisibleToggle = document.getElementById("objectVisibleToggle");
const objectVisibleInput = document.getElementById("objectVisibleInput");
let editingOriginalColors = null;

const objectRotationLabel = document.getElementById("objectRotationLabel");
const objectOpacityControl = document.getElementById("objectOpacityControl");
const objectEnabledToggle = document.getElementById("objectEnabledToggle");
const objectEnabledInput = document.getElementById("objectEnabledInput");
// Objects that do something when touched (or, for the start, when playing) can be switched off.
const hasFunction = object => object.type === "spike" || object.type === "door" || object.type === "start" || object.type === "saw" || object.type === "teleport";

function openObjectEditor(targetObjects) {
    const targets = Array.isArray(targetObjects) ? targetObjects : [targetObjects];
    editingObject = targets;
    dirtyFields.clear();
    editingOriginalOpacity = new Map(targets.map(object => [object, Number.isFinite(object.opacity) ? object.opacity : 1]));
    editingOriginalColors = new Map(targets.map(object => [object, object.color]));
    objectColorInput.value = objectColor(targets[0]);
    objectIdInput.value = String(Number.isFinite(targets[0].id) ? targets[0].id : 0);
    objectLayerInput.value = String(layerOf(targets[0]));
    objectLayerInput.max = String(MAX_LAYERS);
    const teleporters = targets.filter(object => object.type === "teleport");
    objectTargetIdRow.style.display = teleporters.length ? "grid" : "none";
    objectVisibleToggle.style.display = teleporters.length ? "flex" : "none";
    objectVisibleInput.checked = teleporters.length > 0 && teleporters.every(object => object.visible === true);
    objectTargetIdInput.value = String(teleporters.length && Number.isFinite(teleporters[0].targetId) ? teleporters[0].targetId : 0);
    const allBlocks = targets.every(object => object.type === "block");
    objectEditTitle.textContent = targets.length > 1
        ? `Edit ${targets.length} Selected ${allBlocks ? "Blocks" : "Objects"}`
        : `Edit ${targets[0].type === "block" ? "Orange Block" : targets[0].type === "spike" ? "Spike" : targets[0].type === "saw" ? "Saw" : targets[0].type === "teleport" ? "Teleport Trigger" : targets[0].type === "start" ? "Starting Position" : "Green Door"}`;
    objectRotationInput.value = String(Number(targets[0].rotation) || 0);
    const opacityPercent = Math.round((1 - (Number.isFinite(targets[0].opacity) ? targets[0].opacity : 1)) * 100);
    objectOpacityInput.value = String(opacityPercent);
    objectOpacityValue.textContent = `${opacityPercent}%`;
    objectRotationInput.disabled = false;
    // The starting position only has the Enabled property; everything else is hidden for it.
    const onlyStart = targets.every(object => object.type === "start");
    // Start positions and teleport triggers are not drawn in play, so rotation and transparency would do nothing.
    const noLookSettings = targets.every(object => object.type === "start" || object.type === "teleport");
    objectRotationLabel.style.display = noLookSettings ? "none" : "";
    objectRotationInput.style.display = noLookSettings ? "none" : "";
    objectOpacityControl.style.display = noLookSettings ? "none" : "";
    const functional = targets.filter(hasFunction);
    objectEnabledToggle.style.display = functional.length ? "flex" : "none";
    objectEnabledInput.checked = functional.every(object => object.enabled !== false);
    objectOutlineToggle.style.display = allBlocks ? "flex" : "none";
    collisionSettings.style.display = onlyStart ? "none" : "grid";
    const kind = targets.every(object => object.type === targets[0].type) ? targets[0].type : "mixed";
    collisionCaption.textContent = kind === "mixed"
        ? "Sides: blocks are solid, spikes and saws are deadly, and doors work only from checked sides. Uncheck a side to turn that off."
        : kind === "spike" || kind === "saw"
        ? `Deadly from these sides. Uncheck a side and walking into the ${kind} from there is harmless.`
        : kind === "door" || kind === "teleport"
            ? `Works from these sides. Uncheck a side and walking into the ${kind === "door" ? "door" : "teleporter"} from there does nothing.`
            : "Solid on these sides. Uncheck a side to pass through it from there.";
    objectHideOutlinesInput.checked = targets.every(object => object.hideTouchingOutlines === true);
    for (const side of Object.keys(collisionInputs)) {
        collisionInputs[side].checked = targets.every(object => !object.collisions || object.collisions[side] !== false);
    }
    objectEditModal.style.display = "flex";
    if (noLookSettings) objectEnabledInput.focus();
    else { objectRotationInput.focus(); objectRotationInput.select(); }
}

function closeObjectEditor(restoreChanges = false) {
    if (restoreChanges && editingObject && editingOriginalOpacity) {
        for (const object of editingObject) {
            object.opacity = editingOriginalOpacity.get(object) ?? 1;
            const originalColor = editingOriginalColors?.get(object);
            if (originalColor === undefined) delete object.color; else object.color = originalColor;
        }
        drawEditor();
    }
    objectEditModal.style.display = "none";
    editingObject = null;
    editingOriginalOpacity = null;
    editingOriginalColors = null;
    objectRotationInput.disabled = false;
}

objectOpacityInput.addEventListener("input", () => {
    const opacity = 1 - Number(objectOpacityInput.value) / 100;
    objectOpacityValue.textContent = `${objectOpacityInput.value}%`;
    if (editingObject) {
        editingObject.forEach(object => { object.opacity = opacity; });
        drawEditor();
    }
});
objectRotationInput.addEventListener("input", () => dirtyFields.add("rotation"));
objectIdInput.addEventListener("input", () => dirtyFields.add("id"));
objectLayerInput.addEventListener("input", () => dirtyFields.add("layer"));
objectTargetIdInput.addEventListener("input", () => dirtyFields.add("targetId"));
objectVisibleInput.addEventListener("change", () => dirtyFields.add("visible"));
objectHideOutlinesInput.addEventListener("change", () => dirtyFields.add("outlines"));
objectEnabledInput.addEventListener("change", () => dirtyFields.add("enabled"));
// The color previews live on every selected object; Cancel puts the old colors back.
objectColorInput.addEventListener("input", () => {
    if (!editingObject) return;
    editingObject.forEach(object => { object.color = objectColorInput.value; });
    drawEditor();
});
document.getElementById("objectColorResetButton").addEventListener("click", () => {
    if (!editingObject) return;
    editingObject.forEach(object => { delete object.color; });
    objectColorInput.value = objectColor(editingObject[0]);
    drawEditor();
});
for (const side of Object.keys(collisionInputs)) {
    collisionInputs[side].addEventListener("change", () => dirtyFields.add("collision-" + side));
}
document.getElementById("cancelObjectEditButton").addEventListener("click", () => closeObjectEditor(true));
document.getElementById("objectEditForm").addEventListener("submit", event => {
    event.preventDefault();
    if (!editingObject) return closeObjectEditor();
    const value = Number(objectRotationInput.value);
    if (dirtyFields.has("rotation") && !Number.isFinite(value)) {
        objectRotationInput.focus();
        return;
    }
    // ID can be any number; the layer must be a whole number from 1 up.
    const idValue = Number(objectIdInput.value);
    if (dirtyFields.has("id") && (objectIdInput.value.trim() === "" || !Number.isFinite(idValue))) {
        objectIdInput.focus();
        return;
    }
    const targetIdValue = Number(objectTargetIdInput.value);
    if (dirtyFields.has("targetId") && (objectTargetIdInput.value.trim() === "" || !Number.isFinite(targetIdValue))) {
        objectTargetIdInput.focus();
        return;
    }
    const layerValue = Number(objectLayerInput.value);
    if (dirtyFields.has("layer") && !(Number.isInteger(layerValue) && layerValue >= 1 && layerValue <= MAX_LAYERS)) {
        objectLayerInput.focus();
        return;
    }
    const targets = editingObject;
    const rotation = ((value % 360) + 360) % 360;
    for (const object of targets) {
        if (dirtyFields.has("id")) object.id = idValue;
        if (dirtyFields.has("layer")) object.layer = layerValue;
        if (dirtyFields.has("targetId") && object.type === "teleport") object.targetId = targetIdValue;
        if (dirtyFields.has("visible") && object.type === "teleport") object.visible = objectVisibleInput.checked;
        // A color matching the base color is stored as "no custom color".
        if (object.color !== undefined && objectColor(object) === DEFAULT_COLORS[object.type]) delete object.color;
        if (dirtyFields.has("enabled") && hasFunction(object)) object.enabled = objectEnabledInput.checked;
        if (object.type === "start") continue; // Nothing else to apply to the starting position.
        if (dirtyFields.has("rotation") && object.type !== "teleport") object.rotation = rotation;
        if (object.type === "block" && dirtyFields.has("outlines")) object.hideTouchingOutlines = objectHideOutlinesInput.checked;
        object.collisions = { left: true, right: true, top: true, bottom: true, ...(object.collisions || {}) };
        for (const side of Object.keys(collisionInputs)) {
            if (dirtyFields.has("collision-" + side)) object.collisions[side] = collisionInputs[side].checked;
        }
    }
    // Moving objects onto a layer that did not exist yet creates it.
    refreshLayerCount(layerCount);
    selectedObjects.clear();
    autosaveDraft();
    closeObjectEditor();
    drawEditor();
});
objectEditModal.addEventListener("click", event => {
    if (event.target === objectEditModal) closeObjectEditor(true);
});

function setTool(tool) {
    selectedTool = tool;
    blockTool.classList.toggle("selected", tool === "block");
    spikeTool.classList.toggle("selected", tool === "spike");
    doorTool.classList.toggle("selected", tool === "door");
    startTool.classList.toggle("selected", tool === "start");
    sawTool.classList.toggle("selected", tool === "saw");
    teleportTool.classList.toggle("selected", tool === "teleport");
}
blockTool.addEventListener("click", () => setTool("block"));
spikeTool.addEventListener("click", () => setTool("spike"));
doorTool.addEventListener("click", () => setTool("door"));
startTool.addEventListener("click", () => setTool("start"));
sawTool.addEventListener("click", () => setTool("saw"));
teleportTool.addEventListener("click", () => setTool("teleport"));
const gridToggleButton = document.getElementById("gridToggleButton");
function updateGridButton() {
    gridToggleButton.textContent = gridEnabled ? "▦ Grid: On" : "▢ Grid: Off";
    gridToggleButton.classList.toggle("selected", gridEnabled);
    gridToggleButton.title = gridEnabled ? "Snap objects to tiles" : "Place objects anywhere, centered on the cursor";
}
gridToggleButton.addEventListener("click", () => {
    gridEnabled = !gridEnabled;
    try { localStorage.setItem(GRID_KEY, gridEnabled ? "on" : "off"); } catch (error) { /* setting just won't persist */ }
    updateGridButton();
    draw();
});
updateGridButton();

const editMenuToggleButton = document.getElementById("editMenuToggleButton");
function updateEditMenuButton() {
    editMenuToggleButton.textContent = editMenuEnabled ? "✎ Edit menu: On" : "✎ Edit menu: Off";
    editMenuToggleButton.classList.toggle("selected", editMenuEnabled);
    editMenuToggleButton.title = editMenuEnabled
        ? "Clicking an object opens its settings"
        : "Clicking an object places the selected block instead of opening its settings";
}
editMenuToggleButton.addEventListener("click", () => {
    editMenuEnabled = !editMenuEnabled;
    try { localStorage.setItem(EDIT_MENU_KEY, editMenuEnabled ? "on" : "off"); } catch (error) { /* setting just won't persist */ }
    updateEditMenuButton();
});
updateEditMenuButton();

// Settings > Other layers: how layers you are not editing are drawn.
const otherLayerButtons = {
    visible: document.getElementById("otherLayersVisibleButton"),
    transparent: document.getElementById("otherLayersTransparentButton"),
    hidden: document.getElementById("otherLayersHiddenButton")
};
function updateOtherLayerButtons() {
    for (const [mode, button] of Object.entries(otherLayerButtons)) button.classList.toggle("selected", mode === otherLayersMode);
}
for (const [mode, button] of Object.entries(otherLayerButtons)) {
    button.addEventListener("click", () => {
        otherLayersMode = mode;
        try { localStorage.setItem(OTHER_LAYERS_KEY, mode); } catch (error) { /* setting just won't persist */ }
        updateOtherLayerButtons();
        draw();
    });
}
updateOtherLayerButtons();

// Layer buttons: "All" (0), then one per layer.
function renderLayerButtons() {
    const holder = document.getElementById("layerButtons");
    holder.innerHTML = "";
    for (let layer = 0; layer <= layerCount; layer++) {
        const button = document.createElement("button");
        button.className = "layer-button" + (layer === activeLayer ? " selected" : "");
        button.textContent = layer === 0 ? "All" : String(layer);
        button.title = layer === 0 ? "Show every layer" : `Edit layer ${layer} (other layers are hidden)`;
        button.addEventListener("click", () => setActiveLayer(layer));
        holder.appendChild(button);
    }
    document.getElementById("addLayerButton").disabled = layerCount >= MAX_LAYERS;
}
function setActiveLayer(layer) {
    activeLayer = layer;
    selectedObjects.clear();
    closeObjectEditor();
    renderLayerButtons();
    draw();
}
// Keeps the layer list long enough for every object (and for any empty layers the level declared).
function refreshLayerCount(declared = 1) {
    const highest = Math.max(1, ...objects.map(layerOf));
    layerCount = Math.min(MAX_LAYERS, Math.max(highest, Number.isInteger(declared) ? declared : 1));
    if (activeLayer > layerCount) activeLayer = 1;
    renderLayerButtons();
}
document.getElementById("addLayerButton").addEventListener("click", () => {
    if (layerCount >= MAX_LAYERS) return;
    layerCount++;
    setActiveLayer(layerCount);
    autosaveDraft();
});
renderLayerButtons();

// Bottom bar sections: Blocks (the placeable objects) and Settings.
const barTabs = [
    { tab: document.getElementById("blocksTab"), panel: document.getElementById("blocksPanel") },
    { tab: document.getElementById("layersTab"), panel: document.getElementById("layersPanel") },
    { tab: document.getElementById("settingsTab"), panel: document.getElementById("settingsPanel") }
];
for (const section of barTabs) {
    section.tab.addEventListener("click", () => {
        for (const other of barTabs) {
            const active = other === section;
            other.panel.style.display = active ? "flex" : "none";
            other.tab.classList.toggle("selected", active);
        }
    });
}

// Highest the camera may scroll: at least MAX_HEIGHT, or higher if the level already reaches above that.
function minCameraY() {
    return Math.min(-MAX_HEIGHT, ...objects.map(o => o.y));
}
function clampCameraY(value) {
    return Math.max(minCameraY(), Math.min(0, value));
}

function screenToWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left) * canvas.width / rect.width + cameraX,
        y: (event.clientY - rect.top) * canvas.height / rect.height + cameraY
    };
}

// A teleport trigger can be large, so only its border band is clickable: the inside stays free for placing other blocks.
const TELEPORT_BAND = 10;
function inTeleportBand(object, px, py) {
    if (Math.min(object.w, object.h) <= TELEPORT_BAND * 3) return true;
    return !(px > object.x + TELEPORT_BAND && px < object.x + object.w - TELEPORT_BAND && py > object.y + TELEPORT_BAND && py < object.y + object.h - TELEPORT_BAND);
}
// Finds the top-most editable object covering a world position (a saw covers a 2x2 area).
function objectAtPoint(px, py) {
    const rank = object => layerOf(object) * 2 + (object.type === "teleport" ? 0 : 1); // triggers sit below other blocks
    let found = null;
    for (const object of objects) {
        if (!isEditableObject(object)) continue;
        if (!(px >= object.x && px < object.x + object.w && py >= object.y && py < object.y + object.h)) continue;
        if (object.type === "teleport" && !inTeleportBand(object, px, py)) continue;
        if (!found || rank(object) >= rank(found)) found = object;
    }
    return found;
}
const rectsTouchArea = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
// Only objects on the active layer count: other layers can be overlaid freely.
function overlapsAny(x, y, w, h) {
    // Teleport triggers are invisible zones in play, so they never block placing something inside them.
    return objects.some(object => object.type !== "teleport" && layerOf(object) === activeLayer && rectsTouchArea(object, { x, y, w, h }));
}
const toolSize = tool => tool === "saw" ? SAW_SIZE : GRID;

// Where the selected tool would put its object for a click at this world position, or null if that spot is not allowed.
function computePlacement(worldX, worldY) {
    const size = toolSize(selectedTool);
    if (gridEnabled) {
        // Snap to tiles; the clicked tile is the object's top-left corner.
        const x = Math.floor(worldX / GRID) * GRID;
        const y = Math.floor(worldY / GRID) * GRID;
        // The bottom two grid rows are reserved for the solid floor.
        if (y < -MAX_HEIGHT || y >= FLOOR_Y || y + size > FLOOR_Y) return null;
        return { x, y, size };
    }
    // Free placement: centered on the cursor, kept inside the level (right of the left edge, above the floor).
    if (worldY >= FLOOR_Y) return null;
    const x = Math.max(0, Math.round(worldX - size / 2));
    const y = Math.max(-MAX_HEIGHT, Math.min(FLOOR_Y - size, Math.round(worldY - size / 2)));
    return { x, y, size };
}

// Returns true when something was placed. With skipOverlap, nothing is placed on top of existing objects (used by painting).
function addObjectAt(worldX, worldY, skipOverlap = false) {
    if (activeLayer === 0) return false; // "All" only views the level; pick a layer to place blocks.
    const place = computePlacement(worldX, worldY);
    if (!place) return false;
    const { x, y, size } = place;
    if (skipOverlap && overlapsAny(x, y, size, size)) return false;
    // Nothing can be placed inside a saw, and a saw needs a completely free area.
    if (objects.some(object => object.type === "saw" && layerOf(object) === activeLayer && rectsTouchArea(object, { x, y, w: size, h: size }))) return false;
    if (selectedTool === "saw") {
        if (overlapsAny(x, y, size, size)) return false;
        objects.push({ type: "saw", x, y, w: SAW_SIZE, h: SAW_SIZE, opacity: 1, layer: activeLayer, id: 0, collisions: { left: true, right: true, top: true, bottom: true } });
        autosaveDraft();
        return true;
    }
    if (selectedTool === "teleport") {
        // A new teleporter's ID is the number of teleporters in the level plus one.
        const number = objects.filter(object => object.type === "teleport").length + 1;
        objects.push({ type: "teleport", x, y, w: GRID, h: GRID, opacity: 1, layer: activeLayer, id: number, targetId: 0, visible: false, collisions: { left: true, right: true, top: true, bottom: true } });
        autosaveDraft();
        return true;
    }
    // A level has exactly one starting position, so placing a new one removes any other.
    // On the grid, placing on a tile that already holds an object replaces it (teleport triggers are never replaced).
    objects = objects.filter(object => !(gridEnabled && object.type !== "teleport" && layerOf(object) === activeLayer && object.x === x && object.y === y) && !(selectedTool === "start" && object.type === "start"));
    if (selectedTool === "start") {
        objects.push({ type: "start", x, y, w: GRID, h: GRID, opacity: 1, layer: activeLayer, id: 0 });
    } else {
        objects.push({ type: selectedTool, x, y, w: GRID, h: GRID, opacity: 1, layer: activeLayer, id: 0, collisions: { left: true, right: true, top: true, bottom: true }, ...(selectedTool === "block" ? { hideTouchingOutlines: false } : {}) });
    }
    autosaveDraft();
    return true;
}

let ctrlKeyDown = false;
window.addEventListener("keydown", event => {
    if (event.key === "Control") ctrlKeyDown = true;
});
window.addEventListener("keyup", event => {
    if (event.key === "Control") ctrlKeyDown = false;
});
window.addEventListener("blur", () => { ctrlKeyDown = false; });

function canvasPointFromEvent(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
        x: (event.clientX - bounds.left) * canvas.width / bounds.width,
        y: (event.clientY - bounds.top) * canvas.height / bounds.height
    };
}

// Shift+drag paints the selected tool onto every empty tile the cursor passes over.
let isPainting = false;
let lastPaintCell = null;
let paintedStart = false;
function paintCell(cellX, cellY) {
    if (selectedTool === "start" && paintedStart) return; // Only one starting position exists, so a drag places just one.
    // Painting never replaces or edits existing objects.
    if (addObjectAt(cellX, cellY, true) && selectedTool === "start") paintedStart = true;
}
// Calls action(x, y) for every point between the last point and the cursor, so fast drags leave no gaps.
function walkPoints(event, lastPoint, action, step = 4) {
    const point = screenToWorld(event);
    const from = lastPoint || point;
    const steps = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / step));
    for (let i = lastPoint ? 1 : 0; i <= steps; i++) {
        const t = i / steps;
        action(from.x + (point.x - from.x) * t, from.y + (point.y - from.y) * t);
    }
    return point;
}
// Calls action(x, y) for every tile between the last tile and the one under the cursor.
function walkCells(event, lastCell, action) {
    const point = screenToWorld(event);
    const cell = { x: Math.floor(point.x / GRID), y: Math.floor(point.y / GRID) };
    const from = lastCell || cell;
    const steps = Math.max(Math.abs(cell.x - from.x), Math.abs(cell.y - from.y));
    for (let i = lastCell ? 1 : 0; i <= steps; i++) {
        const t = steps ? i / steps : 0;
        action(Math.round(from.x + (cell.x - from.x) * t) * GRID, Math.round(from.y + (cell.y - from.y) * t) * GRID);
    }
    return cell;
}
let lastPaintPoint = null, lastPlacedAt = null;
function paintTo(event) {
    if (gridEnabled) { lastPaintCell = walkCells(event, lastPaintCell, paintCell); return; }
    // Grid off: place a new object each time the cursor has moved one object-width from the last one, so rows come out
    // edge to edge without stacking.
    const size = toolSize(selectedTool);
    lastPaintPoint = walkPoints(event, lastPaintPoint, (px, py) => {
        if (lastPlacedAt && Math.max(Math.abs(px - lastPlacedAt.x), Math.abs(py - lastPlacedAt.y)) < size) return;
        const before = objects.length;
        paintCell(px, py);
        if (objects.length !== before || selectedTool === "start") lastPlacedAt = { x: px, y: py };
    }, 1);
}

// Shift+right-drag erases every tile the cursor passes over (erasing any tile of a saw removes the whole saw).
let isErasing = false;
let lastEraseCell = null; // last cursor position while erasing
function eraseAtPoint(x, y) {
    const erased = objectAtPoint(x, y);
    if (!erased) return;
    objects = objects.filter(object => object !== erased);
    selectedObjects.delete(erased);
    autosaveDraft();
}
canvas.addEventListener("pointerdown", event => {
    if (playMode || event.button !== 2) return;
    isErasing = true; lastEraseCell = null;
    canvas.setPointerCapture(event.pointerId);
    if (event.shiftKey) { lastEraseCell = walkPoints(event, null, eraseAtPoint); draw(); }
});

canvas.addEventListener("dragstart", event => event.preventDefault());
// Teleport triggers show a square at each corner; dragging one resizes the trigger.
const TELEPORT_HANDLE = 10;
const MIN_TELEPORT_SIZE = 16; // smallest size when the grid is off (on the grid the minimum is one tile)
let resizeDrag = null;
function findTeleportHandle(point) {
    const reach = TELEPORT_HANDLE * 0.8;
    for (let i = objects.length - 1; i >= 0; i--) {
        const object = objects[i];
        if (object.type !== "teleport" || !isEditableObject(object)) continue;
        const corners = [
            { x: object.x, y: object.y, anchor: { x: object.x + object.w, y: object.y + object.h } },
            { x: object.x + object.w, y: object.y, anchor: { x: object.x, y: object.y + object.h } },
            { x: object.x, y: object.y + object.h, anchor: { x: object.x + object.w, y: object.y } },
            { x: object.x + object.w, y: object.y + object.h, anchor: { x: object.x, y: object.y } }
        ];
        for (const corner of corners) {
            if (Math.abs(point.x - corner.x) <= reach && Math.abs(point.y - corner.y) <= reach) return { object, anchor: corner.anchor };
        }
    }
    return null;
}
function resizeTeleportTo(event) {
    const { object, anchor } = resizeDrag;
    const point = screenToWorld(event);
    const snap = value => gridEnabled ? Math.round(value / GRID) * GRID : Math.round(value);
    const min = gridEnabled ? GRID : MIN_TELEPORT_SIZE;
    let mx = Math.max(0, snap(point.x));
    let my = Math.max(-MAX_HEIGHT, Math.min(FLOOR_Y, snap(point.y)));
    if (Math.abs(mx - anchor.x) < min) mx = anchor.x + (mx >= anchor.x ? min : -min);
    if (Math.abs(my - anchor.y) < min) my = anchor.y + (my >= anchor.y ? min : -min);
    if (mx < 0) mx = anchor.x + min;
    if (my > FLOOR_Y) my = anchor.y - min;
    if (my < -MAX_HEIGHT) my = anchor.y + min;
    object.x = Math.min(anchor.x, mx); object.w = Math.abs(mx - anchor.x);
    object.y = Math.min(anchor.y, my); object.h = Math.abs(my - anchor.y);
    draw();
}

canvas.addEventListener("pointerdown", event => {
    if (playMode || event.button !== 0) return;
    event.preventDefault();
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);
    if (!(event.ctrlKey || ctrlKeyDown || event.shiftKey)) {
        const handle = findTeleportHandle(screenToWorld(event));
        if (handle) { resizeDrag = handle; return; }
    }
    const point = canvasPointFromEvent(event);
    pointerStart = { x: point.x, y: point.y, clientX: event.clientX, clientY: event.clientY };
    dragCameraStart = cameraX;
    dragCameraStartY = cameraY;
    isCtrlSelecting = event.ctrlKey || ctrlKeyDown;
    selectionRect = null;
    didDrag = false;
});
canvas.addEventListener("pointermove", event => {
    if (resizeDrag && !playMode) { resizeTeleportTo(event); return; }
    if (isErasing && !playMode) {
        if (event.shiftKey && (event.buttons & 2)) { lastEraseCell = walkPoints(event, lastEraseCell, eraseAtPoint); draw(); }
        return;
    }
    if (!pointerStart || playMode) return;
    const point = canvasPointFromEvent(event);
    const dx = event.clientX - pointerStart.clientX;
    const dy = event.clientY - pointerStart.clientY;

    // Ctrl may be pressed either just before or during the drag.
    if (event.ctrlKey || ctrlKeyDown) isCtrlSelecting = true;
    if (!didDrag && Math.hypot(dx, dy) > 4) {
        didDrag = true;
        if (!isCtrlSelecting && event.shiftKey) {
            // Start painting from the tile where the drag began.
            isPainting = true; lastPaintCell = null; lastPaintPoint = null; lastPlacedAt = null; paintedStart = false;
            selectedObjects.clear();
            closeObjectEditor();
            const startPoint = { clientX: pointerStart.clientX, clientY: pointerStart.clientY };
            paintTo(startPoint);
        }
    }
    if (!didDrag) return;

    if (isPainting) {
        if (event.shiftKey) paintTo(event);
    } else if (isCtrlSelecting) {
        selectionRect = {
            x: Math.min(pointerStart.x, point.x),
            y: Math.min(pointerStart.y, point.y),
            w: Math.abs(point.x - pointerStart.x),
            h: Math.abs(point.y - pointerStart.y)
        };
    } else {
        const scale = canvas.width / canvas.getBoundingClientRect().width;
        const scaleY = canvas.height / canvas.getBoundingClientRect().height;
        const snap = value => gridEnabled ? Math.round(value / GRID) * GRID : Math.round(value);
        cameraX = Math.max(0, snap(dragCameraStart - dx * scale));
        cameraY = clampCameraY(snap(dragCameraStartY - dy * scaleY));
    }
    draw();
});
canvas.addEventListener("pointerup", event => {
    if (resizeDrag) { resizeDrag = null; autosaveDraft(); draw(); return; }
    if (event.button === 2) { isErasing = false; lastEraseCell = null; }
    if (!pointerStart || playMode) return;

    if (didDrag && isCtrlSelecting && selectionRect) {
        const left = selectionRect.x + cameraX;
        const top = selectionRect.y + cameraY;
        const right = left + selectionRect.w;
        const bottom = top + selectionRect.h;
        selectedObjects.clear();
        for (const object of objects) {
            const objectRight = object.x + object.w;
            const objectBottom = object.y + object.h;
            // Select objects whenever their bounds touch or overlap the drag box.
            if (isEditableObject(object) && object.type !== "start" && object.x <= right && objectRight >= left &&
                object.y <= bottom && objectBottom >= top) {
                selectedObjects.add(object);
            }
        }
        closeObjectEditor();
    } else if (!didDrag) {
        const point = screenToWorld(event);
        const existingObject = objectAtPoint(point.x, point.y);

        if (event.ctrlKey && existingObject && existingObject.type !== "start") {
            if (selectedObjects.has(existingObject)) selectedObjects.delete(existingObject);
            else selectedObjects.add(existingObject);
            closeObjectEditor();
        } else if (editMenuEnabled && !event.ctrlKey && existingObject && selectedObjects.has(existingObject)) {
            const group = [...selectedObjects].filter(object => objects.includes(object));
            openObjectEditor(group.length ? group : existingObject);
        } else {
            const hadSelection = selectedObjects.size > 0;
            selectedObjects.clear();
            closeObjectEditor();
            // With the edit menu off, an existing object is treated like empty space: the selected block is placed.
            if (existingObject && editMenuEnabled) openObjectEditor(existingObject);
            else if (!hadSelection) addObjectAt(point.x, point.y);
        }
    }

    pointerStart = null;
    isPainting = false; lastPaintCell = null;
    didDrag = false;
    isCtrlSelecting = false;
    selectionRect = null;
    draw();
});
canvas.addEventListener("pointercancel", () => {
    resizeDrag = null;
    isErasing = false; lastEraseCell = null;
    isPainting = false; lastPaintCell = null;
    pointerStart = null;
    didDrag = false;
    isCtrlSelecting = false;
    selectionRect = null;
    draw();
});
// Mouse wheel scrolls up/down one grid row per notch; Shift+wheel (or a sideways swipe) scrolls horizontally.
let wheelAccumX = 0, wheelAccumY = 0;
canvas.addEventListener("wheel", event => {
    if (playMode) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : 1;
    const dx = event.deltaX * unit, dy = event.deltaY * unit;
    if (event.shiftKey || Math.abs(dx) > Math.abs(dy)) {
        wheelAccumX += dx || dy;
        const steps = Math.trunc(wheelAccumX / GRID);
        if (!steps) return;
        wheelAccumX -= steps * GRID;
        cameraX = Math.max(0, cameraX + steps * GRID);
    } else {
        wheelAccumY += dy;
        const steps = Math.trunc(wheelAccumY / GRID);
        if (!steps) return;
        wheelAccumY -= steps * GRID;
        cameraY = clampCameraY(cameraY + steps * GRID);
    }
    draw();
}, { passive: false });
canvas.addEventListener("contextmenu", event => {
    event.preventDefault();
    if (playMode) return;
    const point = screenToWorld(event);
    eraseAtPoint(point.x, point.y); // Erasing any part of a saw removes the whole saw.
    draw();
});

function drawFloor() {
    // Continuous two-cell-high floor, extending with the editor world.
    const floorTop = FLOOR_Y - cameraY;
    if (floorTop >= canvas.height) return; // Floor is scrolled out of view.
    const screenStart = 0;
    ctx.fillStyle = "#754018";
    ctx.fillRect(screenStart, floorTop, canvas.width, canvas.height - floorTop);
    ctx.fillStyle = "#9b541c";
    ctx.fillRect(screenStart, floorTop, canvas.width, 5);

    const firstX = Math.floor(cameraX / GRID) * GRID;
    for (let x = firstX; x < cameraX + canvas.width + GRID; x += GRID) {
        for (let y = FLOOR_Y; y < FLOOR_Y + GRID * 2; y += GRID) {
            const sy = y - cameraY;
            ctx.fillStyle = y === FLOOR_Y ? "#9b541c" : "#754018";
            ctx.fillRect(x - cameraX + 1, sy + 1, GRID - 2, GRID - 2);
            ctx.strokeStyle = "#c47a32";
            ctx.lineWidth = 1;
            ctx.strokeRect(x - cameraX + 1, sy + 1, GRID - 2, GRID - 2);
        }
    }
    ctx.fillStyle = "#ffad32";
    ctx.fillRect(0, floorTop, canvas.width, 3);
}

function drawObjects() {
    for (const object of visibleObjects()) {
        const sx = object.x - cameraX;
        const sy = object.y - cameraY;
        if (sx + object.w < 0 || sx > canvas.width || sy + object.h < 0 || sy > canvas.height) continue;

        // Rotation is stored on each object, so it is preserved by saves and drafts.
        ctx.save();
        ctx.globalAlpha = (Number.isFinite(object.opacity) ? Math.max(0, Math.min(1, object.opacity)) : 1) * layerDim(object);
        ctx.translate(sx + object.w / 2, sy + object.h / 2);
        ctx.rotate(((Number(object.rotation) || 0) * Math.PI) / 180);
        const left = -object.w / 2;
        const top = -object.h / 2;

        if (object.type === "block") {
            // Fill the entire tile so neighboring blocks meet with no gaps.
            ctx.fillStyle = objectColor(object);
            ctx.fillRect(left, top, object.w, object.h);
            ctx.lineWidth = 1;
            ctx.strokeStyle = accentColor(object, "#a84d00", 0.68);
            const touchingBlock = (side) => objects.find(other => {
                if (other === object || other.type !== "block" || layerOf(other) !== layerOf(object)) return false;
                const verticalOverlap = object.y < other.y + other.h && object.y + object.h > other.y;
                const horizontalOverlap = object.x < other.x + other.w && object.x + object.w > other.x;
                if (side === "left") return Math.abs((other.x + other.w) - object.x) < 0.01 && verticalOverlap;
                if (side === "right") return Math.abs((object.x + object.w) - other.x) < 0.01 && verticalOverlap;
                if (side === "top") return Math.abs((other.y + other.h) - object.y) < 0.01 && horizontalOverlap;
                return Math.abs((object.y + object.h) - other.y) < 0.01 && horizontalOverlap;
            });
            const shouldShowEdge = side => {
                const neighbor = touchingBlock(side);
                return !(object.hideTouchingOutlines === true && neighbor && neighbor.hideTouchingOutlines === true);
            };
            ctx.beginPath();
            if (shouldShowEdge("top")) {
                ctx.moveTo(left + 0.5, top + 0.5);
                ctx.lineTo(left + object.w - 0.5, top + 0.5);
            }
            if (shouldShowEdge("right")) {
                ctx.moveTo(left + object.w - 0.5, top + 0.5);
                ctx.lineTo(left + object.w - 0.5, top + object.h - 0.5);
            }
            if (shouldShowEdge("bottom")) {
                ctx.moveTo(left + object.w - 0.5, top + object.h - 0.5);
                ctx.lineTo(left + 0.5, top + object.h - 0.5);
            }
            if (shouldShowEdge("left")) {
                ctx.moveTo(left + 0.5, top + object.h - 0.5);
                ctx.lineTo(left + 0.5, top + 0.5);
            }
            ctx.stroke();
        } else if (object.type === "door") {
            ctx.fillStyle = accentColor(object, "#238b3b", 0.64);
            ctx.fillRect(left + 5, top + 2, object.w - 10, object.h - 2);
            ctx.fillStyle = objectColor(object);
            ctx.fillRect(left + 8, top + 5, object.w - 16, object.h - 8);
            ctx.fillStyle = accentColor(object, "#174d25", 0.34);
            ctx.beginPath(); ctx.arc(object.w / 2 - 13, 0, 2, 0, Math.PI * 2); ctx.fill();
        } else if (object.type === "teleport") {
            // Always shown in the editor. While playing it is only drawn when "Visible when playing" is on, and then
            // as just the tinted square: the label and the corner resize squares are editor-only.
            if (!playMode || object.visible === true) {
                const color = objectColor(object), edge = accentColor(object, "#4b2a85", 0.45);
                const base = ctx.globalAlpha;
                ctx.globalAlpha = base * 0.22; ctx.fillStyle = color; ctx.fillRect(left, top, object.w, object.h);
                ctx.globalAlpha = base;
                ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.strokeRect(left + 1, top + 1, object.w - 2, object.h - 2);
                if (!playMode) {
                    if (object.w >= 44 && object.h >= 34) {
                        ctx.fillStyle = "#fff4df"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
                        const target = Number.isFinite(object.targetId) ? object.targetId : 0;
                        ctx.fillText(`ID ${Number.isFinite(object.id) ? object.id : 0}`, 0, -7);
                        ctx.fillText(`\u2192 ${target}`, 0, 8);
                    }
                    for (const [hx, hy] of [[left, top], [left + object.w, top], [left, top + object.h], [left + object.w, top + object.h]]) {
                        ctx.fillStyle = color; ctx.fillRect(hx - TELEPORT_HANDLE / 2, hy - TELEPORT_HANDLE / 2, TELEPORT_HANDLE, TELEPORT_HANDLE);
                        ctx.lineWidth = 2; ctx.strokeStyle = edge; ctx.strokeRect(hx - TELEPORT_HANDLE / 2, hy - TELEPORT_HANDLE / 2, TELEPORT_HANDLE, TELEPORT_HANDLE);
                    }
                }
            }
        } else if (object.type === "start") {
            // Editor-only marker: it disappears while playtesting.
            if (!playMode) {
                ctx.fillStyle = objectColor(object);
                ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
                ctx.lineWidth = 2; ctx.strokeStyle = accentColor(object, "#a84d00", 0.68); ctx.stroke();
                ctx.fillStyle = "#fff4df";
                ctx.font = "bold 9px Arial";
                ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
                ctx.fillText("START", 0, top + 9);
            }
        } else if (object.type === "saw") {
            ctx.rotate(sawSpin);
            const outer = object.w / 2 - 2, inner = outer - 9, teeth = 14, step = Math.PI * 2 / teeth;
            ctx.beginPath();
            for (let i = 0; i < teeth; i++) {
                const a = i * step;
                ctx.lineTo(Math.cos(a) * inner, Math.sin(a) * inner);
                ctx.lineTo(Math.cos(a + step * 0.2) * outer, Math.sin(a + step * 0.2) * outer);
                ctx.lineTo(Math.cos(a + step * 0.85) * inner, Math.sin(a + step * 0.85) * inner);
            }
            ctx.closePath();
            ctx.fillStyle = objectColor(object); ctx.fill();
            ctx.lineWidth = 2; ctx.strokeStyle = accentColor(object, "#6b7078", 0.5); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, inner - 5, 0, Math.PI * 2);
            ctx.lineWidth = 3; ctx.strokeStyle = "#ff4545"; ctx.stroke();
            ctx.fillStyle = "#6b7078";
            ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#24150d";
            ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
        } else if (object.type === "spike") {
            ctx.fillStyle = objectColor(object);
            ctx.beginPath();
            ctx.moveTo(left + 3, top + object.h - 3);
            ctx.lineTo(0, top + 3);
            ctx.lineTo(left + object.w - 3, top + object.h - 3);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = accentColor(object, "#a92323", 0.66); ctx.stroke();
        }

        // Fully transparent objects remain identifiable in the editor with a crossed-eye marker.
        if (!playMode && Number.isFinite(object.opacity) && object.opacity <= 0.001) {
            ctx.save();
            ctx.globalAlpha = layerDim(object);
            ctx.lineWidth = 2.5;
            ctx.lineCap = "round";
            ctx.strokeStyle = "#fff4df";
            ctx.fillStyle = "#fff4df";
            ctx.shadowColor = "#17120d";
            ctx.shadowBlur = 3;
            ctx.beginPath();
            ctx.moveTo(-13, 0);
            ctx.quadraticCurveTo(0, -11, 13, 0);
            ctx.quadraticCurveTo(0, 11, -13, 0);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-12, 12);
            ctx.lineTo(12, -12);
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();

        if (selectedObjects.has(object)) {
            ctx.save();
            ctx.strokeStyle = "#39a9ff";
            ctx.lineWidth = 4;
            ctx.shadowColor = "#168cff";
            ctx.shadowBlur = 8;
            ctx.strokeRect(sx + 2, sy + 2, object.w - 4, object.h - 4);
            ctx.restore();
        }
    }
}

function drawEditor() {
    ctx.fillStyle = "#24150d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-cameraX, -cameraY);
    if (gridEnabled) {
    ctx.strokeStyle = "#4a3020";
    ctx.lineWidth = 1;
    const firstGridX = Math.floor(cameraX / GRID) * GRID;
    for (let x = firstGridX; x <= cameraX + canvas.width + GRID; x += GRID) {
        ctx.beginPath(); ctx.moveTo(x, cameraY); ctx.lineTo(x, cameraY + canvas.height); ctx.stroke();
    }
    const firstGridY = Math.floor(cameraY / GRID) * GRID;
    for (let y = firstGridY; y <= cameraY + canvas.height + GRID; y += GRID) {
        ctx.beginPath(); ctx.moveTo(cameraX, y); ctx.lineTo(cameraX + canvas.width, y); ctx.stroke();
    }
    }
    ctx.restore();
    drawObjects();
    drawFloor();

    if (selectionRect) {
        ctx.save();
        ctx.fillStyle = "rgba(57, 169, 255, 0.18)";
        ctx.strokeStyle = "#39a9ff";
        ctx.lineWidth = 2;
        ctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
        ctx.strokeRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
        ctx.restore();
    }

    ctx.fillStyle = "#fff4df";
    ctx.font = "13px Arial";
    const rowsUp = Math.round(-cameraY / GRID);
    const otherLayersNote = { visible: "others visible", transparent: "others faded", hidden: "others hidden" }[otherLayersMode];
    const layerLabel = activeLayer === 0 ? "Layer: All" : `Layer: ${activeLayer} (${otherLayersNote})`;
    ctx.fillText(`EDITING  |  ${layerLabel}  |  Camera: ${cameraX}px, ${rowsUp} rows up  |  Objects: ${objects.length}  |  ${levelName}`, 12, 20);
    if (activeLayer === 0) {
        ctx.fillStyle = "#ffd08a";
        ctx.fillText("Showing every layer. Choose a layer in the Layers tab to place blocks.", 12, 40);
    }
    ctx.fillStyle = "#ffd08a";
    if (FLOOR_Y + 24 - cameraY < canvas.height) ctx.fillText("FLOOR", 12, FLOOR_Y + 24 - cameraY);
}

function drawOrange() {
    const cx = player.x + player.w / 2 - cameraX;
    const cy = player.y + player.h / 2 - cameraY;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(player.rotation);
    const gradient = ctx.createRadialGradient(-7, -8, 2, 0, 0, 19);
    gradient.addColorStop(0, "#ffad32"); gradient.addColorStop(0.65, "#f47c00"); gradient.addColorStop(1, "#c95500");
    ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#397b26"; ctx.beginPath(); ctx.ellipse(0, -15, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

let levelWon = false;
function drawPlay() {
    ctx.fillStyle = "#24150d"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawObjects(); drawFloor(); drawOrange();
    ctx.fillStyle = "#fff4df"; ctx.font = "bold 14px Arial";
    ctx.fillText("PLAYTEST  |  A/D or arrows to move  |  Space/W/Up to jump", 12, 20);
    if (levelWon) {
        ctx.fillStyle = "rgba(0,0,0,0.72)"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#75ef83"; ctx.font = "bold 42px Arial"; ctx.textAlign = "center";
        ctx.fillText("LEVEL COMPLETE!", canvas.width / 2, canvas.height / 2);
        ctx.textAlign = "left";
    }
}

function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
// Remembers which side the player entered each spike/door from, until they leave it.
const triggerEntrySides = new Map();
function rectHitsCircle(r, cx, cy, radius) {
    const nearX = Math.max(r.x, Math.min(cx, r.x + r.w));
    const nearY = Math.max(r.y, Math.min(cy, r.y + r.h));
    return (cx - nearX) ** 2 + (cy - nearY) ** 2 < radius * radius;
}
function findEntrySide(prev, now, box) {
    const depth = {
        left: now.x + now.w - box.x,
        right: box.x + box.w - now.x,
        top: now.y + now.h - box.y,
        bottom: box.y + box.h - now.y
    };
    const cameFrom = [];
    if (prev.x + prev.w <= box.x) cameFrom.push("left");
    if (prev.x >= box.x + box.w) cameFrom.push("right");
    if (prev.y + prev.h <= box.y) cameFrom.push("top");
    if (prev.y >= box.y + box.h) cameFrom.push("bottom");
    const pool = cameFrom.length ? cameFrom : Object.keys(depth);
    return pool.reduce((best, side) => depth[side] < depth[best] ? side : best);
}
function respawnPlayer() {
    triggerEntrySides.clear();
    levelWon = false;
    // Spawn on the starting position if the level has one, otherwise at the default spot.
    const start = objects.find(object => object.type === "start" && object.enabled !== false);
    player = start
        ? { x: start.x + (start.w - 32) / 2, y: start.y + start.h - 32, w: 32, h: 32, vx: 0, vy: 0, grounded: false, rotation: 0 }
        : { x: 40, y: FLOOR_Y - 32, w: 32, h: 32, vx: 0, vy: 0, grounded: false, rotation: 0 };
    cameraX = Math.max(0, player.x - canvas.width * 0.62);
    cameraY = clampCameraY(player.y - canvas.height * 0.6);
}
function updatePlay(dt) {
    if (levelWon) return;
    const step = Math.min(dt / 16.67, 2);
    const left = keys.a || keys.arrowleft;
    const right = keys.d || keys.arrowright;
    player.vx = (right ? 4.2 : 0) - (left ? 4.2 : 0);
    if ((keys.w || keys.arrowup || keys[" "]) && player.grounded) {
        player.vy = -11.5; player.grounded = false;
    }

    // Resolve horizontal movement first so solid blocks stop the player at their sides.
    const oldX = player.x;
    player.x = Math.max(0, player.x + player.vx * step);
    for (const object of objects) {
        if (object.type !== "block") continue;
        const solid = { x: object.x, y: object.y, w: object.w, h: object.h };
        if (!rectsOverlap(player, solid)) continue;
        if (player.vx > 0 && object.collisions?.left !== false && oldX + player.w <= solid.x + 2) player.x = solid.x - player.w;
        else if (player.vx < 0 && object.collisions?.right !== false && oldX >= solid.x + solid.w - 2) player.x = solid.x + solid.w;
    }
    player.rotation += player.vx * step / 16;

    // Resolve vertical movement against the top and underside of solid blocks.
    player.vy += 0.58 * step;
    const oldY = player.y;
    player.y += player.vy * step;
    player.grounded = false;
    if (player.vy >= 0 && oldY + player.h <= FLOOR_Y && player.y + player.h >= FLOOR_Y) {
        player.y = FLOOR_Y - player.h; player.vy = 0; player.grounded = true;
    } else if (player.vy < 0 && oldY >= FLOOR_Y && player.y <= FLOOR_Y + 1) {
        player.y = FLOOR_Y; player.vy = 0;
    }
    for (const object of objects) {
        if (object.type !== "block") continue;
        const solid = { x: object.x, y: object.y, w: object.w, h: object.h };
        if (!rectsOverlap(player, solid)) continue;
        if (player.vy >= 0 && object.collisions?.top !== false && oldY + player.h <= solid.y + 3) {
            player.y = solid.y - player.h; player.vy = 0; player.grounded = true;
        } else if (player.vy < 0 && object.collisions?.bottom !== false && oldY >= solid.y + solid.h - 3) {
            player.y = solid.y + solid.h; player.vy = 0;
        }
    }

    // Spikes and doors only trigger if the side the player entered from is enabled.
    const prevRect = { x: oldX, y: oldY, w: player.w, h: player.h };
    for (const object of objects) {
        const isSaw = object.type === "saw";
        const isTeleport = object.type === "teleport";
        if (object.type !== "spike" && object.type !== "door" && !isSaw && !isTeleport) continue;
        if (object.enabled === false) continue; // Disabled objects do nothing.
        const hitbox = isSaw
            ? { x: object.x + 5, y: object.y + 5, w: object.w - 10, h: object.h - 10 }
            : object.type === "spike"
                ? { x: object.x + 5, y: object.y + 10, w: object.w - 10, h: object.h - 10 }
                : object;
        // A saw is round, so it only hurts where the blade actually is.
        const touching = isSaw
            ? rectHitsCircle(player, hitbox.x + hitbox.w / 2, hitbox.y + hitbox.h / 2, hitbox.w / 2)
            : rectsOverlap(player, hitbox);
        if (!touching) { triggerEntrySides.delete(object); continue; }
        if (!triggerEntrySides.has(object)) triggerEntrySides.set(object, findEntrySide(prevRect, player, hitbox));
        const entrySide = triggerEntrySides.get(object);
        if (entrySide === "arrived" || object.collisions?.[entrySide] === false) continue;
        if (isTeleport) {
            // Jump to the teleport trigger whose ID matches this one's Target ID (centered on it).
            const target = objects.find(other => other.type === "teleport" && other !== object && Number(other.id) === Number(object.targetId));
            if (!target) continue;
            player.x = target.x + target.w / 2 - player.w / 2;
            player.y = target.y + target.h / 2 - player.h / 2;
            // Arriving inside the target must not trigger it, otherwise two linked teleporters would bounce forever.
            triggerEntrySides.set(target, "arrived");
            break;
        }
        if (object.type === "spike" || isSaw) { respawnPlayer(); break; }
        levelWon = true; keys = {}; break;
    }
    if (player.y > FLOOR_Y + 300) respawnPlayer();
    const targetCamera = Math.max(0, player.x - canvas.width * 0.62);
    cameraX += (targetCamera - cameraX) * Math.min(1, 0.16 * step);
    // Follow the player upward, but never scroll below the floor view.
    const targetCameraY = clampCameraY(player.y - canvas.height * 0.6);
    cameraY += (targetCameraY - cameraY) * Math.min(1, 0.16 * step);
}


function draw() {
    if (playMode) drawPlay();
    else drawEditor();
}

function frame(timestamp) {
    const dt = lastFrame ? timestamp - lastFrame : 16.67;
    lastFrame = timestamp;
    sawSpin = timestamp / 1000 * 5;
    if (playMode) { updatePlay(dt); drawPlay(); }
    else if (objects.some(object => object.type === "saw")) drawEditor(); // keep saws spinning in the editor
    requestAnimationFrame(frame);
}

function getSavedLevels() {
    try { const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(parsed) ? parsed : []; }
    catch { return []; }
}
function autosaveDraft() {
    const draft = { name: levelName, objects: objects.map(o => ({ ...o })), layerCount, cameraX, cameraY, saveId: currentSaveId, updatedAt: Date.now() };
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); }
    catch (error) { console.warn("Could not autosave draft", error); }
}
function makeLevelExport(level) {
    return {
        format: "orange-platformer-level",
        version: 1,
        name: level.name || "Untitled Level",
        layerCount: Math.max(Number.isInteger(level.layerCount) ? level.layerCount : 1, ...(Array.isArray(level.objects) ? level.objects : []).map(layerOf)),
        objects: (Array.isArray(level.objects) ? level.objects : []).map(object => ({ ...object }))
    };
}

function exportLevel(level) {
    const data = JSON.stringify(makeLevelExport(level), null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = (level.name || "level").trim().replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "") || "level";
    link.href = url;
    link.download = `${safeName}.orangelevel.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeImportedObjects(rawObjects) {
    if (!Array.isArray(rawObjects)) throw new Error("The file does not contain a level object list.");
    const normalizedList = rawObjects.map((object, index) => {
        if (!object || !["block", "spike", "door", "start", "saw", "teleport"].includes(object.type) ||
            !Number.isFinite(object.x) || !Number.isFinite(object.y)) {
            throw new Error(`Object ${index + 1} is invalid.`);
        }
        const normalized = {
            ...object,
            x: Math.round(object.x),
            y: Math.round(object.y),
            w: Number.isFinite(object.w) && object.w > 0 ? object.w : (object.type === "saw" ? SAW_SIZE : GRID),
            h: Number.isFinite(object.h) && object.h > 0 ? object.h : (object.type === "saw" ? SAW_SIZE : GRID),
            rotation: Number.isFinite(object.rotation) ? ((object.rotation % 360) + 360) % 360 : 0
        };
        if (!HEX_COLOR.test(object.color || "")) delete normalized.color;
        normalized.layer = Number.isInteger(object.layer) && object.layer >= 1 ? Math.min(object.layer, MAX_LAYERS) : 1;
        normalized.id = Number.isFinite(object.id) ? object.id : 0;
        if (normalized.type === "teleport") {
            normalized.targetId = Number.isFinite(object.targetId) ? object.targetId : 0;
            normalized.visible = object.visible === true;
        }
        if (normalized.type !== "start") {
            normalized.collisions = {
                left: object.collisions?.left !== false,
                right: object.collisions?.right !== false,
                top: object.collisions?.top !== false,
                bottom: object.collisions?.bottom !== false
            };
        }
        if (normalized.type === "block") normalized.hideTouchingOutlines = object.hideTouchingOutlines === true;
        return normalized;
    });
    // Only one starting position is allowed; keep the last one in the file.
    const lastStart = normalizedList.map(object => object.type).lastIndexOf("start");
    return normalizedList.filter((object, index) => object.type !== "start" || index === lastStart);
}

function saveLevel(name, silent = false) {
    const saves = getSavedLevels();
    // Prefer the exact save ID from a loaded level. If the draft lost that ID,
    // fall back to the loaded level's name so Save still updates its existing entry.
    let entryIndex = currentSaveId ? saves.findIndex(save => save.id === currentSaveId) : -1;
    if (entryIndex < 0 && levelName && levelName !== "Untitled Level") {
        entryIndex = saves.findIndex(save => save.name === levelName);
        if (entryIndex >= 0) currentSaveId = saves[entryIndex].id;
    }
    if (entryIndex < 0 && silent) return false;

    if (typeof name === "string") {
        const cleanName = name.trim();
        if (!cleanName) {
            if (!silent) alert("Please enter a level name.");
            return false;
        }
        levelName = cleanName;
    }

    const entry = {
        id: entryIndex >= 0 ? saves[entryIndex].id : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        name: levelName,
        objects: objects.map(o => ({ ...o })),
        layerCount,
        updatedAt: Date.now()
    };
    if (entryIndex >= 0) saves[entryIndex] = entry;
    else saves.push(entry);

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
        currentSaveId = entry.id;
        autosaveDraft();
        if (!silent) {
            saveModal.style.display = "none";
            drawEditor();
        }
        return true;
    } catch (error) {
        if (!silent) alert("Could not save this level. Browser storage may be full.");
        return false;
    }
}

exportCurrentButton.addEventListener("click", () => {
    exportLevel({ name: levelName, objects, layerCount });
});

importLevelButton.addEventListener("click", () => importLevelInput.click());
importLevelInput.addEventListener("change", async () => {
    const file = importLevelInput.files && importLevelInput.files[0];
    if (!file) return;
    try {
        const parsed = JSON.parse(await file.text());
        const importedObjects = normalizeImportedObjects(parsed.objects);
        const importedName = typeof parsed.name === "string" && parsed.name.trim()
            ? parsed.name.trim().slice(0, 60)
            : file.name.replace(/\.orangelevel\.json$|\.json$/i, "").slice(0, 60) || "Imported Level";
        const saves = getSavedLevels();
        const entry = {
            id: `import-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            name: importedName,
            objects: importedObjects,
            updatedAt: Date.now()
        };
        saves.push(entry);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
        if (objects.length && !confirm(`Import "${importedName}" and load it? Your current level is kept in the autosave draft.`)) {
            openSaves();
            return;
        }
        autosaveDraft();
        objects = importedObjects.map(object => ({ ...object }));
        refreshLayerCount(parsed.layerCount);
        selectedObjects.clear();
        levelName = importedName;
        currentSaveId = entry.id;
        cameraX = 0; cameraY = 0;
        saveModal.style.display = "none";
        autosaveDraft();
        drawEditor();
    } catch (error) {
        alert(`Could not import this level: ${error.message || "Invalid level file."}`);
    } finally {
        importLevelInput.value = "";
    }
});

saveButton.addEventListener("click", () => {
    const saves = getSavedLevels();
    const alreadySaved = saves.some(save => save.id === currentSaveId) ||
        (levelName !== "Untitled Level" && saves.some(save => save.name === levelName));
    if (alreadySaved) {
        // Update the currently loaded save silently; the saves menu is only
        // needed when the user must name a brand-new level.
        saveLevel(levelName);
        return;
    }
    saveNameInput.value = levelName === "Untitled Level" ? "" : levelName;
    openSaves();
    saveNameInput.focus();
});

saveNameForm.addEventListener("submit", event => {
    event.preventDefault();
    saveLevel(saveNameInput.value);
});

document.getElementById("newLevelButton").addEventListener("click", () => {
    if (objects.length && !confirm("Start a new empty level? Your current work is kept in the autosave draft.")) return;
    autosaveDraft(); objects = []; layerCount = 1; activeLayer = 1; renderLayerButtons(); cameraX = 0; cameraY = 0; levelName = "Untitled Level"; currentSaveId = null; selectedObjects.clear(); autosaveDraft(); drawEditor();
});

document.getElementById("openSavesButton").addEventListener("click", openSaves);
document.getElementById("closeSavesButton").addEventListener("click", () => saveModal.style.display = "none");
saveModal.addEventListener("click", event => { if (event.target === saveModal) saveModal.style.display = "none"; });
function openSaves() {
    const saves = getSavedLevels().sort((a, b) => b.updatedAt - a.updatedAt);
    savesList.innerHTML = "";
    if (!saves.length) savesList.innerHTML = '<p id="emptySaves">No saved levels yet. Enter a name above to save your first one.</p>';
    for (const save of saves) {
        const row = document.createElement("div"); row.className = "save-entry";
        const label = document.createElement("span");
        label.textContent = `${save.name} · ${(save.objects || []).length} objects`;
        const actions = document.createElement("div"); actions.style.display = "flex"; actions.style.gap = "6px"; actions.style.flexWrap = "wrap";
        const loadButton = document.createElement("button"); loadButton.textContent = "Load";
        loadButton.addEventListener("click", () => {
            if (objects.length && !confirm("Load this save? Your current level is kept in the autosave draft.")) return;
            autosaveDraft();
            objects = Array.isArray(save.objects) ? save.objects.filter(o => Number.isFinite(o.y) && o.y < FLOOR_Y).map(o => ({
                ...o,
                ...(o.type === "block" && o.hideTouchingOutlines === undefined
                    ? { hideTouchingOutlines: save.hideSharedBlockOutlines === true }
                    : {}),
                ...(o.type !== "start" && !o.collisions
                    ? { collisions: { left: true, right: true, top: true, bottom: true } }
                    : {})
            })) : [];
            refreshLayerCount(save.layerCount);
            selectedObjects.clear();
            levelName = save.name || "Untitled Level";
            currentSaveId = save.id;
            cameraX = 0; cameraY = 0;
            saveModal.style.display = "none";
            autosaveDraft();
            drawEditor();
        });

        const exportButton = document.createElement("button"); exportButton.textContent = "Export"; exportButton.className = "secondary";
        exportButton.addEventListener("click", () => exportLevel(save));

        const renameButton = document.createElement("button"); renameButton.textContent = "Rename"; renameButton.className = "secondary";
        renameButton.addEventListener("click", () => {
            const editor = document.createElement("div"); editor.className = "rename-editor";
            const input = document.createElement("input"); input.className = "rename-input"; input.type = "text"; input.maxLength = 60; input.value = save.name;
            const confirmButton = document.createElement("button"); confirmButton.textContent = "Save";
            const cancelButton = document.createElement("button"); cancelButton.textContent = "Cancel"; cancelButton.className = "secondary";
            confirmButton.addEventListener("click", () => {
                const newName = input.value.trim();
                if (!newName) { input.focus(); return; }
                const latest = getSavedLevels();
                const index = latest.findIndex(item => item.id === save.id);
                if (index < 0) return openSaves();
                latest[index] = { ...latest[index], name: newName, updatedAt: Date.now() };
                localStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
                if (currentSaveId === save.id) {
                    levelName = newName;
                    autosaveDraft();
                }
                openSaves();
                drawEditor();
            });
            cancelButton.addEventListener("click", openSaves);
            editor.append(input, confirmButton, cancelButton);
            label.replaceWith(editor);
            input.focus(); input.select();
        });

        const deleteButton = document.createElement("button"); deleteButton.textContent = "Delete"; deleteButton.className = "secondary";
        deleteButton.addEventListener("click", () => {
            if (!confirm(`Delete "${save.name}"?`)) return;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(getSavedLevels().filter(item => item.id !== save.id)));
            if (currentSaveId === save.id) currentSaveId = null;
            openSaves();
        });
        actions.append(loadButton, exportButton, renameButton, deleteButton);
        row.append(label, actions);
        savesList.appendChild(row);
    }
    saveModal.style.display = "flex";
}

function restoreDraft() {
    try {
        const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
        if (draft && Array.isArray(draft.objects)) {
            objects = draft.objects.filter(o => Number.isFinite(o.x) && Number.isFinite(o.y) && o.y < FLOOR_Y).map(o => ({
                ...o,
                ...(o.type === "block" && o.hideTouchingOutlines === undefined
                    ? { hideTouchingOutlines: draft.hideSharedBlockOutlines === true }
                    : {}),
                ...(o.type !== "start" && !o.collisions
                    ? { collisions: { left: true, right: true, top: true, bottom: true } }
                    : {})
            }));
            refreshLayerCount(draft.layerCount);
            selectedObjects.clear();
            levelName = draft.name || "Untitled Level"; currentSaveId = draft.saveId || null; cameraX = Math.max(0, Number(draft.cameraX) || 0); cameraY = clampCameraY(Number(draft.cameraY) || 0);
        }
    } catch (error) { console.warn("Could not restore editor draft", error); }
}

function togglePlay() {
    if (!playMode) {
        // Save to the named saves list and draft before entering playtest.
        autosaveDraft();
        saveLevel(levelName, true); // Update the existing named save, if this level already has one.
        playMode = true;
        selectedObjects.clear();
        keys = {};
        respawnPlayer();
        playButton.textContent = "■ Back to Editor";
        blockTool.disabled = true; spikeTool.disabled = true; doorTool.disabled = true; startTool.disabled = true; sawTool.disabled = true; teleportTool.disabled = true;
        saveButton.disabled = true;
        drawPlay();
    } else {
        playMode = false;
        keys = {};
        playButton.textContent = "▶ Play";
        blockTool.disabled = false; spikeTool.disabled = false; doorTool.disabled = false; startTool.disabled = false; sawTool.disabled = false; teleportTool.disabled = false;
        saveButton.disabled = false;
        drawEditor();
    }
}
playButton.addEventListener("click", togglePlay);

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", " "].includes(key) && playMode) event.preventDefault();
    keys[key] = true;
});
document.addEventListener("keyup", event => { keys[event.key.toLowerCase()] = false; });
window.addEventListener("blur", () => { keys = {}; });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") autosaveDraft(); });
window.addEventListener("pagehide", autosaveDraft);
window.addEventListener("beforeunload", autosaveDraft);

restoreDraft();
setTool("block");
drawEditor();
requestAnimationFrame(frame);
