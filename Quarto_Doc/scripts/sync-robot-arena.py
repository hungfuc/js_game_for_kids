#!/usr/bin/env python3
"""Copy Game 15's editable, self-contained games into the published book resources."""
from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[1]
source = root.parent / 'workspace/chapter15-robot-explorer'
target = root / 'games/robot-arena'
target.mkdir(parents=True, exist_ok=True)
for name in ('index.html', 'two-player.html', 'one-player.html'):
    shutil.copyfile(source / name, target / name)
print('Updated published Robot Arena companion pages.')
