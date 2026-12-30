#!/usr/bin/env python3
"""Puts the pictures of ios/test.sh side by side, with their names: sheets.py OUT  (needs Pillow)"""
import json, pathlib, re, sys
from PIL import Image, ImageDraw

out = pathlib.Path(sys.argv[1])
for made in sorted(out.glob('*/pictures/manifest.json')):
    kind, groups = made.parent.parent.name, {}
    for test in json.loads(made.read_text()):
        for a in test['attachments']:
            name = re.sub(r'_\d+_[0-9A-F-]{36}\.\w+$', '', a['suggestedHumanReadableName'])
            m = re.match(r'(audit-\w+-\w+)-(.+)', name)
            groups.setdefault(m[1] if m else 'screens', []).append((m[2] if m else name, made.parent / a['exportedFileName']))
    for group, items in groups.items():
        items.sort(); cell = 230 if group != 'screens' else 420
        across = max(1, 1840 // (cell + 10))
        for part in range(0, len(items), across * 2):
            tiles = []
            for name, file in items[part:part + across * 2]:
                try: im = Image.open(file).convert('RGB')
                except Exception: continue
                tiles.append((name, im.resize((cell, max(1, im.height * cell // im.width)), Image.LANCZOS)))
            if not tiles: continue
            high = max(im.height for _, im in tiles) + 26; rows = -(-len(tiles) // across)
            sheet = Image.new('RGB', (across * (cell + 10), rows * high), '#777'); d = ImageDraw.Draw(sheet)
            for i, (name, im) in enumerate(tiles):
                x, y = i % across * (cell + 10), i // across * high
                d.text((x + 4, y + 6), name[:38], fill='white'); sheet.paste(im, (x, y + 22))
            to = out / 'sheets'; to.mkdir(exist_ok=True)
            sheet.save(to / f'{kind}-{group}-{part // (across * 2) + 1:02d}.jpg', quality=82)
print(len(list((out / 'sheets').glob('*.jpg'))), 'sheets in', out / 'sheets')
