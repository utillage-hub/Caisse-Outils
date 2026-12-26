# Historique

## v2.6 — 26/12/2026
- **Transfert de fichiers** (module 0.8.0) : voir une photo, un PDF, une vidéo ou un texte **avant de le télécharger**, sur l'appareil
  d'en face comme dans la Caisse. **Rejoindre un autre téléphone** : un seul code pour le Wi-Fi et les fichiers, en gardant son
  Internet. **Donner aussi Internet** : la Caisse allume le point d'accès quand le téléphone l'accepte, sinon elle mène au réglage
  et continue toute seule.
- **Liaisons sans fil** (`modules/radio.js`, remplace « Radio longue portée ») : quelle liaison prendre (17 comparées), Meshtastic,
  LoRa, LoRaWAN, protocoles de fichiers. Message suivi de relais en relais ; calculs de durée d'émission, puissance rayonnée,
  horizon radio et temps de transfert.
- Manifeste : `CHANGE_NETWORK_STATE` et `WRITE_SETTINGS`.

## v2.5 — 26/12/2026
- **Notes** : un bouton dans l'en-tête de chaque rubrique. La note se rattache à la rubrique, à l'onglet, au type d'opération, à un
  passage, ou à la nuance, au profilé, à l'élément ouvert. Elle se voit ensuite sur place.
- **Mes notes** (Documents et contacts) : toutes les notes, par rubrique ou récentes, filtre, recherche, « Aller à cet endroit »,
  modifier, partager une note ou toutes, ordre par appui long. Trouvées aussi par la recherche générale.
- Gardées sur le téléphone (clé `notes`), comprises dans la sauvegarde NAS ; la restauration ajoute les manquantes.

## v2.4 — 26/12/2026
- **Transfert de fichiers** : onglet Transferts (en cours, reçus, envoyés), séparé des réglages (module 0.7.0).
- **Recherche** : ce qui porte exactement le mot tapé d'abord, « Autres propositions » ensuite. Pluriels, accents et fautes compris
  (« cimentation » trouve « cémentation »). Les lignes de tableau passent après les pages.
- **Alésage**, rubrique à part entière : comprendre, ébauche, finition, **au choc**, conditions, lamage. Quatre animations 3D.
  Repères tirés du catalogue Nikken E-NC303Ka.
- **Perçage** rangé : les forets d'abord (HSS, carbure, tête interchangeable, plaquettes), puis conditions, anatomie, angles.
  Conditions de coupe séparées pour les quatre familles.
- **Porte-outils** : cônes BT, SK, HSK, Capto cotés, pinces et serrages, mandrins de perçage, queues d'outils communes, mandrins
  et porte-outils de tour.
- Effort d'avance en alésage calculé sur la passe réelle, et non plus sur tout le diamètre.

## v2.3 — 26/12/2026
- **Revenir au même endroit** : tiroir ouvert, onglet et hauteur retrouvés.
- **Tout se déplace par appui long** : réglages, menus, barre du bas, onglets, liens, listes. Réglages › Rangement remet tout.
- **Favoris** : « Favoris » et « Le reste » sur l'accueil, à activer dans les réglages. L'appli s'ouvre alors dessus.
- **« Voir aussi »** : partout sur une ligne au-dessus de la barre du bas.
- **Calculatrice** : résultat plus grand, une touche fait tourner décimales, fraction, les deux ; résultat en direct d'une autre couleur.
- **Pourcentage** : effacer l'écart garde le pourcentage tapé.
- **Résistance des vis** : un titre par choix, valeurs courantes marquées « courant ».
- **Codes** 0.4.0 : JPEG, WebP, BMP, DXF, pochoir ; lecture par gros bouton, une seconde de confirmation, actions après lecture.
- **Transfert** 0.6.0 : code d'accès, protection renforcée, Wi-Fi direct, appareils à bannir, fermeture automatique.
- **Vibration** : durée réglable jusqu'à 120 ms (socle 0.5.1).
- Nouvelles permissions Android pour le Wi-Fi direct : appareils à proximité (Android 13 et plus) ou position (avant).

## v2.2 — 26/12/2026
- **Partager**, dans la barre du bas : transfert de fichiers, écran distant et lecture d'un code, à un toucher.
- **Transfert de fichiers** : les fichiers d'abord, le partage tient sur une ligne. La page de l'ordinateur se met à jour
  seule. Notification à icône fixe, avec « Arrêter le partage » (module 0.5.0).
- **Écran distant** : la Caisse seulement, ou **tout le téléphone**. Accord d'Android à chaque fois, bouton « Arrêter »
  par-dessus les autres applis, code à 6 chiffres inchangé (module 0.6.0).
