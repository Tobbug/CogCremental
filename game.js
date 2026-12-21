(() => {
  "use strict";

  const SAVE_KEY = "cogcremental-save-v1";
  const TAU = Math.PI * 2;
  const ENERGY_CAPACITY = 1000;
  const STARTING_GOLD = 0;
  const GEAR_COST_GROWTH = 1.62;
  const gearTypes = {
    standard: { name: "Engrenage standard", icon: "⚙", diameter: 1, radius: 34, mass: 0.7, goldPerRotation: 0.9, xpPerRotation: 1.1, baseCost: 24, level: 2, color: "#8998a7" },
    small: { name: "Engrenage petit", icon: "⚙", diameter: 0.5, radius: 17, mass: 0.45, goldPerRotation: 0.55, xpPerRotation: 0.7, baseCost: 18, level: 2, color: "#82a4bd" },
    mini: { name: "Engrenage mini", icon: "⚙", diameter: 0.25, radius: 8.5, mass: 0.3, goldPerRotation: 0.32, xpPerRotation: 0.4, baseCost: 34, level: 1, prestigeUnlock: "unlockMini", color: "#82b6a0" },
    large: { name: "Engrenage large", icon: "⚙", diameter: 1.5, radius: 51, mass: 1.05, goldPerRotation: 1.35, xpPerRotation: 1.6, baseCost: 82, level: 4, color: "#c79850" },
    giant: { name: "Engrenage géant", icon: "⚙", diameter: 2, radius: 68, mass: 1.6, goldPerRotation: 2.2, xpPerRotation: 2.6, baseCost: 230, level: 1, prestigeUnlock: "unlockGiant", color: "#a68bd1" },
    energyGenerator: { name: "Générateur d’énergie", icon: "ϟ", diameter: 1, radius: 34, mass: 0.8, goldPerRotation: 0, xpPerRotation: 0, energyPerRotation: 0.5, baseCost: 120, level: 3, color: "#79b989", special: true },
    prestigeGenerator: { name: "Générateur de prestige", icon: "✧", diameter: 1, radius: 34, mass: 1.2, goldPerRotation: 0, xpPerRotation: 0, baseCost: 650, level: 6, color: "#a68bd1", special: true },
    toggle: { name: "Engrenage toggle", icon: "Ⅱ", diameter: 1, radius: 34, mass: 0.75, goldPerRotation: 0, xpPerRotation: 0, baseCost: 180, level: 1, prestigeUnlock: "unlockToggle", prestigeGear: true, color: "#d67f70" },
    reinforced: { name: "Engrenage renforcé", icon: "✥", radius: 43, mass: 1.8, goldPerRotation: 0.55, xpPerRotation: 0.7, baseCost: 38, level: 4, color: "#c79850", legacy: true },
    planetary: { name: "Train planétaire", icon: "◎", radius: 48, mass: 1.4, goldPerRotation: 0.9, xpPerRotation: 1.1, baseCost: 90, level: 6, color: "#a68bd1", legacy: true }
  };
  const shopGearTypes = Object.entries(gearTypes)
    .filter(([, details]) => !details.legacy)
    .sort(([, a], [, b]) => a.diameter - b.diameter);
  const specialGearTypes = shopGearTypes.filter(([, details]) => details.special || details.prestigeGear);
  const standardGearTypes = shopGearTypes.filter(([, details]) => !details.special && !details.prestigeGear);
  const gearHotkeys = new Map(shopGearTypes.map(([type], index) => [
    type, index === 9 ? "0" : `${index + 1}`
  ]));
  const upgrades = [
    { id: "maxSpeed", category: "Transmission", name: "Vitesse maximale", icon: "➤", description: "+10% de vitesse max", baseCost: 28, growth: 1.7, maxLevel: 10 },
    { id: "inertia", category: "Transmission", name: "Inertie principale", icon: "◉", description: "La roue ralentit moins vite", baseCost: 26, growth: 1.65, maxLevel: 8 },
    { id: "xpIncome", category: "Revenus", name: "Revenus d’EXP", icon: "✳", description: "+20% d’expérience par tour", baseCost: 30, growth: 1.7, maxLevel: 8 },
    { id: "goldIncome", category: "Revenus", name: "Revenus d’or", icon: "◈", description: "+20% d’or par tour", baseCost: 30, growth: 1.7, maxLevel: 8 },
    { id: "manualForce", category: "Effort", name: "Force manuelle", icon: "↟", description: "+0,9 TQ par actionnement", baseCost: 32, growth: 1.7, maxLevel: 8 },
    { id: "motor", category: "Moteur", name: "Moteur", icon: "ϟ", description: "Entraîne la roue avec de l’énergie", baseCost: 85, growth: 1.0, once: true },
    { id: "torque", category: "Moteur", name: "Torque du moteur", icon: "↗", description: "+45% de poussée moteur", baseCost: 42, growth: 1.7, requiresMotor: true, maxLevel: 8 },
    { id: "consumption", category: "Moteur", name: "Économie d’énergie", icon: "⌁", description: "−15% de consommation moteur", baseCost: 38, growth: 1.65, requiresMotor: true, maxLevel: 6 }
  ];
  const specializations = {
    productivity: { name: "Atelier productif", description: "+20% d’or et d’EXP", icon: "✳" },
    mechanics: { name: "Atelier mécanique", description: "+20% de couple manuel et moteur", icon: "⚙" }
  };
  const prestigeUpgrades = [
    { id: "startingGold", name: "Fonds de départ", description: "+25 or au début de chaque cycle", baseCost: 1, growth: 1.55, maxLevel: 10 },
    { id: "manualTorque", name: "Force ancestrale", description: "+0,5 TQ manuel permanent", baseCost: 2, growth: 1.8, maxLevel: 10 },
    { id: "maxSpeed", name: "Mécanique affinée", description: "+5% de vitesse maximale permanente", baseCost: 3, growth: 1.7, maxLevel: 10 },
    { id: "income", name: "Atelier prospère", description: "+5% d’or et d’EXP permanents", baseCost: 3, growth: 1.7, maxLevel: 10 },
    { id: "prestigeYield", name: "Amplificateur de prestige", description: "+10% de charge de prestige permanente", baseCost: 2, growth: 1.65, maxLevel: 10 },
    { id: "unlockMini", name: "Plans : engrenage mini", description: "Débloque définitivement l’engrenage mini", baseCost: 2, growth: 1, maxLevel: 1, once: true },
    { id: "unlockGiant", name: "Plans : engrenage géant", description: "Débloque définitivement l’engrenage géant", baseCost: 4, growth: 1, maxLevel: 1, once: true },
    { id: "unlockToggle", name: "Plans : engrenage toggle", description: "Débloque définitivement l’engrenage toggle", baseCost: 5, growth: 1, maxLevel: 1, once: true }
  ];
  const challenges = [
    { id: "first-turns", name: "Mise en route", description: "Effectuer 100 rotations principales.", metric: "rotations", target: 100, reward: 1 },
    { id: "gear-up", name: "Engrenages coaxiaux", description: "Installer un engrenage en gear-up sur un autre.", metric: "gear-up", target: 1, reward: 1 },
    { id: "energy-loop", name: "Boucle énergétique", description: "Faire tourner le moteur avec un bilan d’énergie positif pendant 10 secondes.", metric: "energy-loop", target: 10, reward: 2 },
    { id: "long-run", name: "Endurance mécanique", description: "Accumuler 1 000 rotations principales au cours du cycle.", metric: "rotations", target: 1000, reward: 2 },
    { id: "gear-network", name: "Transmission en réseau", description: "Installer 8 engrenages supplémentaires dans l’atelier.", metric: "gears", target: 8, reward: 2 },
    { id: "full-speed", name: "Pleine vitesse", description: "Atteindre 100% de la vitesse maximale de la roue principale.", metric: "speed", target: 100, reward: 1 },
    { id: "treasury", name: "Trésor mécanique", description: "Posséder 10 000 ◈ simultanément.", metric: "gold", target: 10000, reward: 3 },
    { id: "veteran", name: "Maître d’atelier", description: "Atteindre le niveau 15 dans un même cycle.", metric: "level", target: 15, reward: 3 }
  ];
  const contracts = [
    { id: "starter", name: "Pont de démonstration", brief: "Obtenir une transmission nette assez rapide pour un premier essai.",
      budget: 180, duration: 12, goal: "Atteindre 60 tr/min", goalMetric: "rpm", target: 60, qualityMetric: "rpm", qualityTarget: 90, reward: 120 },
    { id: "efficient-loop", name: "Boucle à faible empreinte", brief: "Maintenir un bilan énergétique positif sans surcharger le réseau.",
      budget: 300, duration: 15, goal: "Maintenir +É pendant 8 secondes", goalMetric: "energyStable", target: 8, qualityMetric: "energyStable", qualityTarget: 12, reward: 180 },
    { id: "gear-network", name: "Réseau redondant", brief: "Construire une transmission complexe en respectant son budget.",
      budget: 650, duration: 15, goal: "Installer 8 engrenages", goalMetric: "gears", target: 8, qualityMetric: "rpm", qualityTarget: 70, reward: 260 },
    { id: "manual-line", name: "Ligne sans moteur", brief: "Produire une ligne efficace avec seulement la force manuelle.",
      budget: 420, duration: 15, goal: "Atteindre 70 tr/min sans moteur", goalMetric: "manual", target: 70, qualityMetric: "rpm", qualityTarget: 100, reward: 220 },
    { id: "high-output", name: "Atelier haute cadence", brief: "Créer une transmission rentable capable de franchir les jalons de fin de cycle.",
      budget: 1200, duration: 18, goal: "Niveau 15 et 10 000 ◈", goalMetric: "late", target: 1, qualityMetric: "gears", qualityTarget: 8, reward: 500 }
  ];

  function createInitialState() {
    return {
      gold: STARTING_GOLD,
      xp: 0,
      level: 1,
      energy: ENERGY_CAPACITY,
      rotations: 0,
      prestige: 0,
      prestigeCharge: 0,
      prestigeShopSeen: false,
      newGearUnlocks: [],
      challengeEnergySeconds: 0,
      claimedChallenges: [],
      completedChallenges: [],
      contractStars: {},
      activeContract: null,
      permanentUpgrades: {
        startingGold: 0, manualTorque: 0, maxSpeed: 0, income: 0,
        prestigeYield: 0, unlockMini: 0, unlockGiant: 0, unlockToggle: 0
      },
      mainSpeed: 0,
      motorUnlocked: false,
      specialization: null,
      specializationSwitches: 0,
      selectedGear: null,
      movingGearId: null,
      hoveredGearId: null,
      nextId: 1,
      upgrades: { maxSpeed: 0, inertia: 0, xpIncome: 0, goldIncome: 0, manualForce: 0, torque: 0, consumption: 0 },
      purchases: { standard: 0, small: 0, mini: 0, large: 0, giant: 0, energyGenerator: 0, prestigeGenerator: 0, toggle: 0, reinforced: 0, planetary: 0 },
      gears: [{ id: 0, type: "core", nx: 0.28, ny: 0.51, angle: 0, parentId: null, cost: 0, depth: 0, rotationProgress: 0 }]
    };
  }
  const state = createInitialState();

  const canvas = document.querySelector("#machine-canvas");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#stage-hint");
  const shopInstruction = document.querySelector("#shop-instruction");
  const upgradeList = document.querySelector("#upgrade-list");
  const gearList = document.querySelector("#gear-list");
  const shopTabs = [...document.querySelectorAll("[data-shop-tab]")];
  const shopPanels = [...document.querySelectorAll("[data-shop-panel]")];
  const upgradeNotification = document.querySelector("#upgrade-notification");
  const upgradeTab = document.querySelector("#shop-tab-upgrades");
  const toast = document.querySelector("#toast");
  const gearHoverName = document.querySelector("#gear-hover-name");
  const gearTrashTarget = document.querySelector("#gear-trash-target");
  const cancelPlacementButton = document.querySelector("#cancel-placement-button");
  const saveButton = document.querySelector("#save-button");
  const cheatMenuButton = document.querySelector("#cheat-menu-button");
  const placementPreviewElement = document.querySelector("#placement-preview");
  const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  let width = 0;
  let height = 0;
  let dpr = 1;
  let pointerDown = false;
  let shopGearDrag = null;
  let toggleGearPress = null;
  let spaceDown = false;
  let pointer = { x: 0, y: 0 };
  let lastTime = performance.now();
  let lastUiUpdate = 0;
  let lastSave = 0;
  let toastTimer;
  let shopSignature = "";
  let activeShopTab = "upgrades";
  let lastPlacementPreview = "";
  let hasUpgradeNotification = false;
  let saveBlocked = false;
  let challengeSignature = "";
  let prestigeUpgradeSignature = "";
  let contractSignature = "";
  let contractSnapshot = null;
  let contractTestRunning = false;
  let contractTestRemaining = 0;
  let contractTestStableSeconds = 0;
  const cheatToggleSequence = [
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
    "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight"
  ];
  let cheatSequencePosition = 0;
  let cheatEnabled = false;
  let lastAvailableUpgradeKeys = new Set();
  const goldPopupFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
  let goldPopups = [];

  function readSave() {
    let raw;
    try {
      raw = localStorage.getItem(SAVE_KEY);
    } catch (error) {
      saveBlocked = true;
      console.error("Could not read the CogCremental save.", error);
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
      showToast("Sauvegarde illisible : partie chargée à zéro, sauvegarde automatique suspendue.");
      return;
    }
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      saveBlocked = true;
      console.error("The CogCremental save has an invalid top-level shape.");
      showToast("Sauvegarde invalide : partie chargée à zéro, sauvegarde automatique suspendue.");
      return;
    }
    let removedDuplicateSpecials = 0;
    if (Number.isFinite(saved.mainRotationProgress) && saved.mainRotationProgress >= 0) {
      state.gears[0].rotationProgress = Math.min(0.999999, saved.mainRotationProgress);
    }
    for (const key of ["gold", "xp", "energy", "rotations", "prestige", "prestigeCharge"]) {
      if (Number.isFinite(saved[key]) && saved[key] >= 0) state[key] = saved[key];
    }
    state.prestigeShopSeen = saved.prestigeShopSeen === true;
    if (Array.isArray(saved.newGearUnlocks)) {
      state.newGearUnlocks = saved.newGearUnlocks.filter((type) =>
        shopGearTypes.some(([gearType]) => gearType === type)
      );
    }
    if (Number.isInteger(saved.level) && saved.level >= 1) state.level = saved.level;
    state.energy = Math.min(ENERGY_CAPACITY, state.energy);
    let cappedUpgradeLevels = 0;
    if (saved.upgrades && typeof saved.upgrades === "object") {
      for (const key of Object.keys(state.upgrades)) {
        const value = saved.upgrades[key];
        const upgrade = upgrades.find((item) => item.id === key);
        if (Number.isInteger(value) && value >= 0) {
          state.upgrades[key] = Math.min(value, upgrade?.maxLevel ?? value);
          cappedUpgradeLevels += Math.max(0, value - state.upgrades[key]);
        }
      }
    }
    if (Object.hasOwn(specializations, saved.specialization)) state.specialization = saved.specialization;
    if (Number.isInteger(saved.specializationSwitches) && saved.specializationSwitches >= 0) {
      state.specializationSwitches = saved.specializationSwitches;
    }
    if (saved.permanentUpgrades && typeof saved.permanentUpgrades === "object") {
      for (const upgrade of prestigeUpgrades) {
        const value = saved.permanentUpgrades[upgrade.id];
        if (Number.isInteger(value) && value >= 0) {
          state.permanentUpgrades[upgrade.id] = Math.min(value, upgrade.maxLevel);
        }
      }
    }
    if (Array.isArray(saved.claimedChallenges)) {
      state.claimedChallenges = challenges
        .filter((challenge) => saved.claimedChallenges.includes(challenge.id))
        .map((challenge) => challenge.id);
    }
    if (Array.isArray(saved.completedChallenges)) {
      state.completedChallenges = challenges
        .filter((challenge) => saved.completedChallenges.includes(challenge.id) ||
          state.claimedChallenges.includes(challenge.id))
        .map((challenge) => challenge.id);
    } else {
      state.completedChallenges = [...state.claimedChallenges];
    }
    if (saved.contractStars && typeof saved.contractStars === "object") {
      for (const contract of contracts) {
        const stars = saved.contractStars[contract.id];
        if (Number.isInteger(stars) && stars >= 0 && stars <= 3) {
          state.contractStars[contract.id] = stars;
        }
      }
    }
    if (typeof saved.activeContract === "string" &&
        contracts.some((contract) => contract.id === saved.activeContract)) {
      state.activeContract = saved.activeContract;
    }
    if (saved.purchases && typeof saved.purchases === "object") {
      for (const key of Object.keys(state.purchases)) {
        const value = saved.purchases[key];
        if (Number.isInteger(value) && value >= 0) state.purchases[key] = value;
      }
      if (Number.isInteger(saved.purchases.pulley) && saved.purchases.pulley >= 0) {
        state.purchases.standard += saved.purchases.pulley;
      }
    }
    state.motorUnlocked = saved.motorUnlocked === true;
    if (Array.isArray(saved.gears)) {
      const restored = saved.gears.map((gear) =>
        gear?.type === "pulley" ? { ...gear, type: "standard" } : gear
      ).filter((gear) =>
        gear && Number.isInteger(gear.id) && gear.id > 0 && gearTypes[gear.type] &&
        Number.isFinite(gear.nx) && Number.isFinite(gear.ny) &&
        gear.nx >= 0 && gear.nx <= 1 && gear.ny >= 0 && gear.ny <= 1
      );
      const uniqueGears = [...new Map(restored.map((gear) => [gear.id, gear])).values()].filter((gear) => gear.id !== 0);
      const activeSpecials = new Set();
      const rejectedGearIds = new Set();
      for (const gear of uniqueGears) {
        if (!gearTypes[gear.type].special) continue;
        if (activeSpecials.has(gear.type)) rejectedGearIds.add(gear.id);
        else activeSpecials.add(gear.type);
      }
      let foundDescendant = true;
      while (foundDescendant) {
        foundDescendant = false;
        for (const gear of uniqueGears) {
          if (rejectedGearIds.has(gear.parentId) && !rejectedGearIds.has(gear.id)) {
            rejectedGearIds.add(gear.id);
            foundDescendant = true;
          }
        }
      }
      for (const gear of uniqueGears.filter((candidate) => rejectedGearIds.has(candidate.id))) {
        state.gold += Math.floor((Number.isFinite(gear.cost) ? gear.cost : gearTypes[gear.type].baseCost) * 0.7);
        state.purchases[gear.type] = Math.max(0, state.purchases[gear.type] - 1);
        if (gearTypes[gear.type].special) removedDuplicateSpecials += 1;
      }
      const allowedGears = uniqueGears.filter((gear) => !rejectedGearIds.has(gear.id));
      if (allowedGears.length > 0) {
        state.gears = [{
          id: 0, type: "core", nx: 0.28, ny: 0.51, angle: 0, parentId: null,
          cost: 0, depth: 0,
          rotationProgress: Number.isFinite(saved.mainRotationProgress) ?
            Math.min(0.999999, Math.max(0, saved.mainRotationProgress)) : 0
        }, ...allowedGears];
        state.gears.forEach((gear) => {
          if (gear.id !== 0) {
            gear.angle = Number.isFinite(gear.angle) ? gear.angle : 0;
            gear.originAngle = Number.isFinite(gear.originAngle) ? gear.originAngle : -gear.angle;
            if (saved.saveVersion < 2) {
              gear.nx = Math.max(0, Math.min(1, gear.nx - 0.21));
            }
            gear.parentId = Number.isInteger(gear.parentId) ? gear.parentId : 0;
            gear.depth = Number.isInteger(gear.depth) && gear.depth >= 0 ? gear.depth : 1;
            gear.cost = Number.isFinite(gear.cost) && gear.cost > 0 ? gear.cost : gearTypes[gear.type].baseCost;
            gear.coaxial = gear.coaxial === true;
            gear.active = gear.type === "toggle" ? gear.active !== false : true;
            gear.rotationProgress = Number.isFinite(gear.rotationProgress) && gear.rotationProgress >= 0 ?
              gear.rotationProgress % 1 : 0;
          }
        });
        const validIds = new Set(state.gears.map((gear) => gear.id));
        const connectedIds = new Set([0]);
        let connectedGear = true;
        while (connectedGear) {
          connectedGear = false;
          for (const gear of state.gears) {
            if (gear.id !== 0 && validIds.has(gear.parentId) &&
                connectedIds.has(gear.parentId) && !connectedIds.has(gear.id)) {
              connectedIds.add(gear.id);
              connectedGear = true;
            }
          }
        }
        const disconnectedGears = state.gears.filter((gear) => gear.id !== 0 && !connectedIds.has(gear.id));
        const disconnectedCount = disconnectedGears.length;
        for (const gear of disconnectedGears) {
          state.purchases[gear.type] = Math.max(0, state.purchases[gear.type] - 1);
        }
        state.gears = state.gears.filter((gear) => connectedIds.has(gear.id));
        if (disconnectedCount > 0) {
          showToast(`${disconnectedCount} engrenage(s) invalide(s) ou isolé(s) retiré(s) de la sauvegarde.`);
        }
        state.nextId = Math.max(1, ...state.gears.map((gear) => gear.id + 1));
      }
    }
    if (typeof saved.selectedGear === "string" && gearTypes[saved.selectedGear] &&
        !gearTypes[saved.selectedGear].legacy && state.purchases[saved.selectedGear] > 0 &&
        !(gearTypes[saved.selectedGear].special &&
          state.gears.some((gear) => gear.type === saved.selectedGear))) {
      state.selectedGear = saved.selectedGear;
    }
    const activePurchases = Object.fromEntries(
      Object.keys(state.purchases).map((type) => [type, 0])
    );
    for (const gear of state.gears) {
      if (gear.id !== 0) activePurchases[gear.type] += 1;
    }
    if (state.selectedGear) activePurchases[state.selectedGear] += 1;
    state.purchases = activePurchases;
    if (removedDuplicateSpecials > 0) {
      showToast("Les générateurs spéciaux en doublon ont été retirés ; leur valeur a été remboursée à 70%.");
    } else if (cappedUpgradeLevels > 0) {
      showToast("Les anciens niveaux d’amélioration dépassant les nouveaux plafonds ont été ajustés.");
    }
  }

  function save() {
    if (saveBlocked) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        saveVersion: 2,
        gold: state.gold, xp: state.xp, level: state.level, energy: state.energy,
        rotations: state.rotations, prestige: state.prestige,
        prestigeCharge: state.prestigeCharge,
        prestigeShopSeen: state.prestigeShopSeen,
        newGearUnlocks: state.newGearUnlocks,
        claimedChallenges: state.claimedChallenges,
        completedChallenges: state.completedChallenges,
        contractStars: state.contractStars,
        activeContract: state.activeContract,
        permanentUpgrades: state.permanentUpgrades,
        selectedGear: state.selectedGear,
        mainRotationProgress: state.gears[0].rotationProgress,
        motorUnlocked: state.motorUnlocked,
        specialization: state.specialization,
        specializationSwitches: state.specializationSwitches,
        upgrades: state.upgrades, purchases: state.purchases,
        gears: state.gears.filter((gear) => gear.id !== 0)
      }));
    } catch (error) {
      saveBlocked = true;
      console.error("Could not persist the CogCremental save.", error);
      showToast("Échec de sauvegarde — les nouvelles sauvegardes automatiques sont suspendues.");
    }
  }

  function levelThreshold(level = state.level) {
    const tier = Math.max(0, level - 1);
    return 80 + tier * 55 + tier * tier * 12;
  }

  function gearRadius(gear) {
    return gear.id === 0 ? 56 : gearTypes[gear.type].radius;
  }

  function getGearAngularSpeed(gear, seen = new Set()) {
    if (gear.id === 0) return -state.mainSpeed;
    if (gear.type === "toggle" && gear.active === false) return 0;
    if (seen.has(gear.id)) return 0;
    seen.add(gear.id);
    const parent = state.gears.find((candidate) => candidate.id === gear.parentId);
    if (!parent) return 0;
    const parentSpeed = getGearAngularSpeed(parent, seen);
    if (gear.coaxial) return parentSpeed;
    const ratio = gearRadius(parent) / gearRadius(gear);
    return parentSpeed * ratio * -1;
  }

  function getGearSpeedRatio(gear, seen = new Set()) {
    if (gear.id === 0) return 1;
    if (gear.type === "toggle" && gear.active === false) return 0;
    if (seen.has(gear.id)) return 0;
    seen.add(gear.id);
    const parent = state.gears.find((candidate) => candidate.id === gear.parentId);
    if (!parent) return 0;
    if (gear.coaxial) return getGearSpeedRatio(parent, seen);
    return getGearSpeedRatio(parent, seen) * gearRadius(parent) / gearRadius(gear);
  }

  function getGearWeight(gear) {
    const weight = gearTypes[gear.type].mass;
    return gear.type === "prestigeGenerator" ?
      weight + state.prestige + state.prestigeCharge : weight;
  }

  function getMaxSpeed() {
    return 2.2 * (1 + state.upgrades.maxSpeed * 0.1 +
      state.permanentUpgrades.maxSpeed * 0.05);
  }

  function getCoastLoss(inertia = state.upgrades.inertia) {
    return Math.max(.18, .62 * Math.pow(.84, inertia));
  }

  function getGearLoad() {
    return state.gears.reduce((sum, gear) => {
      if (gear.id === 0) return sum;
      return sum + getGearWeight(gear) * 0.18 * getGearSpeedRatio(gear);
    }, 0);
  }

  function getTorqueDemand() {
    return 1.2 + getGearLoad() +
      Math.min(Math.abs(state.mainSpeed) * 0.1, 0.35);
  }

  function getManualTorque() {
    const torque = 2.4 + state.upgrades.manualForce * 0.9 +
      state.permanentUpgrades.manualTorque * 0.5;
    return torque * (isSpecializedAs("mechanics") ? 1.2 : 1);
  }

  function getStartingGold() {
    return STARTING_GOLD + state.permanentUpgrades.startingGold * 25;
  }

  function isManualActive() {
    return state.selectedGear === null && state.movingGearId === null && (pointerDown || spaceDown);
  }

  function getMotorNominalTorque() {
    const torque = 3.2 * (1 + state.upgrades.torque * 0.45);
    return torque * (isSpecializedAs("mechanics") ? 1.2 : 1);
  }

  function isSpecializedAs(type) {
    return state.level >= 5 && state.specialization === type;
  }

  function getEnergyTorqueFactor() {
    if (state.energy <= 0) return 0;
    const chargeRatio = Math.min(1, state.energy / ENERGY_CAPACITY);
    return Math.sqrt(chargeRatio);
  }

  function getMotorRatedTorque() {
    return getMotorNominalTorque() * getEnergyTorqueFactor();
  }

  function getAvailableCombinedTorque(manualTorque = getActiveManualTorque()) {
    const motorTorque = state.motorUnlocked && state.energy > 0 ? getMotorRatedTorque() : 0;
    return manualTorque + motorTorque;
  }

  function getActiveMotorTorque(manualTorque = getActiveManualTorque()) {
    if (!state.motorUnlocked || state.energy <= 0) return 0;
    return Math.min(
      getMotorRatedTorque(),
      Math.max(0, getTorqueDemand() - manualTorque)
    );
  }

  function getActiveManualTorque() {
    return isManualActive() ? getManualTorque() : 0;
  }

  function getMotorConsumption(manualTorque = getActiveManualTorque()) {
    if (!state.motorUnlocked) return 0;
    const ratedTorque = getMotorRatedTorque();
    if (ratedTorque <= 0) return 0;
    const motorTorque = getActiveMotorTorque(manualTorque);
    if (motorTorque <= 0) return 0;
    return 3 *
      Math.max(0.22, 1 - state.upgrades.consumption * 0.15) *
      (motorTorque / ratedTorque) *
      getEnergyTorqueFactor();
  }

  function getRotationsPerSecond(gear) {
    return Math.abs(getGearAngularSpeed(gear)) / TAU;
  }

  function getGearGoldPerRotation(gear) {
    return gear.id === 0 ? 4 : gearTypes[gear.type]?.goldPerRotation || 0;
  }

  function getGearXpPerRotation(gear) {
    return gear.id === 0 ? 6 : gearTypes[gear.type]?.xpPerRotation || 0;
  }

  function getGoldIncomeRate() {
    const gearIncome = state.gears.reduce((sum, gear) =>
      sum + getRotationsPerSecond(gear) * getGearGoldPerRotation(gear), 0);
    return gearIncome *
      Math.pow(1.2, state.upgrades.goldIncome) *
      (1 + state.permanentUpgrades.income * 0.05) *
      (isSpecializedAs("productivity") ? 1.2 : 1);
  }

  function getXpIncomeRate() {
    const gearIncome = state.gears.reduce((sum, gear) =>
      sum + getRotationsPerSecond(gear) * getGearXpPerRotation(gear), 0);
    return gearIncome *
      Math.pow(1.2, state.upgrades.xpIncome) *
      (1 + state.permanentUpgrades.income * 0.05) *
      (isSpecializedAs("productivity") ? 1.2 : 1);
  }

  function getEnergyGenerationRate() {
    return state.gears.reduce((sum, gear) =>
      sum + getRotationsPerSecond(gear) * (gearTypes[gear.type]?.energyPerRotation || 0), 0);
  }

  function getPrestigeChargeRate() {
    if (state.level < 6) return 0;
    const charge = state.gears.reduce((sum, gear) =>
      gear.type === "prestigeGenerator" ?
        sum + getRotationsPerSecond(gear) / 50 : sum, 0);
    return charge * (1 + state.permanentUpgrades.prestigeYield * 0.1);
  }

  function getPrestigeReward() {
    if (state.level < 10) return 0;
    return 1 + Math.floor((state.level - 10) / 3) + Math.floor(state.prestigeCharge);
  }

  function prestigeUpgradeCost(upgrade) {
    return Math.ceil(upgrade.baseCost *
      Math.pow(upgrade.growth, state.permanentUpgrades[upgrade.id]));
  }

  function buyPrestigeUpgrade(id) {
    const upgrade = prestigeUpgrades.find((candidate) => candidate.id === id);
    if (!upgrade) return;
    const level = state.permanentUpgrades[id];
    if (level >= upgrade.maxLevel) return;
    const cost = prestigeUpgradeCost(upgrade);
    if (state.prestige < cost) {
      showToast(`Il faut ${cost} point(s) de prestige pour cette amélioration.`);
      return;
    }
    state.prestige -= cost;
    state.permanentUpgrades[id] += 1;
    const unlockedGear = { unlockMini: "mini", unlockGiant: "giant", unlockToggle: "toggle" }[id];
    if (unlockedGear && !state.newGearUnlocks.includes(unlockedGear)) {
      state.newGearUnlocks.push(unlockedGear);
    }
    showToast(`${upgrade.name} amélioré — effet conservé après chaque prestige.`);
    renderUi();
    save();
  }

  function performPrestige() {
    const reward = getPrestigeReward();
    if (!reward) {
      showToast("Le prestige est disponible à partir du niveau 10.");
      return;
    }
    const confirmed = window.confirm(
      `Effectuer un prestige et gagner ${reward} point(s) ? Or, niveau, améliorations et engrenages seront réinitialisés ; les points et bonus permanents seront conservés.`
    );
    if (!confirmed) return;

    state.prestige += reward;
    state.prestigeCharge = 0;
    state.gold = getStartingGold();
    state.xp = 0;
    state.level = 1;
    state.energy = ENERGY_CAPACITY;
    state.rotations = 0;
    state.challengeEnergySeconds = 0;
    state.mainSpeed = 0;
    state.motorUnlocked = false;
    state.specialization = null;
    state.specializationSwitches = 0;
    state.selectedGear = null;
    state.movingGearId = null;
    state.hoveredGearId = null;
    state.upgrades = {
      maxSpeed: 0, inertia: 0, xpIncome: 0, goldIncome: 0,
      manualForce: 0, torque: 0, consumption: 0
    };
    state.purchases = {
      standard: 0, small: 0, mini: 0, large: 0, giant: 0,
      energyGenerator: 0, prestigeGenerator: 0, toggle: 0,
      reinforced: 0, planetary: 0
    };
    state.nextId = 1;
    state.gears = [{
      id: 0, type: "core", nx: 0.28, ny: 0.51, angle: 0,
      parentId: null, cost: 0, depth: 0, rotationProgress: 0
    }];
    shopGearDrag = null;
    pointerDown = false;
    spaceDown = false;
    goldPopups = [];
    activeShopTab = "upgrades";
    hasUpgradeNotification = false;
    lastAvailableUpgradeKeys = new Set();
    shopSignature = "";
    hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
    shopInstruction.textContent = "Cliquez pour acheter puis poser, ou glissez directement dans l’atelier. Bord = engrener · centre = gear-up.";
    cancelPlacementButton.hidden = true;
    gearTrashTarget.hidden = true;
    showToast(`Prestige effectué : +${reward} point(s). Les bonus permanents restent actifs.`);
    renderUi();
    draw();
    save();
  }

  function getChallengeProgress(challenge) {
    switch (challenge.metric) {
      case "rotations":
        return Math.min(challenge.target, state.rotations);
      case "gear-up":
        return Number(state.gears.some((gear) => gear.coaxial));
      case "energy-loop":
        return Math.min(challenge.target, state.challengeEnergySeconds);
      case "gears":
        return Math.min(challenge.target, Math.max(0, state.gears.length - 1));
      case "speed":
        return Math.min(challenge.target, Math.round(Math.abs(state.mainSpeed) / getMaxSpeed() * 100));
      case "gold":
        return Math.min(challenge.target, state.gold);
      case "level":
        return Math.min(challenge.target, state.level);
      default:
        return 0;
    }
  }

  function formatChallengeProgress(challenge, progress) {
    switch (challenge.metric) {
      case "rotations":
        return `${money.format(Math.floor(progress))} / ${money.format(challenge.target)} rotations`;
      case "gear-up":
        return progress ? "Gear-up installé" : "Aucun gear-up installé";
      case "energy-loop":
        return `${Math.floor(progress)} / ${challenge.target} secondes`;
      case "gears":
        return `${Math.floor(progress)} / ${challenge.target} engrenages`;
      case "speed":
        return `${Math.floor(progress)} / ${challenge.target}% vitesse max`;
      case "gold":
        return `${money.format(Math.floor(progress))} / ${money.format(challenge.target)} ◈`;
      case "level":
        return `NIV. ${Math.floor(progress)} / ${challenge.target}`;
      default:
        return "";
    }
  }

  function isChallengeComplete(id) {
    const challenge = challenges.find((candidate) => candidate.id === id);
    return challenge !== undefined &&
      (state.completedChallenges.includes(id) || state.claimedChallenges.includes(id) ||
        getChallengeProgress(challenge) >= challenge.target);
  }

  function recordCompletedChallenges() {
    let updated = false;
    for (const challenge of challenges) {
      if (state.completedChallenges.includes(challenge.id) ||
          state.claimedChallenges.includes(challenge.id) ||
          getChallengeProgress(challenge) < challenge.target) continue;
      state.completedChallenges.push(challenge.id);
      updated = true;
    }
    if (updated) save();
  }

  function getContractRpm() {
    return Math.abs(state.mainSpeed) * 60 / TAU;
  }

  function getContractInstallationCost() {
    return state.gears
      .filter((gear) => gear.id !== 0)
      .reduce((sum, gear) => sum + (Number.isFinite(gear.cost) ? gear.cost : gearTypes[gear.type].baseCost), 0);
  }

  function getContractMetric(metric) {
    switch (metric) {
      case "rpm":
        return getContractRpm();
      case "gears":
        return Math.max(0, state.gears.length - 1);
      case "energyStable":
        return contractTestStableSeconds;
      case "manual":
        return state.motorUnlocked ? 0 : getContractRpm();
      default:
        return 0;
    }
  }

  function getContractGoalPassed(contract) {
    if (contract.goalMetric === "late") {
      return state.level >= 15 && state.gold >= 10000;
    }
    if (contract.goalMetric === "manual") {
      return !state.motorUnlocked && getContractRpm() >= contract.target;
    }
    return getContractMetric(contract.goalMetric) >= contract.target;
  }

  function getContractQualityPassed(contract) {
    if (contract.qualityMetric === "rpm") {
      return getContractRpm() >= contract.qualityTarget;
    }
    return getContractMetric(contract.qualityMetric) >= contract.qualityTarget;
  }

  function selectContract(id) {
    if (!contracts.some((contract) => contract.id === id)) return;
    state.activeContract = id;
    contractSignature = "";
    save();
  }

  function startContractTest() {
    const contract = contracts.find((candidate) => candidate.id === state.activeContract);
    if (!contract) {
      showToast("Sélectionnez d’abord un contrat.");
      return;
    }
    contractSnapshot = JSON.parse(JSON.stringify({
      gold: state.gold,
      xp: state.xp,
      level: state.level,
      energy: state.energy,
      rotations: state.rotations,
      prestigeCharge: state.prestigeCharge,
      mainSpeed: state.mainSpeed,
      motorUnlocked: state.motorUnlocked,
      upgrades: state.upgrades,
      purchases: state.purchases,
      gears: state.gears,
      selectedGear: state.selectedGear,
      nextId: state.nextId
    }));
    contractTestRunning = true;
    contractTestRemaining = contract.duration;
    contractTestStableSeconds = 0;
    contractSignature = "";
    showToast(`Essai lancé : ${contract.duration} secondes.`);
  }

  function resetContractTest() {
    if (!contractSnapshot) return;
    const snapshot = contractSnapshot;
    for (const key of ["gold", "xp", "level", "energy", "rotations", "prestigeCharge",
      "mainSpeed", "motorUnlocked", "upgrades", "purchases", "selectedGear", "nextId"]) {
      if (key === "upgrades" || key === "purchases") {
        state[key] = JSON.parse(JSON.stringify(snapshot[key]));
      } else {
        state[key] = snapshot[key];
      }
    }
    state.gears = JSON.parse(JSON.stringify(snapshot.gears));
    state.movingGearId = null;
    state.hoveredGearId = null;
    contractTestRunning = false;
    contractTestRemaining = 0;
    contractTestStableSeconds = 0;
    contractSnapshot = null;
    contractSignature = "";
    renderUi();
    draw();
    showToast("Atelier restauré à son état d’avant l’essai.");
  }

  function evaluateContractTest() {
    const contract = contracts.find((candidate) => candidate.id === state.activeContract);
    if (!contract) return;
    const goalPassed = getContractGoalPassed(contract);
    const budgetPassed = getContractInstallationCost() <= contract.budget;
    const qualityPassed = getContractQualityPassed(contract);
    const stars = (goalPassed ? 1 : 0) + (budgetPassed ? 1 : 0) + (qualityPassed ? 1 : 0);
    state.contractStars[contract.id] = Math.max(state.contractStars[contract.id] || 0, stars);
    contractTestRunning = false;
    contractTestRemaining = 0;
    contractSignature = "";
    if (stars > 0) state.gold += contract.reward;
    save();
    renderUi();
    showToast(`Essai terminé : ${stars}/3 étoiles — objectif ${goalPassed ? "validé" : "non atteint"}, budget ${budgetPassed ? "respecté" : "dépassé"}, qualité ${qualityPassed ? "validée" : "à améliorer"}.`);
  }

  function claimChallenge(id) {
    const challenge = challenges.find((candidate) => candidate.id === id);
    if (!challenge || state.claimedChallenges.includes(id) || !isChallengeComplete(id)) return;
    if (!state.completedChallenges.includes(id)) state.completedChallenges.push(id);
    state.claimedChallenges.push(id);
    state.prestigeCharge += challenge.reward;
    showToast(`Défi « ${challenge.name} » terminé : +${challenge.reward} charge(s) de prestige.`);
    renderUi();
    save();
  }

  function gearCost(type) {
    return Math.ceil(gearTypes[type].baseCost * Math.pow(GEAR_COST_GROWTH, state.purchases[type]));
  }

  function isGearUnlocked(type) {
    const details = gearTypes[type];
    return details && state.level >= details.level &&
      (!details.prestigeUnlock || state.permanentUpgrades[details.prestigeUnlock] > 0);
  }

  function buyGear(type) {
    const details = gearTypes[type];
    if (!details || !isGearUnlocked(type)) return;
    if (state.selectedGear !== null) {
      showToast("Placez l’engrenage déjà acheté avant d’en sélectionner un autre.");
      return;
    }
    if (details.special && state.gears.some((gear) => gear.type === type)) {
      showToast(`${details.name} : un seul exemplaire peut être en service.`);
      return;
    }
    const cost = gearCost(type);
    if (state.gold < cost) {
      showToast(`Or insuffisant — ${money.format(cost)} ◈ requis pour ${details.name}.`);
      return;
    }
    state.gold -= cost;
    state.purchases[type] += 1;
    state.movingGearId = null;
    state.hoveredGearId = null;
    state.selectedGear = type;
    shopInstruction.textContent = "Cliquez pour acheter puis poser, ou glissez directement dans l’atelier. Bord = engrener · centre = gear-up.";
    hint.innerHTML = '<span class="hint-key">PLACEMENT</span> bord = engrener · centre = gear-up · Échap = annuler';
    showToast(`${details.name} acheté — choisissez son emplacement.`);
    renderUi();
    save();
  }

  function cancelPlacement() {
    const type = state.selectedGear;
    if (!type) return;
    const details = gearTypes[type];
    const paid = Math.ceil(details.baseCost *
      Math.pow(GEAR_COST_GROWTH, Math.max(0, state.purchases[type] - 1)));
    state.gold += paid;
    state.purchases[type] = Math.max(0, state.purchases[type] - 1);
    state.selectedGear = null;
    cancelPlacementButton.hidden = true;
    shopInstruction.textContent = "Cliquez pour acheter puis poser, ou glissez directement dans l’atelier. Bord = engrener · centre = gear-up.";
    hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
    showToast(`${details.name} : pose annulée, ${money.format(paid)} ◈ remboursés.`);
    renderUi();
    draw();
    save();
  }

  function upgradeCost(upgrade) {
    if (upgrade.id === "motor") return upgrade.baseCost;
    return Math.ceil(upgrade.baseCost * Math.pow(upgrade.growth, state.upgrades[upgrade.id] || 0));
  }

  function getUpgradePreview(upgrade) {
    const level = state.upgrades[upgrade.id] || 0;
    if (level >= upgrade.maxLevel) return "Plafond atteint";
    switch (upgrade.id) {
      case "maxSpeed":
        return `Vitesse max : ${(getMaxSpeed() * 60 / TAU).toFixed(0)} → ${(2.2 * (1 + (level + 1) * 0.1 +
          state.permanentUpgrades.maxSpeed * 0.05) * 60 / TAU).toFixed(0)} tr/min`;
      case "inertia":
        return `Décélération : ${getCoastLoss(level).toFixed(2)} → ${getCoastLoss(level + 1).toFixed(2)} rad/s²`;
      case "xpIncome":
      case "goldIncome": {
        const specializationBonus = isSpecializedAs("productivity") ? 1.2 : 1;
        const permanentBonus = 1 + state.permanentUpgrades.income * 0.05;
        const multiplier = Math.pow(1.2, level) * permanentBonus * specializationBonus;
        return `Multiplicateur : ${multiplier.toFixed(2)}× → ${(multiplier * 1.2).toFixed(2)}×`;
      }
      case "manualForce": {
        const bonus = isSpecializedAs("mechanics") ? 1.2 : 1;
        const permanent = state.permanentUpgrades.manualTorque * 0.5;
        return `Force max : ${getManualTorque().toFixed(1)} → ${((2.4 + permanent + (level + 1) * 0.9) * bonus).toFixed(1)} TQ`;
      }
      case "torque": {
        const bonus = isSpecializedAs("mechanics") ? 1.2 : 1;
        return `Couple moteur max : ${getMotorNominalTorque().toFixed(1)} → ${(3.2 * (1 + (level + 1) * 0.45) * bonus).toFixed(1)} TQ`;
      }
      case "consumption": {
        const current = Math.max(.22, 1 - level * 0.15);
        const next = Math.max(.22, 1 - (level + 1) * 0.15);
        return `Consommation : ${Math.round(current * 100)}% → ${Math.round(next * 100)}% du tarif de base`;
      }
      default:
        return upgrade.description;
    }
  }

  function specializationSwitchCost() {
    return state.specialization ?
      Math.min(10000, Math.ceil(250 * Math.pow(1.5, state.specializationSwitches))) : 0;
  }

  function chooseSpecialization(type) {
    if (!Object.hasOwn(specializations, type) || state.level < 5) return;
    if (state.specialization === type) return;
    const cost = specializationSwitchCost();
    if (state.gold < cost) {
      showToast(`Or insuffisant — ${money.format(cost)} ◈ requis pour changer de spécialisation.`);
      return;
    }
    state.gold -= cost;
    if (state.specialization) state.specializationSwitches += 1;
    state.specialization = type;
    showToast(`${specializations[type].name} activé${cost ? ` — ${money.format(cost)} ◈ dépensés` : ""}.`);
    renderUi();
    save();
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2300);
  }

  function openCheatDialog() {
    cheatGoldInput.value = `${Math.floor(state.gold)}`;
    cheatEnergyInput.value = `${Math.floor(state.energy)}`;
    cheatLevelInput.value = `${state.level}`;
    cheatDialog.showModal();
  }

  function toggleCheatAccess() {
    cheatEnabled = !cheatEnabled;
    cheatMenuButton.hidden = !cheatEnabled;
    if (cheatEnabled) {
      openCheatDialog();
      showToast("Menu cheat activé — rejouez le code pour le masquer.");
    } else {
      if (cheatDialog.open) cheatDialog.close();
      showToast("Menu cheat désactivé.");
    }
  }

  function handleCheatToggleSequence(event) {
    if (event.repeat) return;
    if (event.altKey || event.ctrlKey || event.metaKey) {
      cheatSequencePosition = 0;
      return;
    }
    if (!event.key.startsWith("Arrow")) {
      cheatSequencePosition = 0;
      return;
    }
    if (event.key !== cheatToggleSequence[cheatSequencePosition]) {
      cheatSequencePosition = event.key === cheatToggleSequence[0] ? 1 : 0;
      return;
    }
    event.preventDefault();
    cheatSequencePosition += 1;
    if (cheatSequencePosition === cheatToggleSequence.length) {
      cheatSequencePosition = 0;
      toggleCheatAccess();
    }
  }

  function getAvailableUpgradeKeys() {
    return upgrades
      .filter((upgrade) => (!upgrade.requiresMotor || state.motorUnlocked) &&
        !(upgrade.once && state.motorUnlocked) &&
        (upgrade.once || (state.upgrades[upgrade.id] || 0) < upgrade.maxLevel) &&
        state.gold >= upgradeCost(upgrade))
      .map((upgrade) => `${upgrade.id}:${state.upgrades[upgrade.id] || 0}`);
  }

  function renderShopNavigation() {
    const availableUpgradeKeys = new Set(getAvailableUpgradeKeys());
    const newlyAvailable = [...availableUpgradeKeys].some((key) => !lastAvailableUpgradeKeys.has(key));
    if (newlyAvailable && activeShopTab !== "upgrades") hasUpgradeNotification = true;
    if (activeShopTab === "upgrades") hasUpgradeNotification = false;
    lastAvailableUpgradeKeys = availableUpgradeKeys;

    upgradeNotification.hidden = !hasUpgradeNotification;
    const gearNotification = document.querySelector("#gear-notification");
    gearNotification.hidden = state.newGearUnlocks.length === 0;
    document.querySelector("#shop-tab-gears").setAttribute("aria-label",
      state.newGearUnlocks.length > 0 ?
        "Engrenages — nouvel objet débloqué" : "Engrenages");
    upgradeTab.setAttribute("aria-label", hasUpgradeNotification ?
      "Améliorations — une amélioration est disponible" : "Améliorations");
    for (const tab of shopTabs) {
      const selected = tab.dataset.shopTab === activeShopTab;
      tab.setAttribute("aria-selected", `${selected}`);
      tab.tabIndex = selected ? 0 : -1;
    }
    for (const panel of shopPanels) {
      panel.hidden = panel.dataset.shopPanel !== activeShopTab;
    }
  }

  function selectShopTab(tabName) {
    activeShopTab = tabName;
    if (tabName === "prestige" && !state.prestigeShopSeen) {
      state.prestigeShopSeen = true;
      save();
    }
    if (tabName === "gears" && state.newGearUnlocks.length > 0) {
      state.newGearUnlocks = [];
      shopSignature = "";
      save();
    }
    if (tabName === "upgrades") {
      hasUpgradeNotification = false;
      lastAvailableUpgradeKeys = new Set(getAvailableUpgradeKeys());
    }
    renderShopNavigation();
  }

  function renderShop() {
    const signature = JSON.stringify([
      state.level, state.selectedGear, state.upgrades,
      state.purchases, state.motorUnlocked, state.gears.length, state.prestige,
      Math.floor(state.prestigeCharge * 10),
      state.specialization, state.permanentUpgrades, state.newGearUnlocks
    ]);
    if (signature !== shopSignature) {
      shopSignature = signature;
      upgradeList.replaceChildren();
      let group;
      for (const upgrade of upgrades) {
        if (upgrade.requiresMotor && !state.motorUnlocked) continue;
        const level = state.upgrades[upgrade.id] || 0;
        const unavailable = upgrade.once && state.motorUnlocked;
        if (!group || group.dataset.category !== upgrade.category) {
          group = document.createElement("section");
          group.className = "upgrade-group";
          group.dataset.category = upgrade.category;
          const heading = document.createElement("h3");
          const categoryUpgrades = upgrades.filter((item) =>
            item.category === upgrade.category && !item.once &&
            (!item.requiresMotor || state.motorUnlocked)
          );
          const currentLevel = categoryUpgrades.reduce((sum, item) =>
            sum + (state.upgrades[item.id] || 0), 0);
          const categoryCap = categoryUpgrades.reduce((sum, item) => sum + item.maxLevel, 0);
          heading.textContent = categoryCap ?
            `${upgrade.category} · ${currentLevel}/${categoryCap}` : upgrade.category;
          group.append(heading);
          upgradeList.append(group);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "upgrade-item";
        button.dataset.upgradeId = upgrade.id;
        const capped = !upgrade.once && level >= upgrade.maxLevel;
        button.innerHTML = `<span class="item-icon">${upgrade.icon}</span><span class="item-copy"><strong>${upgrade.name}</strong><small>${unavailable ? "Moteur installé" : upgrade.description}</small>${!upgrade.once ? `<small class="upgrade-preview">${getUpgradePreview(upgrade)}</small>` : ""}</span><span class="item-cost">${unavailable ? "OK" : capped ? "MAX" : `${money.format(upgradeCost(upgrade))} ◈`}${!upgrade.once ? `<small>NIV. ${level}/${upgrade.maxLevel}</small>` : ""}</span>`;
        button.addEventListener("click", (event) => buyUpgrade(upgrade, event.shiftKey));
        group.append(button);
      }

      const renderGearCards = (container, gearTypesToRender) => {
        container.replaceChildren();
        for (const [type, details] of gearTypesToRender) {
          const unlocked = isGearUnlocked(type);
          const inService = details.special && state.gears.some((gear) => gear.type === type);
          const alreadySelected = details.special && state.selectedGear === type;
          const coreSpeedRatio = gearRadius(state.gears[0]) / details.radius;
          const projectedMass = details.mass + (type === "prestigeGenerator" ?
            state.prestige + state.prestigeCharge : 0);
          const coreLoad = projectedMass * 0.18 * coreSpeedRatio;
          const gearStats = type === "energyGenerator" ?
            `+${details.energyPerRotation} É / rotation · aucun gain d’or/EXP · ${details.mass} kg` :
            type === "prestigeGenerator" ?
              `Charge proportionnelle à la vitesse, sans plafond · couple croissant · ${projectedMass.toFixed(1)} kg` :
              type === "toggle" ?
                `Contrôle la transmission · aucun gain d’or/EXP · ${details.mass} kg` :
              `+${details.goldPerRotation.toFixed(2)} or / rotation · +${details.xpPerRotation.toFixed(2)} EXP / rotation · ${details.mass} kg`;
          const button = document.createElement("button");
          button.type = "button";
          button.className = `gear-item${state.selectedGear === type ? " selected" : ""}${unlocked ? "" : " locked"}`;
          button.dataset.gearType = type;
          const maxCoreRotations = getMaxSpeed() * coreSpeedRatio / TAU;
          const goldAtMax = maxCoreRotations * details.goldPerRotation *
            Math.pow(1.2, state.upgrades.goldIncome) *
            (1 + state.permanentUpgrades.income * 0.05) *
            (isSpecializedAs("productivity") ? 1.2 : 1);
          const xpAtMax = maxCoreRotations * details.xpPerRotation *
            Math.pow(1.2, state.upgrades.xpIncome) *
            (1 + state.permanentUpgrades.income * 0.05) *
            (isSpecializedAs("productivity") ? 1.2 : 1);
          const energyAtMax = maxCoreRotations * (details.energyPerRotation || 0);
          const placementPreview = type === "prestigeGenerator" ?
            `Sur la roue centrale : +${coreLoad.toFixed(2)} TQ · charge proportionnelle à la vitesse` :
            type === "energyGenerator" ?
              `Sur la roue centrale : +${coreLoad.toFixed(2)} TQ · ~${energyAtMax.toFixed(1)} É/s à vitesse max` :
              `Sur la roue centrale : +${coreLoad.toFixed(2)} TQ · ~${goldAtMax.toFixed(1)} or/s et ${xpAtMax.toFixed(1)} EXP/s à vitesse max`;
          const specialStatus = inService ? "En service" : alreadySelected ? "À placer" :
            unlocked ? `${state.purchases[type]} acheté(s)` : "Verrouillé";
          const infoBadge = state.newGearUnlocks.includes(type) ?
            '<span class="gear-info-badge" title="Nouvel objet débloqué">i</span>' :
            type === "energyGenerator" && state.motorUnlocked ?
              '<span class="gear-info-badge" title="Ce générateur transforme les rotations en énergie">i</span>' :
            type === "prestigeGenerator" && state.level >= 6 ?
              '<span class="gear-info-badge" title="Ce générateur charge les points de prestige">i</span>' : "";
          button.innerHTML = `<span class="item-icon" style="color:${details.color}">${details.icon}</span><span class="item-copy"><strong>${details.name}${infoBadge}</strong><small>Ø ${details.diameter} · ${gearStats}</small><small class="gear-preview">${placementPreview}</small></span><span class="item-cost">${unlocked ? `${money.format(gearCost(type))} ◈` : `<span class="gear-level">${details.prestigeUnlock ? "PRESTIGE" : `NIV. ${details.level}`}</span>`}<small>${specialStatus}</small><kbd class="gear-hotkey" aria-hidden="true">${gearHotkeys.get(type)}</kbd></span>`;
          button.hidden = !unlocked;
          button.title = `Cliquer pour acheter ou glisser dans l’atelier pour acheter et poser ${details.name}. Touche ${gearHotkeys.get(type)}.`;
          let suppressClick = false;
          button.addEventListener("click", () => {
            if (suppressClick) {
              suppressClick = false;
              return;
            }
            buyGear(type);
          });
          button.addEventListener("pointerdown", (event) => {
            if (event.button !== 0 || button.disabled) return;
            shopGearDrag = {
              type,
              pointerId: event.pointerId,
              startX: event.clientX,
              startY: event.clientY,
              active: false
            };
            button.setPointerCapture(event.pointerId);
          });
          button.addEventListener("pointermove", (event) => {
            if (!shopGearDrag || shopGearDrag.pointerId !== event.pointerId) return;
            if (!shopGearDrag.active &&
                Math.hypot(event.clientX - shopGearDrag.startX, event.clientY - shopGearDrag.startY) < 8) return;
            shopGearDrag.active = true;
            pointer = getCanvasPoint(event);
            event.preventDefault();
            draw();
          });
          button.addEventListener("pointerup", (event) => {
            if (!shopGearDrag || shopGearDrag.pointerId !== event.pointerId) return;
            const drag = shopGearDrag;
            shopGearDrag = null;
            if (!drag.active) return;
            suppressClick = true;
            setTimeout(() => { suppressClick = false; }, 0);

            const rect = canvas.getBoundingClientRect();
            const insideStage = event.clientX >= rect.left && event.clientX <= rect.right &&
              event.clientY >= rect.top && event.clientY <= rect.bottom;
            if (!insideStage) {
              showToast("Déposez l’engrenage dans l’atelier pour l’acheter et le poser.");
              draw();
              return;
            }
            const point = getCanvasPoint(event);
            const placement = findPlacement(point.x, point.y, type);
            if (!placement || placement.invalid) {
              showToast(placement?.invalid === "size" ?
                "Un gear-up exige deux engrenages de tailles différentes." :
                "Emplacement impossible : déposez près du bord ou du centre d’une roue.");
              draw();
              return;
            }
            buyGear(type);
            if (state.selectedGear === type) placeGear(point.x, point.y);
          });
          button.addEventListener("pointercancel", () => {
            if (shopGearDrag?.type === type) shopGearDrag = null;
            draw();
          });
          container.append(button);
        }
      };
      renderGearCards(gearList, standardGearTypes);
      renderGearCards(document.querySelector("#special-gear-list"), specialGearTypes);
    }

    for (const button of upgradeList.querySelectorAll("[data-upgrade-id]")) {
      const upgrade = upgrades.find((item) => item.id === button.dataset.upgradeId);
      button.disabled = (upgrade.once && state.motorUnlocked) ||
        (!upgrade.once && (state.upgrades[upgrade.id] || 0) >= upgrade.maxLevel) ||
        state.gold < upgradeCost(upgrade);
    }
    for (const button of document.querySelectorAll("[data-gear-type]")) {
      const type = button.dataset.gearType;
      const details = gearTypes[type];
      const unavailableSpecial = details.special &&
        (state.gears.some((gear) => gear.type === type) || state.selectedGear === type);
      button.disabled = !isGearUnlocked(type) || state.gold < gearCost(type) ||
        unavailableSpecial || state.selectedGear !== null;
    }
    renderShopNavigation();
  }

  function renderUi() {
    document.querySelector("#gold-value").textContent = money.format(Math.floor(state.gold));
    document.querySelector("#xp-value").textContent = money.format(Math.floor(state.xp));
    document.querySelector("#energy-value").textContent = `${Math.floor(state.energy)} / ${ENERGY_CAPACITY}`;
    document.querySelector("#rotation-value").textContent = money.format(Math.floor(state.rotations));
    document.querySelector("#level-label").textContent = `NIV. ${state.level}`;
    document.querySelector("#level-label-inline").textContent = `NIV. ${state.level}`;
    document.querySelector("#speed-value").textContent = `${(Math.abs(state.mainSpeed) * 60 / TAU).toFixed(1)}`;
    document.querySelector("#spin-progress-value").textContent =
      `${Math.min(100, Math.round(Math.abs(state.mainSpeed) / getMaxSpeed() * 100))}%`;
    const activeTorque = getAvailableCombinedTorque(getActiveManualTorque());
    const torqueDemand = getTorqueDemand();
    const speedLimitNote = document.querySelector("#speed-limit-note");
    speedLimitNote.textContent = activeTorque <= 0 && !state.motorUnlocked ?
      "Maintenez clic ou Espace pour tourner" :
      activeTorque < torqueDemand ?
        `Couple limitant : ${activeTorque.toFixed(2)} / ${torqueDemand.toFixed(2)} TQ` :
        "Couple suffisant pour atteindre la vitesse max";
    const next = levelThreshold();
    const progress = state.xp;
    const needed = next;
    document.querySelector("#xp-progress").style.width = `${Math.min(100, progress / needed * 100)}%`;
    document.querySelector("#xp-progress-label").textContent = `${money.format(Math.max(0, Math.floor(progress)))} / ${money.format(needed)} EXP`;
    const energyGeneration = getEnergyGenerationRate();
    const motorConsumption = getMotorConsumption();
    const energyRate = energyGeneration - motorConsumption;
    const displayedEnergyRate = Math.abs(energyRate) < 0.005 ? 0 : energyRate;
    const energyRateLabel = state.energy >= ENERGY_CAPACITY && energyRate > 0 ?
      `Gén. +${energyGeneration.toFixed(2)} · moteur −${motorConsumption.toFixed(2)} · réserve pleine` :
      `Gén. +${energyGeneration.toFixed(2)} · moteur −${motorConsumption.toFixed(2)} · solde ${displayedEnergyRate >= 0 ? "+" : ""}${displayedEnergyRate.toFixed(2)} É/s`;
    document.querySelector("#energy-state").textContent = energyRateLabel;
    const energyRatio = state.energy / ENERGY_CAPACITY;
    document.querySelector("#energy-progress").style.width = `${energyRatio * 100}%`;
    document.querySelector("#energy-progress-track").setAttribute("aria-valuenow", `${Math.floor(state.energy)}`);
    document.querySelector(".energy-card").classList.toggle("low-charge", energyRatio < 0.2);
    const prestigeRate = getPrestigeChargeRate();
    document.querySelector("#prestige-value").textContent = `${Math.floor(state.prestige)}`;
    document.querySelector("#prestige-rate").textContent =
      `+${prestigeRate.toFixed(2)} charge/s`;
    document.querySelector("#prestige-progress").style.width =
      `${Math.min(100, (state.prestigeCharge % 1) * 100)}%`;
    const prestigeGears = state.gears.filter((gear) => gear.type === "prestigeGenerator");
    const prestigeSpeed = Math.max(0, ...prestigeGears.map(getRotationsPerSecond));
    document.querySelector("#prestige-status").textContent = state.level < 6 ?
      "Débloqué au niveau 6" : prestigeGears.length === 0 ? "Achetez un générateur" :
        `${state.prestigeCharge.toFixed(2)} charge · ${prestigeSpeed.toFixed(1)} tr/s`;
    const resetButton = document.querySelector("#prestige-reset-button");
    const resetReward = getPrestigeReward();
    resetButton.disabled = resetReward === 0;
    resetButton.textContent = resetReward > 0 ?
      `Effectuer un prestige · +${resetReward} point${resetReward > 1 ? "s" : ""}` :
      `Prestige disponible au niveau 10 · niv. ${state.level}/10`;
    document.querySelector("#prestige-reset-status").textContent = resetReward > 0 ?
      `Le cycle recommence au niveau 1. ${getPrestigeReward()} point(s) seront attribués avec la charge actuelle.` :
      `Encore ${money.format(Math.max(0, levelThreshold() - state.xp))} EXP avant le niveau suivant ; les points du prochain prestige augmentent tous les 3 niveaux après le niveau 10.`;
    const motorUnlocked = state.motorUnlocked;
    const prestigeUnlocked = state.level >= 6;
    const prestigeTabAvailable = prestigeUnlocked || state.prestigeShopSeen;
    document.querySelector(".energy-card").hidden = !motorUnlocked;
    document.querySelector(".prestige-card").hidden = !prestigeUnlocked;
    document.querySelector("#engine-stats-panel").hidden = !motorUnlocked;
    document.querySelector("#motor-button").hidden = !motorUnlocked;
    document.querySelector("#shop-tab-prestige").hidden = !prestigeTabAvailable;
    document.querySelector("#shop-tab-prestige").tabIndex = prestigeTabAvailable ? 0 : -1;
    document.querySelector(".resource-strip").classList.toggle("all-unlocked",
      motorUnlocked && prestigeUnlocked);
    document.querySelector("#motor-button").classList.toggle("enabled", motorUnlocked);
    document.querySelector("#motor-label").textContent = "MOTEUR ACTIF";
    const badge = document.querySelector(".stage-badge");
    const running = Math.abs(state.mainSpeed) > 0.08;
    badge.classList.toggle("running", running);
    document.querySelector("#machine-status").textContent = state.movingGearId !== null ? "DÉPLACEMENT EN COURS" :
      state.selectedGear ? "EMPLACEMENT À CHOISIR" :
        motorUnlocked && state.energy > 0 ? "MOTEUR EN MARCHE" : running ? "TRANSMISSION ACTIVE" : "SYSTÈME AU REPOS";
    document.querySelector("#gold-rate").textContent = `+${getGoldIncomeRate().toFixed(1)} /s`;
    document.querySelector("#xp-rate").textContent = `+${getXpIncomeRate().toFixed(1)} /s`;
    document.querySelector("#next-objective").textContent = getNextObjective();
    renderSpecialization();
    renderContracts();
    renderChallenges();
    renderPrestigeUpgrades();
    cancelPlacementButton.hidden = state.selectedGear === null;
    renderGearHover();
    renderMotorStats();
    renderShop();
  }

  function getNextObjective() {
    if (state.selectedGear) return `Placez votre ${gearTypes[state.selectedGear].name.toLowerCase()} dans l’atelier.`;
    if (state.movingGearId !== null) return "Déposez l’engrenage déplacé sur un nouvel emplacement valide.";
    if (state.level >= 5 && !state.specialization) return "Choisissez votre spécialisation : revenus ou puissance mécanique.";
    if (state.level < 6) {
      const milestones = [
        { level: 2, label: "débloquer les engrenages standard et petit" },
        { level: 3, label: "débloquer le générateur d’énergie" },
        { level: 4, label: "débloquer l’engrenage large" },
        { level: 5, label: "choisir une spécialisation d’atelier" },
        { level: 6, label: "débloquer le générateur de prestige" }
      ];
      const milestone = milestones.find((item) => item.level > state.level);
      const remainingXp = Math.max(0, levelThreshold() - state.xp);
      const motorHint = state.level >= 3 && !state.motorUnlocked ?
        ` Le moteur est aussi disponible pour ${money.format(upgrades.find((item) => item.id === "motor").baseCost)} ◈.` : "";
      return `Niveau ${milestone.level} : ${milestone.label} · ${money.format(remainingXp)} EXP restantes.${motorHint}`;
    }

    if (state.level < 10) {
      const prestigeGear = state.gears.find((gear) => gear.type === "prestigeGenerator");
      return prestigeGear ?
        `Prestige : atteindre le niveau 10 · ${money.format(Math.max(0, levelThreshold() - state.xp))} EXP restantes.` :
        `Générateur de prestige disponible. Le reset de prestige se débloque au niveau 10 (${money.format(Math.max(0, levelThreshold() - state.xp))} EXP jusqu’au prochain niveau).`;
    }

    if (getPrestigeReward() > 0) {
      return `Prestige disponible : ${getPrestigeReward()} point(s) seront attribués après le reset.`;
    }
    const prestigeGear = state.gears.find((gear) => gear.type === "prestigeGenerator");
    if (!prestigeGear) return "Prestige : achetez et placez le générateur de prestige.";
    return `Prestige : charge actuelle ${state.prestigeCharge.toFixed(2)} · ${getPrestigeChargeRate().toFixed(2)} charge/s.`;
  }

  function renderContracts() {
    const list = document.querySelector("#contract-list");
    const cost = getContractInstallationCost();
    const rpm = getContractRpm();
    const signature = JSON.stringify([
      state.activeContract,
      state.contractStars,
      contractTestRunning,
      Math.ceil(contractTestRemaining),
      cost,
      Math.round(rpm),
      state.gears.length,
      contractTestStableSeconds
    ]);
    if (signature === contractSignature) return;
    contractSignature = signature;
    list.replaceChildren();

    for (const contract of contracts) {
      const active = state.activeContract === contract.id;
      const stars = state.contractStars[contract.id] || 0;
      const card = document.createElement("article");
      card.className = `contract-card${active ? " active" : ""}${stars === 3 ? " complete" : ""}`;

      const heading = document.createElement("div");
      heading.className = "contract-heading";
      heading.innerHTML = `<span><strong>${contract.name}</strong><small>${contract.brief}</small></span><span class="contract-stars" aria-label="${stars} étoiles sur 3">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>`;

      const requirements = document.createElement("div");
      requirements.className = "contract-requirements";
      const budgetOk = cost <= contract.budget;
      requirements.innerHTML = `<span>Objectif<br><strong>${contract.goal}</strong></span><span>Budget<br><strong>${money.format(cost)} / ${money.format(contract.budget)} ◈</strong></span><span>Qualité<br><strong>${contract.qualityMetric === "rpm" ? `${contract.qualityTarget} tr/min` : contract.qualityMetric === "gears" ? `${contract.qualityTarget} engrenages` : `${contract.qualityTarget}s stables`}</strong></span>`;

      const actions = document.createElement("div");
      actions.className = "contract-actions";
      const selectButton = document.createElement("button");
      selectButton.type = "button";
      selectButton.className = "contract-select-button";
      selectButton.textContent = active ? "Contrat actif" : "Sélectionner";
      selectButton.disabled = active;
      selectButton.addEventListener("click", () => selectContract(contract.id));
      const testButton = document.createElement("button");
      testButton.type = "button";
      testButton.className = "contract-test-button";
      testButton.textContent = active ? (contractTestRunning ? `Essai · ${Math.ceil(contractTestRemaining)}s` : "Lancer l’essai") : "Essai";
      testButton.disabled = !active || contractTestRunning;
      testButton.addEventListener("click", startContractTest);
      actions.append(selectButton, testButton);
      card.append(heading, requirements, actions);
      list.append(card);
    }

    document.querySelector("#contract-test-status").textContent = contractTestRunning ?
      `${Math.ceil(contractTestRemaining)} s · ${Math.round(rpm)} tr/min · ${budgetOkForUi() ? "budget respecté" : "budget dépassé"}` :
      contractSnapshot ? "Essai terminé — inspectez ou réinitialisez" : "Aucun essai en cours";
    document.querySelector("#contract-reset-button").disabled = contractSnapshot === null;
  }

  function budgetOkForUi() {
    const contract = contracts.find((candidate) => candidate.id === state.activeContract);
    return contract ? getContractInstallationCost() <= contract.budget : true;
  }

  function renderChallenges() {
    const list = document.querySelector("#challenge-list");
    const signature = JSON.stringify([
      challenges.map((challenge) => Math.floor(getChallengeProgress(challenge))),
      state.claimedChallenges,
      state.completedChallenges
    ]);
    if (signature === challengeSignature) return;
    challengeSignature = signature;
    list.replaceChildren();
    for (const challenge of challenges) {
      const claimed = state.claimedChallenges.includes(challenge.id);
      const currentProgress = getChallengeProgress(challenge);
      const complete = isChallengeComplete(challenge.id);
      const progress = complete ? challenge.target : currentProgress;
      const card = document.createElement("article");
      card.className = `challenge-card${complete ? " complete" : ""}${claimed ? " claimed" : ""}`;
      const heading = document.createElement("div");
      heading.className = "challenge-heading";
      const title = document.createElement("strong");
      title.textContent = challenge.name;
      const status = document.createElement("span");
      status.textContent = claimed ? "RÉCLAMÉ" : complete ? "TERMINÉ" : "EN COURS";
      heading.append(title, status);
      const description = document.createElement("p");
      description.textContent = challenge.description;
      const progressLabel = document.createElement("small");
      progressLabel.textContent = formatChallengeProgress(challenge, progress);
      const progressTrack = document.createElement("span");
      progressTrack.className = "challenge-progress";
      progressTrack.setAttribute("role", "progressbar");
      progressTrack.setAttribute("aria-label", `Progression du défi ${challenge.name}`);
      progressTrack.setAttribute("aria-valuemin", "0");
      progressTrack.setAttribute("aria-valuemax", "100");
      const progressBar = document.createElement("span");
      const progressValue = Math.min(1, progress / challenge.target);
      progressBar.style.width = `${progressValue * 100}%`;
      progressTrack.setAttribute("aria-valuenow", `${Math.round(progressValue * 100)}`);
      progressTrack.append(progressBar);
      const claimButton = document.createElement("button");
      claimButton.type = "button";
      claimButton.disabled = !complete || claimed;
      claimButton.textContent = claimed ? "Charge reçue" :
        `Réclamer · +${challenge.reward} charge`;
      claimButton.addEventListener("click", () => claimChallenge(challenge.id));
      card.append(heading, description, progressLabel, progressTrack, claimButton);
      list.append(card);
    }
  }

  function renderPrestigeUpgrades() {
    const list = document.querySelector("#prestige-upgrades-list");
    const signature = JSON.stringify([state.prestige, state.permanentUpgrades]);
    if (signature !== prestigeUpgradeSignature) {
      prestigeUpgradeSignature = signature;
      list.replaceChildren();
      for (const upgrade of prestigeUpgrades) {
        const level = state.permanentUpgrades[upgrade.id];
        const maxed = level >= upgrade.maxLevel;
        const cost = prestigeUpgradeCost(upgrade);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "prestige-upgrade";
        button.disabled = maxed || state.prestige < cost;
        const copy = document.createElement("span");
        copy.className = "item-copy";
        const title = document.createElement("strong");
        title.textContent = upgrade.name;
        const description = document.createElement("small");
        description.textContent = upgrade.description;
        copy.append(title, description);
        const costLabel = document.createElement("span");
        costLabel.className = "item-cost";
        costLabel.textContent = maxed ? "DÉBLOQUÉ" : `${cost} prestige`;
        const levelLabel = document.createElement("small");
        levelLabel.textContent = `NIV. ${level}/${upgrade.maxLevel}`;
        costLabel.append(levelLabel);
        button.append(copy, costLabel);
        button.addEventListener("click", () => buyPrestigeUpgrade(upgrade.id));
        list.append(button);
      }
    }
    document.querySelector("#prestige-balance").textContent =
      `${Math.floor(state.prestige)} point(s) disponibles`;
  }

  function renderSpecialization() {
    const status = document.querySelector("#specialization-status");
    const lock = document.querySelector("#specialization-lock");
    const cost = specializationSwitchCost();
    lock.hidden = state.level >= 5;
    status.textContent = state.level < 5 ?
      "Débloquée au niveau 5. Choisissez une voie ; vous pourrez la changer plus tard contre de l’or." :
      state.specialization ?
        `Active : ${specializations[state.specialization].name}. Changement : ${money.format(cost)} ◈.` :
        "Choisissez une voie. Le premier choix est gratuit.";
    for (const button of document.querySelectorAll("[data-specialization]")) {
      const type = button.dataset.specialization;
      const selected = state.specialization === type;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", `${selected}`);
      button.disabled = state.level < 5 || selected || state.gold < cost;
      button.querySelector(".specialization-cost").textContent = selected ?
        "Active" : cost === 0 ? "Choisir gratuitement" : `Changer · ${money.format(cost)} ◈`;
    }
  }

  function renderGearHover() {
    const gearId = state.movingGearId ?? state.hoveredGearId;
    const gear = state.gears.find((candidate) => candidate.id === gearId);
    if (!gear) {
      gearHoverName.hidden = true;
      return;
    }
    const center = state.movingGearId !== null ? pointer : gearCenter(gear);
    const name = gear.id === 0 ? "Roue centrale" :
      gear.type === "toggle" ?
        `${gearTypes[gear.type].name} · ${gear.active === false ? "désactivé" : "actif"}` :
        gearTypes[gear.type].name;
    if (gearHoverName.textContent !== name) gearHoverName.textContent = name;
    const labelWidth = gearHoverName.getBoundingClientRect().width || 140;
    gearHoverName.style.left = `${Math.max(labelWidth / 2 + 8, Math.min(width - labelWidth / 2 - 8, center.x))}px`;
    gearHoverName.style.top = `${Math.max(8, center.y - gearRadius(gear) - 8)}px`;
    gearHoverName.hidden = false;
  }

  function renderPlacementPreview(type, candidate, movingGear) {
    if (!type) {
      placementPreviewElement.hidden = true;
      lastPlacementPreview = "";
      return;
    }
    let text;
    if (!candidate || candidate.invalid) {
      text = candidate?.invalid === "size" ?
        "Un gear-up nécessite deux tailles différentes." :
        "Survolez le bord ou le centre d’un engrenage pour prévisualiser la pose.";
    } else {
      const details = gearTypes[type];
      const parentRatio = getGearSpeedRatio(candidate.parent);
      const newRatio = parentRatio * (candidate.coaxial ? 1 :
        gearRadius(candidate.parent) / details.radius);
      const previousRatio = movingGear ? getGearSpeedRatio(movingGear) : 0;
      const loadDelta = getGearWeight({ id: -1, type }) * 0.18 * (newRatio - previousRatio);
      const projectedDemand = Math.max(0.01, getTorqueDemand() + loadDelta);
      const availableTorque = getAvailableCombinedTorque(getManualTorque());
      const projectedSpeed = getMaxSpeed() *
        Math.min(1, availableTorque / projectedDemand);
      let projectedGold = 0;
      let projectedXp = 0;
      let projectedEnergy = 0;
      for (const gear of state.gears) {
        if (gear.id === movingGear?.id) continue;
        const rotations = projectedSpeed * getGearSpeedRatio(gear) / TAU;
        projectedGold += rotations * getGearGoldPerRotation(gear);
        projectedXp += rotations * getGearXpPerRotation(gear);
        projectedEnergy += rotations * (gearTypes[gear.type]?.energyPerRotation || 0);
      }
      const addedRotations = projectedSpeed * newRatio / TAU;
      projectedGold += addedRotations * details.goldPerRotation;
      projectedXp += addedRotations * details.xpPerRotation;
      projectedEnergy += addedRotations * (details.energyPerRotation || 0);
      projectedGold *= Math.pow(1.2, state.upgrades.goldIncome) *
        (1 + state.permanentUpgrades.income * 0.05) *
        (isSpecializedAs("productivity") ? 1.2 : 1);
      projectedXp *= Math.pow(1.2, state.upgrades.xpIncome) *
        (1 + state.permanentUpgrades.income * 0.05) *
        (isSpecializedAs("productivity") ? 1.2 : 1);
      text = `Couple ${loadDelta >= 0 ? "+" : ""}${loadDelta.toFixed(2)} TQ · cible avec effort ${Math.floor(projectedSpeed / getMaxSpeed() * 100)}% · ${projectedGold.toFixed(1)} or/s · ${projectedXp.toFixed(1)} EXP/s`;
      if (details.energyPerRotation) text += ` · ${projectedEnergy.toFixed(1)} É/s`;
      if (type === "prestigeGenerator") {
        text += ` · générateur à ${addedRotations.toFixed(1)} tr/s`;
      }
    }
    if (text !== lastPlacementPreview) {
      placementPreviewElement.textContent = text;
      lastPlacementPreview = text;
    }
    placementPreviewElement.hidden = false;
  }

  function renderMotorStats() {
    const ratedMotorTorque = state.motorUnlocked ? getMotorRatedTorque() : 0;
    const energyTorqueFactor = getEnergyTorqueFactor();
    const manualTorque = getActiveManualTorque();
    const motorTorque = getActiveMotorTorque(manualTorque);
    const combinedTorque = getAvailableCombinedTorque(manualTorque);
    document.querySelector("#motor-stat-status").textContent =
      !state.motorUnlocked ? "Moteur non débloqué — force du joueur seule" :
        `Moteur actif en permanence · puissance fixe 100% · couple max lié à l’énergie ${Math.floor(energyTorqueFactor * 100)}%`;
    document.querySelector("#motor-produced-torque").textContent =
      `${motorTorque.toFixed(2)} / ${ratedMotorTorque.toFixed(2)} TQ`;
    document.querySelector("#manual-force-stat").textContent =
      `${manualTorque.toFixed(2)} / ${getManualTorque().toFixed(2)} TQ`;
    document.querySelector("#torque-demand-stat").textContent = `${getTorqueDemand().toFixed(2)} TQ`;
    document.querySelector("#combined-torque-stat").textContent = `${combinedTorque.toFixed(2)} TQ`;
    document.querySelector("#motor-consumption-stat").textContent = `${getMotorConsumption().toFixed(2)} É/s`;
  }

  function buyUpgrade(upgrade, buyMaximum = false) {
    let bought = 0;
    while (state.gold >= upgradeCost(upgrade) &&
        !(upgrade.once && state.motorUnlocked) &&
        (upgrade.once || state.upgrades[upgrade.id] < upgrade.maxLevel)) {
      state.gold -= upgradeCost(upgrade);
      if (upgrade.id === "motor") state.motorUnlocked = true;
      else state.upgrades[upgrade.id] += 1;
      bought += 1;
      if (!buyMaximum || upgrade.once) break;
    }
    if (bought === 0) return;
    showToast(upgrade.id === "motor" ?
      "Moteur débloqué — il fonctionne maintenant automatiquement." :
      `${upgrade.name} amélioré${bought > 1 ? ` ${bought} fois` : ""}.`);
    renderUi();
    save();
  }

  function unlockLevels() {
    let levelChanged = false;
    while (state.xp >= levelThreshold()) {
      levelChanged = true;
      state.xp -= levelThreshold();
      state.level += 1;
      state.gold += 25 + state.level * 5;
      for (const [type, details] of shopGearTypes) {
        if (details.level === state.level && isGearUnlocked(type) &&
            !state.newGearUnlocks.includes(type)) {
          state.newGearUnlocks.push(type);
        }
      }
      showToast(`Niveau ${state.level} atteint — ${money.format(25 + state.level * 5)} or gagné !`);
    }
    if (levelChanged) save();
  }

  function gearCenter(gear) {
    return { x: gear.nx * width, y: gear.ny * height };
  }

  function findPlacement(x, y, type, ignoredGearId = null) {
    const newRadius = gearTypes[type].radius;
    const availableGears = state.gears.filter((gear) => gear.id !== ignoredGearId);
    const coaxialTarget = [...availableGears].reverse().find((gear) => {
      const center = gearCenter(gear);
      return Math.hypot(x - center.x, y - center.y) < Math.max(11, gearRadius(gear) * 0.32);
    });
    if (coaxialTarget) {
      const targetCenter = gearCenter(coaxialTarget);
      const axisGears = availableGears.filter((gear) => {
        const center = gearCenter(gear);
        return Math.hypot(center.x - targetCenter.x, center.y - targetCenter.y) < 2;
      });
      const mount = gearRadius(coaxialTarget) !== newRadius ? coaxialTarget :
        axisGears.find((gear) => Math.abs(gearRadius(gear) - newRadius) > 0.5);
      if (!mount) return { invalid: "size" };
      if (targetCenter.x < newRadius + 8 || targetCenter.x > width - newRadius - 8 ||
          targetCenter.y < newRadius + 8 || targetCenter.y > height - newRadius - 8) {
        return { invalid: "edge" };
      }
      return { x: targetCenter.x, y: targetCenter.y, parent: mount, error: 0, coaxial: true };
    }

    let best = null;
    for (const gear of availableGears) {
      const center = gearCenter(gear);
      const dx = x - center.x;
      const dy = y - center.y;
      const distance = Math.hypot(dx, dy) || 1;
      const targetDistance = gearRadius(gear) + newRadius - 2;
      const candidate = {
        x: center.x + dx / distance * targetDistance,
        y: center.y + dy / distance * targetDistance,
        parent: gear,
        error: Math.abs(distance - targetDistance)
      };
      if (candidate.error > 70) continue;
      const edge = 8;
      if (candidate.x < newRadius + edge || candidate.x > width - newRadius - edge ||
          candidate.y < newRadius + edge || candidate.y > height - newRadius - edge) continue;
      const collides = availableGears.some((other) => {
        const otherCenter = gearCenter(other);
        return Math.hypot(otherCenter.x - candidate.x, otherCenter.y - candidate.y) <
          (gearRadius(other) + newRadius) * 0.84;
      });
      if (collides) continue;
      if (!best || candidate.error < best.error) best = candidate;
    }
    return best;
  }

  function placeGear(x, y) {
    const movingGear = state.movingGearId === null ? null :
      state.gears.find((gear) => gear.id === state.movingGearId);
    const type = movingGear?.type || state.selectedGear;
    if (!type) return false;
    const placement = findPlacement(x, y, type, movingGear?.id ?? null);
    if (!placement || placement.invalid) {
      const message = placement?.invalid === "size" ?
        "Un gear-up exige deux engrenages de tailles différentes." :
        placement?.invalid === "collision" ?
          "Cet emplacement chevauche une autre roue." :
          placement?.invalid === "edge" ?
            "L’engrenage ne tient pas à cet emplacement." :
          "Emplacement impossible : cliquez sur le bord ou le centre d’une roue.";
      showToast(message);
      return true;
    }
    const details = gearTypes[type];
    if (movingGear) {
      movingGear.nx = placement.x / width;
      movingGear.ny = placement.y / height;
      movingGear.parentId = placement.parent.id;
      movingGear.depth = placement.parent.depth + (placement.coaxial ? 0 : 1);
      movingGear.coaxial = placement.coaxial === true;
      state.movingGearId = null;
      state.hoveredGearId = movingGear.id;
      showToast(`${details.name} déplacé.`);
    } else {
      state.gears.push({
        id: state.nextId++, type,
        nx: placement.x / width, ny: placement.y / height,
        angle: placement.parent.angle || 0, parentId: placement.parent.id,
        originAngle: -(placement.parent.angle || 0),
        cost: Math.ceil(details.baseCost * Math.pow(GEAR_COST_GROWTH, state.purchases[type] - 1)),
        depth: placement.parent.depth + (placement.coaxial ? 0 : 1),
        coaxial: placement.coaxial === true,
        active: type === "toggle",
        rotationProgress: 0
      });
      state.selectedGear = null;
      showToast(placement.coaxial ?
        `${details.name} monté sur le même axe — gear-up prêt.` :
        `${details.name} installé — il transmet maintenant le mouvement.`);
    }
    shopInstruction.textContent = "Cliquez pour acheter puis poser, ou glissez directement dans l’atelier. Bord = engrener · centre = gear-up.";
    hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
    renderUi();
    save();
    return true;
  }

  function removeGear(gear) {
    if (gear.id === 0) return;
    const descendants = new Set([gear.id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const candidate of state.gears) {
        if (descendants.has(candidate.parentId) && !descendants.has(candidate.id)) {
          descendants.add(candidate.id);
          grew = true;
        }
      }
    }
    const removed = state.gears.filter((candidate) => descendants.has(candidate.id));
    state.gears = state.gears.filter((candidate) => !descendants.has(candidate.id));
    if (descendants.has(state.movingGearId)) state.movingGearId = null;
    if (descendants.has(state.hoveredGearId)) state.hoveredGearId = null;
    for (const item of removed) {
      const type = item.type;
      state.gold += item.cost;
      state.purchases[type] = Math.max(0, state.purchases[type] - 1);
    }
    showToast(`${removed.length} engrenage(s) retiré(s) — 100% de leur valeur remboursée.`);
    renderUi();
    save();
  }

  function getGearBranchIds(gearId) {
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

  function gearAt(x, y) {
    return [...state.gears].sort((a, b) => gearRadius(a) - gearRadius(b)).find((gear) => {
      const center = gearCenter(gear);
      return Math.hypot(center.x - x, center.y - y) < gearRadius(gear) * 0.87;
    });
  }

  function drawGrid() {
    ctx.fillStyle = "#14181e";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#ffffff08";
    ctx.lineWidth = 1;
    const spacing = 26;
    for (let x = 0; x < width; x += spacing) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y < height; y += spacing) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    const glow = ctx.createRadialGradient(width * .48, height * .48, 10, width * .48, height * .48, Math.max(width, height) * .65);
    glow.addColorStop(0, "#e4ae4c0c");
    glow.addColorStop(1, "#e4ae4c00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawGear(gear, alpha = 1) {
    const center = gearCenter(gear);
    const radius = gearRadius(gear);
    const details = gear.id === 0 ? { color: "#d8a64d" } : gearTypes[gear.type];
    const teeth = gear.id === 0 ? 16 : Math.max(12, Math.round(radius / 2.5));
    ctx.save();
    ctx.globalAlpha = gear.type === "toggle" && gear.active === false ? alpha * .55 : alpha;
    ctx.translate(center.x, center.y);
    ctx.rotate(gear.angle || 0);
    ctx.shadowColor = "#0009";
    ctx.shadowBlur = gear.id === 0 ? 18 : 10;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    for (let i = 0; i < teeth * 4; i++) {
      const angle = i / (teeth * 4) * TAU;
      const segment = i % 4;
      const r = segment === 0 || segment === 3 ? radius * .87 : radius;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const gradient = ctx.createLinearGradient(-radius, -radius, radius, radius);
    gradient.addColorStop(0, details.color);
    gradient.addColorStop(.48, gear.id === 0 ? "#a87935" : "#596775");
    gradient.addColorStop(1, gear.id === 0 ? "#714f28" : "#343e49");
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = gear.id === 0 ? 2 : 1.5;
    ctx.strokeStyle = gear.id === 0 ? "#f1c778" : `${details.color}cc`;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * .72, 0, TAU);
    ctx.strokeStyle = "#1b2028aa";
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius * .6, Math.sin(angle) * radius * .6, radius * .035, 0, TAU);
      ctx.fillStyle = "#252a32cc";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * .37, 0, TAU);
    ctx.fillStyle = "#171b21";
    ctx.fill();
    ctx.strokeStyle = gear.id === 0 ? "#e1b45f" : `${details.color}aa`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * .11, 0, TAU);
    ctx.fillStyle = gear.id === 0 ? "#e8b95f" : details.color;
    ctx.fill();
    if (gear.type === "planetary") {
      for (let i = 0; i < 3; i++) {
        const angle = i / 3 * TAU;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * radius * .25, Math.sin(angle) * radius * .25, radius * .075, 0, TAU);
        ctx.fillStyle = "#c7a9ef";
        ctx.fill();
      }
    }
    if (gear.type === "energyGenerator" || gear.type === "prestigeGenerator") {
      ctx.fillStyle = details.color;
      ctx.font = `bold ${radius * .38}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(gearTypes[gear.type].icon, 0, 0);
    }
    if (gear.type === "toggle") {
      ctx.fillStyle = gear.active === false ? "#e58b73" : "#8fcf99";
      ctx.font = `bold ${radius * .42}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(gear.active === false ? "×" : "I", 0, 0);
    }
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
    ctx.arc(0, -radius * 2 / 3, radius * .035, 0, TAU);
    ctx.fillStyle = "#fff0c4";
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function spawnGoldPopup(gear, amount) {
    const center = gearCenter(gear);
    goldPopups.push({
      x: center.x + (gear.id === 0 ? 0 : (gear.id % 5 - 2) * 12),
      y: center.y - gearRadius(gear) - 8,
      amount,
      age: 0
    });
  }

  function drawGoldPopups() {
    ctx.save();
    ctx.font = "600 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 4;
    for (const popup of goldPopups) {
      ctx.globalAlpha = Math.max(0, 1 - popup.age / 1.1);
      ctx.fillStyle = "#f4ca7a";
      ctx.fillText(
        `+${goldPopupFormatter.format(popup.amount)} ◈`,
        popup.x,
        popup.y - popup.age * 20
      );
    }
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGrid();
    for (const gear of state.gears) {
      if (gear.parentId === null || gear.id === state.movingGearId) continue;
      const parent = state.gears.find((candidate) => candidate.id === gear.parentId);
      if (!parent) continue;
      const a = gearCenter(parent), b = gearCenter(gear);
      if (gear.coaxial) {
        ctx.beginPath();
        ctx.arc(a.x, a.y, 3, 0, TAU);
        ctx.fillStyle = "#f0c16b99";
        ctx.fill();
        continue;
      }
      const dx = b.x - a.x, dy = b.y - a.y;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = "#e3ad4b26";
      ctx.setLineDash([3, 5]); ctx.lineWidth = 1;
      ctx.stroke(); ctx.setLineDash([]);
    }
    const movingGear = state.movingGearId === null ? null :
      state.gears.find((gear) => gear.id === state.movingGearId);
    const highlightRootId = state.movingGearId ?? state.hoveredGearId;
    if (highlightRootId !== null) {
      const branch = getGearBranchIds(highlightRootId);
      for (const gear of state.gears) {
        if (!branch.has(gear.id) || gear.id === state.movingGearId) continue;
        const center = gearCenter(gear);
        ctx.beginPath();
        ctx.arc(center.x, center.y, gearRadius(gear) + 7, 0, TAU);
        ctx.fillStyle = gear.id === highlightRootId ? "#e6a84522" : "#8bc9c71a";
        ctx.fill();
        ctx.strokeStyle = gear.id === highlightRootId ? "#e6a845aa" : "#8bc9c766";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    [...state.gears]
      .filter((gear) => gear.id !== 0 && gear.id !== state.movingGearId)
      .sort((a, b) => gearRadius(b) - gearRadius(a))
      .forEach((gear) => drawGear(gear));
    const placementType = state.selectedGear || movingGear?.type ||
      (shopGearDrag?.active ? shopGearDrag.type : null);
    if (placementType) {
      const candidate = findPlacement(pointer.x, pointer.y, placementType, movingGear?.id ?? null);
      renderPlacementPreview(placementType, candidate, movingGear);
      if (movingGear) {
        const valid = candidate && !candidate.invalid;
        const center = valid ? candidate : pointer;
        if (valid) {
          const parentCenter = gearCenter(candidate.parent);
          ctx.beginPath();
          ctx.arc(parentCenter.x, parentCenter.y, gearRadius(candidate.parent) + 7, 0, TAU);
          ctx.fillStyle = "#e6a84514";
          ctx.fill();
          ctx.strokeStyle = "#e6a84588";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        const ghost = {
          ...movingGear,
          id: -1,
          nx: center.x / width,
          ny: center.y / height
        };
        drawGear(ghost, valid ? .65 : .35);
      } else if (candidate && !candidate.invalid) {
        const center = gearCenter(candidate.parent);
        ctx.beginPath();
        ctx.arc(center.x, center.y, gearRadius(candidate.parent) + 7, 0, TAU);
        ctx.fillStyle = "#e6a84514";
        ctx.fill();
        ctx.strokeStyle = "#e6a84588";
        ctx.lineWidth = 2;
        ctx.stroke();
        const ghost = { id: -1, type: placementType, nx: candidate.x / width, ny: candidate.y / height, angle: movingGear?.angle || 0 };
        drawGear(ghost, .48);
      }
    } else {
      renderPlacementPreview(null, null, null);
    }
    const mainGear = state.gears.find((gear) => gear.id === 0);
    if (mainGear) drawGear(mainGear);
    drawGoldPopups();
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
    const coastLoss = getCoastLoss();
    const maxSpeed = getMaxSpeed();
    const demand = getTorqueDemand();
    const manualTorque = getActiveManualTorque();
    const combinedTorque = getAvailableCombinedTorque(manualTorque);
    const forceRatio = Math.min(1, combinedTorque / Math.max(demand, 0.01));

    const motorConsumption = getMotorConsumption(manualTorque);
    const energyGeneration = getEnergyGenerationRate();
    state.energy = Math.max(0, Math.min(ENERGY_CAPACITY,
      state.energy + (energyGeneration - motorConsumption) * dt
    ));
    const targetSpeed = maxSpeed * forceRatio;
    if (targetSpeed >= state.mainSpeed) {
      const remainingSpeed = targetSpeed - state.mainSpeed;
      state.mainSpeed = forceRatio === 1 && remainingSpeed <= maxSpeed * 0.005 ?
        maxSpeed :
        state.mainSpeed + remainingSpeed * Math.min(1, dt * 4);
    } else {
      state.mainSpeed = Math.max(targetSpeed, state.mainSpeed - coastLoss * dt);
    }
    state.mainSpeed = Math.max(0, Math.min(maxSpeed, state.mainSpeed));
    state.gears[0].angle -= state.mainSpeed * dt;
    for (const gear of state.gears) {
      if (gear.id === 0) continue;
      gear.angle += getGearAngularSpeed(gear) * dt;
    }
    let mainRevolutions = 0;
    let earnedGold = 0;
    let earnedXp = 0;
    const goldMultiplier = Math.pow(1.2, state.upgrades.goldIncome) *
      (1 + state.permanentUpgrades.income * 0.05) *
      (isSpecializedAs("productivity") ? 1.2 : 1);
    const xpMultiplier = Math.pow(1.2, state.upgrades.xpIncome) *
      (1 + state.permanentUpgrades.income * 0.05) *
      (isSpecializedAs("productivity") ? 1.2 : 1);
    for (const gear of state.gears) {
      const rotations = getRotationsPerSecond(gear) * dt;
      if (gear.id === 0) mainRevolutions = rotations;
      const progress = (gear.rotationProgress || 0) + rotations;
      const completedRevolutions = Math.floor(progress);
      gear.rotationProgress = progress - completedRevolutions;
      const goldPerRotation = getGearGoldPerRotation(gear) * goldMultiplier;
      const xpPerRotation = getGearXpPerRotation(gear) * xpMultiplier;
      earnedGold += rotations * goldPerRotation;
      earnedXp += rotations * xpPerRotation;
      if (completedRevolutions > 0 && goldPerRotation > 0) {
        spawnGoldPopup(gear, completedRevolutions * goldPerRotation);
      }
    }
    state.rotations += mainRevolutions;
    state.gold += earnedGold;
    state.xp += earnedXp;
    unlockLevels();

    state.prestigeCharge += getPrestigeChargeRate() * dt;

    const challengeEnergyGain = getEnergyGenerationRate() - getMotorConsumption();
    const hasEnergyGenerator = state.gears.some((gear) => gear.type === "energyGenerator");
    if (state.motorUnlocked && state.energy > 0 && hasEnergyGenerator && challengeEnergyGain > 0) {
      state.challengeEnergySeconds = Math.min(10, state.challengeEnergySeconds + dt);
    } else {
      state.challengeEnergySeconds = 0;
    }

    if (contractTestRunning) {
      const netEnergy = getEnergyGenerationRate() - getMotorConsumption();
      if (netEnergy > 0) {
        contractTestStableSeconds = Math.min(15, contractTestStableSeconds + dt);
      } else if (state.activeContract === "efficient-loop") {
        contractTestStableSeconds = Math.max(0, contractTestStableSeconds - dt * 0.35);
      }
      contractTestRemaining -= dt;
      if (contractTestRemaining <= 0) {
        contractTestRemaining = 0;
        evaluateContractTest();
      }
    }

    for (const popup of goldPopups) popup.age += dt;
    goldPopups = goldPopups.filter((popup) => popup.age < 1.1);
    recordCompletedChallenges();
  }

  function getCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function isPointerOverTrash(event) {
    if (gearTrashTarget.hidden) return false;
    const rect = gearTrashTarget.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
  }

  function cancelPointerInteraction() {
    state.movingGearId = null;
    state.hoveredGearId = null;
    gearTrashTarget.hidden = true;
    pointerDown = false;
    toggleGearPress = null;
    hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
    renderUi();
    draw();
  }

  function finishPointerInteraction(event) {
    if (toggleGearPress !== null) {
      const toggleGear = state.gears.find((gear) => gear.id === toggleGearPress.gearId);
      if (toggleGear) {
        toggleGear.active = toggleGear.active === false;
        showToast(`${gearTypes[toggleGear.type].name} ${toggleGear.active ? "activé" : "désactivé"}.`);
        renderUi();
        save();
      }
      toggleGearPress = null;
      pointerDown = false;
      draw();
      return;
    }
    if (state.movingGearId !== null) {
      const movingGear = state.gears.find((gear) => gear.id === state.movingGearId);
      const dropOnTrash = isPointerOverTrash(event);
      gearTrashTarget.hidden = true;
      pointerDown = false;
      if (dropOnTrash && movingGear) {
        state.movingGearId = null;
        state.hoveredGearId = null;
        hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
        removeGear(movingGear);
      } else {
        const point = getCanvasPoint(event);
        placeGear(point.x, point.y);
        if (state.movingGearId !== null) {
          state.movingGearId = null;
          hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
        }
        state.hoveredGearId = gearAt(point.x, point.y)?.id ?? null;
      }
    } else {
      pointerDown = false;
    }
    renderUi();
    draw();
  }

  canvas.addEventListener("pointerdown", (event) => {
    const point = getCanvasPoint(event);
    pointer = point;
    if (state.selectedGear) {
      placeGear(point.x, point.y);
      draw();
      return;
    }
    const target = gearAt(point.x, point.y);
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    if (target?.type === "toggle") {
      toggleGearPress = { gearId: target.id, startX: event.clientX, startY: event.clientY };
      pointerDown = false;
      state.hoveredGearId = target.id;
      renderUi();
      draw();
      return;
    }
    if (target && target.id !== 0 &&
        !state.gears.some((gear) => gear.parentId === target.id)) {
      state.movingGearId = target.id;
      state.hoveredGearId = target.id;
      pointerDown = false;
      gearTrashTarget.hidden = false;
      hint.innerHTML = '<span class="hint-key">DÉPLACEMENT</span> relâchez sur un nouvel emplacement ou sur la corbeille';
      renderUi();
      draw();
      return;
    }
    state.hoveredGearId = target?.id ?? null;
    pointerDown = true;
    renderUi();
  });
  canvas.addEventListener("pointermove", (event) => {
    pointer = getCanvasPoint(event);
    if (toggleGearPress !== null &&
        Math.hypot(event.clientX - toggleGearPress.startX, event.clientY - toggleGearPress.startY) >= 8 &&
        !state.gears.some((gear) => gear.parentId === toggleGearPress.gearId)) {
      const gearId = toggleGearPress.gearId;
      toggleGearPress = null;
      state.movingGearId = gearId;
      state.hoveredGearId = gearId;
      gearTrashTarget.hidden = false;
      hint.innerHTML = '<span class="hint-key">DÉPLACEMENT</span> relâchez sur un nouvel emplacement ou sur la corbeille';
      renderUi();
    }
    if (state.movingGearId === null) {
      const targetId = gearAt(pointer.x, pointer.y)?.id ?? null;
      if (targetId !== state.hoveredGearId) {
        state.hoveredGearId = targetId;
        renderGearHover();
      }
    } else {
      renderGearHover();
    }
    draw();
  });
  canvas.addEventListener("pointerleave", () => {
    if (state.movingGearId !== null) return;
    state.hoveredGearId = null;
    renderGearHover();
    draw();
  });
  canvas.addEventListener("pointerup", finishPointerInteraction);
  canvas.addEventListener("pointercancel", cancelPointerInteraction);
  canvas.addEventListener("lostpointercapture", () => {
    if (state.movingGearId !== null) cancelPointerInteraction();
    else {
      pointerDown = false;
      toggleGearPress = null;
    }
  });
  window.addEventListener("keydown", handleCheatToggleSequence, true);
  window.addEventListener("keydown", (event) => {
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (document.querySelector("#cheat-dialog").open) return;
    if (event.key === "Escape") {
      if (state.selectedGear !== null) {
        event.preventDefault();
        cancelPlacement();
      } else if (state.movingGearId !== null) {
        event.preventDefault();
        cancelPointerInteraction();
      }
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
      if (event.repeat || state.selectedGear || state.movingGearId !== null) return;
      spaceDown = true;
      renderUi();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const type = [...gearHotkeys].find(([, hotkey]) => hotkey === event.key)?.[0];
    if (!type) return;
    event.preventDefault();
    if (event.repeat) return;
    buyGear(type);
  });
  window.addEventListener("keyup", (event) => {
    if (event.code !== "Space") return;
    event.preventDefault();
    spaceDown = false;
    renderUi();
  });
  window.addEventListener("blur", () => {
    pointerDown = false;
    shopGearDrag = null;
    toggleGearPress = null;
    spaceDown = false;
    state.movingGearId = null;
    state.hoveredGearId = null;
    gearTrashTarget.hidden = true;
    hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
    renderUi();
    draw();
  });

  saveButton.addEventListener("click", () => {
    if (saveBlocked) {
      showToast("Sauvegarde suspendue : corrigez ou effacez la sauvegarde invalide avant de continuer.");
      return;
    }
    save();
    if (!saveBlocked) showToast("Progression sauvegardée dans ce navigateur.");
  });
  cancelPlacementButton.addEventListener("click", cancelPlacement);
  document.querySelector("#prestige-reset-button").addEventListener("click", performPrestige);

  for (const button of document.querySelectorAll("[data-specialization]")) {
    button.addEventListener("click", () => chooseSpecialization(button.dataset.specialization));
  }

  const cheatDialog = document.querySelector("#cheat-dialog");
  const cheatForm = document.querySelector("#cheat-form");
  const cheatGoldInput = document.querySelector("#cheat-gold");
  const cheatEnergyInput = document.querySelector("#cheat-energy");
  const cheatLevelInput = document.querySelector("#cheat-level");
  cheatMenuButton.addEventListener("click", openCheatDialog);
  document.querySelector("#close-cheat-button").addEventListener("click", () => cheatDialog.close());
  document.querySelector("#cancel-cheat-button").addEventListener("click", () => cheatDialog.close());
  cheatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const gold = Number(cheatGoldInput.value);
    const energy = Number(cheatEnergyInput.value);
    const level = Number(cheatLevelInput.value);
    if (!Number.isSafeInteger(gold) || gold < 0 ||
        !Number.isSafeInteger(energy) || energy < 0 || energy > ENERGY_CAPACITY ||
        !Number.isSafeInteger(level) || level < 1) {
      showToast("Valeurs invalides : vérifiez l’or, l’énergie (0–1 000) et le niveau.");
      return;
    }
    state.gold = gold;
    state.energy = energy;
    state.level = level;
    renderUi();
    save();
    cheatDialog.close();
    showToast("Valeurs cheat appliquées et sauvegardées.");
  });

  document.querySelector("#contract-reset-button").addEventListener("click", resetContractTest);

  document.querySelector("#reset-button").addEventListener("click", () => {
    if (!window.confirm("Recommencer la partie ? Toute la progression sauvegardée sera effacée.")) return;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (error) {
      console.error("Could not clear the CogCremental save.", error);
      showToast("Impossible d’effacer la sauvegarde du navigateur.");
      return;
    }
    Object.assign(state, createInitialState());
    saveBlocked = false;
    pointerDown = false;
    shopGearDrag = null;
    spaceDown = false;
    goldPopups = [];
    activeShopTab = "upgrades";
    hasUpgradeNotification = false;
    lastAvailableUpgradeKeys = new Set();
    challengeSignature = "";
    prestigeUpgradeSignature = "";
    shopSignature = "";
    lastPlacementPreview = "";
    contractSignature = "";
    contractSnapshot = null;
    contractTestRunning = false;
    contractTestRemaining = 0;
    contractTestStableSeconds = 0;
    cancelPlacementButton.hidden = true;
    gearTrashTarget.hidden = true;
    gearHoverName.hidden = true;
    hint.innerHTML = '<span class="hint-key">CLIC / ESPACE</span> maintenus = tourner · bord = engrener · centre = gear-up';
    shopInstruction.textContent = "Cliquez pour acheter puis poser, ou glissez directement dans l’atelier. Bord = engrener · centre = gear-up.";
    renderUi();
    draw();
    lastSave = performance.now();
    showToast("Nouvelle partie commencée ; la progression a été réinitialisée.");
  });

  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, .05);
    lastTime = now;
    update(dt);
    draw();
    if (now - lastUiUpdate > 250) {
      renderUi();
      lastUiUpdate = now;
    }
    if (now - lastSave > 1500) {
      save();
      lastSave = now;
    }
    requestAnimationFrame(frame);
  }

  readSave();
  if (state.selectedGear) {
    shopInstruction.textContent = "Cliquez pour acheter puis poser, ou glissez directement dans l’atelier. Bord = engrener · centre = gear-up.";
    hint.innerHTML = '<span class="hint-key">PLACEMENT</span> bord = engrener · centre = gear-up · Échap = annuler';
  }
  resizeCanvas();
  renderUi();
  window.addEventListener("resize", resizeCanvas);
  for (const [index, tab] of shopTabs.entries()) {
    tab.addEventListener("click", () => selectShopTab(tab.dataset.shopTab));
    tab.addEventListener("keydown", (event) => {
      const direction = event.key === "ArrowRight" ? 1 :
        event.key === "ArrowLeft" ? -1 : 0;
      const targetIndex = event.key === "Home" ? 0 :
        event.key === "End" ? shopTabs.length - 1 :
          (index + direction + shopTabs.length) % shopTabs.length;
      if (!direction && event.key !== "Home" && event.key !== "End") return;
      event.preventDefault();
      shopTabs[targetIndex].focus();
      selectShopTab(shopTabs[targetIndex].dataset.shopTab);
    });
  }
  requestAnimationFrame(frame);
})();
