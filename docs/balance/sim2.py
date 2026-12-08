"""Balance sandbox v2: Blue Ridge Homestead. Deterministic 1s steps. Tuning only."""
import math

CROPS = {  # unlock cost, grow s, yield, price
    "beans":  (0,   20, 2, 1.0),
    "corn":   (75,  40, 5, 1.5),
    "squash": (320, 60, 9, 2.0),
}
EGG_PRICE = 3.0
HEN_EGG_S = 60.0
START_HENS = 2
BEDS_MAX = 6
CUST_S = 6.0
BASKET = 2
PANTRY_CAP = 60

UPG = {  # base, growth, max
    "soil":    (30, 1.65, 6),
    "hens":    (25, 1.6, 6),
    "nest":    (45, 1.8, 5),
    "traffic": (20, 1.6, 8),
    "sign":    (70, 2.0, 4),
    "cellar":  (60, 2.0, 3),
    "sawmill": (150, 1, 1),
    "runner":  (120, 1, 1),
    "corn":    (75, 1, 1),
    "squash":  (320, 1, 1),
}
def bed_cost(n): return round(10 * 2.0 ** (n - 1))

LEAF_PERIOD = 30 * 60   # one game "day" = 30 min of play
LEAF_START = 20 * 60
LEAF_LEN = 5 * 60
LEAF_MULT = 2.0

def S():
    return dict(t=0.0, money=0.0, earned=0.0, beds=["beans"], unlocked={"beans"}, hens=START_HENS,
                lvl={k: 0 for k in UPG}, timers=[0.0], pantry={c: 0.0 for c in CROPS}, eggs=0.0,
                ct=0.0, log=[], leaf=True)

def crop_speed(s): return 1 + 0.15 * s["lvl"]["soil"]
def egg_rate(s): return s["hens"] / HEN_EGG_S * (1 + 0.2 * s["lvl"]["nest"])
def in_leaf(s): return s["leaf"] and LEAF_START <= s["t"] % LEAF_PERIOD < LEAF_START + LEAF_LEN
def cust_iv(s):
    iv = CUST_S / ((1 + 0.25 * s["lvl"]["traffic"]) * (1.2 if s["lvl"]["runner"] else 1))
    return iv / LEAF_MULT if in_leaf(s) else iv
def pm(s): return 1 + 0.25 * s["lvl"]["sign"]

def step(s, dt=1.0):
    s["t"] += dt
    for i, c in enumerate(s["beds"]):
        g = CROPS[c][1] / crop_speed(s)
        s["timers"][i] += dt
        while s["timers"][i] >= g:
            s["timers"][i] -= g
            room = PANTRY_CAP * (2 if s["lvl"]["sawmill"] else 1) - sum(s["pantry"].values())
            s["pantry"][c] += min(CROPS[c][2], max(0.0, room))
    s["eggs"] += egg_rate(s) * dt
    s["ct"] += dt
    while s["ct"] >= cust_iv(s):
        s["ct"] -= cust_iv(s)
        for _ in range(BASKET):
            opts = [("eggs", EGG_PRICE)] if s["eggs"] >= 1 else []
            opts += [(c, CROPS[c][3]) for c in CROPS if s["pantry"][c] >= 1]
            if not opts: break
            it, p = max(opts, key=lambda x: x[1])
            if it == "eggs": s["eggs"] -= 1
            else: s["pantry"][it] -= 1
            s["money"] += p * pm(s); s["earned"] += p * pm(s)

def cost(s, u):
    if u == "bed": return bed_cost(len(s["beds"]))
    b, g, _ = UPG[u]; return round(b * g ** s["lvl"][u])

def avail(s, u):
    if u == "bed": return len(s["beds"]) < BEDS_MAX
    if u == "corn": return "corn" not in s["unlocked"]
    if u == "squash": return "squash" not in s["unlocked"] and s["lvl"]["sawmill"] >= 1
    if u == "runner": return s["lvl"]["runner"] == 0 and s["lvl"]["sawmill"] >= 1
    return s["lvl"][u] < UPG[u][2]

def buy(s, u):
    c = cost(s, u)
    if s["money"] < c or not avail(s, u): return False
    s["money"] -= c
    if u == "bed": s["beds"].append(best_crop(s)); s["timers"].append(0.0)
    elif u in ("corn", "squash"): s["unlocked"].add(u); s["lvl"][u] = 1
    else:
        s["lvl"][u] += 1
        if u == "hens": s["hens"] += 1
    s["log"].append((s["t"], u, c))
    return True

def best_crop(s):
    return max(s["unlocked"], key=lambda c: CROPS[c][2] * CROPS[c][3] / CROPS[c][1])

ALL = ["bed", "corn", "squash", "soil", "hens", "nest", "traffic", "sign", "cellar", "sawmill", "runner"]

def rates(s):
    prod_items = sum(CROPS[c][2] / (CROPS[c][1] / crop_speed(s)) for c in s["beds"])
    prod_val = sum(CROPS[c][2] * CROPS[c][3] / (CROPS[c][1] / crop_speed(s)) for c in s["beds"]) + egg_rate(s) * EGG_PRICE
    demand_items = BASKET / cust_iv(s)
    return prod_items + egg_rate(s), prod_val, demand_items

def policy_greedy(s):
    # choose affordable purchase with highest weight/cost, slight preference for stand when pantry full
    best, bs = None, 0
    pantry_full = sum(s["pantry"].values()) > 0.8 * PANTRY_CAP
    for u in ALL:
        if not avail(s, u): continue
        c = cost(s, u)
        if c > s["money"]: continue
        w = {"bed": 1.2, "corn": 2.5, "squash": 2.5, "sawmill": 3.0, "runner": 3.0, "cellar": 0.3}.get(u, 1.0)
        if pantry_full and u in ("traffic", "sign"): w *= 2.0
        if w / c > bs: best, bs = u, w / c
    if best: buy(s, best)

def run(minutes=30, decide_every=3, leaf=True, policy=policy_greedy, verbose=True):
    s = S(); s["leaf"] = leaf
    last = 0
    for sec in range(int(minutes * 60)):
        step(s)
        if s["lvl"]["runner"] or True:
            b = best_crop(s)
            for i in range(len(s["beds"])):
                if s["beds"][i] != b: s["beds"][i] = b; s["timers"][i] = 0
        if sec % decide_every == 0: policy(s)
        if verbose and (sec + 1) % 300 == 0:
            pi, pv, di = rates(s)
            print(f"  t={(sec+1)//60:3d}m supply_items/min={60*pi:5.1f} supply_value/min={60*pv*pm(s):6.1f} "
                  f"stand_items/min={60*di:5.1f} sold/min={(s['earned']-last)/5:6.1f} pantry={sum(s['pantry'].values()):4.0f} "
                  f"eggs={s['eggs']:4.1f} ${s['money']:5.0f} beds={''.join(c[0] for c in s['beds'])} hens={s['hens']}")
            last = s["earned"]
    return s

if __name__ == "__main__":
    s = run(30)
    print("purchases", len(s["log"]))
    for t, u, c in s["log"]:
        t = int(t); print(f"  {t//60:3d}:{t%60:02d}  {u:8s} ${c}")
    print({k: v for k, v in s["lvl"].items() if v}, "earned", round(s["earned"]))
