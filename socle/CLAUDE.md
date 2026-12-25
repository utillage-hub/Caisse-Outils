# Consignes pour Claude — socle-interface

Les morceaux d'interface communs à toutes les applications (clavier à l'écran, nombres à la
française, échange de fichiers Android ; ensuite appui long, thèmes, retour tactile, recherche,
moteur 3D). L'utilisateur écrit en français ; l'interface et la documentation restent en
français, tutoiement dans l'interface.

Aucune donnée réelle dans ce dépôt. Jamais « Camille » comme prénom d'exemple.

## Travailler ici

- Modifier `src/` (modules numérotés, concaténés dans une seule fonction), jamais `dist/` :
  lancer `python3 outils/construire.py`.
- Après chaque changement : `python3 tests/essai_clavier.py` et `python3 tests/essai_gestes.py`.
- Le code Android commun est dans `java/fr/utillage/socle/`.
- **Demander avant de créer un APK.**

## Règles communes à tous les modules

- **Un seul dépôt de référence.** Toute correction se fait ici, puis est recopiée dans chaque
  application. Jamais de variante propre à une application.
- `VERSION` en semver, historique dans `CHANGELOG.md`, consignes dans ce fichier.
- Chaque application qui intègre le module note la version embarquée (`VERSION_SOCLE`).
- La frontière avec l'application hôte — pont Android (`docs/PONT.md`), manifeste, variables
  CSS de couleur — se garde stable. La casser, c'est une version majeure.
- `demo/` contient une page de démonstration pour essayer le module sans toucher aux vraies
  applications.

## Ergonomie (vaut pour tout ce qui s'affiche)

- **Tout se déplace par appui long** : icônes, tuiles, éléments de liste, onglets. L'ordre
  choisi est enregistré.
- **Tout tient sur un écran de 320 px de large.** Aucune valeur coupée, pas de texte qui se
  chevauche. Vérifier à 320 px et 390 px avant chaque version.
- Cibles de 44 px au moins. Rien qui dépende du survol. Jamais la couleur seule pour porter
  un sens.

## Compatibilité

Android 7 et plus, donc **WebView Chrome 78** : pas de `??` ni `?.`, pas de `min()`/`max()`/
`clamp()` sans repli déclaré deux fois, pas de `gap` en flex, pas de `inset`, pas de
`:focus-visible`, pas de `:where()`, pas de `dvh`, pas de `overflow:clip`.
