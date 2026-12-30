import json
import sys
from pathlib import Path

import torch as t
import torch.nn.functional as F
from torch import nn

t.set_num_threads(2)
t.manual_seed(147)


def load(s):
    rows = json.loads(Path(s).read_text(encoding="utf-8"))["samples"]
    for r in rows:
        if len(r["f"]) != 504 or not -1 <= r["i"] <= 33 or not 0 <= r["z"] <= 5:
            raise ValueError("Invalid feature length, tile id or orientation")
    return rows


def tensor(rows):
    data = []
    labels = []
    for row in rows:
        z = row["z"]
        v = t.tensor(row["f"], dtype=t.float32).view(14, 12, 3).permute(2, 0, 1)
        if z > 2:
            v = t.rot90(v, z - 2, [1, 2])
        data.append(
            F.interpolate(v[None], size=(12, 12), mode="bilinear", align_corners=False)[
                0
            ]
        )
        labels.append(row["i"] if row["i"] >= 0 else 34)
    return t.stack(data), t.tensor(labels)


def norm(x):
    y = x - x.mean((2, 3), keepdim=True)
    return (y / (y.square().mean((1, 2, 3), keepdim=True) + 100).sqrt()).clamp(-3, 3)


if len(sys.argv) != 4:
    raise SystemExit("Usage: python train.py TRAIN.json VALIDATION.json OUTPUT.js")
a = load(sys.argv[1])
b = load(sys.argv[2])
if len(a) < 7 or not b:
    raise ValueError(
        "Provide at least seven training samples and a non-empty validation set"
    )
if {tuple(r["f"]) for r in a}.intersection(tuple(r["f"]) for r in b):
    raise ValueError("Exact duplicate features across train and validation")
x, y = tensor(a)
q, v = tensor(b)
# Class-balanced leave-one-out neighbour check, down-weight conflicting outliers.
z = F.normalize(norm(x).flatten(1))
near = (z @ z.T - 2 * t.eye(len(x))).topk(6)
agreement = (y[near.indices] == y[:, None]).sum(1)
prob = (
    t.where((agreement == 0) & (y != 34) & (y != 31), 0.12, 1.0)
    / t.bincount(y)[y].float().sqrt()
)
model = nn.Sequential(
    nn.Conv2d(3, 14, 3),
    nn.ReLU(),
    nn.MaxPool2d(2),
    nn.Conv2d(14, 24, 3),
    nn.ReLU(),
    nn.Flatten(),
    nn.Linear(216, 35),
)
opt = t.optim.AdamW(model.parameters(), lr=0.004)
for step in range(901):
    idx = t.multinomial(prob, 64, replacement=True)
    m = t.eye(2, 3)[None].repeat(64, 1, 1)
    m[:, :, :2] += t.randn(64, 2, 2) * 0.046
    m[:, :, 2] = (t.rand(64, 2) - 0.5) * t.tensor([0.29, 0.26])
    p = F.grid_sample(
        x[idx],
        F.affine_grid(m, x[idx].shape, align_corners=False),
        padding_mode="border",
        align_corners=False,
    )
    p = (
        p * (0.72 + t.rand(64, 1, 1, 1) * 0.43)
        + t.randn(64, 3, 1, 1) * 10
        + t.randn_like(p) * 2
    ).clamp(0, 255)
    loss = F.cross_entropy(model(norm(p)), y[idx], label_smoothing=0.015)
    opt.zero_grad()
    loss.backward()
    opt.step()
    if step in [300, 600, 900]:
        with t.no_grad():
            conf, pred = model(norm(q)).softmax(1).max(1)
            print(
                "step",
                step,
                "n",
                len(q),
                "correct",
                int((pred == v).sum()),
                "thresholds",
                [
                    (k, int((conf > k).sum()), int(((pred != v) & (conf > k)).sum()))
                    for k in [0.65, 0.8, 0.9, 0.95, 0.98]
                ],
                flush=True,
            )
weights = [
    [round(v, 6) for v in p.detach().flatten().tolist()] for p in model.parameters()
]
Path(sys.argv[3]).write_text(
    "const faceNet=" + json.dumps(weights, separators=(",", ":")) + ";"
)
