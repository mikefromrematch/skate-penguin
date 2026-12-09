// ---------------------------------------------------------------------------
// Character definitions
// Everything that differs between companions lives here, so adding a new one
// means adding one entry instead of editing if/else chains all over the file.
// ---------------------------------------------------------------------------
// All sheets are cut from the artist mockups by tools/sprites/extract.py with the same
// layout: 16 frames of 128x120, facing right, wheels on the bottom row.
const FRAMES = { idle: [0, 1, 2, 3], skate: [4, 5, 6, 7], trick: [8, 9, 10, 11], jump: [12], happy: [13], sleep: [14, 15] };
const SHEET = { frameWidth: 128, frameHeight: 120, scale: 1, footRow: 119, frames: FRAMES };

const CHARACTERS = {
  pip: {
    ...SHEET,
    name: "Pip",
    sprite: "assets/sprites/pip.png",
    skateSpeed: 0.055,
    lines: {
      hello: "Pip is back on the board! 🐧",
      feed: "Yum! Fish!! 🐟",
      play: "Check this out! 🛹",
      nap: "Zzz... sweet dreams",
      click: ["Boop!", "What's up?", "Skate or die!", "🐧"],
    },
  },
  shredasaurus: {
    ...SHEET,
    name: "Shredasaurus",
    sprite: "assets/sprites/shredasaurus.png",
    skateSpeed: 0.055,
    lines: {
      hello: "Shredasaurus is ready to shred! 😎",
      feed: "Dino-sized snack!! 🐟",
      play: "Witness the SHRED!! 🛹",
      nap: "Even legends need a nap...",
      click: ["Too cool. 😎", "ROAR means hello!", "Watch this trick!", "Tiny arms, BIG style."],
    },
  },
  mechanic: {
    ...SHEET,
    name: "The Mechanic",
    sprite: "assets/sprites/mechanic.png",
    skateSpeed: 0.026,
    alwaysSkating: true,
    doesTricks: false,
    hasBanana: true,
    frameMs: { skate: 220 },
    lines: {
      hello: "The Mechanic is chasing that banana! 🍌",
      feed: "Yum! Fish!! 🐟",
      play: "Check this out! 🛹",
      nap: "Zzz... sweet dreams",
      click: ["BANANA TIME! 🍌"],
    },
  },
  squeaks: {
    ...SHEET,
    name: "Squeaks",
    sprite: "assets/sprites/squeaks.png",
    skateSpeed: 0.038,
    alwaysSkating: true,
    frameMs: { skate: 190 },
    lines: {
      hello: "Squeaks is ready to tail-surf! 🐿️",
      feed: "Yum! Fish!! 🐟",
      play: "Check this out! 🛹",
      nap: "Zzz... sweet dreams",
      click: ["Tail-surf time!", "Hang ten! 🐿️", "Squeak squeak!", "Look at my tail!"],
    },
  },
};
const CHARACTER_ORDER = Object.keys(CHARACTERS);
const DEFAULT_FRAME_MS = { idle: 480, skate: 150, trick: 170, sleep: 650 };
const GROUND_HEIGHT = 4;
const DEFAULT_STATS = { hunger: 20, happy: 80, energy: 90 };

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const canvas = $("penguin");
const ctx = canvas.getContext("2d");
const pet = $("pet");
const speech = $("speech");
const banana = $("banana");
const scene = document.querySelector(".scene");
const switchCharacterButton = $("switch-character");
const dragHandle = $("drag-handle");

// ---------------------------------------------------------------------------
// Storage (wrapped so a blocked/full localStorage never crashes the pet)
// ---------------------------------------------------------------------------
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } },
};

