#!/usr/bin/env python3
"""Packt index.html mit allen CSS- und JS-Dateien in eine einzige HTML-Datei (dist/spieletisch.html).
Die Datei läuft ohne Server, einfach im Browser öffnen."""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')

def css(m):
    return '<style>\n' + (root / m.group(1)).read_text(encoding='utf-8') + '\n</style>'

def js(m):
    code = (root / m.group(1)).read_text(encoding='utf-8').replace('</script', '<\\/script')
    return '<script>\n' + code + '\n</script>'

html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)
html = re.sub(r'<script src="([^"]+)"></script>', js, html)
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist' / 'spieletisch.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html, encoding='utf-8')
print(out, len(html), 'Bytes')
