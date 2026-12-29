# Le hub des éditeurs

`…/inkbox/editeur/` : l'accueil, et les éditeurs à côté. Construit par `construire.mjs` après le jeu (`npm run build`), il ne pèse rien dans le jeu.

En local : `npm run dev`, puis `/outils/hub/`.

## Enregistrer

- Théo colle une fois une clé GitHub « fine-grained » (ce dépôt, droit « Contents » seulement). Elle reste dans son navigateur.
- « Enregistrer » écrit sur la branche `editeur/essai`, créée depuis `main`, mise à jour avec lui, et recréée après une fusion (`../depot/depot.ts`). Rien ne s'écrit sur `main`.
- « Proposer au jeu » ouvre la demande de fusion sur GitHub : c'est lui qui valide.
- Seuls les fichiers de `../depot/fichiers.json` sont écrits. Les retouches d'une scène du toit sont dans son `retouches.json`.

## La version d'essai

`…/inkbox/essai/` : le jeu de `main`, avec les fichiers de données de la branche d'essai (`essai.sh`). On n'en prend jamais de code. `.github/workflows/essai.yml` relance la mise en ligne à chaque enregistrement.

## Ajouter un éditeur

Un dossier dans `outils/` avec son `vite.config.ts`, une ligne dans `hub.ts` et une dans `construire.mjs`.

## Les pages privées d'avant

Les mêmes éditeurs publiés comme pages Claude gardent leur base et « Envoyer à Claude ». Leurs brouillons non intégrés sont dans ces bases : les reprendre avant de les abandonner.
