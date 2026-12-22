# Socle d'interface

Les morceaux d'écran que toutes les applications refont. **Un seul module**, recopié dans chaque application.
**Copie du dépôt `utillage-hub/socle-interface` (0.2.0) : ne rien modifier ici**, corriger dans le dépôt puis recopier.

| Morceau | État |
|---|---|
| Clavier numérique à l'écran (`Socle.clavier`) | 0.1.0 |
| Saisie des nombres à la française (`Socle.nombres`) | 0.1.0 |
| Appui long pour déplacer, thèmes, retour tactile, recherche, moteur 3D prudent | à sortir de la Caisse à Outils |

- `src/` : le code. `dist/socle.js` : fabriqué par `python3 socle/outils/construire.py`, jamais modifié à la main.
- `docs/PONT.md` : ce que le module attend de l'application.
- `demo/index.html` : page d'essai. `tests/essai_clavier.py` : essais (Playwright).
- Caisse à Outils : `python3 outils/integrer-modules.py` recopie `dist/socle.js` et les modules communs dans `index.html`.
