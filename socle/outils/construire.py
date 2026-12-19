#!/usr/bin/env python3
"""Assemble src/*.js en un seul fichier : dist/socle.js. C'est lui que les applications recopient."""
import glob, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
lire = lambda p: open(p, encoding='utf-8').read()
v = lire(os.path.join(R, 'VERSION')).strip()
corps = '\n'.join(lire(p).rstrip('\n') for p in sorted(glob.glob(os.path.join(R, 'src', '*.js'))))
t = '/* Socle d\'interface %s. Fichier fabriqué : modifier src/ puis lancer outils/construire.py. */\n(function (racine) {\n  \'use strict\';\n%s\n  racine.Socle = Socle;\n})(window);\n' % (v, corps.replace('@VERSION@', v))
assert '</script' not in t
open(os.path.join(R, 'dist', 'socle.js'), 'w', encoding='utf-8').write(t)
print('dist/socle.js', v, len(t), 'caractères')