- **Lire un code** : la caméra s'ouvre et lit seule ; photo ou image enregistrée en secours (codes 0.3.0, socle 0.5.0).
- **Recherche** dans tout le texte de l'appli : synonymes, fautes de frappe, passage trouvé surligné (`outils/indexer.py`).
- **Usinage** : Perçage, Taraudage, Fraisage, Tournage séparés ; « Plaquettes et carbures » remplace « Outils coupants » ;
  l'anatomie du foret et de la fraise est dans son métier. Animations de coupe refaites en 3D.
- **Visserie** : vis en 3D, tête vraiment hexagonale ; toucher une vis montre ses couples ; unités sur les colonnes ;
  « Comprendre la vis ».
- **Traitements** : plus de 27 fiches rangées par famille, dont la cataphorèse ; « Que veux-tu obtenir ? ».
- **Fiches matières et traitements** : bouton pour proposer une correction ou un ajout, rangé dans les notes de débogage.
- **Bennes, conteneurs, camions, grue** : modèles 3D refaits, vue en haut, commandes dessous, types sur une ligne à déplier.
- **TVA et Pourcentage** se répondent à côté de « Tout effacer ». Le lien vers Coût d'usinage est retiré de la TVA (la fonction reste dans Usinage).
- **Écran toujours allumé** : partout, jamais, ou dans les fonctions choisies.
- Outil de débogage 1.3.2 : glisser la bulle sur la croix la ferme sans l'ouvrir.
- Nouvelles autorisations Android : appareil photo, projection de l'écran, affichage par-dessus les autres applis.
- **Pas encore essayé sur un téléphone** : caméra et écran complet sont compilés ou simulés.

## v2.1 — 25/12/2026
- **Ouverture sur la calculatrice** (règle de base rétablie). Retour, depuis la calculatrice, rend la main à Android.
- **TVA** : touche TVA dans la calculatrice. Le montant courant arrive en HT, puis viennent la TVA et le TTC. La case du
  taux appliqué est retirée : on touche 20, 10, 5,5 ou 2,1 % ; un autre taux se calcule dans Pourcentage.
- **Menus** : plus de raccourcis imposés sur l'accueil. Taraudage devient un onglet de « Perçage et taraudage », les
  groupes ISO un onglet d'« Outils coupants ». Noms complets : Fiches matières, Tableau périodique, Classes de vis,
  Résistance des vis. 35 fonctions, rien de retiré.
- **Habillage selon la note de design interactive** : aplats grenadine, abricot et aubergine, police Rethink Sans
  embarquée, espaces de 8, une couleur pleine réservée à l'action, contraste 4,5:1, ressort commun (socle 0.4.0).

## v2.0
**Nouveau design : la servante d'atelier.** Tout a été rangé de zéro, aucune fonction n'est retirée.
- Les 11 onglets deviennent **7 tiroirs** : Calcul, Usinage, Visserie, Matières et profilés, Transport et levage,
  Documents et contacts, Téléphone et réseau. Un toucher ouvre le tiroir, un deuxième la fonction.
- **37 fonctions, chacune à une seule place.** Fin des doublons : un seul « Taraudage » (l'autre devient « Longueur de
  filet »), fiches contacts sorties des Codes, groupes ISO avec les matières, grue et calcul de tonnage séparés des
  bennes. Les fonctions voisines sont reliées par « Voir aussi ».
- **Barre du bas** : Accueil, Chercher, Calculatrice (un second toucher ramène à l'écran quitté), Réglages.
- **Sous la main** : l'étoile d'une fonction la garde en raccourci sur l'accueil. Toucher le titre montre le reste du tiroir.
- **Recherche plein écran** : la fonction d'abord, ses détails ensuite, et les derniers écrans ouverts.
- **Retour** (flèche ou bouton du téléphone) : écran précédent, puis l'accueil, au lieu de quitter l'appli.
- Tiroirs, outils et raccourcis se déplacent par appui long. La couleur choisie dans Apparence peint la servante.
- L'en-tête passe de 97 à 54 px. Téléphone couché : barre à gauche. Ordinateur : tiroirs ouverts à côté de la fonction.
- L'appli s'ouvre sur l'accueil (réglable). Socle commun 0.3.1. Audit de tous les écrans : `tests/essai_ecrans.py`.

## v1.32
- **Nouveau : onglet Visserie.** Classes de vis et d'écrous (4.6 à 12.9, inox A2 et A4) et comment les lire ;
  quel écrou avec quelle vis ; dimensions de M3 à M36 (pas gros et fins, section résistante, perçage pour
  tarauder, trous de passage, clés, têtes, écrous, rondelles) ; résistance d'une vis (rupture, limite, épreuve,
  Eurocode 3 en traction et cisaillement) ; précharge et couple de serrage selon le frottement (VDI 2230) ;
  longueur de filet en prise selon la matière taraudée.
