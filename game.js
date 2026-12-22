(() => {
  "use strict";

  const SAVE_KEY = "cogcremental-jeu-v1";
  const TAU = Math.PI * 2;
  const ROOT_RADIUS = 56;
  const GEAR_RADIUS = 34;
  const MAX_MAIN_FORCE = 1000;
  const MAX_MAIN_RPM = 1000;
  const MAX_CAMERA_OFFSET = 100;
  const DEFAULT_MAIN_FORCE = 2.4;
  const DEFAULT_MAX_RPM = 21;
  const LEGACY_GEARS = {
    standard: { size: 1, weight: 0.7, color: "#8998a7" },
    small: { size: 0.5, weight: 0.45, color: "#82a4bd" },
    mini: { size: 0.25, weight: 0.3, color: "#82b6a0" },
    large: { size: 1.5, weight: 1.05, color: "#c79850" },
    giant: { size: 2, weight: 1.6, color: "#a68bd1" },
    energyGenerator: { size: 1, weight: 0.8, color: "#79b989" },
    prestigeGenerator: { size: 1, weight: 1.2, color: "#a68bd1" },
    toggle: { size: 1, weight: 0.75, color: "#d67f70" },
    reinforced: { size: 1.26, weight: 1.8, color: "#c79850" },
    planetary: { size: 1.4, weight: 1.4, color: "#a68bd1" }
  };
  const TAU_FORMAT = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
  const canvas = document.querySelector("#machine-canvas");
  const ctx = canvas.getContext("2d");
  const stage = document.querySelector("#machine-stage");
  const hint = document.querySelector("#stage-hint");
  const hoverLabel = document.querySelector("#gear-hover-name");
  const trashTarget = document.querySelector("#gear-trash-target");
  const cancelPlacementButton = document.querySelector("#cancel-placement-button");
  const saveButton = document.querySelector("#save-button");
  const resetButton = document.querySelector("#reset-button");
  const gearForm = document.querySelector("#gear-form");
  const sizeInput = document.querySelector("#gear-size");
  const weightInput = document.querySelector("#gear-weight");
  const colorInput = document.querySelector("#gear-color");
  const creatorHint = document.querySelector("#creator-hint");
  const forceInput = document.querySelector("#main-force");
  const forceValue = document.querySelector("#force-value");
  const maxRpmInput = document.querySelector("#main-max-rpm");
  const maxRpmValue = document.querySelector("#max-rpm-value");
  const toast = document.querySelector("#toast");

  function createInitialState() {
    return {
      level: 0,
      best: {},
      gears: [{
        id: 0, type: "core", nx: 0.5, ny: 0.52, angle: 0,
        parentId: null, depth: 0, rotationProgress: 0
      }],
      nextId: 1,
      rotations: 0,
      mainSpeed: 0,
      mainForce: DEFAULT_MAIN_FORCE,
      maxRpm: DEFAULT_MAX_RPM,
      cameraX: 0,
      cameraY: 0,
      selectedGear: null,
      movingGearId: null,
      hoveredGearId: null
    };
  }

  const state = createInitialState();
  let width = 0;
  let height = 0;
  let dpr = 1;
  let pointer = { x: 0, y: 0 };
  let panPointer = null;
  let spaceDown = false;
  let movingOrigin = null;
  let lastTime = performance.now();
  let lastSave = lastTime;
  let lastUiUpdate = 0;
  let toastTimer;
  let saveBlocked = false;

  const LEVELS = [
    { name: "Même sens", text: "Amenez une roue sur la cible, tournant dans le même sens que le moteur.", dx: 150, dy: 0, ratio: null, dir: 1 },
    { name: "Accélérer", text: "Cible : vitesse ×3,3, même sens. La taille de la dernière roue compte.", dx: -125, dy: 0, ratio: 3.29, dir: 1 },
    { name: "Sur le même axe", text: "Nouveau : la pose coaxiale. Cible : ×6,6, même sens.", dx: 0, dy: -130, ratio: 6.59, dir: 1 },
    { name: "La chaîne", text: "Nouveau : la chaîne relie à distance sans inverser le sens. Cible : ×1,6, même sens.", dx: 140, dy: -120, ratio: 1.65, dir: 1 },
    { name: "La vis sans fin", text: "Nouveau : la vis divise la vitesse par 10. Cible : ×0,1, même sens.", dx: -100, dy: 100, ratio: 0.1, dir: 1 }
  ];

  function targetPoint(level) {
    const motor = gearCenter(state.gears[0]);
    return { x: motor.x + level.dx, y: motor.y + level.dy };
  }

  function checkLevel() {
    const level = LEVELS[state.level];
    if (!level || state.mainSpeed < 0.3 || state.movingGearId !== null) return;
    const at = targetPoint(level);
    const solved = state.gears.some((gear) => {
      if (gear.id === 0) return false;
      const c = gearCenter(gear);
      const ratio = getSignedRatio(gear);
      return Math.hypot(c.x - at.x, c.y - at.y) < 32 && Math.sign(ratio) === level.dir &&
        (level.ratio === null || Math.abs(Math.abs(ratio) / level.ratio - 1) < 0.04);
    });
    if (!solved) return;
    const count = state.gears.length - 1;
    const mass = state.gears.reduce((sum, gear) => sum + (gear.id ? gear.weight : 0), 0);
    const old = state.best[state.level];
    state.best[state.level] = {
      count: Math.min(count, old?.count ?? count),
      mass: Math.min(mass, old?.mass ?? mass)
    };
    const message = `Réussi avec ${count} roue(s), ${TAU_FORMAT.format(mass)} kg !`;
    loadLevel(state.level + 1);
    showToast(message);
  }

  function loadLevel(index) {
    state.level = index;
    state.gears = [state.gears[0]];
    state.selectedGear = null;
    state.hoveredGearId = null;
    state.cameraX = 0;
    state.cameraY = 0;
    spaceDown = false;
    cancelPlacementButton.hidden = true;
    renderLevel();
    save();
  }

  function renderLevel() {
    const level = LEVELS[state.level];
    const best = state.best[state.level];
    document.querySelector("#level-title").textContent = level ?
      `Niveau ${state.level + 1}/${LEVELS.length} : ${level.name}` : "Atelier libre";
    document.querySelector("#level-text").textContent = level ?
      level.text + (best ? ` Record : ${best.count} roue(s), ${TAU_FORMAT.format(best.mass)} kg.` : "") :
      "Tous les niveaux sont terminés, toutes les pièces sont à vous.";
    document.querySelector("#level-select").value = `${state.level}`;
    const unlocked = Math.max(state.level, ...Object.keys(state.best).map((k) => Number(k) + 1));
    [...document.querySelector("#level-select").options].forEach((option) => {
      option.disabled = Number(option.value) > unlocked;
    });
    const kind = document.querySelector("#gear-kind");
    kind.options[1].disabled = state.level < 3;
    kind.options[2].disabled = state.level < 4;
    kind.value = "spur";
  }

  const idleHint = '<span class="hint-key">ESPACE</span> = tourner · glisser le fond = carte · flèches = naviguer · bord = engrener · axe = coaxial';
  const placingHint = '<span class="hint-key">POSE</span> cliquez sur le bord ou l’axe d’une roue · Échap = annuler';
  const panningHint = '<span class="hint-key">CARTE</span> relâchez pour terminer · flèches = naviguer';

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2300);
  }

  function save() {
    if (saveBlocked) return false;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        saveVersion: 5,
        level: state.level,
        best: state.best,
        rotations: state.rotations,
        mainForce: state.mainForce,
        maxRpm: state.maxRpm,
        cameraX: state.cameraX,
        cameraY: state.cameraY,
        gears: state.gears.filter((gear) => gear.id !== 0)
      }));
      return true;
    } catch (error) {
      saveBlocked = true;
      console.error("Could not persist the CogCremental workshop.", error);
      showToast("Échec de sauvegarde : les sauvegardes automatiques sont suspendues.");
      return false;
    }
  }

  function normalizeGear(gear) {
    if (!gear || !Number.isInteger(gear.id) || gear.id <= 0 ||
        !Number.isFinite(gear.nx) || !Number.isFinite(gear.ny) ||
        gear.nx < -MAX_CAMERA_OFFSET || gear.nx > 1 + MAX_CAMERA_OFFSET ||
        gear.ny < -MAX_CAMERA_OFFSET || gear.ny > 1 + MAX_CAMERA_OFFSET) return null;
    const legacy = LEGACY_GEARS[gear.type] || LEGACY_GEARS.standard;
    const size = Number.isFinite(gear.size) ? gear.size : legacy.size;
    const weight = Number.isFinite(gear.weight) ? gear.weight :
      Number.isFinite(gear.mass) ? gear.mass : legacy.weight;
    const color = typeof gear.color === "string" && /^#[\da-f]{6}$/i.test(gear.color) ?
      gear.color : legacy.color;
    if (size < 0.25 || size > 2 || weight < 0.1 || weight > 20) return null;
    return {
      id: gear.id,
      type: "custom",
      kind: ["chain", "worm"].includes(gear.kind) ? gear.kind : "spur",
      size,
      weight,
      color,
      nx: gear.nx,
      ny: gear.ny,
      angle: Number.isFinite(gear.angle) ? gear.angle : 0,
      originAngle: Number.isFinite(gear.originAngle) ? gear.originAngle : 0,
      parentId: Number.isInteger(gear.parentId) ? gear.parentId : 0,
      depth: Number.isInteger(gear.depth) && gear.depth >= 0 ? gear.depth : 1,
      coaxial: gear.coaxial === true,
      rotationProgress: Number.isFinite(gear.rotationProgress) ?
        Math.max(0, gear.rotationProgress) % 1 : 0
    };
  }

  function readSave() {
    let raw;
    try {
      raw = localStorage.getItem(SAVE_KEY);
    } catch (error) {
      saveBlocked = true;
      console.error("Could not read the CogCremental workshop.", error);
      showToast("La sauvegarde est inaccessible ; les sauvegardes automatiques sont suspendues.");
      return;
    }
    if (!raw) return;

    let saved;
    try {
      saved = JSON.parse(raw);
    } catch (error) {
      saveBlocked = true;
      console.error("Could not parse the CogCremental save.", error);
      showToast("Sauvegarde illisible : atelier chargé à zéro, sauvegarde automatique suspendue.");
      return;
    }
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      saveBlocked = true;
      console.error("The CogCremental save has an invalid top-level shape.");
      showToast("Sauvegarde invalide : atelier chargé à zéro, sauvegarde automatique suspendue.");
      return;
    }

    if (Number.isFinite(saved.rotations) && saved.rotations >= 0) {
      state.rotations = saved.rotations;
    }
    if (Number.isFinite(saved.mainForce) &&
        saved.mainForce >= 0.1 && saved.mainForce <= MAX_MAIN_FORCE) {
      state.mainForce = saved.mainForce;
    }
    if (Number.isInteger(saved.maxRpm) && saved.maxRpm >= 5 && saved.maxRpm <= MAX_MAIN_RPM) {
      state.maxRpm = saved.maxRpm;
    }
    if (Number.isFinite(saved.cameraX)) {
      state.cameraX = Math.max(-MAX_CAMERA_OFFSET, Math.min(MAX_CAMERA_OFFSET, saved.cameraX));
    }
    if (Number.isFinite(saved.cameraY)) {
      state.cameraY = Math.max(-MAX_CAMERA_OFFSET, Math.min(MAX_CAMERA_OFFSET, saved.cameraY));
    }
    if (Number.isInteger(saved.level)) state.level = Math.max(0, Math.min(LEVELS.length, saved.level));
    if (saved.best && typeof saved.best === "object") state.best = saved.best;
    const uniqueGears = [...new Map(
      (Array.isArray(saved.gears) ? saved.gears : [])
        .map(normalizeGear)
        .filter(Boolean)
        .map((gear) => [gear.id, gear])
    ).values()];
    const hasOldRootPosition = Number.isFinite(saved.saveVersion) && saved.saveVersion <= 3 &&
      uniqueGears.some((gear) => gear.parentId === 0 && gear.coaxial && gear.nx < 0.35);
    if ((Number.isFinite(saved.saveVersion) && saved.saveVersion < 3) || hasOldRootPosition) {
      for (const gear of uniqueGears) {
        gear.nx = Math.max(0.02, Math.min(0.98, 0.5 + (gear.nx - 0.28) * 0.65));
      }
    }
    state.gears = [state.gears[0], ...uniqueGears];
    const connectedIds = new Set([0]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const gear of state.gears) {
        if (gear.id !== 0 && connectedIds.has(gear.parentId) && !connectedIds.has(gear.id)) {
          connectedIds.add(gear.id);
          changed = true;
        }
      }
    }
    state.gears = state.gears.filter((gear) => connectedIds.has(gear.id));
    state.nextId = Math.max(1, ...state.gears.map((gear) => gear.id + 1));
  }

  function gearRadius(gear) {
    return gear.id === 0 ? ROOT_RADIUS : gear.size * GEAR_RADIUS;
  }

  function gearCenter(gear) {
    return {
      x: (gear.nx + state.cameraX) * width,
      y: (gear.ny + state.cameraY) * height
    };
  }

  // Rapport signé par rapport au moteur (positif = même sens)
  function getSignedRatio(gear, seen = new Set()) {
    if (gear.id === 0) return 1;
    if (seen.has(gear.id)) return 0;
    seen.add(gear.id);
    const parent = state.gears.find((candidate) => candidate.id === gear.parentId);
    if (!parent) return 0;
    const ratio = getSignedRatio(parent, seen);
    if (gear.coaxial) return ratio;
    if (gear.kind === "worm") return ratio / 10;
    const sign = gear.kind === "chain" ? 1 : -1;
    return sign * ratio * gearRadius(parent) / gearRadius(gear);
  }

  function getGearSpeedRatio(gear) {
    return Math.abs(getSignedRatio(gear));
  }

  function getGearAngularSpeed(gear) {
    return -state.mainSpeed * getSignedRatio(gear);
  }

  function getTorqueDemand() {
    const gearLoad = state.gears.reduce((sum, gear) => {
      if (gear.id === 0) return sum;
      return sum + gear.weight * 0.18 * getGearSpeedRatio(gear);
    }, 0);
    return 1.2 + gearLoad + Math.min(state.mainSpeed * 0.1, 0.35);
  }

  function isManualActive() {
    return spaceDown;
  }

  function shadeColor(hex, factor) {
    const value = Number.parseInt(hex.slice(1), 16);
    const channels = [16, 8, 0].map((shift) =>
      Math.min(255, Math.round(((value >> shift) & 255) * factor))
    );
    return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  }

  function getGearLabel(gear) {
    if (gear.id === 0) return "Moteur";
    return `Engrenage · taille ${TAU_FORMAT.format(gear.size)} · ${TAU_FORMAT.format(gear.weight)} kg`;
  }

  function getBranchIds(gearId) {
    const branch = new Set([gearId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const gear of state.gears) {
        if (branch.has(gear.parentId) && !branch.has(gear.id)) {
          branch.add(gear.id);
          grew = true;
        }
      }
    }
    return branch;
  }

  function findPlacement(x, y, template, ignoredGearId = null) {
    const radius = template.size * GEAR_RADIUS;
    const available = state.gears.filter((gear) => gear.id !== ignoredGearId);
    if (template.kind === "chain") {
      const edge = (gear) => {
        const c = gearCenter(gear);
        return Math.hypot(x - c.x, y - c.y) - gearRadius(gear) - radius;
      };
      const parent = [...available].sort((a, b) => edge(a) - edge(b))[0];
      if (!parent || edge(parent) < 8 || edge(parent) > 220 ||
          available.some((gear) => edge(gear) < 0)) return null;
      return { x, y, parent, coaxial: false };
    }

    const coaxialTarget = (template.kind === "worm" || state.level < 2) ? null :
      [...available].reverse().find((gear) => {
      const center = gearCenter(gear);
      return Math.hypot(x - center.x, y - center.y) < Math.max(12, gearRadius(gear) * 0.32);
    });

    if (coaxialTarget) {
      const targetCenter = gearCenter(coaxialTarget);
      const axisGears = available.filter((gear) => {
        const center = gearCenter(gear);
        return Math.hypot(center.x - targetCenter.x, center.y - targetCenter.y) < 2;
      });
      const parent = axisGears.find((gear) => Math.abs(gearRadius(gear) - radius) > 0.5);
      if (!parent) return { invalid: "size" };
      if (targetCenter.x < radius + 8 || targetCenter.x > width - radius - 8 ||
          targetCenter.y < radius + 8 || targetCenter.y > height - radius - 8) {
        return { invalid: "edge" };
      }
      return { x: targetCenter.x, y: targetCenter.y, parent, coaxial: true };
    }

    let best = null;
    for (const gear of available) {
      const center = gearCenter(gear);
      const dx = x - center.x;
      const dy = y - center.y;
      const distance = Math.hypot(dx, dy) || 1;
      const targetDistance = gearRadius(gear) + radius - 2;
      const candidate = {
        x: center.x + dx / distance * targetDistance,
        y: center.y + dy / distance * targetDistance,
        parent: gear,
        error: Math.abs(distance - targetDistance),
        coaxial: false
      };
      if (candidate.error > 70 ||
          candidate.x < radius + 8 || candidate.x > width - radius - 8 ||
          candidate.y < radius + 8 || candidate.y > height - radius - 8) continue;
      const collides = available.some((other) => {
        const otherCenter = gearCenter(other);
        return Math.hypot(otherCenter.x - candidate.x, otherCenter.y - candidate.y) <
          (gearRadius(other) + radius) * 0.84;
      });
      if (!collides && (!best || candidate.error < best.error)) best = candidate;
    }
    return best;
  }

  function updateCreatorHint(message, isError = false) {
    creatorHint.textContent = message;
    creatorHint.classList.toggle("error", isError);
  }

  function placeGear(x, y) {
    const moving = state.movingGearId === null ? null :
      state.gears.find((gear) => gear.id === state.movingGearId);
    const template = moving || state.selectedGear;
    if (!template) return false;
    const placement = findPlacement(x, y, template, moving?.id ?? null);
    if (!placement || placement.invalid) {
      const message = placement?.invalid === "size" ?
        "Pour une pose coaxiale, choisissez une taille différente de celle des roues déjà sur l’axe." :
        placement?.invalid === "edge" ?
          "L’engrenage ne tient pas à cet emplacement." :
          "Emplacement impossible : cliquez près du bord ou de l’axe d’une roue.";
      showToast(message);
      return false;
    }

    if (moving) {
      moving.nx = placement.x / width - state.cameraX;
      moving.ny = placement.y / height - state.cameraY;
      moving.parentId = placement.parent.id;
      moving.depth = placement.parent.depth + (placement.coaxial ? 0 : 1);
      moving.coaxial = placement.coaxial;
      state.movingGearId = null;
      movingOrigin = null;
      state.hoveredGearId = moving.id;
      showToast("Engrenage déplacé.");
    } else {
      state.gears.push({
        ...template,
        id: state.nextId++,
        type: "custom",
        nx: placement.x / width - state.cameraX,
        ny: placement.y / height - state.cameraY,
        angle: placement.parent.angle || 0,
        originAngle: -(placement.parent.angle || 0),
        parentId: placement.parent.id,
        depth: placement.parent.depth + (placement.coaxial ? 0 : 1),
        coaxial: placement.coaxial,
        rotationProgress: 0
      });
      state.selectedGear = null;
      cancelPlacementButton.hidden = true;
      hint.innerHTML = idleHint;
      updateCreatorHint("Engrenage ajouté à la zone. Modifiez les réglages pour créer une autre pièce.");
      showToast(placement.coaxial ?
        "Engrenage monté sur le même axe." : "Engrenage installé dans la transmission.");
    }
    renderUi();
    save();
    return true;
  }

  function removeGear(gear) {
    if (gear.id === 0) return;
    const descendants = getBranchIds(gear.id);
    const removedCount = descendants.size;
    state.gears = state.gears.filter((candidate) => !descendants.has(candidate.id));
    state.movingGearId = null;
    state.hoveredGearId = null;
    movingOrigin = null;
    showToast(`${removedCount} engrenage${removedCount > 1 ? "s" : ""} supprimé${removedCount > 1 ? "s" : ""}.`);
    renderUi();
    save();
  }

  function gearAt(x, y) {
    return [...state.gears].sort((a, b) => gearRadius(a) - gearRadius(b)).find((gear) => {
      const center = gearCenter(gear);
      return Math.hypot(center.x - x, center.y - y) < gearRadius(gear) * 0.87;
    });
  }

  function drawGrid() {
    ctx.fillStyle = "#111812";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#ffffff08";
    ctx.lineWidth = 1;
    const spacing = 26;
    const gridOffsetX = (state.cameraX * width % spacing + spacing) % spacing;
    const gridOffsetY = (state.cameraY * height % spacing + spacing) % spacing;
    for (let x = gridOffsetX; x < width; x += spacing) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = gridOffsetY; y < height; y += spacing) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    const glow = ctx.createRadialGradient(
      width * 0.5, height * 0.5, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.65
    );
    glow.addColorStop(0, "#e4ae4c0c");
    glow.addColorStop(1, "#e4ae4c00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawGear(gear, alpha = 1) {
    const center = gearCenter(gear);
    const radius = gearRadius(gear);
    const color = gear.id === 0 ? "#d8a64d" : gear.color;
    const teeth = gear.id === 0 ? 16 : Math.max(12, Math.round(radius / 2.5));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(center.x, center.y);
    ctx.rotate(gear.angle || 0);
    ctx.shadowColor = "#0009";
    ctx.shadowBlur = gear.id === 0 ? 18 : 10;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    for (let i = 0; i < teeth * 4; i++) {
      const angle = i / (teeth * 4) * TAU;
      const segment = i % 4;
      const toothRadius = segment === 0 || segment === 3 ? radius * 0.87 : radius;
      const px = Math.cos(angle) * toothRadius;
      const py = Math.sin(angle) * toothRadius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const gradient = ctx.createLinearGradient(-radius, -radius, radius, radius);
    gradient.addColorStop(0, shadeColor(color, 1.35));
    gradient.addColorStop(0.48, shadeColor(color, 0.85));
    gradient.addColorStop(1, shadeColor(color, 0.42));
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = gear.id === 0 ? 2 : 1.5;
    ctx.strokeStyle = gear.id === 0 ? "#f1c778" : `${color}dd`;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.72, 0, TAU);
    ctx.strokeStyle = "#111812aa";
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius * 0.6, Math.sin(angle) * radius * 0.6, radius * 0.035, 0, TAU);
      ctx.fillStyle = "#111812cc";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.37, 0, TAU);
    ctx.fillStyle = "#171b21";
    ctx.fill();
    ctx.strokeStyle = gear.id === 0 ? "#e1b45f" : `${color}cc`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.11, 0, TAU);
    ctx.fillStyle = gear.id === 0 ? "#e8b95f" : shadeColor(color, 1.2);
    ctx.fill();
    ctx.save();
    ctx.rotate((gear.originAngle || 0) - Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius * 2 / 3);
    ctx.strokeStyle = gear.id === 0 ? "#fff0c4" : "#f2dfb6d9";
    ctx.lineWidth = gear.id === 0 ? 1.5 : 1;
    ctx.setLineDash([2, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, -radius * 2 / 3, radius * 0.035, 0, TAU);
    ctx.fillStyle = "#fff0c4";
    ctx.fill();
    ctx.restore();
    if (gear.kind === "worm") {
      ctx.strokeStyle = "#fff0c4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let t = 0; t < 3 * TAU; t += 0.2) {
        const d = radius * 0.6 * t / (3 * TAU);
        ctx.lineTo(Math.cos(t) * d, Math.sin(t) * d);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMotor() {
    const motor = state.gears[0];
    const c = gearCenter(motor);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillStyle = "#8f3b2e";
    ctx.strokeStyle = "#f08a5d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * TAU / 6) * 39, Math.sin(i * TAU / 6) * 39);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    [[5, -24], [-13, 4], [-1, 4], [-5, 24], [13, -4], [1, -4]].forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath(); ctx.fill();
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("MOTEUR", 0, ROOT_RADIUS + 16);
    ctx.restore();
  }

  function drawTarget() {
    const level = LEVELS[state.level];
    if (!level) return;
    const at = targetPoint(level);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = "#7fe0c2";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(at.x, at.y, 22, 0, TAU); ctx.stroke();
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(level.ratio ? `×${TAU_FORMAT.format(level.ratio)}` : "◎", at.x, at.y - 28);
    ctx.restore();
  }

  function getChainPosition(gear) {
    let position = 0;
    let current = gear;
    const seen = new Set();
    while (current.id !== 0) {
      if (seen.has(current.id)) return 0;
      seen.add(current.id);
      current = state.gears.find((candidate) => candidate.id === current.parentId);
      if (!current) return 0;
      position += 1;
    }
    return position;
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGrid();
    for (const gear of state.gears) {
      if (gear.parentId === null || gear.id === state.movingGearId) continue;
      const parent = state.gears.find((candidate) => candidate.id === gear.parentId);
      if (!parent) continue;
      const a = gearCenter(parent);
      const b = gearCenter(gear);
      if (gear.coaxial) {
        ctx.beginPath();
        ctx.arc(a.x, a.y, 3, 0, TAU);
        ctx.fillStyle = "#f0c16b99";
        ctx.fill();
      } else if (gear.kind === "chain") {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = "#b9c0c4";
        ctx.lineWidth = 6;
        ctx.setLineDash([7, 4]);
        ctx.lineDashOffset = state.gears[0].angle * ROOT_RADIUS;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      } else {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = "#e3ad4b26";
        ctx.setLineDash([3, 5]);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const highlightedId = state.movingGearId ?? state.hoveredGearId;
    if (highlightedId !== null) {
      const branch = getBranchIds(highlightedId);
      for (const gear of state.gears) {
        if (!branch.has(gear.id) || gear.id === state.movingGearId) continue;
        const center = gearCenter(gear);
        ctx.beginPath();
        ctx.arc(center.x, center.y, gearRadius(gear) + 7, 0, TAU);
        ctx.fillStyle = gear.id === highlightedId ? "#e6a84522" : "#8bc9c71a";
        ctx.fill();
        ctx.strokeStyle = gear.id === highlightedId ? "#e6a845aa" : "#8bc9c766";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    [...state.gears]
      .filter((gear) => gear.id !== 0 && gear.id !== state.movingGearId)
      .sort((a, b) => getChainPosition(b) - getChainPosition(a))
      .forEach((gear) => drawGear(gear));

    const moving = state.movingGearId === null ? null :
      state.gears.find((gear) => gear.id === state.movingGearId);
    const template = state.selectedGear || moving;
    if (template) {
      const candidate = findPlacement(pointer.x, pointer.y, template, moving?.id ?? null);
      if (candidate && !candidate.invalid) {
        const parentCenter = gearCenter(candidate.parent);
        ctx.beginPath();
        ctx.arc(parentCenter.x, parentCenter.y, gearRadius(candidate.parent) + 7, 0, TAU);
        ctx.fillStyle = "#e6a84514";
        ctx.fill();
        ctx.strokeStyle = "#e6a84588";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      const ghostCenter = candidate && !candidate.invalid ? candidate : pointer;
      drawGear({
        ...template,
        id: -1,
        nx: ghostCenter.x / width - state.cameraX,
        ny: ghostCenter.y / height - state.cameraY
      }, candidate && !candidate.invalid ? 0.5 : 0.3);
    }

    const root = state.gears.find((gear) => gear.id === 0);
    if (root) { drawGear(root); drawMotor(); }
    drawTarget();
  }

  function renderUi() {
    document.querySelector("#speed-value").textContent =
      (Math.abs(state.mainSpeed) * 60 / TAU).toFixed(1);
    document.querySelector("#rotation-value").textContent =
      TAU_FORMAT.format(Math.floor(state.rotations));
    const totalWeight = state.gears.reduce((sum, gear) =>
      sum + (gear.id === 0 ? 0 : gear.weight), 0);
    document.querySelector("#weight-value").textContent = `${TAU_FORMAT.format(totalWeight)} kg`;
    document.querySelector("#machine-status").textContent =
      state.mainSpeed > 0.08 ? "EN ROTATION" : "EN ATTENTE";
    document.querySelector(".stage-badge").classList.toggle("running", state.mainSpeed > 0.08);
    forceInput.value = `${state.mainForce}`;
    forceValue.textContent = `${TAU_FORMAT.format(state.mainForce)} TQ`;
    maxRpmInput.value = `${state.maxRpm}`;
    maxRpmValue.textContent = `${state.maxRpm} tr/min`;
  }

  function updateHoverLabel(gear) {
    if (!gear || state.movingGearId !== null) {
      hoverLabel.hidden = true;
      return;
    }
    hoverLabel.textContent = getGearLabel(gear);
    hoverLabel.style.left = `${Math.max(120, Math.min(width - 120, pointer.x))}px`;
    hoverLabel.style.top = `${Math.max(45, pointer.y - 10)}px`;
    hoverLabel.hidden = false;
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    draw();
  }

  function update(dt) {
    const demand = getTorqueDemand();
    const maxSpeed = state.maxRpm * TAU / 60;
    const targetSpeed = isManualActive() ?
      maxSpeed * Math.min(1, state.mainForce / Math.max(demand, 0.01)) : 0;
    if (targetSpeed > state.mainSpeed) {
      state.mainSpeed += (targetSpeed - state.mainSpeed) * Math.min(1, dt * 4);
    } else {
      state.mainSpeed = Math.max(targetSpeed, state.mainSpeed - 1.15 * dt);
    }
    state.mainSpeed = Math.min(state.mainSpeed, maxSpeed);

    state.gears[0].angle -= state.mainSpeed * dt;
    for (const gear of state.gears) {
      if (gear.id !== 0) gear.angle += getGearAngularSpeed(gear) * dt;
    }
    const mainRotations = state.mainSpeed * dt / TAU;
    state.rotations += mainRotations;
    for (const gear of state.gears) {
      const rotations = mainRotations * getGearSpeedRatio(gear);
      gear.rotationProgress = ((gear.rotationProgress || 0) + rotations) % 1;
    }
  }

  function getCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function panCamera(dx, dy) {
    if (!width || !height) return;
    state.cameraX = Math.max(-MAX_CAMERA_OFFSET,
      Math.min(MAX_CAMERA_OFFSET, state.cameraX + dx / width));
    state.cameraY = Math.max(-MAX_CAMERA_OFFSET,
      Math.min(MAX_CAMERA_OFFSET, state.cameraY + dy / height));
    draw();
  }

  function isPointerOverTrash(event) {
    if (trashTarget.hidden) return false;
    const rect = trashTarget.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
  }

  function cancelPlacement() {
    state.selectedGear = null;
    cancelPlacementButton.hidden = true;
    hint.innerHTML = idleHint;
    updateCreatorHint("Pose annulée. Les réglages restent disponibles pour une prochaine roue.");
    draw();
  }

  function finishPointerInteraction(event) {
    if (panPointer) {
      panPointer = null;
      hint.innerHTML = state.selectedGear ? placingHint : idleHint;
      save();
      draw();
      return;
    }
    if (state.movingGearId !== null) {
      const movingGear = state.gears.find((gear) => gear.id === state.movingGearId);
      const dropOnTrash = isPointerOverTrash(event);
      trashTarget.hidden = true;
      if (dropOnTrash && movingGear) {
        removeGear(movingGear);
      } else if (movingGear) {
        const point = getCanvasPoint(event);
        if (!placeGear(point.x, point.y)) {
          state.movingGearId = null;
          movingOrigin = null;
        }
        state.hoveredGearId = gearAt(point.x, point.y)?.id ?? null;
      }
    }
    renderUi();
    draw();
  }

  canvas.addEventListener("pointerdown", (event) => {
    const point = getCanvasPoint(event);
    pointer = point;
    event.preventDefault();
    if (state.selectedGear) {
      placeGear(point.x, point.y);
      draw();
      return;
    }

    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    const target = gearAt(point.x, point.y);
    const isTerminal = target && target.id !== 0 &&
      !state.gears.some((gear) => gear.parentId === target.id);
    if (isTerminal) {
      state.movingGearId = target.id;
      state.hoveredGearId = target.id;
      movingOrigin = { nx: target.nx, ny: target.ny, parentId: target.parentId };
      trashTarget.hidden = false;
      hint.innerHTML = '<span class="hint-key">DÉPLACEMENT</span> relâchez sur un nouvel emplacement ou sur la corbeille';
    } else {
      state.hoveredGearId = target?.id ?? null;
      panPointer = { x: event.clientX, y: event.clientY };
      hoverLabel.hidden = true;
      hint.innerHTML = panningHint;
    }
    renderUi();
    draw();
  });

  canvas.addEventListener("pointermove", (event) => {
    pointer = getCanvasPoint(event);
    if (panPointer) {
      const dx = event.clientX - panPointer.x;
      const dy = event.clientY - panPointer.y;
      panPointer = { x: event.clientX, y: event.clientY };
      state.hoveredGearId = null;
      hoverLabel.hidden = true;
      panCamera(dx, dy);
      return;
    }
    if (state.movingGearId === null) {
      const target = gearAt(pointer.x, pointer.y);
      const nextId = target?.id ?? null;
      if (nextId !== state.hoveredGearId) {
        state.hoveredGearId = nextId;
        updateHoverLabel(target);
      }
    } else {
      updateHoverLabel(null);
    }
    draw();
  });

  canvas.addEventListener("pointerleave", () => {
    if (state.movingGearId !== null || panPointer) return;
    state.hoveredGearId = null;
    updateHoverLabel(null);
    draw();
  });
  canvas.addEventListener("pointerup", finishPointerInteraction);
  canvas.addEventListener("pointercancel", () => {
    if (panPointer) save();
    panPointer = null;
    if (state.movingGearId !== null && movingOrigin) {
      const moving = state.gears.find((gear) => gear.id === state.movingGearId);
      if (moving) Object.assign(moving, movingOrigin);
    }
    state.movingGearId = null;
    movingOrigin = null;
    trashTarget.hidden = true;
    hint.innerHTML = state.selectedGear ? placingHint : idleHint;
    draw();
  });
  canvas.addEventListener("lostpointercapture", () => {
    panPointer = null;
    if (state.movingGearId !== null) {
      state.movingGearId = null;
      movingOrigin = null;
      trashTarget.hidden = true;
      hint.innerHTML = idleHint;
    }
  });

  gearForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!gearForm.reportValidity()) return;
    const size = Number(sizeInput.value);
    const weight = Number(weightInput.value);
    const color = colorInput.value;
    if (!Number.isFinite(size) || size < 0.25 || size > 2 ||
        !Number.isFinite(weight) || weight < 0.1 || weight > 20 ||
        !/^#[\da-f]{6}$/i.test(color)) {
      updateCreatorHint("Réglages invalides : vérifiez la taille, le poids et la couleur.", true);
      return;
    }
    state.selectedGear = { type: "custom", kind: document.querySelector("#gear-kind").value, size, weight, color };
    state.movingGearId = null;
    movingOrigin = null;
    hint.innerHTML = placingHint;
    cancelPlacementButton.hidden = false;
    updateCreatorHint(`Engrenage prêt · taille ${TAU_FORMAT.format(size)} · ${TAU_FORMAT.format(weight)} kg · cliquez dans la zone pour le placer.`);
    draw();
    canvas.focus({ preventScroll: true });
  });

  forceInput.addEventListener("input", () => {
    state.mainForce = Number(forceInput.value);
    renderUi();
  });
  forceInput.addEventListener("change", save);
  maxRpmInput.addEventListener("input", () => {
    state.maxRpm = Number(maxRpmInput.value);
    renderUi();
  });
  maxRpmInput.addEventListener("change", save);

  cancelPlacementButton.addEventListener("click", cancelPlacement);
  saveButton.addEventListener("click", () => {
    if (save()) showToast("Atelier sauvegardé dans ce navigateur.");
  });
  resetButton.addEventListener("click", () => {
    if (!window.confirm("Réinitialiser l’atelier et supprimer sa sauvegarde ?")) return;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (error) {
      console.error("Could not clear the CogCremental save.", error);
      showToast("Impossible d’effacer la sauvegarde du navigateur.");
      return;
    }
    Object.assign(state, createInitialState());
    state.selectedGear = null;
    state.movingGearId = null;
    movingOrigin = null;
    panPointer = null;
    spaceDown = false;
    saveBlocked = false;
    trashTarget.hidden = true;
    cancelPlacementButton.hidden = true;
    hoverLabel.hidden = true;
    hint.innerHTML = idleHint;
    updateCreatorHint("Atelier réinitialisé. Créez un engrenage pour commencer votre transmission.");
    renderLevel();
    renderUi();
    draw();
    lastSave = performance.now();
    showToast("Atelier réinitialisé.");
  });

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof Element &&
        event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.key === "Escape") {
      if (state.selectedGear) {
        event.preventDefault();
        cancelPlacement();
      } else if (state.movingGearId !== null) {
        event.preventDefault();
        if (movingOrigin) {
          const moving = state.gears.find((gear) => gear.id === state.movingGearId);
          if (moving) Object.assign(moving, movingOrigin);
        }
        state.movingGearId = null;
        movingOrigin = null;
        trashTarget.hidden = true;
        hint.innerHTML = idleHint;
        draw();
      }
      return;
    }
    if (event.key.startsWith("Arrow")) {
      const step = 48;
      const direction = {
        ArrowLeft: [step, 0],
        ArrowRight: [-step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step]
      }[event.key];
      if (!direction) return;
      event.preventDefault();
      panCamera(direction[0], direction[1]);
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
      if (event.repeat || state.selectedGear || state.movingGearId !== null) return;
      spaceDown = true;
      renderUi();
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      spaceDown = false;
      renderUi();
    } else if (event.key.startsWith("Arrow")) {
      save();
    }
  });

  window.addEventListener("blur", () => {
    if (panPointer) save();
    panPointer = null;
    spaceDown = false;
    if (state.movingGearId !== null && movingOrigin) {
      const moving = state.gears.find((gear) => gear.id === state.movingGearId);
      if (moving) Object.assign(moving, movingOrigin);
    }
    state.movingGearId = null;
    movingOrigin = null;
    trashTarget.hidden = true;
    hint.innerHTML = state.selectedGear ? placingHint : idleHint;
    draw();
  });

  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    update(dt);
    draw();
    checkLevel();
    if (now - lastUiUpdate > 150) {
      renderUi();
      lastUiUpdate = now;
    }
    if (now - lastSave > 1500) {
      save();
      lastSave = now;
    }
    requestAnimationFrame(frame);
  }

  document.querySelector("#level-select").addEventListener("change", (event) => loadLevel(Number(event.target.value)));
  document.querySelector("#level-clear").addEventListener("click", () => loadLevel(state.level));

  readSave();
  renderLevel();
  resizeCanvas();
  renderUi();
  window.addEventListener("resize", resizeCanvas);
  requestAnimationFrame(frame);
})();
