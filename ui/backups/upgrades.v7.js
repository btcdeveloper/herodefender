(function () {
  const META = [
    { id: "dmg", category: "combat", name: "Damage", icon: "⚔️" },
    { id: "spd", category: "combat", name: "Atk Speed", icon: "🏹" },
    { id: "crit", category: "combat", name: "Crit%", icon: "🎯" },
    { id: "critdmg", category: "combat", name: "CritX", icon: "💥" },
    { id: "hp", category: "defense", name: "Health", icon: "❤️" },
    { id: "arm", category: "defense", name: "Armor", icon: "🛡️" },
    { id: "eva", category: "defense", name: "Dodge%", icon: "🌀" },
    { id: "regen", category: "defense", name: "Regen", icon: "🧪" },
    { id: "goldBonus", category: "utility", name: "Gold%", icon: "💰" },
    { id: "xpBonus", category: "utility", name: "XP%", icon: "⭐" },
  ];

  let refreshTimer = null;
  let mounted = false;

  function fmt(n) {
    if (typeof window.formatNum === "function") return window.formatNum(n);
    return String(Math.floor(Number(n) || 0));
  }

  function safeNextBonus(id, lvl) {
    if (typeof window.getUpgBonus === "function") {
      return window.getUpgBonus(id, lvl + 1);
    }
    return 0;
  }

  function currentValueText(id, stats) {
    if (id === "dmg") return fmt(stats.atk || 0);
    if (id === "spd") return Math.round(stats.spd || 0).toString();
    if (id === "crit") return `${(stats.crit || 0).toFixed(1)}%`;
    if (id === "critdmg") return `${(stats.critdmg || 0).toFixed(1)}x`;
    if (id === "hp") return fmt(stats.hp || 0);
    if (id === "arm") return (stats.arm || 0).toFixed(1);
    if (id === "eva") return `${(stats.eva || 0).toFixed(1)}%`;
    if (id === "regen") return `${(stats.regen || 0).toFixed(1)}/s`;
    if (id === "goldBonus") return `${Math.max(0, ((stats.goldBonus || 1) - 1) * 100).toFixed(0)}%`;
    if (id === "xpBonus") return `${Math.max(0, ((stats.xpBonus || 1) - 1) * 100).toFixed(0)}%`;
    return "-";
  }

  function deltaText(id, delta) {
    if (id === "crit" || id === "eva") return `+${delta}%`;
    if (id === "critdmg") return `+${delta}x`;
    if (id === "goldBonus" || id === "xpBonus") return `+${Math.round(delta * 100)}%`;
    if (id === "regen") return `+${(delta || 0).toFixed(1)}`;
    return `+${fmt(delta || 0)}`;
  }

  async function ensureMounted() {
    if (mounted && document.getElementById("upgrades-screen")) return;
    const host = document.getElementById("upgrades-host") || document.getElementById("game-area") || document.body;
    try {
      const res = await fetch("ui/upgrades.html?v=7");
      const html = await res.text();
      host.insertAdjacentHTML("beforeend", html);
    } catch (e) {
      host.insertAdjacentHTML(
        "beforeend",
        '<div id="upgrades-screen" class="upg-screen" style="display:none;"><div class="upg-backdrop" data-close-upgrades></div><div class="upg-panel"><div class="upg-header"><div class="upg-title">UPGRADES</div><div class="upg-ver">V7 COMPACT</div><button class="upg-close" id="upg-close-btn" type="button">X</button></div><div class="upg-gold-row"><span class="upg-gold-label">GOLD</span><span class="upg-gold-value" id="upg-gold-value">0</span></div><div class="upg-section"><div class="upg-section-title">COMBAT</div><div class="upg-grid" id="upg-grid-combat"></div></div><div class="upg-section"><div class="upg-section-title">DEFENSE</div><div class="upg-grid" id="upg-grid-defense"></div></div><div class="upg-section"><div class="upg-section-title">UTILITY</div><div class="upg-grid" id="upg-grid-utility"></div></div></div></div>'
      );
    }
    const closeBtn = document.getElementById("upg-close-btn");
    if (closeBtn) closeBtn.addEventListener("click", () => window.closeUpgrades());
    const backdrop = document.querySelector("[data-close-upgrades]");
    if (backdrop) backdrop.addEventListener("click", () => window.closeUpgrades());
    mounted = true;
  }

  function renderCardsForCategory(category, data) {
    const grid = document.getElementById(`upg-grid-${category}`);
    if (!grid) return;
    const cards = META.filter((m) => m.category === category)
      .map((m) => {
        const lvl = data.levels[m.id] || 0;
        const cost = data.prices[m.id] ?? data.defaults[m.id] ?? 0;
        const next = safeNextBonus(m.id, lvl);
        const canBuy = (data.gold || 0) >= cost;
        const value = currentValueText(m.id, data.stats || {});
        return `
          <div class="upg-card">
            <div class="upg-top">
              <div class="upg-name">${m.name}</div>
              <div class="upg-icon">${m.icon}</div>
            </div>
            <div class="upg-meta">
              <span class="upg-level">Lv ${lvl}</span>
              <span class="upg-value">${value}</span>
            </div>
            <div class="upg-bottom">
              <span class="upg-delta">${deltaText(m.id, next)}</span>
              <span class="upg-price">${fmt(cost)} 💰</span>
            </div>
            <button class="upg-btn" data-upg-id="${m.id}" ${canBuy ? "" : "disabled"}>UPGRADE</button>
          </div>
        `;
      })
      .join("");
    grid.innerHTML = cards;
  }

  function bindUpgradeButtons() {
    document.querySelectorAll("[data-upg-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-upg-id");
        if (!id || typeof window.buySwordUpg !== "function") return;
        window.buySwordUpg(id);
        render();
      });
    });
  }

  function render() {
    if (typeof window.getUpgradeShopData !== "function") return;
    const data = window.getUpgradeShopData();
    const goldEl = document.getElementById("upg-gold-value");
    if (goldEl) goldEl.textContent = fmt(data.gold || 0);
    renderCardsForCategory("combat", data);
    renderCardsForCategory("defense", data);
    renderCardsForCategory("utility", data);
    bindUpgradeButtons();
    fitPanelToScreen();
  }

  function fitPanelToScreen() {
    const panel = document.querySelector("#upgrades-screen .upg-panel");
    if (!panel) return;
    panel.style.transform = "translate(-50%, -50%) scale(1)";
    const natural = panel.offsetHeight;
    const max = window.innerHeight - 14;
    const scale = natural > max ? Math.max(0.82, max / natural) : 1;
    panel.style.transform = `translate(-50%, -50%) scale(${scale})`;
    panel.style.transformOrigin = "center center";
  }

  window.openUpgrades = async function openUpgrades() {
    await ensureMounted();
    const screen = document.getElementById("upgrades-screen");
    if (!screen) return;
    screen.style.display = "block";
    render();
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(render, 300);
  };

  window.closeUpgrades = function closeUpgrades() {
    const screen = document.getElementById("upgrades-screen");
    if (screen) screen.style.display = "none";
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  };

  window.addEventListener("resize", () => {
    const screen = document.getElementById("upgrades-screen");
    if (screen && screen.style.display !== "none") fitPanelToScreen();
  });
})();
