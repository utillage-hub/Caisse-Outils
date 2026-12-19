#!/usr/bin/env python3
"""Recopie socle/dist/socle.js dans index.html, entre ses deux repères. À relancer après chaque construction du socle."""
import os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
p = os.path.join(R, 'index.html')
s = open(p, encoding='utf-8').read(); d = open(os.path.join(R, 'socle', 'dist', 'socle.js'), encoding='utf-8').read()
a, b = '<script>/* SOCLE : début */\n', '/* SOCLE : fin */</script>'
i, j = s.index(a) + len(a), s.index(b)
open(p, 'w', encoding='utf-8').write(s[:i] + d + s[j:])
print('index.html : socle', re.search(r"VERSION: '([^']+)'", d).group(1))