function loadStats(characterId) {
  let saved = null;
  try {
    // "pip-save" is the pre-multi-character save key; keep reading it so old saves aren't lost.
    const raw = storage.get("pet-save-" + characterId) ?? (characterId === "pip" ? storage.get("pip-save") : null);
    saved = raw ? JSON.parse(raw) : null;
  } catch { /* corrupt save: fall back to defaults */ }
  return { ...DEFAULT_STATS, ...saved };
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const savedCharacter = storage.get("selected-pet");
let characterId = CHARACTER_ORDER.includes(savedCharacter) ? savedCharacter : "pip";
let character = CHARACTERS[characterId];
let stats = loadStats(characterId);
let desktopMode = false;
let desktopDirection = 1;

const state = {
  pose: "idle",
  poseUntil: 0,
  x: 0,
  direction: 1,
  lastSkate: Date.now(),
  nextTrick: 0,
  lastFrame: 0,
};

const spriteImages = {};
for (const [id, def] of Object.entries(CHARACTERS)) {
  const img = new Image();
  img.src = def.sprite;
  img.onerror = () => console.warn(`Sprite for ${def.name} failed to load: ${def.sprite}`);
  spriteImages[id] = img;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function petWidth() { return character.frameWidth * character.scale; }
function petMaxX() { return Math.max(0, scene.clientWidth - petWidth()); }
function centerPet() { state.x = petMaxX() / 2; }

// Size the canvas and wrapper to the current character and stand it on the ground.
function layoutCharacter() {
  const w = petWidth();
  const h = character.frameHeight * character.scale;
  canvas.width = character.frameWidth;
  canvas.height = character.frameHeight;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  pet.style.width = w + "px";
  pet.style.height = h + "px";
  const emptyRowsBelowFeet = character.frameHeight - 1 - character.footRow;
  pet.style.bottom = GROUND_HEIGHT - emptyRowsBelowFeet * character.scale + "px";
}

function currentFrames() {
  return character.frames[state.pose] || character.frames.idle;
}

function drawPet(now) {
  const img = spriteImages[characterId];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!img.complete || !img.naturalWidth) return;
  const sequence = currentFrames();
  const ms = character.frameMs?.[state.pose] ?? DEFAULT_FRAME_MS[state.pose] ?? 210;
  const frame = sequence[Math.floor(now / ms) % sequence.length];
  const { frameWidth: fw, frameHeight: fh } = character;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, frame * fw, 0, fw, fh, 0, 0, fw, fh);
}

function say(text, ms = 3200) {
  speech.textContent = text;
  speech.hidden = false;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => { speech.hidden = true; }, ms);
}

function renderStats() {
  for (const key of Object.keys(DEFAULT_STATS)) {
    stats[key] = Math.max(0, Math.min(100, stats[key]));
    $(key).style.width = stats[key] + "%";
    $(key + "-label").textContent = Math.round(stats[key]) + "%";
  }
  storage.set("pet-save-" + characterId, JSON.stringify(stats));
}

// ---------------------------------------------------------------------------
// Poses & movement
// ---------------------------------------------------------------------------
function restingPose() { return character.alwaysSkating ? "skate" : "idle"; }

function setPose(pose, duration = 0) {
  state.pose = pose;
  state.poseUntil = duration ? Date.now() + duration : 0;
  const isSkating = pose === "skate" || pose === "trick";
  // In Pet Mode the pet moves inside the scene; only Desktop Mode moves the native window.
  window.petDesktop?.setSkating(desktopMode && isSkating);
  pet.classList.toggle("sleeping", pose === "sleep");
  pet.classList.toggle("skating", isSkating);
  pet.classList.toggle("jumping", pose === "jump");
}

