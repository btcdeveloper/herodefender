(function () {
  const UPGRADE_META = [
    { id: "damage", category: "combat", name: "Damage", icon: "⚔️" },
    { id: "atkSpeed", category: "combat", name: "Atk Speed", icon: "🏹" },
    { id: "critChance", category: "combat", name: "Crit Chance", icon: "🎯" },
    { id: "critMult", category: "combat", name: "Crit Mult", icon: "💥" },
    { id: "health", category: "defense", name: "Health", icon: "❤️" },
    { id: "armor", category: "defense", name: "Armor", icon: "🛡️" },
    { id: "dodge", category: "defense", name: "Dodge", icon: "🌀" },
    { id: "regen", category: "defense", name: "Regen", icon: "🧪" },
    { id: "goldBonus", category: "utility", name: "Gold Bonus", icon: "💰" },
    { id: "xpBonus", category: "utility", name: "XP Bonus", icon: "⭐" }
  ];

  function fmt(n) {
    if (typeof window.formatNum === "function") return window.formatNum(n);
    return String(Math.floor(Number(n) || 0));
  }

  function fmtValue(id, value) {
    if (id === "critChance" || id === "dodge") return `${Number(value || 0).toFixed(1)}%`;
    if (id === "critMult") return `${Number(value || 0).toFixed(1)}x`;
    if (id === "regen") return `${Number(value || 0).toFixed(1)}/s`;
    if (id === "goldBonus" || id === "xpBonus") return `+${Math.round((Number(value || 1) - 1) * 100)}%`;
    return fmt(value || 0);
  }

  function fmtDelta(id, delta) {
    if (id === "critChance" || id === "dodge") return `+${Number(delta || 0).toFixed(1)}%`;
    if (id === "critMult") return `+${Number(delta || 0).toFixed(1)}x`;
    if (id === "regen") return `+${Number(delta || 0).toFixed(1)}`;
    if (id === "goldBonus" || id === "xpBonus") return `+${Math.round(Number(delta || 0) * 100)}%`;
    return `+${fmt(delta || 0)}`;
  }

  function getState() {
    if (typeof window.syncUpgradesState === "function") window.syncUpgradesState();
    return window.gameState || {};
  }

  function getCapInfo(id, value) {
    if (id === "critChance") {
      const cap = 40;
      return { reached: Number(value || 0) >= cap, label: "CAP 40%" };
    }
    if (id === "dodge") {
      const cap = 60;
      return { reached: Number(value || 0) >= cap, label: "CAP 60%" };
    }
    return { reached: false, label: "" };
  }

  function renderCards(category) {
    const grid = document.getElementById(`upg-grid-${category}`);
    if (!grid) return;
    const gs = getState();
    const upgrades = gs.upgrades || {};
    const gold = gs.gold || 0;
    grid.innerHTML = UPGRADE_META
      .filter((item) => item.category === category)
      .map((item) => {
        const upg = upgrades[item.id] || { level: 0, value: 0, nextDelta: 0, cost: 0 };
        const capInfo = getCapInfo(item.id, upg.value);
        const disabled = capInfo.reached || gold < (upg.cost || 0) ? "disabled" : "";
        const deltaText = capInfo.reached ? capInfo.label : fmtDelta(item.id, upg.nextDelta);
        const deltaClass = capInfo.reached ? "upg-delta upg-delta-cap" : "upg-delta";
        const btnText = capInfo.reached ? "CAPPED" : "UPGRADE";
        return `
          <article class="upg-card">
            <div class="upg-top">
              <div class="upg-name">${item.name}</div>
              <div class="upg-icon">${item.icon}</div>
            </div>
            <div class="upg-meta">
              <span class="upg-level">LVL ${fmt(upg.level || 0)}</span>
              <span class="upg-value">${fmtValue(item.id, upg.value)}</span>
            </div>
            <div class="upg-bottom">
              <span class="${deltaClass}">${deltaText}</span>
              <span class="upg-price"><span class="coin-icon">$</span>${fmt(upg.cost || 0)}</span>
            </div>
            <button class="upg-btn" data-upg-id="${item.id}" ${disabled}>${btnText}</button>
          </article>
        `;
      })
      .join("");
  }

  function renderGold() {
    const gs = getState();
    const value = fmt(gs.gold || 0);
    const uiGold = document.getElementById("upg-gold-value");
    if (uiGold) uiGold.textContent = value;
  }

  function isUpgradesOpen() {
    const screen = document.getElementById("upgrades-screen");
    return !!screen && screen.style.display !== "none";
  }

  function refreshAffordability() {
    const gs = getState();
    const upgrades = gs.upgrades || {};
    const gold = Number(gs.gold || 0);
    const buttons = document.querySelectorAll("#upgrades-screen [data-upg-id]");
    buttons.forEach((btn) => {
      const id = btn.getAttribute("data-upg-id");
      if (!id) return;
      const upg = upgrades[id] || { value: 0, cost: 0 };
      const capInfo = getCapInfo(id, upg.value);
      btn.disabled = capInfo.reached || gold < Number(upg.cost || 0);
      btn.textContent = capInfo.reached ? "CAPPED" : "UPGRADE";
    });
  }

  window.refreshUpgradesLive = function refreshUpgradesLive() {
    if (!isUpgradesOpen()) return;
    renderGold();
    refreshAffordability();
  };

  window.renderUpgrades = function renderUpgrades() {
    renderGold();
    renderCards("combat");
    renderCards("defense");
    renderCards("utility");
  };

  window.openUpgrades = function openUpgrades() {
    const screen = document.getElementById("upgrades-screen");
    if (!screen) return;
    screen.style.display = "block";
    window.renderUpgrades();
  };

  window.closeUpgrades = function closeUpgrades() {
    const screen = document.getElementById("upgrades-screen");
    if (!screen) return;
    screen.style.display = "none";
  };

  document.addEventListener("click", (event) => {
    const closeEl = event.target.closest("[data-close-upgrades]");
    if (closeEl) {
      window.closeUpgrades();
      return;
    }

    const btn = event.target.closest("[data-upg-id]");
    if (!btn) return;
    const id = btn.getAttribute("data-upg-id");
    if (!id || typeof window.upgradeStat !== "function") return;
    window.upgradeStat(id);
    window.renderUpgrades();
  });
})();
