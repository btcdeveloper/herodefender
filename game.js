(function () {
  const UPGRADE_META = {
    damage: { key: "dmg", category: "COMBAT" },
    atkSpeed: { key: "spd", category: "COMBAT" },
    critChance: { key: "crit", category: "COMBAT" },
    critMult: { key: "critdmg", category: "COMBAT" },
    health: { key: "hp", category: "DEFENSE" },
    armor: { key: "arm", category: "DEFENSE" },
    dodge: { key: "eva", category: "DEFENSE" },
    regen: { key: "regen", category: "DEFENSE" },
    goldBonus: { key: "goldBonus", category: "UTILITY" },
    xpBonus: { key: "xpBonus", category: "UTILITY" }
  };

  function getLegacyId(id) {
    return UPGRADE_META[id] ? UPGRADE_META[id].key : null;
  }

  function getCurrentStatValue(id) {
    const hStats = typeof getHeroStats === "function" ? getHeroStats() : (state && state.hero ? state.hero : {});
    if (id === "damage") return hStats.atk || 0;
    if (id === "atkSpeed") return hStats.spd || 0;
    if (id === "critChance") return hStats.crit || 0;
    if (id === "critMult") return hStats.mult || 0;
    if (id === "health") return hStats.max || 0;
    if (id === "armor") return hStats.arm || 0;
    if (id === "dodge") return hStats.eva || 0;
    if (id === "regen") return hStats.regen || 0;
    if (id === "goldBonus") return hStats.goldBonus || 1;
    if (id === "xpBonus") return hStats.xpBonus || 1;
    return 0;
  }

  function getNextDelta(id, level) {
    const legacy = getLegacyId(id);
    if (!legacy || typeof getUpgBonus !== "function") return 0;
    if (legacy === "regen") {
      const hStats = typeof getHeroStats === "function" ? getHeroStats() : (state && state.hero ? state.hero : { max: 0 });
      return Number((0.5 + ((hStats.max || 0) * 0.004)).toFixed(2));
    }
    return getUpgBonus(legacy, level + 1) || 0;
  }

  function ensureGameState() {
    if (typeof state !== "object" || !state) return;
    window.gameState = state;
    if (!state.upgrades || typeof state.upgrades !== "object") state.upgrades = {};
    if (!state.upgLevels || typeof state.upgLevels !== "object") state.upgLevels = {};
    if (!state.prices || typeof state.prices !== "object") state.prices = {};
    Object.keys(UPGRADE_META).forEach((id) => {
      const legacy = UPGRADE_META[id].key;
      const level = state.upgLevels[legacy] || 0;
      const cost = state.prices[legacy] || 0;
      state.upgrades[id] = {
        level,
        value: getCurrentStatValue(id),
        nextDelta: getNextDelta(id, level),
        cost
      };
    });
  }

  const oldUpgradeStat = typeof window.upgradeStat === "function" ? window.upgradeStat : null;

  window.getUpgradeCost = function getUpgradeCost(id) {
    ensureGameState();
    const entry = window.gameState && window.gameState.upgrades ? window.gameState.upgrades[id] : null;
    return entry ? (entry.cost || 0) : 0;
  };

  window.applyUpgrade = function applyUpgrade(id) {
    ensureGameState();
    const legacy = getLegacyId(id);
    if (!legacy || typeof window.buySwordUpg !== "function") return false;
    const beforeGold = state.gold || 0;
    const beforeLevel = (state.upgLevels && state.upgLevels[legacy]) || 0;
    window.buySwordUpg(legacy);
    ensureGameState();
    const afterGold = state.gold || 0;
    const afterLevel = (state.upgLevels && state.upgLevels[legacy]) || 0;
    const applied = afterLevel > beforeLevel && afterGold < beforeGold;
    return applied;
  };

  window.upgradeStat = function upgradeStat(id) {
    if (UPGRADE_META[id]) {
      ensureGameState();
      if (id === "critChance" && getCurrentStatValue(id) >= 40) return false;
      if (id === "dodge" && getCurrentStatValue(id) >= 60) return false;
      const cost = window.getUpgradeCost(id);
      const gold = state.gold || 0;
      if (gold < cost) {
        return false;
      }
      return window.applyUpgrade(id);
    }
    if (oldUpgradeStat) return oldUpgradeStat(id);
    return false;
  };

  window.syncUpgradesState = ensureGameState;
  ensureGameState();
})();