- Outil de débogage 1.3.1 : la bulle se déplace même après un appui un peu long et garde sa place.
- **Transfert de fichiers à jour** (module commun `Appli-serveur-FTP` 0.4.1, copie dans `modules/transfert/`) :
  compatibilité **LocalSend** (voir les appareils à proximité, leur envoyer les fichiers cochés, accepter ou
  refuser une réception, code PIN), partage fiable sur Android 14 et plus. Le code natif de la Caisse est remplacé
  par celui du module (pont `NBTransfert`).
- **Nouveau : Informatique › Sauvegarde sur le NAS** (Android 7 et plus) : réglages, historique et fiches
  contacts copiés et chiffrés sur un partage Windows (SMB) du réseau, à la main ou à intervalles réguliers.
  Restaurer ajoute ce qui manque sans rien écraser.
- Socle commun 0.3.0 : l'appui long pour déplacer les onglets et les icônes, le retour tactile et la palette du
  thème viennent maintenant du module `socle-interface`, partagé avec les autres applis (même comportement).

## v1.31
- **Nouveau : Informatique › Fiches contacts** (module commun `Appli-qr-code` 0.2.0). Une fiche pour une personne
  ou une société : téléphones et mails étiquetés (« Standard », « Pierre DUPONT »), adresses (siège, succursale),
  sites, société (SIREN, SIRET, TVA, forme, dirigeants), secteur d'activité, parc machines détaillé, rencontre
  (salon, portes ouvertes…) et qui a donné le contact. La note suit toujours la même trame.
- Remplissage automatique et gratuit : lien Google Maps, lien LinkedIn, texte d'un mail, capture d'écran lue sur
  le téléphone, registre des entreprises de l'État, OpenStreetMap, site de la société.
- Sorties : contacts du téléphone, fichier pour Google Contacts, carte .vcf, QR code avec la note entière.
- Partager un lieu Google Maps, un texte ou une capture vers la Caisse crée une fiche.

## v1.30
- **Nouveau : Informatique › Écran sur l'ordinateur** (module commun `Appli-ecran-distant` 0.5.0). Montrer la Caisse
  en direct sur un à quatre ordinateurs, par le Wi-Fi, image chiffrée. QR code puis code à 6 chiffres comparé. Le
  nombre d'ordinateurs qui regardent reste affiché, avec un bouton Couper. Vue seule. Android 7 et plus.
- Les petites fenêtres d'aide ne touchent plus les bords sur un petit téléphone.

## v1.29
- **Nouveau : Informatique › Numériser** (module commun `Appli-numerisation` 0.1.0). Photographier un papier ou
  choisir des images : les bords sont repérés, la page est redressée, les ombres retirées. Plusieurs pages,
  PDF ou images, partage. Le document en cours est gardé si l'appli se ferme. Pas encore de visée en direct.

## v1.28
- **Nouveau : Informatique › Codes** (module commun `Appli-qr-code` 0.1.0). Fabriquer un QR code, un Data
  Matrix, un Code 128 ou un EAN-13 : texte, adresse, référence interne, Wi-Fi, contact, rendez-vous,
  virement… Sortie en image, PDF ou SVG à la taille réelle. Planches d'étiquettes depuis une liste.
  Lecture d'un code pris en photo. Historique.
- **Choisir une image ou prendre une photo fonctionne dans l'APK** : le bouton ne faisait rien jusqu'ici.
  Les fichiers fabriqués vont dans Téléchargements › Caisse a Outils, ou se partagent.
- Le petit encodeur de la page Transfert de fichiers est remplacé par le module.

## v1.27
- **Clavier à l'écran : premier morceau de l'interface commune** (`socle/`, 0.1.0), partagé ensuite avec les
  autres applis. Téléphone couché, il tient sur deux rangées au lieu de cacher la page ; ⌫ maintenu efface en
  continu ; « Détacher » et « Fermer » font 44 px ; la case saisie reste toujours visible.
- La saisie des nombres (point, virgule, nombres collés) passe aussi dans ce module, sans changement.

## v1.26
- **Nouveau : Bennes › Grues** (grues auxiliaires sur camion). Choisir la grue d'après la charge et la
  portée, charge utile restante une fois la grue montée, surface de calage selon le sol, trois
  implantations dessinées, quatre classes, exemples avec moment, portée et poids, règles de sécurité.
  Sources : INRS ED 6278 et fiches Fassi. Vérification périodique : **6 mois**, et non un an comme
  l'indiquaient nos notes.
- **Transfert de fichiers : la page ne déborde plus à droite.** Le chemin du dossier partagé, très long,
  élargissait toute la carte ; aucune carte ne peut plus être élargie par son contenu.
