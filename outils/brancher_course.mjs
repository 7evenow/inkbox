// dans la COPIE saut-course-jeu seulement : le saut couru joue les morceaux du guide
import fs from 'node:fs'
const ch = (f, a, b) => { const t = fs.readFileSync(f, 'utf8'); if (t.includes('\r\n')) { a = a.replaceAll('\n', '\r\n'); b = b.replaceAll('\n', '\r\n') } if (!t.includes(a)) throw new Error(`introuvable dans ${f} : ${a}`); fs.writeFileSync(f, t.replace(a, () => b)) }
const A = 'src/persos/deuxieme/affichage/arbre-de-saut.ts'
ch(A, "export const GESTES_DE_SAUT", "/** Le saut couru fait selon le même protocole, depuis sa course : il part d'un pied ou de l'autre. */\nconst [C_DEPART, C_SOMMET, C_CHUTE, C_RECEPTION] = ['Saut guide course depart', 'Saut guide course sommet', 'Saut guide course chute', 'Saut guide course reception'] as const\nconst DU_GUIDE = [C_DEPART, C_SOMMET, C_CHUTE, C_RECEPTION]\nexport const GESTES_DE_SAUT")
ch(A, "G_DEPART, G_SOMMET, G_CHUTE, G_RECEPTION]\n\n", "G_DEPART, G_SOMMET, G_CHUTE, G_RECEPTION, ...DU_GUIDE, ...DU_GUIDE.map((nom) => cote(nom, true))]\n\n")
ch(A, "[G_DEPART]: [20, 1] } as const", "[G_DEPART]: [20, 1], [C_DEPART]: [10, 1] } as const")
ch(A, "const REPRISE = [0.2, 0.7] as const", "const REPRISE = [0.2, 0.7] as const\n/** La réception du guide finit sur l'image 34 des 37 de sa course ; en miroir, une demi-foulée plus loin. */\nconst REPRISE_DU_GUIDE = [34 / 37, 15.5 / 37] as const")
ch(A, "couru ? DEPART_COURU : G_DEPART, miroir", "couru ? C_DEPART : G_DEPART, miroir")
ch(A, "vue.vitesse >= COURU ? DEPART : G_DEPART, miroir", "vue.vitesse >= COURU ? C_DEPART : G_DEPART, miroir")
ch(A, "saut.geste === DEPART_COURU ? cote(saut.geste, saut.miroir)", "saut.geste === C_DEPART ? cote(saut.geste, saut.miroir)")
ch(A, "const mien = saut.geste === G_DEPART\n", "const mien = saut.geste === G_DEPART\n    const court = saut.geste === C_DEPART\n")
ch(A, "nom: mien ? G_SOMMET : cote(SOMMET, saut.miroir)", "nom: mien ? G_SOMMET : cote(court ? C_SOMMET : SOMMET, saut.miroir)")
ch(A, "mien ? G_CHUTE : cote(CHUTE, saut.miroir)", "mien ? G_CHUTE : cote(court ? C_CHUTE : CHUTE, saut.miroir)")
ch(A, "cote(RECEPTION_COURUE, gaucheDevant)", "cote(saut.geste === C_DEPART ? C_RECEPTION : RECEPTION_COURUE, gaucheDevant)")
ch(A, "const nom = saut.couru ? cote(RECEPTION_COURUE, saut.miroir)", "const nom = saut.couru ? cote(saut.geste === C_DEPART ? C_RECEPTION : RECEPTION_COURUE, saut.miroir)")
ch(A, "this.reprise = REPRISE[saut.miroir ? 1 : 0]", "this.reprise = (saut.geste === C_DEPART ? REPRISE_DU_GUIDE : REPRISE)[saut.miroir ? 1 : 0]")
const M = 'src/affichage/moule.ts'
ch(M, "readonly aussi?: Fichier", "readonly aussi?: Fichier\n  readonly encore?: Fichier")
ch(M, "[natifs.enPlus, natifs.aussi]", "[natifs.enPlus, natifs.aussi, natifs.encore]")
ch('src/persos/deuxieme/index.ts', "aussi: () => import('./saut-guide.glb?inline'), ", "aussi: () => import('./saut-guide.glb?inline'), encore: () => import('./saut-course-guide.glb?inline'), ")
console.log('BRANCHE')
