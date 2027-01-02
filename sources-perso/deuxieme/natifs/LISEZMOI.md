# Les gestes natifs du deuxième perso

Refonte demandée par Théo le 31 décembre : ses gestes sont refaits **dans Blender**, directement sur son squelette à 88 os. Les anciens, transposés, restent la référence technique et servent en attendant ; ils ne limitent pas l'allure des nouveaux. Une séquence à la fois : poses clés validées par lui, puis geste complet, puis essai en jeu.

- `atelier.py` : le squelette du jeu dans Blender, ses poignées (pieds, mains, genoux, coudes), la cuisson image par image et l'export. Il est construit par les scripts du corps, jamais importé depuis le `.glb` : les axes des os seraient changés.
- `aller_retour.py` : la preuve que Blender et le jeu montrent la même pose. À relancer si le corps, l'export ou `alleger-gestes` changent. 31 décembre : 0,11 mm et 0,29° au pire, sur 46 os.
- Côté jeu : `natifs: { fichier, noms }` dans `apparence` (`src/affichage/moule.ts`). Chargés en dernier, sans transposition ni corrections, pour les seuls noms listés. Retirer ce champ remet les anciens gestes.
- Les phalanges et les os d'aide ne s'exportent pas : le jeu les tourne (`articulations.ts`). L'ouverture de la main se règle sur l'os `doigts`.
- Les captures de référence ne vont jamais dans le dépôt, seulement les poses qu'on en tire.
- `sequence.py` : la première séquence complète (arrêt, marche à 1,04 m/s, course) à partir des poses validées (`posture_ref.py`, `marche_ref.py`, `course_ref.py`), exportée dans `src/persos/deuxieme/natifs.glb`. `apercu.py` en fait un `.blend` à filmer sur le PC de Théo.
- `a_retoucher.py` : le sprint en huit poses clés avec des poignées de couleur, pour que Théo le retouche dans Blender. `ecran_de_retouche.py` range ensuite l'écran, dans un vrai Blender. Théo ne touche qu'aux quatre premières poses (images 0, 10, 20, 30) : les quatre autres sont leur miroir, à refaire en le relisant.
- `autour_d_envol.py` : quand Théo a calé Envol dans ce fichier, accorde les autres poses autour et refait l'autre pas en miroir, directement dans son Blender ouvert. Envol n'est jamais touché.
- `relire.py` : reprend le haut du corps d’un fichier retouché et validé par Théo (sprint version B et course, 31 décembre) dans `sprint.json` ou `course.json`. `sequence.py` les met dans Sprint et Course. Les jambes restent celles de `course.py` (sprint) et de `foulee.py` (course).
- `bis_en_miroir.py`, `main_de_contact.py` : se lancent dans son Blender, sur le fichier ouvert. Le premier refait les poses « bis » en miroir des siennes.
- `attente.py` : l’attente du jeu en huit poses clés, pour `a_retoucher.py`.
- `suivre_repos.py` : Théo refait la pose 1 de l’attente, les sept autres repartent d’elle avec le même petit mouvement.
- La main posée sur la taille est dessinée doigt par doigt : elle voyage dans le geste « Main posture », que `articulations.ts` mêle aux doigts pendant son attente.
- La course et le sprint sortent des mêmes quatre poses clés (`CLES` dans `course.py`, validées par Théo le 31 décembre) : à fond pour le sprint, atténuées pour la course. Entre les deux, le jeu dose selon la vitesse.

## Règle : ce que Blender montre, le jeu doit le jouer

Un premier export ne notait la position que de la racine : tous les mouvements du bassin étaient perdus, et la vidéo de contrôle, faite par un autre script, ne le montrait pas. Depuis :

- `atelier.exporter` note la position de tout os qui change de place ;
- `sequence.py` écrit `attendu.json`, les places des os dans Blender, et `tests/natifs.test.ts` exige que le jeu les retrouve : relancer `sequence.py`, alléger, puis les tests, dans cet ordre, après tout changement de geste ;
- le même test vérifie que les semelles touchent le sol, fondus compris.
