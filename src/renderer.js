// ---------------------------------------------------------------------------
// Character definitions
// Everything that differs between companions lives here, so adding a new one
// means adding one entry instead of editing if/else chains all over the file.
// ---------------------------------------------------------------------------
// All sheets are cut from the artist mockups by tools/sprites/extract.py with the same
// layout: 23 frames of 128x120, facing right, wheels on the bottom row.
const FRAMES = {
  idle: [0, 1, 2, 3], skate: [4, 5, 6, 7], trick: [8, 9, 10, 11], jump: [12], happy: [13], sleep: [14, 15],
  hungry: [16], sleepy: [17], bored: [18], sad: [19], sick: [20], celebrate: [21], surprised: [22],
};
const SHEET = { frameWidth: 128, frameHeight: 120, scale: 1, footRow: 119, frames: FRAMES };

const CHARACTERS = {
  pip: {
    ...SHEET,
    name: "Pip",
    accessoryFit: { eyes: { y: 0.7, dx: 2 } },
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
    accessoryFit: { hat: { size: 0.85, dx: 3 }, eyes: { y: 0.67, dx: 8 }, ears: { size: 1.1, dx: 6 } },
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
    accessoryFit: { eyes: { y: 0.7, size: 0.8, dx: 2 } },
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
    accessoryFit: { hat: { dx: 3 }, eyes: { y: 0.66, size: 0.8, dx: 8 }, ears: { dx: 6 } },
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
// Moods: worked out from the stats, checked in this order (first match wins).
// ---------------------------------------------------------------------------
const MOODS = [
  { id: "sick", label: "🤒 Feeling sick", test: (s) => s.hunger >= 95 || (s.hunger >= 85 && s.happy <= 15),
    lines: ["I don't feel so good...", "Ugh... I need food and a hug.", "*cough* ...feed me?"], notify: "is feeling sick. Some food would help!" },
  { id: "hungry", label: "🍽 Hungry", test: (s) => s.hunger >= 70,
    lines: ["My tummy is rumbling...", "Is it snack time? 🐟", "So... hungry..."], notify: "is hungry!" },
  { id: "sleepy", label: "🥱 Sleepy", test: (s) => s.energy <= 20,
    lines: ["*yawn* ...so sleepy...", "Too tired to skate...", "Nap time?"], notify: "is exhausted and needs a nap." },
  { id: "sad", label: "😢 Sad", test: (s) => s.happy <= 20,
    lines: ["Nobody wants to skate with me...", "*sniff*", "Can we play?"] },
  { id: "bored", label: "😐 Bored", test: (s) => s.happy <= 45,
    lines: ["Bored...", "Wanna see a trick?", "Let's do something!"] },
  { id: "fine", label: "😊 Feeling great", test: () => true, lines: [] },
];
const TIRED_MOODS = ["sick", "sleepy"];             // won't skate around
const NO_TRICK_MOODS = ["sick", "sleepy", "sad"];   // won't do tricks

// Per minute while the app is open (awake), and while it's closed (asleep).
const DRIFT_AWAKE = { hunger: 0.35, happy: -0.12, energy: -0.12 };
const DRIFT_AWAY = { hunger: 0.1, happy: -0.04, energy: 0.2 };
const MAX_AWAY_MINUTES = 3 * 24 * 60;

// ---------------------------------------------------------------------------
// Accessories (cut from the Pip mockup). One is worn at a time, per pet.
// `fit` places it relative to the head: size is a fraction of head width,
// y is how far below the top of the head its bottom (hats) or middle sits.
// ---------------------------------------------------------------------------
const ACCESSORIES = {
  "red-cap": { name: "Red Cap", price: 3, slot: "hat" },
  sunglasses: { name: "Shades", price: 5, slot: "eyes" },
  headphones: { name: "Phones", price: 8, slot: "ears" },
  beanie: { name: "Beanie", price: 10, slot: "hat" },
  crown: { name: "Crown", price: 15, slot: "hat" },
  "top-hat": { name: "Top Hat", price: 20, slot: "hat" },
  "wizard-hat": { name: "Wizard", price: 25, slot: "hat" },
};
const ACCESSORY_FIT = {
  hat: { size: 1.0, y: 0.32, dx: 0 },
  eyes: { size: 0.9, y: 0.55, dx: 0 },
  ears: { size: 1.25, y: 0.5, dx: 0 },
};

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
const closet = $("closet");
const starPop = $("star-pop");

// ---------------------------------------------------------------------------
// Storage (wrapped so a blocked/full localStorage never crashes the pet)
// ---------------------------------------------------------------------------
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } },
};

