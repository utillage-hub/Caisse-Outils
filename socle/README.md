# Socle d'interface

Les morceaux d'écran que toutes les applications refont. **Un seul module**, recopié dans chaque application.
**Copie du dépôt `utillage-hub/socle-interface` (0.4.0) : ne rien modifier ici**, corriger dans le dépôt puis recopier.

| Morceau | État |
|---|---|
| Clavier numérique à l'écran (`Socle.clavier`) | 0.1.0 |
| Saisie des nombres à la française (`Socle.nombres`) | 0.1.0 |
| Appui long pour déplacer (`Socle.deplacable`, `Socle.ordre`) | 0.3.0 |
| Retour tactile (`Socle.vibrer`) | 0.3.0 |
| Thème et couleurs (`Socle.theme`, `Socle.couleur`) | 0.3.0 |
| Recherche, moteur 3D prudent | à sortir de la Caisse à Outils |

- `src/` : le code. `dist/socle.js` : fabriqué par `python3 outils/construire.py`, jamais modifié à la main.
- `docs/PONT.md` : ce que le module attend de l'application.
- `demo/index.html` (clavier) et `demo/gestes.html` (déplacer, vibrer, thème) : pages d'essai. `tests/` : essais (Playwright).
- Caisse à Outils : copier `dist/socle.js` dans `socle/dist/` et `java/` dans `socle/java/`, puis `python3 outils/integrer-modules.py`.
- Version embarquée notée par chaque application (`VERSION_SOCLE`).
