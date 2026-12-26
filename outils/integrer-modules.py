#!/usr/bin/env python3
"""Recopie les modules communs dans index.html, entre leurs repères.
   socle/dist/socle.js et modules/*.js (copies de dist/ des dépôts communs : ne jamais les modifier ici).
   Le lecteur de codes et le canal de l'écran distant, gros et rarement utiles, sont rangés en texte et ne sont lus par le téléphone qu'au premier besoin."""
import os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
p = os.path.join(R, 'index.html'); s = open(p, encoding='utf-8').read()
for nom, f in [('DESSINS', ['modules/dessins/' + f for f in ('scene3d.js', 'coupe3d.js', 'alesage3d.js', 'vis3d.js', 'camions3d.js', 'visionneuse.js')]), ('NOTES', 'modules/notes.js'), ('USINAGE PAGES', 'modules/usinage.js'), ('RADIO', 'modules/radio.js'), ('SOCLE', 'socle/dist/socle.js'), ('CODES', 'modules/codes.js'), ('NUMERISATION', 'modules/numerisation.js'), ('CANAL', 'modules/canal-telephone.js'), ('LECTEUR', 'modules/codes-lecteur.js'),
                 ('TRANSFERT', 'modules/transfert/transfert.js'), ('TRANSFERT CSS', 'modules/transfert/transfert.css'),
                 ('NAS', 'modules/transfert/sauvegarde-reseau.js'), ('NAS CSS', 'modules/transfert/sauvegarde-reseau.css')]:
    d = '\n'.join(open(os.path.join(R, x), encoding='utf-8').read().rstrip('\n') for x in (f if isinstance(f, list) else [f])).replace('</script', '<\\/script')
    a, b = f'/* {nom} : début */\n', f'/* {nom} : fin */'
    i, j = s.index(a) + len(a), s.index(b); s = s[:i] + d.rstrip('\n') + '\n' + s[j:]
    print(nom, len(d) // 1024, 'Ko')
open(p, 'w', encoding='utf-8').write(s)
