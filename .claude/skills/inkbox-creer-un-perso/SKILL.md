---
name: inkbox-creer-un-perso
description: Créer ou rhabiller un personnage d'Inkbox sur le corps commun (vêtements en vraies pièces, os et physique des tissus, mise à plat, textures, matières, shader). À lire avant de toucher à sources-perso/commun ou d'habiller un nouveau perso.
---

# Créer un perso

Demandé par Théo le 30 décembre, pour garder la trace de ce qui marche. **Fiche en cours** : elle vient du deuxième perso, que Théo n'a pas encore validé en entier. On n'y ajoute que ce qu'il a demandé ou ce qui a été vérifié, et on la complète quand il valide. Les fichiers sont décrits dans `sources-perso/commun/LISEZMOI.md`.

## L'ordre

1. **Le corps** est le même pour tous (`modele.py`, `squelette.py`) : quatre doigts et un pouce, jamais trois. On garde la tête et les cheveux validés du perso, sans les refaire.
2. **La peau est peinte**, pas doublée : maillot, gants, cou sont des couleurs de la peau (`peindre`). Un maillot a le même noir partout, sous le pull compris. On retire seulement la peau qu'aucune ouverture ne montre.
3. **Chaque vêtement est une pièce à part**, comme en couture. Un pull va d'un seul tenant jusqu'au bout des manches ; un brassard, une ceinture, un short, un pan sont d'autres pièces, posées par-dessus.
4. **Les os et la physique** des tissus qui bougent.
5. **La mise à plat et les textures**, une fois les formes finies.
6. **Regarder**, au repos, bras en croix, bras levés, accroupi, jambe levée, en torsion, puis **en mouvement**, de face et de dos. Montrer à Théo un avant / après, et attendre son avis avant le perso suivant.

## Couper une pièce

- La tailler dans les carreaux du corps (`coudre.tailler` si elle suit un ancien habit, `coudre.pres_du_corps` si elle suit la peau) : elle hérite des poids de la peau, donc elle plie avec elle.
- **Une seule surface, deux couleurs** : l'envers se peint par le shader (`envers`). Une doublure séparée finit toujours par traverser le tissu.
- Une bande (brassard) s'enfile autour de la pièce finie (`coudre.enfiler`) : même largeur tout autour, toujours au-dessus, et ses poids sont ceux du tissu qu'elle serre.
- Les ourlets sont des boucles nettes, une par jambe ou par manche. Un ourlet pris sur l'ancien habit garde ses dents.
- Un point isolé loin de ses voisins fait une aile dès que le bras se lève : le ramener.
- Là où deux pièces se superposent, celle du dessous est plus près du corps.

## Un tissu qui a du poids

- Il tombe droit. Un pull qui s'évase « fait pas très tissu » (Théo).
- Une manche ample garde son ampleur. Bras baissés, elle est répartie autour du bras et repose contre le flanc sans y entrer. Bras levés, elle tombe dessous. C'est l'os `manche.*`, enfant du bras, qui la descend.
- Si l'épaule se creuse puis remonte bras en croix, c'est que la manche est aussi épaisse au-dessus du bras qu'en dessous.
- Un tissu qui pend (un pan) a sa physique (`souplesse.ts`, `Pans`) : deux fils de trois os accrochés au bassin et à rien d'autre. Il glisse sur la cuisse, ne s'étire pas, ne passe pas par-dessus la ceinture. Une jambe le déplace mais ne le lance pas.
- Un tissu posé sur un autre peut passer un peu devant à l'image (`devant`), sauf à sa couture.

## Mise à plat, textures, matières, shader

- `texturer.py` déplie chaque pièce comme un patron : un devant et un dos cousus sur les côtés pour les grandes, des bandes pour les autres. Les points par centimètre sont les mêmes partout.
- Les dessins (traits, plis, coeurs, bandes) sont **peints dans le tissu**. En petites plaques posées dessus, ils s'enfonçaient, scintillaient, et coûtaient des triangles.
- Deux images : les couleurs au soleil et les mêmes à l'ombre, prises dans `teintes.ts`. Aplats seulement, sans dégradé ni matière réaliste : c'est le style du jeu. Le shader choisit entre les deux d'un trait net.
- Les images sont en 2048. À 1024, les bords sont flous de près : seulement pour les essais.
- Les yeux et la bouche restent en relief.

## Vérifier

- `python construire_habille.py SORTIE` (2048) ou `python construire_habille.py SORTIE 1024` pour un essai, puis `node page.cjs SORTIE`.
- Compter les triangles et les pièces : une nouvelle version ne doit pas être plus lourde sans raison.
- Un trait noir en pointillé sur un tissu est souvent un pli du tissu sur lui-même. Cacher les pièces une par une avant de corriger.
