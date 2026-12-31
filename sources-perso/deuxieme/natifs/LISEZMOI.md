# Les gestes natifs du deuxième perso

Refonte demandée par Théo le 31 décembre : ses gestes sont refaits **dans Blender**, directement sur son squelette à 88 os. Les anciens, transposés, restent la référence technique et servent en attendant ; ils ne limitent pas l'allure des nouveaux. Une séquence à la fois : poses clés validées par lui, puis geste complet, puis essai en jeu.

- `atelier.py` : le squelette du jeu dans Blender, ses poignées (pieds, mains, genoux, coudes), la cuisson image par image et l'export. Il est construit par les scripts du corps, jamais importé depuis le `.glb` : les axes des os seraient changés.
- `aller_retour.py` : la preuve que Blender et le jeu montrent la même pose. À relancer si le corps, l'export ou `alleger-gestes` changent. 31 décembre : 0,11 mm et 0,29° au pire, sur 46 os.
- Côté jeu : `natifs: { fichier, noms }` dans `apparence` (`src/affichage/moule.ts`). Chargés en dernier, sans transposition ni corrections, pour les seuls noms listés. Retirer ce champ remet les anciens gestes.
- Les phalanges et les os d'aide ne s'exportent pas : le jeu les tourne (`articulations.ts`). L'ouverture de la main se règle sur l'os `doigts`.
- Les captures de référence ne vont jamais dans le dépôt, seulement les poses qu'on en tire.
- `sequence.py` : la première séquence complète (arrêt, marche à 1,04 m/s, course) à partir des poses validées (`posture_ref.py`, `marche_ref.py`, `course_ref.py`), exportée dans `src/persos/deuxieme/natifs.glb`. `apercu.py` en fait un `.blend` à filmer sur le PC de Théo.
- La main posée sur la taille est dessinée doigt par doigt : elle voyage dans le geste « Main posture », que `articulations.ts` mêle aux doigts pendant son attente.
- Le sprint reprend pour l'instant la course, jouée plus vite.