function clampStats(s) {
  for (const key of Object.keys(DEFAULT_STATS)) s[key] = Math.max(0, Math.min(100, Number(s[key]) || 0));
  return s;
}

// Returns the stats plus how many minutes passed since they were last saved,
// with that time applied (the pet "slept" while you were away).
function loadStats(characterId) {
  let saved = null;
  try {
    // "pip-save" is the pre-multi-character save key; keep reading it so old saves aren't lost.
    const raw = storage.get("pet-save-" + characterId) ?? (characterId === "pip" ? storage.get("pip-save") : null);
    saved = raw ? JSON.parse(raw) : null;
  } catch { /* corrupt save: fall back to defaults */ }
  const loaded = { ...DEFAULT_STATS, ...saved };
  const awayMinutes = saved?.savedAt ? Math.min(MAX_AWAY_MINUTES, Math.max(0, (Date.now() - saved.savedAt) / 60000)) : 0;
  for (const [key, perMinute] of Object.entries(DRIFT_AWAY)) loaded[key] += perMinute * awayMinutes;
  delete loaded.savedAt;
  return { stats: clampStats(loaded), awayMinutes };
}

function loadWardrobe() {
  let saved = null;
  try { saved = JSON.parse(storage.get("pet-wardrobe") || "null"); } catch { /* ignore */ }
  return { stars: 0, owned: [], wearing: {}, contentMinutes: 0, ...saved };
}
function saveWardrobe() { storage.set("pet-wardrobe", JSON.stringify(wardrobe)); }

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const savedCharacter = storage.get("selected-pet");
let characterId = CHARACTER_ORDER.includes(savedCharacter) ? savedCharacter : "pip";
let character = CHARACTERS[characterId];
let stats = loadStats(characterId).stats;
let wardrobe = loadWardrobe();
let mood = "fine";
const lastNotified = {};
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
  nextMoodLine: 0,
};

const spriteImages = {};
for (const [id, def] of Object.entries(CHARACTERS)) {
  const img = new Image();
  img.src = def.sprite;
  img.onerror = () => console.warn(`Sprite for ${def.name} failed to load: ${def.sprite}`);
  spriteImages[id] = img;
}
const accessoryImages = {};
for (const id of Object.keys(ACCESSORIES)) {
  const img = new Image();
  img.src = `assets/sprites/accessories/${id}.png`;
  accessoryImages[id] = img;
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
  drawAccessory(frame);
}

function drawAccessory(frame) {
  const id = wardrobe.wearing[characterId];
  const img = accessoryImages[id];
  const anchor = window.SPRITE_ANCHORS?.[characterId]?.[frame];
  if (!img || !img.complete || !img.naturalWidth || !anchor) return;
  const [cx, top, headWidth] = anchor;
  const slot = ACCESSORIES[id].slot;
  const fit = { ...ACCESSORY_FIT[slot], ...character.accessoryFit?.[slot] };
  const w = Math.round(headWidth * fit.size);
  const h = Math.round(img.naturalHeight * (w / img.naturalWidth));
  const x = Math.round(cx - w / 2 + fit.dx);
  const anchorY = top + headWidth * fit.y;
  const y = Math.round(slot === "hat" ? anchorY - h : anchorY - h / 2);
  ctx.drawImage(img, x, y, w, h);
}

function say(text, ms = 3200) {
  speech.textContent = text;
  speech.hidden = false;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => { speech.hidden = true; }, ms);
}

function renderStats() {
  clampStats(stats);
  for (const key of Object.keys(DEFAULT_STATS)) {
    $(key).style.width = stats[key] + "%";
    $(key + "-label").textContent = Math.round(stats[key]) + "%";
  }
  storage.set("pet-save-" + characterId, JSON.stringify({ ...stats, savedAt: Date.now() }));
  updateMood();
}

