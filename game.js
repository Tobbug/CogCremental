(() => {
  "use strict";

  const SAVE_KEY = "cogcremental-save-v1";
  const TAU = Math.PI * 2;
  const ENERGY_CAPACITY = 1000;
  const GEAR_COST_GROWTH = 1.62;
  const gearTypes = {
    standard: { name: "Engrenage standard", icon: "⚙", diameter: 1, radius: 34, mass: 0.7, goldPerRotation: 0.9, xpPerRotation: 1.1, baseCost: 24, level: 2, color: "#8998a7" },
    small: { name: "Engrenage petit", icon: "⚙", diameter: 0.5, radius: 17, mass: 0.45, goldPerRotation: 0.55, xpPerRotation: 0.7, baseCost: 18, level: 2, color: "#82a4bd" },
    mini: { name: "Engrenage mini", icon: "⚙", diameter: 0.25, radius: 8.5, mass: 0.3, goldPerRotation: 0.32, xpPerRotation: 0.4, baseCost: 34, level: 3, color: "#82b6a0" },
    large: { name: "Engrenage large", icon: "⚙", diameter: 1.5, radius: 51, mass: 1.05, goldPerRotation: 1.35, xpPerRotation: 1.6, baseCost: 82, level: 4, color: "#c79850" },
    giant: { name: "Engrenage géant", icon: "⚙", diameter: 2, radius: 68, mass: 1.6, goldPerRotation: 2.2, xpPerRotation: 2.6, baseCost: 230, level: 6, color: "#a68bd1" },
    energyGenerator: { name: "Générateur d’énergie", icon: "ϟ", diameter: 1, radius: 34, mass: 0.8, goldPerRotation: 0, xpPerRotation: 0, energyPerRotation: 0.5, baseCost: 120, level: 3, color: "#79b989", special: true },
    prestigeGenerator: { name: "Générateur de prestige", icon: "✧", diameter: 1, radius: 34, mass: 1.2, goldPerRotation: 0, xpPerRotation: 0, baseCost: 650, level: 6, color: "#a68bd1", special: true },
    reinforced: { name: "Engrenage renforcé", icon: "✥", radius: 43, mass: 1.8, goldPerRotation: 0.55, xpPerRotation: 0.7, baseCost: 38, level: 4, color: "#c79850", legacy: true },
    planetary: { name: "Train planétaire", icon: "◎", radius: 48, mass: 1.4, goldPerRotation: 0.9, xpPerRotation: 1.1, baseCost: 90, level: 6, color: "#a68bd1", legacy: true }
  };
  const shopGearTypes = Object.entries(gearTypes).filter(([, details]) => !details.legacy);
  const specialGearTypes = shopGearTypes.filter(([, details]) => details.special);
  const standardGearTypes = shopGearTypes.filter(([, details]) => !details.special);
  const gearHotkeys = new Map(shopGearTypes.map(([type], index) => [
    type, index === 9 ? "0" : `${index + 1}`
  ]));
  const upgrades = [
    { id: "maxSpeed", name: "Vitesse maximale", icon: "➤", description: "+10% de vitesse max", baseCost: 28, growth: 1.7 },
    { id: "inertia", name: "Inertie principale", icon: "◉", description: "La roue ralentit moins vite", baseCost: 26, growth: 1.65 },
    { id: "xpIncome", name: "Revenus d’EXP", icon: "✳", description: "+20% d’expérience par tour", baseCost: 30, growth: 1.7 },
    { id: "goldIncome", name: "Revenus d’or", icon: "◈", description: "+20% d’or par tour", baseCost: 30, growth: 1.7 },
    { id: "manualForce", name: "Force manuelle", icon: "↟", description: "+0,9 TQ par actionnement", baseCost: 32, growth: 1.7 },
    { id: "motor", name: "Moteur", icon: "ϟ", description: "Entraîne la roue avec de l’énergie", baseCost: 85, growth: 1.0, once: true },
    { id: "torque", name: "Torque du moteur", icon: "↗", description: "+45% de poussée moteur", baseCost: 42, growth: 1.7, requiresMotor: true },
    { id: "consumption", name: "Économie d’énergie", icon: "⌁", description: "−15% de consommation moteur", baseCost: 38, growth: 1.65, requiresMotor: true }
  ];

  const state = {
    gold: 30,
    xp: 0,
    level: 1,
    energy: ENERGY_CAPACITY,
    rotations: 0,
    prestige: 0,
    prestigeHoldSeconds: 0,
    stamina: 100,
    mainSpeed: 0,
    motorPower: 100,
    motorUnlocked: false,
    motorOn: false,
    selectedGear: null,
    movingGearId: null,
    focusedGearId: null,
    nextId: 1,
    upgrades: { maxSpeed: 0, inertia: 0, xpIncome: 0, goldIncome: 0, manualForce: 0, torque: 0, consumption: 0 },
    purchases: { standard: 0, small: 0, mini: 0, large: 0, giant: 0, energyGenerator: 0, prestigeGenerator: 0, reinforced: 0, planetary: 0 },
    gears: [{ id: 0, type: "core", nx: 0.49, ny: 0.51, angle: 0, parentId: null, cost: 0, depth: 0, rotationProgress: 0 }]
  };

  const canvas = document.querySelector("#machine-canvas");
  const ctx = canvas.getContext("2d");
  const stage = document.querySelector("#machine-stage");
  const hint = document.querySelector("#stage-hint");
  const shopInstruction = document.querySelector("#shop-instruction");
  const upgradeList = document.querySelector("#upgrade-list");
  const gearList = document.querySelector("#gear-list");
  const shopTabs = [...document.querySelectorAll("[data-shop-tab]")];
  const shopPanels = [...document.querySelectorAll("[data-shop-panel]")];
  const upgradeNotification = document.querySelector("#upgrade-notification");
  const upgradeTab = document.querySelector("#shop-tab-upgrades");
  const toast = document.querySelector("#toast");
  const staminaCursor = document.querySelector("#stamina-cursor");
  const gearActions = document.querySelector("#gear-actions");
  const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  let width = 0;
  let height = 0;
  let dpr = 1;
  let pointerDown = false;
  let spaceDown = false;
  let pointer = { x: 0, y: 0 };
  let lastTime = performance.now();
  let lastUiUpdate = 0;
  let lastSave = 0;
  let toastTimer;
  let shopSignature = "";
  let activeShopTab = "upgrades";
  let hasUpgradeNotification = false;
  let lastAvailableUpgradeKeys = new Set();
  const goldPopupFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
  let goldPopups = [];

  function readSave() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object") return;
    let removedDuplicateSpecials = 0;
    if (Number.isFinite(saved.mainRotationProgress) && saved.mainRotationProgress >= 0) {
      state.gears[0].rotationProgress = Math.min(0.999999, saved.mainRotationProgress);
    }
    for (const key of ["gold", "xp", "level", "energy", "rotations", "prestige", "stamina"]) {
      if (Number.isFinite(saved[key]) && saved[key] >= 0) state[key] = saved[key];
    }
    state.energy = Math.min(ENERGY_CAPACITY, state.energy);
    if (Number.isFinite(saved.motorPower)) state.motorPower = Math.max(0, Math.min(100, saved.motorPower));
    if (saved.upgrades && typeof saved.upgrades === "object") {
      for (const key of Object.keys(state.upgrades)) {
        const value = saved.upgrades[key];
        if (Number.isInteger(value) && value >= 0) state.upgrades[key] = value;
      }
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
    state.motorOn = saved.motorOn === true && state.motorUnlocked && state.energy > 0;
    if (Array.isArray(saved.gears)) {
      const restored = saved.gears.map((gear) => gear?.type === "pulley" ? { ...gear, type: "standard" } : gear).filter((gear) =>
        gear && Number.isInteger(gear.id) && gearTypes[gear.type] &&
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
          id: 0, type: "core", nx: 0.49, ny: 0.51, angle: 0, parentId: null,
          cost: 0, depth: 0,
          rotationProgress: Number.isFinite(saved.mainRotationProgress) ?
            Math.min(0.999999, Math.max(0, saved.mainRotationProgress)) : 0
        }, ...allowedGears];
        state.gears.forEach((gear) => {
          if (gear.id !== 0) {
            gear.angle = Number.isFinite(gear.angle) ? gear.angle : 0;
            gear.originAngle = Number.isFinite(gear.originAngle) ? gear.originAngle : -gear.angle;
            gear.parentId = Number.isInteger(gear.parentId) ? gear.parentId : 0;
            gear.depth = Number.isInteger(gear.depth) && gear.depth >= 0 ? gear.depth : 1;
            gear.cost = Number.isFinite(gear.cost) && gear.cost > 0 ? gear.cost : gearTypes[gear.type].baseCost;
            gear.coaxial = gear.coaxial === true;
            gear.rotationProgress = Number.isFinite(gear.rotationProgress) && gear.rotationProgress >= 0 ?
              gear.rotationProgress % 1 : 0;
          }
        });
        const validIds = new Set(state.gears.map((gear) => gear.id));
        state.gears = state.gears.filter((gear) => gear.id === 0 || validIds.has(gear.parentId));
        state.nextId = Math.max(1, ...state.gears.map((gear) => gear.id + 1));
      }
    }
    if (removedDuplicateSpecials > 0) {
      showToast("Les générateurs spéciaux en doublon ont été retirés ; leur valeur a été remboursée à 70%.");
    }
  }

  function save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      gold: state.gold, xp: state.xp, level: state.level, energy: state.energy,
      rotations: state.rotations, prestige: state.prestige, stamina: state.stamina,
      mainRotationProgress: state.gears[0].rotationProgress,
      motorPower: state.motorPower,
      motorUnlocked: state.motorUnlocked, motorOn: state.motorOn,
      upgrades: state.upgrades, purchases: state.purchases,
      gears: state.gears.filter((gear) => gear.id !== 0)
    }));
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
    if (seen.has(gear.id)) return 0;
    seen.add(gear.id);
    const parent = state.gears.find((candidate) => candidate.id === gear.parentId);
    if (!parent) return 0;
    if (gear.coaxial) return getGearSpeedRatio(parent, seen);
    return getGearSpeedRatio(parent, seen) * gearRadius(parent) / gearRadius(gear);
  }

  function getGearWeight(gear) {
    const weight = gearTypes[gear.type].mass;
    return gear.type === "prestigeGenerator" ? weight + Math.floor(state.prestige) : weight;
  }

  function getMaxSpeed() {
    return 2.2 * (1 + state.upgrades.maxSpeed * 0.1);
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
    return 2.4 + state.upgrades.manualForce * 0.9;
  }

  function isManualActive() {
    return state.selectedGear === null && state.movingGearId === null && (pointerDown || spaceDown);
  }

  function getMotorNominalTorque() {
    return 3.2 * (1 + state.upgrades.torque * 0.45) * state.motorPower / 100;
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
    const motorTorque = state.motorOn && state.energy > 0 ? getMotorRatedTorque() : 0;
    return manualTorque + motorTorque;
  }

  function getActiveMotorTorque(manualTorque = getActiveManualTorque()) {
    if (!state.motorOn || state.energy <= 0) return 0;
    return Math.min(
      getMotorRatedTorque(),
      Math.max(0, getTorqueDemand() - manualTorque)
    );
  }

  function getActiveManualTorque() {
    return isManualActive() && state.stamina > 0 ? getManualTorque() : 0;
  }

  function getMotorConsumption(manualTorque = getActiveManualTorque()) {
    if (!state.motorOn) return 0;
    const ratedTorque = getMotorRatedTorque();
    if (ratedTorque <= 0) return 0;
    const motorTorque = getActiveMotorTorque(manualTorque);
    if (motorTorque <= 0) return 0;
    const remainingDemand = Math.max(0, getTorqueDemand() - manualTorque);
    const deficit = Math.max(0, remainingDemand - motorTorque);
    const deficitRatio = deficit / Math.max(getTorqueDemand(), 0.5);
    const powerFraction = state.motorPower / 100;
    return (0.6 + powerFraction * 2.4) *
      Math.max(0.22, 1 - state.upgrades.consumption * 0.15) *
      (motorTorque / ratedTorque) *
      (1 + deficitRatio * 2.4) *
      getEnergyTorqueFactor();
  }

  function getRotationsPerSecond(gear) {
    return Math.abs(getGearAngularSpeed(gear)) / TAU;
  }

  function getGearGoldPerRotation(gear) {
    return gear.id === 0 ? 1.2 : gearTypes[gear.type]?.goldPerRotation || 0;
  }

  function getGearXpPerRotation(gear) {
    return gear.id === 0 ? 1.6 : gearTypes[gear.type]?.xpPerRotation || 0;
  }

  function getGoldIncomeRate() {
    const gearIncome = state.gears.reduce((sum, gear) =>
      sum + getRotationsPerSecond(gear) * getGearGoldPerRotation(gear), 0);
    return gearIncome *
      Math.pow(1.2, state.upgrades.goldIncome);
  }

  function getXpIncomeRate() {
    const gearIncome = state.gears.reduce((sum, gear) =>
      sum + getRotationsPerSecond(gear) * getGearXpPerRotation(gear), 0);
    return gearIncome *
      Math.pow(1.2, state.upgrades.xpIncome);
  }

  function getEnergyGenerationRate() {
    return state.gears.reduce((sum, gear) =>
      sum + getRotationsPerSecond(gear) * (gearTypes[gear.type]?.energyPerRotation || 0), 0);
  }

  function getPrestigeGenerationRate() {
    if (state.level < 6) return 0;
    return state.gears.some((gear) =>
      gear.type === "prestigeGenerator" && getRotationsPerSecond(gear) >= 5
    ) ? 0.1 : 0;
  }

  function gearCost(type) {
    return Math.ceil(gearTypes[type].baseCost * Math.pow(GEAR_COST_GROWTH, state.purchases[type]));
  }

  function buyGear(type) {
    const details = gearTypes[type];
    if (!details || state.level < details.level) return;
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
    state.focusedGearId = null;
    state.selectedGear = type;
    shopInstruction.textContent = "Cliquez sur le bord pour engrener, ou près du centre pour superposer deux tailles différentes.";
    hint.innerHTML = '<span class="hint-key">PLACEMENT</span> bord = engrener · centre = gear-up';
    showToast(`${details.name} acheté — choisissez son emplacement.`);
    renderUi();
    save();
  }

  function upgradeCost(upgrade) {
    if (upgrade.id === "motor") return upgrade.baseCost;
    return Math.ceil(upgrade.baseCost * Math.pow(upgrade.growth, state.upgrades[upgrade.id] || 0));
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2300);
  }

  function getAvailableUpgradeKeys() {
    return upgrades
      .filter((upgrade) => (!upgrade.requiresMotor || state.motorUnlocked) &&
        !(upgrade.once && state.motorUnlocked) && state.gold >= upgradeCost(upgrade))
      .map((upgrade) => `${upgrade.id}:${state.upgrades[upgrade.id] || 0}`);
  }

  function renderShopNavigation() {
    const availableUpgradeKeys = new Set(getAvailableUpgradeKeys());
    const newlyAvailable = [...availableUpgradeKeys].some((key) => !lastAvailableUpgradeKeys.has(key));
    if (newlyAvailable && activeShopTab !== "upgrades") hasUpgradeNotification = true;
    if (activeShopTab === "upgrades") hasUpgradeNotification = false;
    lastAvailableUpgradeKeys = availableUpgradeKeys;

    upgradeNotification.hidden = !hasUpgradeNotification;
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
    if (tabName === "upgrades") {
      hasUpgradeNotification = false;
      lastAvailableUpgradeKeys = new Set(getAvailableUpgradeKeys());
    }
    renderShopNavigation();
  }

  function renderShop() {
    const signature = JSON.stringify([
      state.level, state.selectedGear, state.upgrades,
      state.purchases, state.motorUnlocked, state.gears.length, state.prestige
    ]);
    if (signature !== shopSignature) {
      shopSignature = signature;
      upgradeList.replaceChildren();
      for (const upgrade of upgrades) {
        if (upgrade.requiresMotor && !state.motorUnlocked) continue;
        const level = state.upgrades[upgrade.id] || 0;
        const unavailable = upgrade.once && state.motorUnlocked;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "upgrade-item";
        button.dataset.upgradeId = upgrade.id;
        button.innerHTML = `<span class="item-icon">${upgrade.icon}</span><span class="item-copy"><strong>${upgrade.name}</strong><small>${unavailable ? "Moteur installé" : upgrade.description}</small></span><span class="item-cost">${unavailable ? "OK" : `${money.format(upgradeCost(upgrade))} ◈`}${!upgrade.once ? `<small>NIV. ${level}</small>` : ""}</span>`;
        button.addEventListener("click", (event) => buyUpgrade(upgrade, event.shiftKey));
        upgradeList.append(button);
      }

      const renderGearCards = (container, gearTypesToRender) => {
        container.replaceChildren();
        for (const [type, details] of gearTypesToRender) {
          const unlocked = state.level >= details.level;
          const inService = details.special && state.gears.some((gear) => gear.type === type);
          const alreadySelected = details.special && state.selectedGear === type;
          const gearStats = type === "energyGenerator" ?
            `+${details.energyPerRotation} É / rotation · aucun gain d’or/EXP · ${details.mass} kg` :
            type === "prestigeGenerator" ?
              `+1 prestige / 10 s à 5 tr/s · aucun gain d’or/EXP · ${details.mass + state.prestige} kg` :
              `+${details.goldPerRotation.toFixed(2)} or / rotation · +${details.xpPerRotation.toFixed(2)} EXP / rotation · ${details.mass} kg`;
          const button = document.createElement("button");
          button.type = "button";
          button.className = `gear-item${state.selectedGear === type ? " selected" : ""}${unlocked ? "" : " locked"}`;
          button.dataset.gearType = type;
          const specialStatus = inService ? "En service" : alreadySelected ? "À placer" :
            unlocked ? `${state.purchases[type]} acheté(s)` : "Verrouillé";
          button.innerHTML = `<span class="item-icon" style="color:${details.color}">${details.icon}</span><span class="item-copy"><strong>${details.name}</strong><small>Ø ${details.diameter} · ${gearStats}</small></span><span class="item-cost">${unlocked ? `${money.format(gearCost(type))} ◈` : `<span class="gear-level">NIV. ${details.level}</span>`}<small>${specialStatus}</small><kbd class="gear-hotkey" aria-hidden="true">${gearHotkeys.get(type)}</kbd></span>`;
          button.title = `Acheter ${details.name} avec la touche ${gearHotkeys.get(type)}`;
          button.addEventListener("click", () => buyGear(type));
          container.append(button);
        }
      };
      renderGearCards(gearList, standardGearTypes);
      renderGearCards(document.querySelector("#special-gear-list"), specialGearTypes);
    }

    for (const button of upgradeList.querySelectorAll("[data-upgrade-id]")) {
      const upgrade = upgrades.find((item) => item.id === button.dataset.upgradeId);
      button.disabled = (upgrade.once && state.motorUnlocked) || state.gold < upgradeCost(upgrade);
    }
    for (const button of document.querySelectorAll("[data-gear-type]")) {
      const type = button.dataset.gearType;
      const details = gearTypes[type];
      const unavailableSpecial = details.special &&
        (state.gears.some((gear) => gear.type === type) || state.selectedGear === type);
      button.disabled = state.level < details.level || state.gold < gearCost(type) ||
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
      `${Math.min(100, Math.floor(Math.abs(state.mainSpeed) / getMaxSpeed() * 100))}%`;
    const next = levelThreshold();
    const progress = state.xp;
    const needed = next;
    document.querySelector("#xp-progress").style.width = `${Math.min(100, progress / needed * 100)}%`;
    document.querySelector("#xp-progress-label").textContent = `${money.format(Math.max(0, Math.floor(progress)))} / ${money.format(needed)} EXP`;
    const energyRate = getEnergyGenerationRate() - getMotorConsumption();
    const energyRateLabel = state.energy >= ENERGY_CAPACITY && energyRate > 0 ?
      `Pleine · surplus +${energyRate.toFixed(1)} É/s` :
      `${energyRate >= 0 ? "+" : ""}${energyRate.toFixed(1)} É/s`;
    document.querySelector("#energy-state").textContent = energyRateLabel;
    const energyRatio = state.energy / ENERGY_CAPACITY;
    document.querySelector("#energy-progress").style.width = `${energyRatio * 100}%`;
    document.querySelector("#energy-progress-track").setAttribute("aria-valuenow", `${Math.floor(state.energy)}`);
    document.querySelector(".energy-card").classList.toggle("low-charge", energyRatio < 0.2);
    const prestigeRate = getPrestigeGenerationRate();
    document.querySelector("#prestige-value").textContent = `${Math.floor(state.prestige)}`;
    document.querySelector("#prestige-rate").textContent =
      `+${prestigeRate.toFixed(1)}/s`;
    document.querySelector("#prestige-progress").style.width = `${state.prestigeHoldSeconds / 10 * 100}%`;
    const prestigeGears = state.gears.filter((gear) => gear.type === "prestigeGenerator");
    const prestigeSpeed = Math.max(0, ...prestigeGears.map(getRotationsPerSecond));
    document.querySelector("#prestige-status").textContent = state.level < 6 ?
      "Débloqué au niveau 6" : prestigeGears.length === 0 ? "Achetez un générateur" :
        `${prestigeSpeed.toFixed(1)} / 5 tr/s · ${Math.floor(state.prestigeHoldSeconds)} / 10 s`;
    document.querySelector("#motor-button").disabled = !state.motorUnlocked;
    document.querySelector("#motor-button").classList.toggle("enabled", state.motorOn);
    document.querySelector("#motor-label").textContent = state.motorUnlocked ? (state.motorOn ? "MOTEUR ACTIF" : "MOTEUR ARRÊTÉ") : "MOTEUR VERROUILLÉ";
    const badge = document.querySelector(".stage-badge");
    const running = Math.abs(state.mainSpeed) > 0.08;
    badge.classList.toggle("running", running);
    document.querySelector("#machine-status").textContent = state.movingGearId !== null ? "DÉPLACEMENT À CHOISIR" :
      state.selectedGear ? "EMPLACEMENT À CHOISIR" :
        state.motorOn ? "MOTEUR EN MARCHE" : running ? "TRANSMISSION ACTIVE" : "SYSTÈME AU REPOS";
    document.querySelector("#gold-rate").textContent = `+${getGoldIncomeRate().toFixed(1)} /s`;
    document.querySelector("#xp-rate").textContent = `+${getXpIncomeRate().toFixed(1)} /s`;
    const manualTorque = getActiveManualTorque();
    const manualActive = isManualActive();
    const totalTorque = getAvailableCombinedTorque(manualTorque);
    const forceRatio = totalTorque / Math.max(getTorqueDemand(), 0.01);
    const needsStamina = manualActive && forceRatio < 1;
    staminaCursor.classList.toggle("visible", needsStamina);
    stage.classList.toggle("manual-active", pointerDown);
    const staminaPosition = pointerDown ? pointer : gearCenter(state.gears[0]);
    staminaCursor.style.left = `${staminaPosition.x}px`;
    staminaCursor.style.top = `${staminaPosition.y}px`;
    staminaCursor.style.setProperty("--stamina", `${state.stamina}`);
    document.querySelector("#stamina-value").textContent = `${Math.ceil(state.stamina)}%`;
    renderGearActions();
    renderMotorStats();
    renderShop();
  }

  function renderGearActions() {
    const gear = state.gears.find((candidate) => candidate.id === state.focusedGearId);
    if (!gear || state.selectedGear || state.movingGearId !== null) {
      gearActions.hidden = true;
      return;
    }
    const hasDependents = state.gears.some((candidate) => candidate.parentId === gear.id);
    document.querySelector("#move-gear-button").hidden = hasDependents;
    const center = gearCenter(gear);
    const panelWidth = Math.min(gearActions.getBoundingClientRect().width || 76, width - 16);
    const left = Math.max(8, Math.min(width - panelWidth - 8, center.x));
    const panelHeight = gearActions.getBoundingClientRect().height || 36;
    const top = Math.min(height - panelHeight - 8, center.y + gearRadius(gear) + 8);
    gearActions.style.left = `${left}px`;
    gearActions.style.top = `${Math.max(8, top)}px`;
    gearActions.hidden = false;
  }

  function renderMotorStats() {
    const ratedMotorTorque = state.motorUnlocked ? getMotorRatedTorque() : 0;
    const energyTorqueFactor = getEnergyTorqueFactor();
    const manualTorque = getActiveManualTorque();
    const motorTorque = getActiveMotorTorque(manualTorque);
    const combinedTorque = getAvailableCombinedTorque(manualTorque);
    document.querySelector("#motor-stat-status").textContent =
      !state.motorUnlocked ? "Moteur non débloqué — force du joueur seule" :
        state.motorOn ?
          `Moteur actif · réglage ${state.motorPower}% · couple max lié à l’énergie ${Math.floor(energyTorqueFactor * 100)}%` :
          `Moteur installé · arrêté · couple max lié à l’énergie ${Math.floor(energyTorqueFactor * 100)}%`;
    document.querySelector("#motor-produced-torque").textContent =
      `${motorTorque.toFixed(2)} / ${ratedMotorTorque.toFixed(2)} TQ`;
    document.querySelector("#manual-force-stat").textContent =
      `${manualTorque.toFixed(2)} / ${getManualTorque().toFixed(2)} TQ`;
    document.querySelector("#torque-demand-stat").textContent = `${getTorqueDemand().toFixed(2)} TQ`;
    document.querySelector("#combined-torque-stat").textContent = `${combinedTorque.toFixed(2)} TQ`;
    document.querySelector("#motor-consumption-stat").textContent = `${getMotorConsumption().toFixed(2)} É/s`;
    const staminaValue = Math.floor(state.stamina);
    document.querySelector("#motor-stamina-stat").textContent = `${staminaValue}%`;
    document.querySelector("#motor-stamina-bar").style.width = `${staminaValue}%`;
    document.querySelector("#motor-stamina-bar").parentElement.setAttribute("aria-valuenow", `${staminaValue}`);
    document.querySelector("#motor-power-label").textContent = `${state.motorPower}%`;
    document.querySelector("#motor-power").disabled = !state.motorUnlocked;
  }

  function buyUpgrade(upgrade, buyMaximum = false) {
    let bought = 0;
    while (state.gold >= upgradeCost(upgrade) && !(upgrade.once && state.motorUnlocked)) {
      state.gold -= upgradeCost(upgrade);
      if (upgrade.id === "motor") state.motorUnlocked = true;
      else state.upgrades[upgrade.id] += 1;
      bought += 1;
      if (!buyMaximum || upgrade.once) break;
    }
    if (bought === 0) return;
    showToast(upgrade.id === "motor" ?
      "Moteur débloqué — activez-le quand vous le souhaitez." :
      `${upgrade.name} amélioré${bought > 1 ? ` ${bought} fois` : ""}.`);
    renderUi();
    save();
  }

  function unlockLevels() {
    while (state.xp >= levelThreshold()) {
      state.xp -= levelThreshold();
      state.level += 1;
      state.gold += 25 + state.level * 5;
      showToast(`Niveau ${state.level} atteint — ${money.format(25 + state.level * 5)} or gagné !`);
    }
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
      state.focusedGearId = movingGear.id;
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
        rotationProgress: 0
      });
      state.selectedGear = null;
      state.focusedGearId = null;
      showToast(placement.coaxial ?
        `${details.name} monté sur le même axe — gear-up prêt.` :
        `${details.name} installé — il transmet maintenant le mouvement.`);
    }
    shopInstruction.textContent = "Cliquez sur le bord pour engrener, ou près du centre pour superposer deux tailles différentes.";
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
    if (descendants.has(state.focusedGearId)) state.focusedGearId = null;
    if (descendants.has(state.movingGearId)) state.movingGearId = null;
    for (const item of removed) {
      const type = item.type;
      state.gold += Math.floor(item.cost * 0.7);
      state.purchases[type] = Math.max(0, state.purchases[type] - 1);
    }
    showToast(`${removed.length} engrenage(s) retiré(s) — 70% de leur valeur remboursée.`);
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
      if (gear.parentId === null) continue;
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
    [...state.gears].sort((a, b) => gearRadius(b) - gearRadius(a)).forEach((gear) => drawGear(gear));
    const movingGear = state.movingGearId === null ? null :
      state.gears.find((gear) => gear.id === state.movingGearId);
    const placementType = state.selectedGear || movingGear?.type;
    if (placementType) {
      const candidate = findPlacement(pointer.x, pointer.y, placementType, movingGear?.id ?? null);
      if (candidate && !candidate.invalid) {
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
    }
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
    const inertia = state.upgrades.inertia;
    const coastLoss = Math.max(.18, .62 * Math.pow(.84, inertia));
    const maxSpeed = getMaxSpeed();
    if (state.motorOn && state.energy <= 0) state.motorOn = false;
    const demand = getTorqueDemand();
    const manualActive = isManualActive();
    const manualTorque = manualActive && state.stamina > 0 ? getManualTorque() : 0;
    const motorTorque = getActiveMotorTorque(manualTorque);
    const combinedTorque = getAvailableCombinedTorque(manualTorque);
    const forceRatio = combinedTorque / Math.max(demand, 0.01);
    const manualUnderpoweredAssist = manualActive && state.stamina > 0 && forceRatio < 1;
    if (manualActive && state.stamina > 0) {
      if (forceRatio < 1) {
        const missingTorque = Math.max(0, demand - combinedTorque);
        state.stamina = Math.max(0, state.stamina - missingTorque * dt);
      } else {
        state.stamina = Math.min(100, state.stamina + 3 * dt);
      }
    } else if (!manualActive) {
      state.stamina = Math.min(100, state.stamina + 20 * dt);
    }

    const motorConsumption = getMotorConsumption(manualTorque);
    const energyGeneration = getEnergyGenerationRate();
    state.energy = Math.max(0, Math.min(ENERGY_CAPACITY,
      state.energy + (energyGeneration - motorConsumption) * dt
    ));
    if (state.motorOn && state.energy === 0) {
      state.motorOn = false;
      showToast("Énergie épuisée — le moteur s’est arrêté.");
    }
    if (combinedTorque > 0 && (forceRatio >= 1 || manualUnderpoweredAssist)) {
      const accelerationTime = forceRatio > 1.1 ? 2.5 : forceRatio >= 1 ? 5 : 8;
      state.mainSpeed += maxSpeed / accelerationTime * dt;
    } else {
      state.mainSpeed -= coastLoss * dt;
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
    const goldMultiplier = Math.pow(1.2, state.upgrades.goldIncome);
    const xpMultiplier = Math.pow(1.2, state.upgrades.xpIncome);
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

    if (getPrestigeGenerationRate() > 0) {
      state.prestigeHoldSeconds += dt;
      if (state.prestigeHoldSeconds >= 10) {
        state.prestige += 1;
        state.prestigeHoldSeconds = 0;
        showToast("1 point de prestige généré après 10 secondes à 5 tr/s.");
      }
    } else {
      state.prestigeHoldSeconds = 0;
    }

    for (const popup of goldPopups) popup.age += dt;
    goldPopups = goldPopups.filter((popup) => popup.age < 1.1);
  }

  function getCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener("pointerdown", (event) => {
    const point = getCanvasPoint(event);
    pointer = point;
    if (state.selectedGear || state.movingGearId !== null) {
      placeGear(point.x, point.y);
      draw();
      return;
    }
    const target = gearAt(point.x, point.y);
    state.focusedGearId = target && target.id !== 0 ? target.id : null;
    canvas.focus({ preventScroll: true });
    pointerDown = true;
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    renderUi();
  });
  canvas.addEventListener("pointermove", (event) => {
    pointer = getCanvasPoint(event);
    if (state.selectedGear || state.movingGearId !== null) draw();
  });
  canvas.addEventListener("pointerup", () => { pointerDown = false; renderUi(); });
  canvas.addEventListener("pointercancel", () => { pointerDown = false; renderUi(); });
  canvas.addEventListener("lostpointercapture", () => { pointerDown = false; renderUi(); });
  window.addEventListener("pointerup", () => { pointerDown = false; renderUi(); });
  window.addEventListener("keydown", (event) => {
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (document.querySelector("#cheat-dialog").open) return;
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
    spaceDown = false;
    renderUi();
  });

  document.querySelector("#motor-button").addEventListener("click", () => {
    if (!state.motorUnlocked) return;
    if (!state.motorOn && state.energy <= 0) {
      showToast("La réserve est vide — attendez qu’elle se recharge.");
      return;
    }
    state.motorOn = !state.motorOn;
    renderUi();
    save();
  });

  document.querySelector("#move-gear-button").addEventListener("click", () => {
    const gear = state.gears.find((candidate) => candidate.id === state.focusedGearId);
    if (!gear) return;
    if (state.gears.some((candidate) => candidate.parentId === gear.id)) {
      showToast("Déplacement impossible : un autre engrenage dépend de celui-ci.");
      return;
    }
    state.movingGearId = gear.id;
    state.focusedGearId = null;
    hint.innerHTML = '<span class="hint-key">DÉPLACEMENT</span> cliquez sur un nouvel emplacement valide';
    renderUi();
    draw();
  });
  document.querySelector("#delete-gear-button").addEventListener("click", () => {
    const gear = state.gears.find((candidate) => candidate.id === state.focusedGearId);
    if (gear) removeGear(gear);
  });
  document.querySelector("#motor-power").addEventListener("input", (event) => {
    state.motorPower = Number(event.currentTarget.value);
    renderMotorStats();
    save();
  });

  const cheatDialog = document.querySelector("#cheat-dialog");
  const cheatForm = document.querySelector("#cheat-form");
  const cheatGoldInput = document.querySelector("#cheat-gold");
  const cheatEnergyInput = document.querySelector("#cheat-energy");
  const cheatLevelInput = document.querySelector("#cheat-level");
  document.querySelector("#cheat-menu-button").addEventListener("click", () => {
    cheatGoldInput.value = `${Math.floor(state.gold)}`;
    cheatEnergyInput.value = `${Math.floor(state.energy)}`;
    cheatLevelInput.value = `${state.level}`;
    cheatDialog.showModal();
  });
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
    if (state.energy === 0) state.motorOn = false;
    renderUi();
    save();
    cheatDialog.close();
    showToast("Valeurs cheat appliquées et sauvegardées.");
  });

  document.querySelector("#reset-button").addEventListener("click", () => {
    if (!window.confirm("Recommencer la partie ? Toute la progression sauvegardée sera effacée.")) return;
    localStorage.removeItem(SAVE_KEY);
    window.location.reload();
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
  document.querySelector("#motor-power").value = `${state.motorPower}`;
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
