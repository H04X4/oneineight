#!/usr/bin/env python3
"""Проверяет, что во всех словарях есть ключи из en.ts (кроме необязательных)."""
import re, sys, pathlib
d = pathlib.Path(__file__).resolve().parent.parent / 'web/src/locales'
keys = lambda p: set(re.findall(r"'([a-zA-Z0-9_.]+)':", p.read_text()))
en = keys(d / 'en.ts')
optional = re.compile(r'^(job\.\w+\.[12]|month\.\d+|admin\.[\w.]+|home\.tabAdmin|u\.dur|one|other|few|many|two|zero)$')
ok = True
for f in sorted(d.glob('*.ts')):
    if f.name in ('en.ts',):
        continue
    k = keys(f)
    missing = sorted(x for x in en - k if not optional.match(x))
    extra = sorted(x for x in k - en if not optional.match(x) and not x.startswith('month.') and x != 'pause.ctx5f')
    if missing or extra:
        ok = False
    print(f'{f.name:12} keys={len(k):4} missing={len(missing)} {missing[:6]} extra={extra[:4]}')
sys.exit(0 if ok else 1)