function moodInfo(id = mood) { return MOODS.find((m) => m.id === id); }
function linesFor(moodId) { return character.lines.moods?.[moodId] ?? moodInfo(moodId).lines; }
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

function updateMood({ announce = true } = {}) {
  const next = MOODS.find((m) => m.test(stats)).id;
  const previous = mood;
  mood = next;
  $("mood").textContent = moodInfo().label;
  $("mood").classList.toggle("low", mood !== "fine");
  if (next === previous || !announce) return;
  if (next === "fine") {
    if (state.pose !== "sleep") setPose("celebrate", 1400);
    say(`${character.name} is feeling better! 🎉`);
  } else {
    say(pick(linesFor(next)));
    notify(next);
  }
  state.nextMoodLine = Date.now() + 45000;
}

// A macOS notification when the pet really needs you (desktop app only, at most hourly per mood).
function notify(moodId) {
  const text = moodInfo(moodId).notify;
  if (!text || !window.petDesktop || typeof Notification === "undefined") return;
  if (Date.now() - (lastNotified[moodId] || 0) < 60 * 60000) return;
  lastNotified[moodId] = Date.now();
  try { new Notification(character.name, { body: `${character.name} ${text}` }); } catch { /* ignore */ }
}

function renderStars() {
  $("stars").textContent = "★ " + wardrobe.stars;
  $("closet-stars").textContent = "★ " + wardrobe.stars;
}

function earnStar() {
  wardrobe.stars += 1;
  saveWardrobe();
  renderStars();
  starPop.hidden = true;
  void starPop.offsetWidth; // restart the animation
  starPop.hidden = false;
  clearTimeout(earnStar.timer);
  earnStar.timer = setTimeout(() => { starPop.hidden = true; }, 1100);
  if (!closet.hidden) renderCloset();
}

// ---------------------------------------------------------------------------
// Poses & movement
// ---------------------------------------------------------------------------
// What the pet does when nothing else is going on: its mood pose if it's feeling low,
// otherwise skating (Desktop Mode and always-skating pets) or idling.
function restingPose() {
  if (TIRED_MOODS.includes(mood)) return mood;
  if (desktopMode || character.alwaysSkating) return "skate";
  return mood === "fine" ? "idle" : mood;
}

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
  if (!state.poseUntil && state.pose !== restingPose()) setPose(restingPose());

  // Every ~10s, resting pets go for a short skate, unless they're too tired or sick.
  const resting = !state.poseUntil && state.pose !== "skate";
  if (resting && t - state.lastSkate > 10500 && !TIRED_MOODS.includes(mood)) {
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
    if (character.doesTricks !== false && !NO_TRICK_MOODS.includes(mood) && state.pose === "skate" && t >= state.nextTrick) {
      state.nextTrick = t + 5000;
      setPose("trick", 620);
    }
  }
  if (desktopMode) state.x = petMaxX() / 2;

  // Grumble now and then while feeling low.
  if (mood !== "fine" && t > state.nextMoodLine && speech.hidden) {
    state.nextMoodLine = t + 40000 + Math.random() * 30000;
    say(pick(linesFor(mood)));
  }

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
// `refuse` returns a line when the pet won't do it right now; `deserved` says
// whether the action met a real need, which earns a star.
const ACTIONS = {
  feed: {
    change: { hunger: -35, happy: 8 }, pose: "happy", duration: 1200,
    refuse: (s) => (s.hunger < 10 ? "I'm stuffed! 😋" : null),
    deserved: (s) => s.hunger >= 40,
  },
  play: {
    change: { happy: 18, energy: -12 }, pose: "trick", duration: 1300,
    refuse: (s) => (mood === "sick" ? "I don't feel well enough to play..." : s.energy < 15 ? "Too tired... maybe after a nap?" : null),
    deserved: (s) => s.happy < 70,
  },
  nap: {
    change: { energy: 30, hunger: 5 }, pose: "sleep", duration: 2600, always: true,
    refuse: (s) => (s.energy > 95 ? "I'm not sleepy! Let's skate!" : null),
    deserved: (s) => s.energy < 50,
  },
};