function tick(now) {
  const t = Date.now();
  if (state.poseUntil && t > state.poseUntil) setPose(restingPose());

  // Every ~10s, idle pets go for a short skate (if they have the energy).
  if (state.pose === "idle" && t - state.lastSkate > 10500 && stats.energy > 15) {
    state.lastSkate = t;
    state.nextTrick = t + 1450;
    setPose("skate", 2900);
  }

  const elapsed = state.lastFrame ? Math.min(40, now - state.lastFrame) : 16;
  state.lastFrame = now;

  // In Desktop Mode the whole window moves, so the pet stays put inside it.
  if (!desktopMode && (state.pose === "skate" || state.pose === "trick")) {
    state.x += state.direction * elapsed * character.skateSpeed;
    const maxX = petMaxX();
    if (state.x >= maxX) { state.x = maxX; state.direction = -1; }
    if (state.x <= 0) { state.x = 0; state.direction = 1; }
    if (character.doesTricks !== false && state.pose === "skate" && t >= state.nextTrick) {
      state.nextTrick = t + 5000;
      setPose("trick", 620);
    }
  }
  if (desktopMode) state.x = petMaxX() / 2;

  if (character.hasBanana && !banana.hidden) {
    const bananaX = state.x + (state.direction > 0 ? petWidth() - 20 : -16);
    banana.style.left = Math.max(0, Math.min(scene.clientWidth - 25, bananaX)) + "px";
  }

  const facing = desktopMode ? desktopDirection : state.direction;
  pet.style.left = state.x + "px";
  canvas.style.transform = `scaleX(${facing})`;
  drawPet(now);
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
const ACTIONS = {
  feed: { change: { hunger: -35, happy: 8 }, pose: "happy", duration: 1200 },
  play: { change: { happy: 18, energy: -12 }, pose: "trick", duration: 1300 },
  nap: { change: { energy: 30, hunger: 5 }, pose: "sleep", duration: 2600, always: true },
};

function handleAction(name) {
  const action = ACTIONS[name];
  for (const [key, delta] of Object.entries(action.change)) stats[key] += delta;
  renderStats();
  say(character.lines[name]);
  // The Mechanic stays focused on the banana and doesn't stop for feed/play animations.
  if (action.always || !character.hasBanana) setPose(action.pose, action.duration);
}

function onPetClick() {
  if (suppressPetClick) { suppressPetClick = false; return; }
  stats.happy += 3;
  renderStats();
  const lines = character.lines.click;
  say(lines[Math.floor(Math.random() * lines.length)]);
  if (character.hasBanana) {
    banana.classList.remove("banana-grabbed");
    void banana.offsetWidth; // restart the CSS animation
    banana.classList.add("banana-grabbed");
    setTimeout(() => banana.classList.remove("banana-grabbed"), 650);
    setPose("jump", 720);
  } else {
    setPose("jump", 650);
  }
}

function petTitle() {
  if (desktopMode) return `Drag ${character.name} around your desktop · Toggle Desktop Mode to show controls`;
  return character.hasBanana ? "Click to jump for the banana!" : `Click ${character.name}!`;
}

function selectCharacter(id, { greet = true } = {}) {
  characterId = id;
  character = CHARACTERS[id];
  storage.set("selected-pet", id);
  stats = loadStats(id);
  state.direction = 1;
  layoutCharacter();
  centerPet();
  setPose(restingPose());
  pet.classList.toggle("mechanic", id === "mechanic");
  pet.classList.toggle("squeaks", id === "squeaks");
  banana.hidden = !character.hasBanana;
  $("brand-name").textContent = character.name.toUpperCase();
  const next = CHARACTERS[CHARACTER_ORDER[(CHARACTER_ORDER.indexOf(id) + 1) % CHARACTER_ORDER.length]];
  switchCharacterButton.textContent = "Switch Pet ↻";
  switchCharacterButton.title = "Switch to " + next.name;
  pet.title = petTitle();
  renderStats();
  if (greet) say(character.lines.hello);
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------
switchCharacterButton.onclick = () => {
  const next = CHARACTER_ORDER[(CHARACTER_ORDER.indexOf(characterId) + 1) % CHARACTER_ORDER.length];
  selectCharacter(next);
};
for (const name of Object.keys(ACTIONS)) $(name).onclick = () => handleAction(name);
pet.onclick = onPetClick;
pet.onkeydown = (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    pet.click();
  }
};

if (!window.petDesktop) {
  // Browser demo: there is no native window to close, minimize or drag.
  $("close").hidden = true;
  $("minimize").hidden = true;
  dragHandle.style.cursor = "default";
  document.querySelector("footer").textContent = "Click your pet to interact · Progress saves automatically";
}
$("close").onclick = () => window.petDesktop?.close();
$("minimize").onclick = () => window.petDesktop?.minimize();

// Window dragging: by the title bar in Pet Mode, by the pet itself in Desktop Mode.
let dragging = false;
let petDragging = false;
let suppressPetClick = false;
let lastX = 0;
let lastY = 0;
function beginDrag(event) { dragging = true; lastX = event.screenX; lastY = event.screenY; }
dragHandle.addEventListener("mousedown", (event) => {
  if (event.target.closest("button")) return;
  beginDrag(event);
});
pet.addEventListener("mousedown", (event) => {
  if (!desktopMode || event.button !== 0) return;
  petDragging = true;
  suppressPetClick = false;
  window.petDesktop?.beginDrag();
  beginDrag(event);
});
window.addEventListener("mousemove", (event) => {
  if (!dragging) return;
  const dx = event.screenX - lastX;
  const dy = event.screenY - lastY;
  if (petDragging && (dx || dy)) suppressPetClick = true;
  window.petDesktop?.drag(dx, dy);
  lastX = event.screenX;
  lastY = event.screenY;
});
window.addEventListener("mouseup", () => {
  dragging = false;
  if (petDragging) {
    petDragging = false;
    window.petDesktop?.endDrag();
  }
});

window.petDesktop?.onDesktopMode((enabled) => {
  desktopMode = enabled;
  document.body.classList.toggle("desktop-mode", desktopMode);
  state.poseUntil = 0;
  setPose(desktopMode ? "skate" : restingPose());
  centerPet();
  dragHandle.style.cursor = desktopMode ? "default" : "grab";
  pet.style.cursor = desktopMode ? "grab" : "pointer";
  pet.title = petTitle();
});
window.petDesktop?.onDesktopDirection((direction) => { desktopDirection = direction; });

// Stats slowly drift while the pet is awake.
setInterval(() => {
  if (state.pose !== "sleep") {
    stats.hunger += 0.35;
    stats.happy -= 0.12;
    stats.energy -= 0.08;
  }
  renderStats();
}, 60000);

selectCharacter(characterId, { greet: false });
say(speech.textContent);
requestAnimationFrame(tick);
