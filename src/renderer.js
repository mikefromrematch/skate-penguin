// ---------------------------------------------------------------------------
// Character definitions
// Everything that differs between companions lives here, so adding a new one
// means adding one entry instead of editing if/else chains all over the file.
// ---------------------------------------------------------------------------
// All sheets are cut from the artist mockups by tools/sprites/extract.py with the same
// layout: 24 frames of 128x120, facing right, wheels on the bottom row.
const FRAMES = {
  idle: [0, 1, 2, 3], skate: [4, 5, 6, 7], trick: [8, 9, 10, 11], jump: [12], happy: [13], sleep: [14, 15],
  hungry: [16], sleepy: [17], bored: [18], sad: [19], sick: [20], celebrate: [21], surprised: [22], fall: [23],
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
    tumbles: true,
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
    tumbles: true,
    noBoard: "Squeaks surfs on his tail, so there's no board to paint.",
    frameMs: { skate: 190 },
    lines: {
      hello: "Squeaks is ready to tail-surf! 🐿️",
      feed: "Yum! Fish!! 🐟",
      play: "Check this out! 🛹",
      nap: "Zzz... sweet dreams",
      click: ["Tail-surf time!", "Hang ten! 🐿️", "Squeak squeak!", "Look at my tail!"],
    },
  },
  embers: {
    ...SHEET,
    name: "Embers",
    accessoryFit: { eyes: { size: 0.8, dx: 3 } },
    sprite: "assets/sprites/embers.png",
    skateSpeed: 0.04,
    alwaysSkating: true,
    tumbles: true,
    noBoard: "Embers hops along on paws, so there's no board to paint.",
    frameMs: { skate: 170 },
    lines: {
      hello: "Embers is fired up and ready to roll! 🔥",
      feed: "Crunchy apple! My favourite! 🍎",
      play: "Watch my tail spin! 🔥",
      nap: "Curling up in my tail... zzz",
      click: ["Hi hi hi!", "Fluffiest tail in the club! 🔥", "*happy chirp*", "Wanna race?"],
      moods: {
        hungry: ["Is there bamboo? Or apples? 🍎", "My tummy is rumbling...", "Snack o'clock?"],
      },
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
// Board skins (cut from the Pip and Shredasaurus mockups), painted onto each pet's deck.
const BOARDS = {
  lightning: { name: "Bolt", price: 6 },
  checker: { name: "Checker", price: 8 },
  camo: { name: "Camo", price: 10 },
  skull: { name: "Skull", price: 12 },
  flame: { name: "Flame", price: 14 },
  star: { name: "Star", price: 16 },
  rainbow: { name: "Rainbow", price: 20 },
};
const MAX_STREAK_BONUS = 5;

// Skate Jam (the Play mini-game): jump cones, grab snacks.
const GAME = { seconds: 30, lives: 3, petX: 14, jumpSpeed: 0.39, gravity: 0.0012, minSpeed: 0.11, maxSpeed: 0.2 };
const SNACK_SPRITES = ["assets/sprites/acorn.png", "assets/sprites/banana.png"];
const WIPEOUT_CHANCE = 1 / 7;   // chance a trick ends in a fall
const POKES_TO_TICKLE = 5;       // clicks within 3s that make the pet jump in surprise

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
const gameLayer = $("game-layer");
const gameHud = $("game-hud");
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
  return { stars: 0, owned: [], wearing: {}, boardOn: {}, contentMinutes: 0, streak: { last: "", count: 0 }, ...saved };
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
  wipeout: false,
  pokes: [],
};
const game = { active: false };

const spriteImages = {};
for (const [id, def] of Object.entries(CHARACTERS)) {
  const img = new Image();
  img.src = def.sprite;
  img.onerror = () => console.warn(`Sprite for ${def.name} failed to load: ${def.sprite}`);
  spriteImages[id] = img;
}
const boardImages = {};
for (const id of Object.keys(BOARDS)) {
  const img = new Image();
  img.src = `assets/sprites/boards/${id}.png`;
  boardImages[id] = img;
}
const skinnedSheets = {};

// The pet's sprite sheet with its board skin painted on (built once per pet and skin).
// Uses only drawImage, so it also works where reading pixels back is blocked.
function sheetFor(id) {
  const base = spriteImages[id];
  const board = wardrobe.boardOn[id];
  const decks = window.SPRITE_DECKS?.[id];
  const tex = boardImages[board];
  if (!board || !decks || !tex || !tex.complete || !tex.naturalWidth || !base.complete || !base.naturalWidth) return base;
  const key = id + "|" + board;
  if (!skinnedSheets[key]) skinnedSheets[key] = paintBoard(base, tex, decks);
  return skinnedSheets[key];
}

function paintBoard(base, tex, decks) {
  const sheet = document.createElement("canvas");
  sheet.width = base.naturalWidth;
  sheet.height = base.naturalHeight;
  const g = sheet.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(base, 0, 0);
  // Skip the rounded, transparent ends and edges of the top-down deck art.
  const tw = tex.naturalWidth, th = tex.naturalHeight;
  const u0 = 0.07, uw = 0.86, v0 = 0.22, vh = 0.56;
  decks.forEach((runs, frame) => {
    if (!runs.length) return;
    const ox = frame * SHEET.frameWidth;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [y, a, b] of runs) { x0 = Math.min(x0, a); x1 = Math.max(x1, b); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const bw = x1 - x0, bh = y1 - y0;
    const lowest = {};
    for (const [y, a, b] of runs) {
      g.drawImage(tex, tw * (u0 + uw * (a - x0) / bw), th * (v0 + vh * (y - y0) / bh), Math.max(1, tw * uw * (b - a) / bw), Math.max(1, th * vh / bh),
        ox + a, y, b - a, 1);
      for (let x = a; x < b; x++) lowest[x] = Math.max(lowest[x] ?? -1, y);
    }
    // Shade the underside so the deck keeps its edge.
    g.fillStyle = "rgba(0, 0, 0, 0.38)";
    for (const [x, y] of Object.entries(lowest)) g.fillRect(ox + Number(x), y, 1, 1);
  });
  return sheet;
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
  const img = sheetFor(characterId);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (img instanceof HTMLImageElement && (!img.complete || !img.naturalWidth)) return;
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
  const streak = wardrobe.streak.count > 1 ? `🔥${wardrobe.streak.count} ` : "";
  $("stars").textContent = streak + "★ " + wardrobe.stars;
  $("closet-stars").textContent = "★ " + wardrobe.stars;
}

function earnStar(count = 1) {
  wardrobe.stars += count;
  starPop.textContent = `+${count} ★`;
  sound("star");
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
  pet.classList.toggle("jumping", pose === "jump" && !game.active);
  pet.classList.toggle("tumbling", pose === "fall" && !!character.tumbles);
}

function tick(now) {
  const t = Date.now();
  const elapsed = state.lastFrame ? Math.min(40, now - state.lastFrame) : 16;
  state.lastFrame = now;

  if (game.active) gameTick(elapsed, t);
  else lifeTick(elapsed, t);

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

// Everyday behaviour: resting, skate trips, tricks (and the odd wipeout), grumbling.
function lifeTick(elapsed, t) {
  if (state.poseUntil && t > state.poseUntil) {
    if (state.wipeout) {
      state.wipeout = false;
      setPose("fall", 900);
      say(pick(["Oops! 😵", "Whoa—", "Bailed it!", "I meant to do that."]));
      sound("fall");
    } else {
      setPose(restingPose());
    }
  }
  if (!state.poseUntil && state.pose !== restingPose()) setPose(restingPose());

  // Every ~10s, resting pets go for a short skate, unless they're too tired or sick.
  const resting = !state.poseUntil && state.pose !== "skate";
  if (resting && t - state.lastSkate > 10500 && !TIRED_MOODS.includes(mood)) {
    state.lastSkate = t;
    state.nextTrick = t + 1450;
    setPose("skate", 2900);
  }

  // In Desktop Mode the whole window moves, so the pet stays put inside it.
  if (!desktopMode && (state.pose === "skate" || state.pose === "trick")) {
    state.x += state.direction * elapsed * character.skateSpeed;
    const maxX = petMaxX();
    if (state.x >= maxX) { state.x = maxX; state.direction = -1; }
    if (state.x <= 0) { state.x = 0; state.direction = 1; }
    if (character.doesTricks !== false && !NO_TRICK_MOODS.includes(mood) && state.pose === "skate" && t >= state.nextTrick) {
      state.nextTrick = t + 5000;
      setPose("trick", 620);
      state.wipeout = Math.random() < WIPEOUT_CHANCE;
    }
  }
  if (desktopMode) state.x = petMaxX() / 2;

  // Grumble now and then while feeling low.
  if (mood !== "fine" && t > state.nextMoodLine && speech.hidden) {
    state.nextMoodLine = t + 40000 + Math.random() * 30000;
    say(pick(linesFor(mood)));
  }
}

// ---------------------------------------------------------------------------
// Skate Jam mini-game
// ---------------------------------------------------------------------------
// A little pixel traffic cone, drawn once.
const CONE_SRC = (() => {
  const c = document.createElement("canvas");
  c.width = 14; c.height = 18;
  const g = c.getContext("2d");
  const px = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  for (let y = 1; y < 15; y++) {
    const half = 1 + Math.floor((y * 4) / 14);
    px(6 - half, y, half * 2 + 2, 1, "#293858");
    px(7 - half, y, half * 2, 1, (y >= 5 && y < 7) || (y >= 10 && y < 12) ? "#fff8e8" : "#f5862e");
  }
  px(3, 0, 8, 1, "#293858");
  px(0, 15, 14, 3, "#293858");
  px(1, 15, 12, 2, "#e0621c");
  return c.toDataURL();
})();

function startGame() {
  toggleCloset(false);
  Object.assign(game, {
    active: true, start: Date.now(), score: 0, lives: GAME.lives, y: 0, vy: 0, items: [],
    nextCone: Date.now() + 1400, nextSnack: Date.now() + 2400, hurtUntil: 0,
  });
  gameLayer.innerHTML = "";
  banana.hidden = true;   // the Mechanic's banana would look like a snack you can't catch
  scene.classList.add("game-on");
  document.body.classList.add("playing");
  state.direction = 1;
  state.x = GAME.petX;
  state.wipeout = false;
  setPose("skate");
  say("Click or press Space to jump! 🛹", 2600);
  gameHud.hidden = false;
  renderHud();
}

function gameJump() {
  if (!game.active || game.y > 0 || Date.now() < game.hurtUntil - 500) return;
  game.vy = GAME.jumpSpeed;
  sound("jump");
}

function addItem(kind) {
  const el = document.createElement("img");
  el.className = "game-item " + kind;
  el.src = kind === "cone" ? CONE_SRC : pick(SNACK_SPRITES);
  el.alt = "";
  gameLayer.append(el);
  const item = { kind, el, x: scene.clientWidth + 10, y: 0, w: 14, h: 18 };
  if (kind === "snack") Object.assign(item, { y: 42 + Math.random() * 30, w: 22, h: 22 });
  game.items.push(item);
}

function renderHud() {
  const left = Math.max(0, Math.ceil(GAME.seconds - (Date.now() - game.start) / 1000));
  $("game-score").textContent = "★ " + game.score;
  $("game-lives").textContent = "♥".repeat(game.lives) + "♡".repeat(GAME.lives - game.lives);
  $("game-time").textContent = left + "s";
}

function gameTick(elapsed, t) {
  const progress = Math.min(1, (t - game.start) / (GAME.seconds * 1000));
  const speed = GAME.minSpeed + (GAME.maxSpeed - GAME.minSpeed) * progress;

  // Jump physics.
  if (game.y > 0 || game.vy > 0) {
    game.vy -= GAME.gravity * elapsed;
    game.y = Math.max(0, game.y + game.vy * elapsed);
    if (game.y === 0) game.vy = 0;
  }

  if (t > game.nextCone) {
    addItem("cone");
    game.nextCone = t + 1150 + Math.random() * 900;
  }
  if (t > game.nextSnack) {
    addItem("snack");
    game.nextSnack = t + 1700 + Math.random() * 1600;
  }

  // The pet's body inside its 128px frame (roughly the middle third).
  const bodyLeft = state.x + 46, bodyRight = state.x + 84;
  for (const item of game.items) {
    item.x -= speed * elapsed;
    item.el.style.transform = `translate(${Math.round(item.x)}px, ${-Math.round(item.y)}px)`;
    if (item.done) continue;
    const overlaps = item.x < bodyRight && item.x + item.w > bodyLeft;
    if (item.kind === "cone") {
      if (overlaps && game.y < item.h - 4 && t > game.hurtUntil) {
        item.done = true;
        item.el.classList.add("knocked");
        game.lives -= 1;
        game.hurtUntil = t + 1100;
        setPose("fall", 700);
        say(pick(["Ouch!", "Whoa! 😵", "Didn't see that one!", "My board!"]), 1400);
        sound("fall");
      } else if (item.x + item.w < bodyLeft) {
        item.done = true;
        game.score += 1;
      }
    } else if (overlaps && game.y + 10 < item.y + item.h && game.y + 80 > item.y) {
      item.done = true;
      item.el.remove();
      game.score += 2;
      sound("coin");
    }
  }
  game.items = game.items.filter((item) => item.x > -40 && item.el.isConnected);

  if (!state.poseUntil || t > state.poseUntil) {
    state.poseUntil = 0;
    state.pose = game.y > 0 ? "jump" : "skate";
  }
  canvas.style.translate = `0 ${-Math.round(game.y)}px`;   // the shadow stays on the ground
  renderHud();

  if (game.lives <= 0 || progress >= 1) endGame();
}

function endGame({ quiet = false } = {}) {
  if (!game.active) return;
  game.active = false;
  scene.classList.remove("game-on");
  document.body.classList.remove("playing");
  gameHud.hidden = true;
  gameLayer.innerHTML = "";
  canvas.style.translate = "";
  banana.hidden = !character.hasBanana;
  centerPet();
  if (quiet) { setPose(restingPose()); return; }
  const stars = Math.min(5, Math.floor(game.score / 5));
  wardrobe.best ??= {};
  const best = game.score > (wardrobe.best[characterId] || 0);
  if (best) wardrobe.best[characterId] = game.score;
  saveWardrobe();
  stats.happy += 10 + Math.min(20, game.score);
  stats.energy -= 12;
  setPose(stars ? "celebrate" : "happy", 1600);
  renderStats();
  if (stars) earnStar(stars);
  say(`Score ${game.score}!${stars ? ` +${stars} ★` : ""}${best && game.score ? " New best! 🏆" : ""}`, 4200);
}

// ---------------------------------------------------------------------------
// Sound: tiny synthesized blips (no audio files), with a mute switch.
// ---------------------------------------------------------------------------
let audio = null;
let muted = storage.get("muted") === "1";
function sound(name) {
  if (muted) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch { return; }
  const now = audio.currentTime;
  const tone = (freq, at, dur, type = "square", volume = 0.05, slideTo = 0) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + at + dur);
    gain.gain.setValueAtTime(volume, now + at);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(now + at);
    osc.stop(now + at + dur + 0.02);
  };
  ({
    jump: () => tone(330, 0, 0.16, "square", 0.04, 660),
    star: () => { tone(988, 0, 0.09); tone(1319, 0.08, 0.2); },
    coin: () => { tone(880, 0, 0.06); tone(1175, 0.05, 0.12); },
    munch: () => { tone(190, 0, 0.07, "triangle", 0.09, 110); tone(210, 0.11, 0.07, "triangle", 0.09, 110); },
    fall: () => tone(420, 0, 0.35, "sawtooth", 0.04, 90),
    boop: () => tone(620, 0, 0.08, "sine", 0.08),
    squeak: () => tone(1500, 0, 0.12, "sine", 0.05, 2300),
    snore: () => tone(110, 0, 0.5, "triangle", 0.05, 80),
  })[name]?.();
}
function renderMute() {
  $("mute").textContent = muted ? "🔇" : "🔊";
  $("mute").title = muted ? "Sound off" : "Sound on";
}

