import math
from dataclasses import dataclass


WAVES = 200
MOBS_PER_WAVE = 100


@dataclass
class SimConfig:
    dmg_base: float
    dmg_growth: float
    price_mult_main: float


class SimState:
    def __init__(self):
        self.wave = 1
        self.gold = 0.0
        self.hero = {
            "atk": 1.0,
            "spd": 100.0,
            "arm": 0.0,
            "regen": 0.0,
            "hp": 100.0,
            "max": 100.0,
            "eva": 0.0,
            "crit": 2.0,
            "mult": 2.0,
            "goldBonus": 1.0,
        }
        self.upg_levels = {
            "dmg": 0,
            "spd": 0,
            "hp": 0,
            "arm": 0,
            "regen": 0,
            "eva": 0,
            "crit": 0,
            "critdmg": 0,
            "goldBonus": 0,
        }
        self.prices = {
            "dmg": 50.0,
            "spd": 100.0,
            "crit": 500.0,
            "critdmg": 100.0,
            "hp": 150.0,
            "arm": 200.0,
            "regen": 250.0,
            "goldBonus": 300.0,
            "eva": 800.0,
        }


def monster_hp(w):
    return math.pow(1.2, w - 1)


def monster_dmg(w):
    return 1 if w == 1 else math.floor(3 * math.pow(1.08, w - 1))


def upg_bonus(k, lvl, cfg: SimConfig):
    if lvl < 1:
        return 0.0
    if k == "dmg":
        return math.floor(cfg.dmg_base * math.pow(cfg.dmg_growth, lvl - 1))
    if k == "spd":
        return math.floor(5 * (1 + (lvl - 1) * 0.02))
    if k == "hp":
        return math.floor(120 * (1 + (lvl - 1) * 0.02))
    if k == "arm":
        return math.floor(2.5 * (1 + (lvl - 1) * 0.03) * 10) / 10
    if k == "crit":
        return 0.5
    if k == "critdmg":
        return 0.2
    if k == "eva":
        return 1.0
    if k == "goldBonus":
        return round(0.1 * (1 + (lvl - 1) * 0.02), 2)
    return 0.0


