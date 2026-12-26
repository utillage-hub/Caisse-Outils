# Historique

## 0.5.1 — 26/12/2026
- Vibration : durée jusqu'à 150 ms (60 avant), niveau « Maximum ».
- Déplacer : un élément masqué dans la rangée ne fausse plus la place visée (onglets des bennes de la Caisse).

## 0.5.0 — 26/12/2026
- `Fichiers.java` : **appareil photo en direct** dans la page (`direct`, `accord`), pour lire un QR code sans prendre de photo. L'image seulement, jamais le micro. La photo classique demande l'accord si l'application déclare `CAMERA`. Compilé, pas encore essayé sur un téléphone.

## 0.4.0 — 25/12/2026
- **Ressort commun** (`Socle.ressort`, `Socle.calme`), repris de la note de design de l'utilisateur : même mouvement dans toutes les applis, coupé si les animations sont réduites.

## 0.3.1 — 25/12/2026
- Appui long pour déplacer : à la souris, un bouton placé **dans** un élément déplaçable reçoit de nouveau son clic (tiroirs de la Caisse v2).

## 0.3.0 — 25/12/2026
- **Appui long pour déplacer** (`Socle.deplacable`, `Socle.ordre`) : onglets en rangée ou tuiles en grille, ordre
  enregistré, tactile géré à part du pointeur (anciens Android), défilement au bord pendant le glissé. Sorti des deux
  copies de la Caisse à Outils (onglets du haut, icônes de menu).
- **Retour tactile** (`Socle.vibrer`) : court, double, long ; pont Android ou navigator.vibrate ; niveaux réglables.
- **Thème** (`Socle.theme`, `Socle.couleur`) : clair, sombre ou automatique ; palette tirée de la couleur principale,
  textes toujours lisibles.

## 0.2.0
- `java/fr/utillage/socle/Fichiers.java` : choisir ou photographier une image, enregistrer, partager, copier une image. Compilé, pas encore essayé sur un téléphone.

## 0.1.0 — 19/12/2026
- **Clavier à l'écran**, sorti de la Caisse à Outils. Toujours entier dans l'écran, et la case saisie reste visible.
  Nouveau : boutons « Détacher » et « Fermer » à 44 px ; deux rangées quand le téléphone est couché ; ⌫ maintenu
  efface en continu ; fonctionne aussi avec une étiquette qui entoure la case.
- **Nombres à la française** : point changé en virgule, seconde virgule ignorée, nombres collés compris.