// ---------------------------------------------------------------------------
// Day and night: the sky follows your clock, and pets tire faster late at night.
// ---------------------------------------------------------------------------
function skyFor(hour) {
  if (hour >= 6 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 18) return "day";
  if (hour >= 18 && hour < 20) return "dusk";
  return "night";
}
function isNight() { return skyFor(new Date().getHours()) === "night"; }
function updateSky() {
  const sky = skyFor(new Date().getHours());
  for (const name of ["dawn", "day", "dusk", "night"]) scene.classList.toggle("sky-" + name, name === sky);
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
    start: () => startGame(),
    refuse: (s) => (mood === "sick" ? "I don't feel well enough to play..." : s.energy < 15 ? "Too tired... maybe after a nap?" : null),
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
  if (action.start) { action.start(); return; }
  const deserved = action.deserved(stats);
  for (const [key, delta] of Object.entries(action.change)) stats[key] += delta;
  say(character.lines[name]);
  sound(name === "feed" ? "munch" : "snore");
  // The Mechanic stays focused on the banana and doesn't stop for feed/play animations.
  if (action.always || !character.hasBanana) setPose(action.pose, action.duration);
  renderStats();
  if (deserved) earnStar();
}

function onPetClick() {
  if (suppressPetClick) { suppressPetClick = false; return; }
  if (game.active) return;   // the scene's pointerdown already made it jump
  const t = Date.now();
  state.pokes = state.pokes.filter((at) => t - at < 3000).concat(t);
  if (state.pokes.length >= POKES_TO_TICKLE) {
    state.pokes = [];
    setPose("surprised", 1100);
    say(pick(["Hey! That tickles! 😆", "Okay, okay, I'm awake!", "Poke war?!"]));
    sound("squeak");
    return;
  }
  stats.happy += 3;
  renderStats();
  sound(characterId === "squeaks" ? "squeak" : "boop");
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

// Daily check-in: coming back on consecutive days earns a growing bonus.
function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function checkStreak() {
  const today = localDay();
  if (wardrobe.streak.last === today) return;
  const yesterday = localDay(new Date(Date.now() - 86400000));
  wardrobe.streak = { last: today, count: wardrobe.streak.last === yesterday ? wardrobe.streak.count + 1 : 1 };
  const bonus = Math.min(MAX_STREAK_BONUS, wardrobe.streak.count);
  earnStar(bonus);
  say(wardrobe.streak.count > 1 ? `Day ${wardrobe.streak.count} in a row! +${bonus} ★ 🔥` : "Welcome back! Here's a daily star ★");
}

// ---------------------------------------------------------------------------
// Closet
// ---------------------------------------------------------------------------
let closetTab = "hats";
const CLOSET_TABS = {
  hats: { items: ACCESSORIES, folder: "accessories", worn: "wearing", none: "Nothing" },
  boards: { items: BOARDS, folder: "boards", worn: "boardOn", none: "Classic" },
};

function renderCloset() {
  const tab = CLOSET_TABS[closetTab];
  for (const button of document.querySelectorAll(".closet-tabs button")) button.classList.toggle("active", button.dataset.tab === closetTab);
  const noBoard = closetTab === "boards" && character.noBoard;
  $("closet-hint").textContent = noBoard ? `${character.noBoard} Boards you buy work on the others.`
    : "Earn stars by looking after your pet, then dress them up.";
  const current = wardrobe[tab.worn][characterId];
  const tiles = [`<button class="closet-item${current ? "" : " wearing"}" data-id="" ${noBoard ? "disabled" : ""}>
    <span class="none">∅</span>${tab.none}</button>`];
  for (const [id, item] of Object.entries(tab.items)) {
    const owned = wardrobe.owned.includes(id);
    const cls = owned ? (current === id ? " wearing" : "") : wardrobe.stars >= item.price ? " affordable" : " locked";
    const label = owned ? item.name : `★ ${item.price}`;
    const disabled = (!owned && wardrobe.stars < item.price) || (noBoard && owned);
    tiles.push(`<button class="closet-item${cls}" data-id="${id}" title="${item.name}${owned ? "" : ` · ${item.price} stars`}"
      ${disabled ? "disabled" : ""}><img src="assets/sprites/${tab.folder}/${id}.png" alt="">${label}</button>`);
  }
  $("closet-grid").innerHTML = tiles.join("");
}

function chooseItem(id) {
  const tab = CLOSET_TABS[closetTab];
  if (id && !wardrobe.owned.includes(id)) {
    const item = tab.items[id];
    if (wardrobe.stars < item.price) return;
    wardrobe.stars -= item.price;
    wardrobe.owned.push(id);
    say(closetTab === "boards" ? `A ${item.name.toLowerCase()} deck! Sick! 🛹` : `Ooh, a ${item.name.toLowerCase()}! 🤩`);
    setPose("celebrate", 1400);
    sound("star");
  }
  if (!(closetTab === "boards" && character.noBoard)) {
    if (id) wardrobe[tab.worn][characterId] = id;
    else delete wardrobe[tab.worn][characterId];
  }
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
scene.addEventListener("pointerdown", (event) => {
  if (!game.active) return;
  event.preventDefault();
  gameJump();
});
window.addEventListener("keydown", (event) => {
  if (!game.active) return;
  if (event.key === " " || event.key === "ArrowUp") { event.preventDefault(); gameJump(); }
  if (event.key === "Escape") endGame({ quiet: true });
});
$("mute").onclick = () => {
  muted = !muted;
  storage.set("muted", muted ? "1" : "0");
  renderMute();
  sound("boop");
};
$("closet-close").onclick = () => toggleCloset(false);
$("closet-grid").onclick = (event) => {
  const tile = event.target.closest(".closet-item");
  if (tile && !tile.disabled) chooseItem(tile.dataset.id);
};
for (const button of document.querySelectorAll(".closet-tabs button")) {
  button.onclick = () => { closetTab = button.dataset.tab; renderCloset(); };
}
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
  endGame({ quiet: true });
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
  if (state.pose !== "sleep" && !game.active) {
    for (const [key, perMinute] of Object.entries(DRIFT_AWAKE)) stats[key] += perMinute;
    if (isNight()) stats.energy -= 0.15;   // late nights are tiring
  }
  updateSky();
  checkStreak();
  if (isNight() && mood === "fine" && speech.hidden && Math.random() < 0.15) {
    say(pick(["It's getting late... 🌙", "*yawn* Look at the stars!", "Night skate? Or... bed?"]));
  }
  renderStats();
  if (mood === "fine" && ++wardrobe.contentMinutes >= 10) {
    wardrobe.contentMinutes = 0;
    earnStar();
  }
}, 60000);
window.addEventListener("pagehide", () => renderStats());

renderStars();
renderMute();
updateSky();
selectCharacter(characterId, { greet: false });
say(speech.textContent);
checkStreak();
requestAnimationFrame(tick);