def calc_metrics(st: SimState, wave: int):
    hp = monster_hp(wave)
    mdmg = monster_dmg(wave)
    h = st.hero

    crit_factor = 1.0 + (min(40.0, h["crit"]) / 100.0) * (h["mult"] - 1.0)
    aps = min(h["spd"], 1000.0) / 100.0
    # Hero attacks every monster in melee radius (cleave-like behavior in current code).
    # Effective targets are much higher than 1, especially on later waves.
    targets = min(3.0 + wave / 8.0, 20.0)
    dps = max(1e-9, h["atk"] * aps * crit_factor * targets)
    ttk = (MOBS_PER_WAVE * hp) / dps

    attackers = min(2 + wave // 10, 10)
    dmg_to_hero = max(1.0, math.floor(mdmg * 100.0 / (100.0 + max(0.0, h["arm"]))))
    incoming = attackers * dmg_to_hero * (1.0 - min(60.0, h["eva"]) / 100.0)
    net = incoming - h["regen"]
    survival = (h["hp"] / net) if net > 0 else 1e9

    return {
        "ttk": ttk,
        "survival": survival,
        "dps": dps,
        "incoming": incoming,
    }


def apply_upgrade(st: SimState, k: str, cfg: SimConfig):
    lvl = st.upg_levels[k] + 1
    b = upg_bonus(k, lvl, cfg)
    st.upg_levels[k] = lvl
    if k == "dmg":
        st.hero["atk"] += b
    elif k == "spd":
        st.hero["spd"] += b
    elif k == "hp":
        st.hero["max"] += b
        st.hero["hp"] = st.hero["max"]
    elif k == "arm":
        st.hero["arm"] += b
    elif k == "regen":
        st.hero["regen"] += 0.5 + st.hero["max"] * 0.004
    elif k == "eva":
        st.hero["eva"] = min(60.0, st.hero["eva"] + b)
    elif k == "crit":
        st.hero["crit"] = min(40.0, st.hero["crit"] + b)
    elif k == "critdmg":
        st.hero["mult"] += b
    elif k == "goldBonus":
        st.hero["goldBonus"] += b

    pm = 1.25 if k == "goldBonus" else cfg.price_mult_main
    st.prices[k] = math.floor(st.prices[k] * pm)


def choose_upgrade(st: SimState, wave: int, cfg: SimConfig):
    m0 = calc_metrics(st, wave)
    cur_score = (
        -abs(math.log(max(1e-9, m0["ttk"]) / 16.0))
        + 0.8 * math.log(max(1.0, m0["survival"]) / max(1.0, m0["ttk"]))
    )
    best = None
    best_value = -1e18
    remaining = WAVES - wave + 1

    candidates = ["dmg", "spd", "hp", "arm", "regen", "eva", "crit", "critdmg", "goldBonus"]
    for k in candidates:
        price = st.prices[k]
        if st.gold < price:
            continue
        tmp = SimState()
        tmp.wave = st.wave
        tmp.gold = st.gold
        tmp.hero = dict(st.hero)
        tmp.upg_levels = dict(st.upg_levels)
        tmp.prices = dict(st.prices)
        apply_upgrade(tmp, k, cfg)
        m1 = calc_metrics(tmp, wave)
        new_score = (
            -abs(math.log(max(1e-9, m1["ttk"]) / 16.0))
            + 0.8 * math.log(max(1.0, m1["survival"]) / max(1.0, m1["ttk"]))
        )
        econ_gain = 0.0
        if k == "goldBonus":
            econ_gain = remaining * MOBS_PER_WAVE * (5 + 2 * wave) * (tmp.hero["goldBonus"] - st.hero["goldBonus"]) * 0.25
        utility = (new_score - cur_score) * 10000.0 + econ_gain
        value = utility / max(1.0, price)
        if value > best_value:
            best_value = value
            best = k

    return best


def simulate(cfg: SimConfig):
    st = SimState()
    waves_cleared = 0
    ttk_sum = 0.0
    fail_wave = None

    for w in range(1, WAVES + 1):
        st.wave = w
        # greedily buy upgrades before each wave
        for _ in range(500):
            k = choose_upgrade(st, w, cfg)
            if not k:
                break
            price = st.prices[k]
            if st.gold < price:
                break
            st.gold -= price
            apply_upgrade(st, k, cfg)

        m = calc_metrics(st, w)
        ttk = m["ttk"]
        survive_ratio = m["survival"] / max(1e-9, ttk)
        clear_ratio = min(1.0, max(0.0, survive_ratio))
        income = MOBS_PER_WAVE * (5 + 2 * w) * st.hero["goldBonus"] * clear_ratio
        st.gold += income
        ttk_sum += ttk

        waves_cleared += 1
        if clear_ratio < 0.55 and fail_wave is None:
            fail_wave = w
            break

    avg_ttk = ttk_sum / max(1, waves_cleared)
    d54 = upg_bonus("dmg", 54, cfg)
    return {
        "cfg": cfg,
        "waves_cleared": waves_cleared,
        "fail_wave": fail_wave,
        "avg_ttk": avg_ttk,
        "dmg_l54": d54,
    }


def main():
    best = None
    candidates = []
    for dmg_base in [5, 6, 7, 8, 9, 10]:
        for dmg_growth in [1.13, 1.14, 1.145, 1.15, 1.155, 1.16, 1.165, 1.17]:
            for price_mult in [1.14, 1.15, 1.16, 1.17, 1.18, 1.19, 1.2]:
                cfg = SimConfig(dmg_base=dmg_base, dmg_growth=dmg_growth, price_mult_main=price_mult)
                r = simulate(cfg)
                score = (
                    r["waves_cleared"] * 10
                    - abs(r["avg_ttk"] - 16.0) * 8
                    - max(0, r["dmg_l54"] - 20000) / 200.0
                )
                candidates.append((score, r))

    candidates.sort(key=lambda x: x[0], reverse=True)
    print("Top 10 configs:")
    for score, r in candidates[:10]:
        c = r["cfg"]
        print(
            f"score={score:.1f} waves={r['waves_cleared']} avgTTK={r['avg_ttk']:.1f} "
            f"dmg54={r['dmg_l54']:.0f} dmgBase={c.dmg_base} dmgGrowth={c.dmg_growth} priceMult={c.price_mult_main}"
        )


if __name__ == "__main__":
    main()
