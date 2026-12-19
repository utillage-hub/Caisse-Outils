#!/usr/bin/env python3
"""Recopie les modules communs dans index.html, entre leurs repères.
   socle/dist/socle.js et modules/*.js (copies de dist/ des dépôts communs : ne jamais les modifier ici).
   Le lecteur de codes, gros et rarement utile, est rangé en texte et n'est lu par le téléphone qu'au premier besoin."""
import os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
p = os.path.join(R, 'index.html'); s = open(p, encoding='utf-8').read()
for nom, f in [('SOCLE', 'socle/dist/socle.js'), ('CODES', 'modules/codes.js'), ('NUMERISATION', 'modules/numerisation.js'), ('LECTEUR', 'modules/codes-lecteur.js')]:
    d = open(os.path.join(R, f), encoding='utf-8').read().replace('</script', '<\\/script')
    a, b = f'/* {nom} : début */\n', f'/* {nom} : fin */'
    i, j = s.index(a) + len(a), s.index(b); s = s[:i] + d.rstrip('\n') + '\n' + s[j:]
    print(nom, len(d) // 1024, 'Ko')
open(p, 'w', encoding='utf-8').write(s)