- **Comparatifs des bennes et des conteneurs** : le texte passe à la ligne au lieu de sortir de la carte.
- **Tableau périodique** : en vue entière, il remplit sa zone et ne glisse plus de gauche à droite. En
  plein écran, téléphone debout, il se couche et devient deux fois plus grand.
- **Outil de débogage 1.3.0** : la bulle se pose de nouveau n'importe où et y reste.
- Vérifié sur toutes les pages intérieures, et plus seulement à l'entrée des onglets.

## v1.25
- **Calculatrice : le bas du pavé n'est plus coupé.** Téléphone couché, et debout sur un petit écran,
  les dernières rangées (« = » compris) sortaient du cadre. La hauteur des touches se déduit
  maintenant de la place disponible. Couché : calculs, saisie et réglages à gauche, pavé à droite, et
  en-tête sur une seule ligne. Vérifié sur quatorze tailles, de 320 × 480 à 1440 × 900.
- **Touche ×10ⁿ** : l'exposant débordait quand les polices du réseau ne se chargent pas (cas de
  l'APK). Le libellé se réduit pour tenir dans sa touche. « a/b » et « deg » ne s'empilent plus lettre
  par lettre.
- **Pourcentage : effacer au clavier fonctionne.** Le chiffre effacé se réécrivait tout seul, et
  d'anciens résultats restaient affichés. La case en cours de frappe n'est plus jamais touchée ; les
  résultats en attente sont barrés, puis effacés quand on quitte la case. La valeur de départ est
  gardée en priorité quand on modifie une autre case. Même règle pour la TVA.
- **Décimales** : 0,15 × 2,5 % donnait « 0 » ; sous 1, on garde trois chiffres utiles (0,00375).
  Dans toutes les cases de nombres, le point devient une virgule, une seconde virgule est ignorée et
  un nombre collé comme 1.234,56 est compris.
- **Conditions de coupe** réunies en un seul bloc du code (données, calcul, dessins, écran), sans
  changement à l'écran : 34 vues comparées à la v1.24.
- **Outil de débogage 1.2.0** : bulle rangée au bord, et la dictée ne rouvre plus en boucle la fenêtre
  de Google.
- Tableau périodique : la page ne déborde plus à 320 px.
- **Signature : la clé d'essai publique est retirée du dépôt.** La compilation n'accepte plus que la
  clé privée des secrets GitHub et s'arrête si elle manque ou si son mot de passe est faux, au lieu
  de se rabattre sur la clé d'essai. Jusqu'à la v1.24, le mot de
  passe manquait dans les secrets et les APK étaient signés avec la clé d'essai sans le dire : au
  passage à la clé privée, il faut désinstaller une fois l'ancienne appli.

## v1.24
- **Plus de flash de couleur au lancement.** La couleur choisie était posée par un script
  situé à la fin d'un document de 878 ko : la page se peignait donc entièrement avec la
  couleur d'origine, puis changeait de couleur sous les yeux. Un petit script en tête de
  document pose maintenant la teinte, le mode clair/sombre et l'arrondi **avant le premier
  affichage**. Vérifié image par image : la couleur choisie est là dès la première.
- **Les tableaux se lisent sans balayer de droite à gauche.** Le comparatif des bennes et des
  conteneurs (7 colonnes, 649 px de large) et les cinq tableaux de masses volumiques et de
  foisonnement (4 colonnes, 535 px) débordaient sur un téléphone. Sous 620 px, chaque ligne
  devient un paragraphe : le nom en tête, puis les valeurs précédées de leur étiquette.
  Plus aucun tableau à balayer à 320 ni à 360 px.
