"""Grows a broadleaf's branches as real ones grow: they reach for free space in the crown, each limb as thick as all it
carries (space colonization, then the pipe rule)."""
import numpy as np


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Skeleton:
    def __init__(self):
        self.at, self.parent = [], []

    def add(self, p, parent):
        self.at.append(np.asarray(p, dtype=float))
        self.parent.append(parent)
        return len(self.at) - 1

    def grow(self, points, step, reach, near, rng, wander=0.18, rounds=140):
        """Every node pulls toward the points it's nearest to; a point reached is gone."""
        left = np.asarray(points, dtype=float)
        for _ in range(rounds):
            if len(left) == 0:
                break
            at = np.array(self.at)
            d = np.linalg.norm(left[:, None] - at[None], axis=2)
            who, dist = d.argmin(1), d.min(1)
            left, who = left[dist > near], who[dist > near]
            dist = dist[dist > near]
            pulled = dist < reach
            if not pulled.any():
                break
            grew = False
            for i in np.unique(who[pulled]):
                pull = unit(left[pulled & (who == i)] - at[i]).sum(0)
                way = unit(pull + rng.normal(0, wander, 3))
                new = at[i] + way * step
                if np.linalg.norm(at - new, axis=1).min() > step * 0.45:
                    self.add(new, i)
                    grew = True
            if not grew:
                break

    def radii(self, tip, power=2.25, most=None):
        n = len(self.at)
        carried = np.zeros(n)
        kids = [[] for _ in range(n)]
        for i in range(n - 1, 0, -1):
            kids[self.parent[i]].append(i)
        r = np.zeros(n)
        for i in range(n - 1, -1, -1):
            carried[i] = tip ** power + sum(carried[k] for k in kids[i])
            r[i] = carried[i] ** (1 / power)
        if most:
            r *= most / r.max() if r.max() > most else 1
        return r, kids

    def limbs(self, r, kids):
        """Each limb a run of nodes from where it leaves its bearer (that node first) to its tip, thickest way on."""
        runs, starts = [], [(0, None)]
        while starts:
            i, bearer = starts.pop()
            run = [i] if bearer is None else [bearer, i]
            while kids[i]:
                order = sorted(kids[i], key=lambda k: -r[k])
                starts += [(k, i) for k in order[1:]]
                i = order[0]
                run.append(i)
            runs.append(run)
        return runs
