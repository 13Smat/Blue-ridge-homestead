import copy, sys
from sim2 import *

def snapshot_after(minutes):
    return run(minutes, verbose=False)

def online_rate(s, window=300):
    s2 = copy.deepcopy(s); e0 = s2["earned"]
    for _ in range(window): step(s2)
    return (s2["earned"] - e0) / (window / 60)

def away(s, hours, eff, cap_h):
    s = copy.deepcopy(s)
    credited = min(hours, cap_h) * 3600 * eff
    e0 = s["earned"]
    for _ in range(int(credited)): step(s)
    return s["earned"] - e0

configs = [(0.10, 2), (0.05, 3), (0.10, 1)]
for eff, cap in configs:
    print(f"=== efficiency {eff:.0%}, base cap {cap}h (credited max {eff*cap*60:.0f} min)")
    for m in (10, 30):
        s = snapshot_after(m); r = online_rate(s)
        row = []
        for h in (0.25, 1, 2, 8, 24):
            g = away(s, h, eff, cap)
            row.append(f"{h}h:${g:.0f}({g/r:.1f}m)")
        print(f"  state@{m}m online ${r:.0f}/min | " + "  ".join(row))
