# Contrat avec l'application

Un seul nom : `Socle`. Casser ce contrat = version majeure.

```js
Socle.nombres.init();                 // branche la saisie des nombres sur toute la page
Socle.clavier.init({
  zone: '#view', exclure: '#q',       // où chercher les cases ; lesquelles ignorer
  lire: cle => …, ecrire: (cle, v) => …,   // mémoire de l'appli (clés kpDock et kpPos)
  vibrer: genre => …,                 // 'key' ou 'ok'
  avantBascule: () => …,              // double appui : fermer une barre copier-coller, par exemple
  surHauteur: px => …                 // place à réserver en bas de page, 0 quand le clavier est fermé
});
```
Tout est facultatif. Cases concernées : `<input inputmode="decimal">` ou `numeric`.

`ouvrir(case)`, `fermer()` (renvoie `true` si le clavier était ouvert : à appeler depuis le bouton Retour),
`ouvert()`, `ancre()`, `ancrer(oui)`.

Couleurs, par ordre : `--socle-carte, --socle-trait, --socle-champ, --socle-texte, --socle-doux, --socle-accent,
--socle-fonction, --socle-fonction-texte`, sinon celles de la Caisse (`--card, --line, --field, --fg, --muted, --red, --kfn, --kfn-fg`).
