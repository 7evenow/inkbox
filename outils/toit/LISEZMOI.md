# La scène du toit avec les looks

La scène d'avant le premier combat, rejouée en boucle dans le jeu lui-même, avec une timeline et les dix looks de `../looks`.
Elle sert à choisir un style : rien ici ne change le jeu.

```sh
npx vite build -c outils/toit/vite.config.ts --outDir <dossier de la page des looks>/toit
```

- `vite.config.ts` construit le jeu tel quel et ajoute `toit.ts`. Il expose la partie (`window.inkbox`) aussi à la construction.
- `toit.ts` tient le temps de la scène et, pour chaque look, redessine l'image à partir des images de travail du jeu.
  En arrière, la scène est reconstruite puis rejouée sans dessiner : les effets et la casse restent justes.
- `../looks/index.html` charge `toit/index.html` dans un cadre, derrière le bouton « La scène du toit ».

Les looks du toit reprennent la lumière du jeu (nuit, pluie, ombres) : ils ne recalculent pas leurs propres ombres
comme sur la page du perso seul. Le rendu d'un look peut donc différer un peu entre les deux pages.

Le curseur d'heure pilote le jeu lui-même : sa nuit (`rendu.ambiance.avance`) et son soleil (`reglages.dessin`). Le matin et le soir, la dernière passe pose une lumière dorée. Le look My Hero ajoute l'ombre portée des cheveux avec une carte d'ombre des persos à lui, plus fine que celle du jeu.