- Les boutons à deux positions ne peuvent plus sortir de leur carte quand la police de repli
  est plus large que prévu (cas de l'APK, où les polices du réseau ne se chargent pas).
- Le texte ne reste plus invisible le temps que les polices arrivent : repli immédiat.

## v1.23
- **Les bennes passent en 3D**, dans le style des conteneurs : modèles three.js, pièces
  nommées et cliquables, caméra orthographique, vues Iso, Côté, Avant, Arrière et Dessus,
  flèches et zoom. Les petits dessins restent accessibles par le bouton « Dessin ».
- Trois modèles selon le système de prise : **caisson ampliroll** (nervures verticales, lisse
  haute, porte arrière à deux vantaux avec barres de verrouillage et cames, bandes de
  signalisation, longerons et galets, tête d'attelage à 1 570 mm — DIN 30722),
  **benne à chaînes** (anneaux de levage sur platines, abouts en pente, bandes de renfort) et
  **benne basculante 3,5 t** sur son châssis.
- Un bouton **« Le camion »** montre le porteur correspondant : 6×4 à bras ampliroll articulé,
  ou porteur multibenne avec ses deux bras, chaînes, chevalet et béquilles.
- Les matériaux passent par `mat3D`, donc la 3D retombe sur un rendu simplifié au lieu de
  disparaître sur un appareil ancien ; le bouton « Dessin » prend le relais si la 3D est
  indisponible.
- Sous 360 px, les cinq vues passent à la ligne au lieu de défiler : une rangée qui défile
  imposait sa largeur naturelle au premier rendu et le navigateur élargissait la page de 13 px.

## v1.22.1
- **L'application était composée plus large que l'écran, et coupée à droite.** Le WebView de
  l'APK n'avait pas `setUseWideViewPort(true)` : il ignorait donc le `<meta name="viewport">`
  de la page et composait dans une largeur bien supérieure à la fenêtre. Conséquences visibles :
  le menu ☰ hors cadre, les cartes tronquées à droite, le champ « Port » invisible, et surtout
  **les règles d'affichage pour écran étroit qui ne s'appliquaient plus** — d'où les étapes
  1-2-3 affichées à la fois en trois colonnes et en liste. Le défaut datait de la première
  compilation. `setLoadWithOverviewMode(true)` est ajouté avec, pour que la page parte à
  l'échelle de la fenêtre.
- Effet de bord corrigé au passage : `viewport-fit=cover` était lui aussi ignoré, donc les
  marges de sécurité (encoche, barre de gestes) valaient zéro.

## v1.22
- **Vers Pourcentage : un nombre, plus un calcul.** L'envoi transmettait la valeur telle qu'elle
  s'affiche : pour une fraction non décimale, c'était « 1÷3 », que les cases du pourcentage ne
  savent pas lire. On envoie désormais toujours la valeur décimale.
- **Le calcul en cours est retrouvé au retour** de la calculatrice : il était perdu.
- **Touche calculatrice dans Pourcentage**, à côté de « Tout effacer ».
- **Appui long sur une ligne de l'historique** : envoyer ce résultat vers le pourcentage, au
  choix comme valeur de départ ou comme valeur finale.
- **Les nombres tiennent dans leur case à 320 px.** Les cases du pourcentage et de la différence
  partagent leur ligne avec le bouton de signe : la place réservée à la croix d'effacement
  (30 px) ne leur laissait que 32 px pour le nombre, qui devenait illisible. Colonne des
  libellés resserrée, marges desserrées : les quatre valeurs s'affichent en entier, en taille
  normale, dès 320 px.
- **L'encadré de l'historique est retiré** : les lignes de résultat portent leur couleur
  jusqu'au bord du rectangle blanc.
- **Grand écran** : le pavé passe en bas de sa colonne, le calcul en cours juste au-dessus, et
  la suite des calculs occupe la colonne de gauche.
- **Clavier à l'écran : il réapparaît.** Une position enregistrée sur grand écran le plaçait
  hors du cadre sur un petit écran : il s'ouvrait, invisible. Sa position est maintenant
  toujours ramenée dans l'écran, il s'ancre en bas s'il n'y tient pas, il se replace à la
  rotation, et il est ancré par défaut sur un téléphone.
- Effacer une case du pourcentage y place le curseur : c'est celle qu'on veut ressaisir.

## v1.21
- Nouvelle rubrique **Joaillerie** dans Matières. Les treize tailles courantes en 3D tournante — brillant rond, ovale, coussin, poire, marquise, cœur, princesse, émeraude, Asscher, radiant, baguette, rose, cabochon — avec quatre vues calées (trois quarts, dessus, profil, dessous) et vingt-quatre gemmes à poser dedans, chacune avec sa vraie couleur et sa transparence.
- **Diamant** : les quatre C au complet. Proportions du brillant rond cote par cote avec ce que chacune change, barème carat/diamètre avec le calcul inverse à partir d'un diamètre mesuré, échelle de couleur D à Z en nuancier, échelle de pureté FL à I3, grades de taille, comment reconnaître un synthétique d'un naturel et ce que valent les certificats.
- **Or, argent et platine** : titres légaux et carats, densités, les sept couleurs d'or avec leur composition exacte, les poinçons français d'État et de responsabilité, les titres d'argent et le métal argenté, platine, palladium et rhodium. Un calcul de valeur au poids qui part du cours du gramme d'or fin.
- **Pierres** : les appellations que le décret du 14 janvier 2002 autorise — quatre précieuses, les fines, l'interdiction de « semi-précieuse », les règles sur le synthétique, l'imitation et les traitements — et une fiche par gemme avec espèce, dureté Mohs, densité, indice de réfraction et ce qu'elle demande à l'atelier.
- Les barèmes longs ne s'empilent plus en fiches géantes sur téléphone : pastille à gauche, texte à droite. La rubrique Diamant perd les deux tiers de sa hauteur, les gemmes la moitié.

## v1.20.1
- **Bennes** redessinées d'après les planches de loueur : la caisse est ouverte et on voit l'intérieur, les surfaces sont franches, les cotes passent en mètres. Dimensions alignées sur la planche Speed Benne pour les ampliroll de 10, 15, 20 et 30 m³ et les bennes à chaînes, avec deux formats de plus (multibenne 10 et 15 m³) et l'encombrement du porteur dans les règles.
- **Informatique** : les tableaux larges se replient en fiches sur téléphone. Chaque ligne devient un bloc titré, chaque valeur garde son intitulé, et plus rien ne demande de faire défiler l'écran en travers — vérifié sur les cinq rubriques à 360 px.

## v1.20
- Nouvel onglet **Bennes** : bennes ampliroll et multibennes, du caisson de 4 m³ posé par un 3,5 t à la benne de 30 m³. Pour chacune, une modélisation cotée en perspective dessinée d'après le matériel réel — caisson sur longerons et galets avec sa barre de crochet, porte arrière à barres de verrouillage, lisse haute et raidisseurs, échelle d'accès et enrouleur de bâche sur les hautes ; benne à chaînes en trapèze avec ses tourillons et ses chaînes ; benne basculante sur son porteur 3,5 t — avec une silhouette de 1,75 m pour l'échelle, les dimensions, le volume annoncé, la charge utile et ce qu'on a le droit d'y mettre. Comparatif, règles d'accès et de permis, et les trois façons de poser une benne.
- **Matériaux et foisonnement** dans le même onglet : masses volumiques en place et une fois foisonnées, coefficients de gonflement, et un calcul qui part du volume en place pour donner la masse, le volume foisonné et le nombre de rotations — en disant si c'est le volume ou la masse qui limite.
- **Informatique** s'étoffe : câblage RJ45 (brochage T568A/B en couleurs, catégories, blindage, PoE, les six erreurs qui font tomber un lien), fibre optique (types, connecteurs, pertes, budget optique), Wi-Fi (normes, bandes, canaux 1/6/11, puissances autorisées), LoRa et Meshtastic, adressage IP avec un calculateur de masque et une marche à suivre de dépannage.
- **Icônes de menu déplaçables** : appui long puis glisser, dans Usinage comme dans Informatique. L'ordre est mémorisé, comme pour les onglets du haut.
- **Calculatrice** : le calcul en cours et son résultat sont plus gros et collés à l'historique. Nouvelle touche à côté de Copier pour envoyer le résultat dans Pourcentage. Sur tablette et grand écran, le clavier garde une largeur de téléphone et se pose en bas : tout le haut revient aux calculs.
- **Pourcentage** : effacer la différence ne vide plus la valeur de départ. La case effacée laisse en place la valeur saisie la plus utile, et c'est le départ qui est gardé en priorité.
- **Transfert de fichiers** : parcours ramené à trois étapes, une seule action visible, le reste replié. Nouvelle vérification point par point qui dit ce qui manque (pont Android, adresse Wi-Fi, port, page navigateur, dossier, droit de dépôt) au lieu d'un simple « indisponible ».
- Outil de simulation Chrome 78 corrigé : un commentaire placé devant un `@media` lui faisait avaler les règles suivantes, et l'audit d'affichage mentait.

## v1.19
- **Code QR** dans Transfert de fichiers : on scanne, la page de partage s'ouvre dans le navigateur d'en face. Encodeur écrit à la main (mode octet, correction M, versions 1 à 10), vérifié en décodant 68 codes avec OpenCV, dont celui affiché par l'application elle-même.
- **Page de partage par navigateur** : à côté du serveur FTP, l'appli sert une page unique sur le port suivant. On y dépose des fichiers et on récupère ceux du téléphone, depuis n'importe quel appareil, sans rien installer. Essayée hors Android : envoi de 4 Mo, noms accentués, téléchargement, sortie du dossier refusée.
- L'adresse mise en avant devient `http://…`, l'adresse FTP passe en seconde ligne pour les logiciels qui l'exigent.
- **Animation d'explication** en trois temps (ouvrir le partage, se connecter, les fichiers passent), figée si le système demande de réduire les animations.

## v1.18
- Nouvel onglet **Informatique** avec **Transfert de fichiers** : l'appli Android ouvre un vrai serveur FTP sur le Wi-Fi local. Adresse affichée en grand, identifiant, mot de passe, marche à suivre en quatre lignes pour l'Explorateur Windows ou le Finder, liste des fichiers reçus (ouvrir, partager, supprimer) et journal d'activité.
- Mode **Envoyer** : la Caisse à Outils se connecte à un serveur FTP existant et y dépose les fichiers cochés.
- Serveur FTP écrit en Java sans dépendance : mode passif, LIST et MLSD, reprise de transfert, renommage, suppression, noms accentués, et refus de toute sortie du dossier partagé. Essayé pour de bon hors Android (aller-retour de 3 Mo, client Python et client maison).
- Le partage tient dans un service de premier plan avec notification, et garde le Wi-Fi éveillé.
- **Bandeau haut Android** : la barre d'état ne suivait pas la couleur choisie, parce qu'une page web ne peut pas la peindre. L'appli la règle maintenant côté natif à chaque changement d'accent, en adaptant la couleur des icônes.
- **Vues 3D** : le contrôle « le rendu est-il vide ? » lisait un tampon déjà effacé et pouvait déclarer la 3D en panne alors qu'elle fonctionne. Tampon conservé, deuxième essai avant de conclure, et le motif exact est affiché quand la 3D est vraiment indisponible.

## v1.17
- Information outils : l'onglet « Anatomie » devient deux onglets, **Forets** et **Fraises**. La fraise deux tailles (4 dents) reçoit la même fiche que le foret : modèle 3D à faire tourner, vue de côté, vue de bout, 18 termes définis en français et en anglais, repérables depuis le dessin, la 3D ou la recherche.
- Le modèle 3D est partagé entre foret et fraise (nombre de goujures, hélice, âme, bout conique ou plat) et ne se construit qu'à la première ouverture de son onglet.
- L'onglet « Vitesses de coupe » quitte Information outils : l'abaque se déplie dans Conditions de coupe, là où il sert à choisir Vc.

## v1.16
- **Usinage** : les onglets Forets et Taraudage fusionnent en une rubrique qui s'ouvre sur six icônes : Perçage, Taraudage, Fraisage, Tournage, Information outils, Coûts. L'ordre d'onglets mémorisé, la recherche et les anciens identifiants (`tap`, `drill`) suivent.
- **Comprendre l'opération** : un schéma animé par opération (pièce, outil, rotation, avance, cotes). Toucher une cote ou une pastille donne sa définition et sa valeur du moment ; un texte explique l'opération et ses limites. Bouton pour figer l'animation, respect de « réduire les animations ».
- **Information outils** : anatomie, matériaux d'outils (HSS, carbure…), revêtements, angles, normes, matières ISO, abaque des vitesses de coupe, fabricants.
- **Coûts** : coût de revient à la pièce et au lot (temps machine, outil consommé par arête, mise en train répartie), avec reprise du temps de coupe calculé dans Conditions de coupe.
- **À l'ouverture** (Menu) : l'appli s'ouvre sur un outil de base au choix, la calculatrice d'office. Si on revient avant le délai réglé (10 min d'office), on retrouve l'outil où l'on était ; la règle vaut aussi quand l'appli est restée en arrière-plan.
- **Retour tactile sur Android** : l'APK n'avait pas de commande du vibreur et la WebView n'offre pas `navigator.vibrate`. Passerelle native ajoutée : vibreur commandé directement (usage média, indépendant du réglage « vibration au toucher »), durée minimale adaptée au moteur, bouton de test et diagnostic de l'appareil dans Menu › Apparence.
- Grand écran : dans Perçage, Fraisage et Tournage, le schéma se place à côté des saisies.

## v1.15
- Forets › **Conditions de coupe** remplace l'onglet « Vitesses de coupe », qui devient l'abaque dépliable du nouveau module.
- Quatre familles d'usinage, douze opérations : tournage (chariotage-dressage, rainurage-tronçonnage), perçage (foret 2 arêtes, foret à plaquettes, alésage), fraisage (surfaçage, contournage, rainurage), filetage (taraudage par coupe, par déformation, fraisage de filets).
- Calculs selon le modèle de Kienzle (kc = kc1.1 / h^mc) : débit de copeaux, épaisseur de copeau, effort de coupe, effort d'avance, couple, puissance machine, temps de coupe, rugosité théorique.
- Bibliothèque de 53 groupes de matières ISO P/M/K/N/S/H/O avec dureté, Rm, kc1.1 et mc ; recherche par nuance dans la base Matières de l'application, reliée au groupe de calcul le plus proche.
- Les grandeurs liées se déduisent l'une de l'autre dans les deux sens : vitesse de coupe et rotation, avance par dent, avance par tour et avance linéaire. Les cases déduites sont marquées « calculé ».
- Chaque opération garde ses propres valeurs, avec des points de départ réalistes.
- Bandeau de résultats collant au bloc de saisie, détail du calcul et formules employées dépliables.

## v1.14
- En-tête : le titre repartait sur le côté (une valeur de secours CSS avait écrasé la marge droite de la barre).
- La remise à zéro CSS du gabarit est désormais dans la source : sans elle, les versions autonomes (APK, site) héritaient des marges du navigateur et tout était décalé.
- Calculatrice : elle tient dans l'écran sans défilement ; en paysage, récapitulatif d'un côté et ligne de calcul en haut, côté réglable par le bouton ⇄ ou un appui long sur le clavier ; quand la place manque, les réglages a/b et deg n'affichent que le mode actif et basculent au toucher.
- Vues 3D : matériau simple et précision réduite sur les appareils anciens (elles sortaient toutes noires), repli 2D automatique si rien n'est dessiné, et construction différée pour que l'onglet s'ouvre tout de suite.
- Onglets : l'appui long pour les déplacer fonctionne enfin au doigt (événements tactiles dédiés).
- Vitesses de coupe : passées de Matières à Forets.
- Classification périodique : le tableau remplit l'écran dès l'ouverture.
- Outil de débogage : copie adaptée aux anciens navigateurs par `outils/compat-debogage.py` (son conteneur en `inset:0` n'avait ni position ni taille).

## v1.12
- Matières › Traitements : fiche « Nitruration et nitrocarburation » (couches, profondeurs, duretés par nuance, procédés, post-oxydation, points à préciser à la commande).

## v1.11
- Compatible avec le navigateur interne des tablettes Android 7 (Chrome 78) : page blanche corrigée. Syntaxe `??` et `?.` remplacée, et replis CSS pour `min()`/`max()`/`clamp()`, `inset`, les propriétés logiques et l'écart (`gap`) en flexbox.
- `outils/verifier-compat.py` vérifie cette compatibilité à chaque compilation ; `outils/simuler-chrome78.py` rend la page comme Chrome 78 la verrait.

## v1.10
- Démarrage sûr : si l'application ne peut pas se lancer (navigateur interne trop ancien, erreur JavaScript), un écran explique pourquoi et affiche le détail à transmettre, au lieu d'une page blanche.
- APK installable à partir d'Android 5 (au lieu d'Android 8), signature vérifiée à chaque compilation.

## v1.9
- Outil de débogage mis à jour sur la dernière version du dépôt `outil-debogage` (commit 271d5a9 : versions de l'appli et de l'outil visibles dans les réglages).

## v1.8
- Outil de débogage mis à jour vers la dernière version publiée (commit 678eaae du 12/11/2026) : onglet Interface (fermeture de la bulle, outils déplaçables et masquables, taille, couleurs reprises de l'appli), fenêtres d'outils déplaçables, notes réordonnables, « ‹ Précédente » en vérification. Entrée « Interface de l'outil » ajoutée dans Menu › Débogage.

## v1.7
- Écran toujours allumé tant que la caisse est affichée (réglage dans le menu). En quittant l'appli, l'appareil reprend sa veille et son verrouillage habituels.

## v1.6
- Débogage : l'ancien module est remplacé par l'outil commun `utillage-hub/outil-debogage` (captures annotées, élément, texte, mesure, dictée, export), accessible depuis le menu.
- Cases de saisie : elles ne dépassent plus de leur carte (recherche de la base matières, tableau périodique).
- APK Android : coque WebView dans `android/`, compilée automatiquement et publiée dans Releases.

## v1.5
- Conteneurs : vue 3D isométrique (rotation, zoom molette ou deux doigts, flèches, pièce nommée au toucher) et vue 2D face par face avec fermetures et repères numérotés.
- Double appui (ou double-clic) sur une case : ouvre le clavier, et le referme sur la même case.
- Charte graphique adaptable : menu Apparence, paramètres d'URL, `postMessage`, API `CaisseOutils`, mode intégré.
- Copier / Couper / Coller sur toutes les cases de chiffres, sur les résultats et dans la calculatrice (calcul ou résultat, historique par appui long).
- Retour tactile réglable (7 ms par défaut) sur la calculatrice et le clavier.
- Flèches discrètes de défilement des onglets sur ordinateur, fondu sur les bords en tactile.

## v1.4
- Affichage adapté aux grands écrans (cartes en colonnes).
- Tableau périodique zoomable : boutons, pincement, Ctrl + molette, ajuster, 100 %, plein écran.

## v1.3
- Classification périodique liée aux compositions des matières.
- Débogage complet (bulle déplaçable, vérification, dictée), menu allégé, TVA en tuiles, pièces forgées.

## v1.0 à v1.2
- Calcul, pourcentage et TVA, taraudage, forets 3D, matières, profilés, conteneurs, trigonométrie, recherche, onglets déplaçables.
