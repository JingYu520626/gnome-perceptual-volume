#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
# Copyright (C) 2026 京羽
"""Plot GNOME's original mapping and the perceptual (sone-linear) mapping."""
import math
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

plt.rcParams['font.sans-serif'] = ['Noto Sans CJK SC', 'DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False

p = np.linspace(0.05, 1.0, 400)
old_loudness = p ** 1.8
new_loudness = p
old_db = 60 * np.log10(p)
new_db = (100 / 3) * np.log10(p)

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.2), dpi=160)
fig.suptitle('GNOME 原生音量映射 vs 感知响度映射', fontsize=14, fontweight='bold')

ax1.plot(p, old_loudness, color='#e66100', lw=2.2, label='GNOME 原生：$p^{1.8}$')
ax1.plot(p, new_loudness, color='#1f78b4', lw=2.2, label='感知映射：$p$')
for x in (0.2, 0.5, 0.9):
    ax1.axvline(x, color='#999999', lw=0.6, ls=':')
ax1.set_xlim(0, 1)
ax1.set_ylim(0, 1.02)
ax1.set_xlabel('音量条位置 p')
ax1.set_ylabel('相对主观响度（sone，100% = 1）')
ax1.set_title('听感：音量条等长行程 ≈ 等响变化')
ax1.grid(alpha=0.25)
ax1.legend(loc='upper left', frameon=False)

ax2.plot(p, old_db, color='#e66100', lw=2.2, label='GNOME 原生：$60\\log_{10}p$ dB')
ax2.plot(p, new_db, color='#1f78b4', lw=2.2, label='感知映射：$\\frac{100}{3}\\log_{10}p$ dB')
ax2.axhline(0, color='#444444', lw=0.8)
for x in (0.2, 0.5):
    y_old = 60 * math.log10(x)
    y_new = (100 / 3) * math.log10(x)
    ax2.plot([x], [y_old], 'o', color='#e66100', ms=5)
    ax2.plot([x], [y_new], 'o', color='#1f78b4', ms=5)
    ax2.annotate(f'{y_old:.1f} dB', (x, y_old), textcoords='offset points', xytext=(4, 4),
                 fontsize=8, color='#b34d00')
    ax2.annotate(f'{y_new:.1f} dB', (x, y_new), textcoords='offset points', xytext=(4, 4),
                 fontsize=8, color='#155a8a')
ax2.set_xlim(0, 1)
ax2.set_ylim(-65, 3)
ax2.set_xlabel('音量条位置 p')
ax2.set_ylabel('幅度增益（dB，100% = 0 dB）')
ax2.set_title('同一位置的实际增益：低频/小音量不再“消失”')
ax2.grid(alpha=0.25)
ax2.legend(loc='lower right', frameon=False)

fig.text(0.5, 0.015,
         '模型：主观响度 ∝ 幅度^0.6（Stevens 幂律，1 kHz 平均听者）；未考虑频率相关的 ISO 226 等响曲线。',
         ha='center', fontsize=8.5, color='#555555')
fig.tight_layout(rect=(0, 0.035, 1, 0.94))
out = Path(__file__).resolve().parent.parent / 'docs' / 'volume-curve.png'
fig.savefig(out)
print(out)