function handleAction(name) {
  const action = ACTIONS[name];
  const refusal = action.refuse(stats);
  if (refusal) {
    say(refusal);
    setPose(mood === "fine" ? "surprised" : mood, 1200);
    return;
  }
  const deserved = action.deserved(stats);
  for (const [key, delta] of Object.entries(action.change)) stats[key] += delta;
  say(character.lines[name]);
  // The Mechanic stays focused on the banana and doesn't stop for feed/play animations.
  if (action.always || !character.hasBanana) setPose(action.pose, action.duration);
  renderStats();
  if (deserved) earnStar();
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
  const loaded = loadStats(id);
  stats = loaded.stats;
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
  updateMood({ announce: false });
  renderStats();
  if (!closet.hidden) renderCloset();
  if (loaded.awayMinutes >= 60 && mood !== "fine") say(`You're back! ${pick(linesFor(mood))}`);
  else if (greet) say(character.lines.hello);
  state.nextMoodLine = Date.now() + 30000;
}

// ---------------------------------------------------------------------------
// Closet
// ---------------------------------------------------------------------------
function renderCloset() {
  const wearing = wardrobe.wearing[characterId];
  const tiles = [`<button class="closet-item${wearing ? "" : " wearing"}" data-id="">
    <span class="none">∅</span>Nothing</button>`];
  for (const [id, item] of Object.entries(ACCESSORIES)) {
    const owned = wardrobe.owned.includes(id);
    const cls = owned ? (wearing === id ? " wearing" : "") : wardrobe.stars >= item.price ? " affordable" : " locked";
    const label = owned ? item.name : `★ ${item.price}`;
    tiles.push(`<button class="closet-item${cls}" data-id="${id}" title="${item.name}${owned ? "" : ` · ${item.price} stars`}"
      ${!owned && wardrobe.stars < item.price ? "disabled" : ""}><img src="assets/sprites/accessories/${id}.png" alt="">${label}</button>`);
  }
  $("closet-grid").innerHTML = tiles.join("");
}

function chooseAccessory(id) {
  if (id && !wardrobe.owned.includes(id)) {
    const item = ACCESSORIES[id];
    if (wardrobe.stars < item.price) return;
    wardrobe.stars -= item.price;
    wardrobe.owned.push(id);
    say(`Ooh, a ${item.name.toLowerCase()}! 🤩`);
    setPose("celebrate", 1400);
  }
  if (id) wardrobe.wearing[characterId] = id;
  else delete wardrobe.wearing[characterId];
  saveWardrobe();
  renderStars();
  renderCloset();
}

function toggleCloset(open = closet.hidden) {
  closet.hidden = !open;
  $("closet-button").classList.toggle("active", open);
  if (open) renderCloset();
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------
switchCharacterButton.onclick = () => {
  const next = CHARACTER_ORDER[(CHARACTER_ORDER.indexOf(characterId) + 1) % CHARACTER_ORDER.length];
  selectCharacter(next);
};
for (const name of Object.keys(ACTIONS)) $(name).onclick = () => handleAction(name);
$("closet-button").onclick = () => toggleCloset();
$("closet-close").onclick = () => toggleCloset(false);
$("closet-grid").onclick = (event) => {
  const tile = event.target.closest(".closet-item");
  if (tile && !tile.disabled) chooseAccessory(tile.dataset.id);
};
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

// Stats slowly drift while the pet is awake. Every 10 content minutes earns a star.
setInterval(() => {
  if (state.pose !== "sleep") {
    for (const [key, perMinute] of Object.entries(DRIFT_AWAKE)) stats[key] += perMinute;
  }
  renderStats();
  if (mood === "fine" && ++wardrobe.contentMinutes >= 10) {
    wardrobe.contentMinutes = 0;
    earnStar();
  }
}, 60000);
window.addEventListener("pagehide", () => renderStats());

renderStars();
selectCharacter(characterId, { greet: false });
say(speech.textContent);
requestAnimationFrame(tick);
