#!/usr/bin/env python3
"""Fabrique la page d'essai hébergée (sans doctype ni viewport, fournis par l'hébergeur).
   python3 outils/page-essai.py sortie.html"""
import os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); s = open(os.path.join(R, 'index.html'), encoding='utf-8').read(); v = re.search(r'class="ver">v([0-9.]+)', s).group(1)
s = s[s.index('<title>'):]; s = re.sub(r'\n</body>\n</html>\s*$', '\n', s)
d = "Caisse à outils d'atelier, version d'essai %s : calculatrice, pourcentage, usinage, matières, tableau périodique, profilés, conteneurs, bennes et grues, trigonométrie, QR codes et étiquettes, fiches contacts, visserie, numérisation de documents en PDF. Utilisable sur téléphone." % v
s = s.replace('<title>Caisse à Outils</title>', '<title>Caisse à Outils v%s (essai)</title>\n<meta name="claude:search" content="%s">' % (v, d), 1)
# le partage joue une démonstration : la page web n'a pas de téléphone derrière elle
s = s.replace('<script>', '<script>' + open(os.path.join(R, 'outils/demo-partage.js'), encoding='utf-8').read() + '</script>\n<script>', 1)
open(sys.argv[1], 'w', encoding='utf-8').write(s); print(sys.argv[1], v, len(s) // 1024, 'Ko')
