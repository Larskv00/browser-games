#!/usr/bin/env python3
"""Packt index.html mit allen CSS- und JS-Dateien in eine einzige HTML-Datei (dist/spieletisch.html).
Die Datei läuft ohne Server, einfach im Browser öffnen."""
import base64, json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')

def css(m):
    return '<style>\n' + (root / m.group(1)).read_text(encoding='utf-8') + '\n</style>'

def js(m):
    code = (root / m.group(1)).read_text(encoding='utf-8').replace('</script', '<\\/script')
    return '<script>\n' + code + '\n</script>'

html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)
# Titelbilder mitnehmen, js/core/menu.js liest sie aus CoverData
covers = {f.stem: 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode() for f in sorted((root / 'img' / 'covers').glob('*.webp'))}
html = html.replace('<script src=', '<script>window.CoverData = ' + json.dumps(covers) + ';</script>\n<script src=', 1)
html = re.sub(r'<script src="([^"]+)"></script>', js, html)
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist' / 'spieletisch.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html, encoding='utf-8')
print(out, len(html), 'Bytes')
