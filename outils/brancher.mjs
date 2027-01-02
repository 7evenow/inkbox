// dans la COPIE du jeu seulement : le saut court sur place joue les 4 morceaux du guide
import fs from 'node:fs'
const ch = (f, a, b) => { const t = fs.readFileSync(f, 'utf8'); if (t.includes('\r\n')) { a = a.replaceAll('\n', '\r\n'); b = b.replaceAll('\n', '\r\n') } if (!t.includes(a)) throw new Error(`introuvable dans ${f} : ${a}`); fs.writeFileSync(f, t.replace(a, () => b)) }
const A = 'src/persos/deuxieme/affichage/arbre-de-saut.ts'
ch(A, "export const GESTES_DE_SAUT", "/** Le saut court sur place fait selon le protocole de Théo : ses quatre morceaux. */\nconst [G_DEPART, G_SOMMET, G_CHUTE, G_RECEPTION] = ['Saut guide depart', 'Saut guide sommet', 'Saut guide chute', 'Saut guide reception'] as const\nexport const GESTES_DE_SAUT")
ch(A, "...D_UN_PIED.map((nom) => cote(nom, true))]", "...D_UN_PIED.map((nom) => cote(nom, true)), G_DEPART, G_SOMMET, G_CHUTE, G_RECEPTION]")
ch(A, "[EXPLOSION]: [1, 1] } as const", "[EXPLOSION]: [1, 1], [G_DEPART]: [20, 1] } as const")
ch(A, "couru ? DEPART_COURU : DEPART, miroir", "couru ? DEPART_COURU : G_DEPART, miroir")
ch(A, "etape: 'air', geste: DEPART, miroir", "etape: 'air', geste: vue.vitesse >= COURU ? DEPART : G_DEPART, miroir")
ch(A, "cote(RECEPTION_COURUE, gaucheDevant) : RECEPTION,", "cote(RECEPTION_COURUE, gaucheDevant) : saut.geste === G_DEPART ? G_RECEPTION : RECEPTION,")
ch(A, "if (saut.passe < 1) return { nom: cote(SOMMET, saut.miroir), place: saut.passe,", "const mien = saut.geste === G_DEPART\n    if (saut.passe < 1) return { nom: mien ? G_SOMMET : cote(SOMMET, saut.miroir), place: saut.passe,")
ch(A, "return this.image(cote(CHUTE, saut.miroir),", "return this.image(mien ? G_CHUTE : cote(CHUTE, saut.miroir),")
ch(A, "const nom = saut.couru ? cote(RECEPTION_COURUE, saut.miroir) : RECEPTION", "const nom = saut.couru ? cote(RECEPTION_COURUE, saut.miroir) : saut.geste === G_DEPART ? G_RECEPTION : RECEPTION")
const M = 'src/affichage/moule.ts'
ch(M, "readonly enPlus?: Fichier", "readonly enPlus?: Fichier\n  readonly aussi?: Fichier")
ch(M, "if (!natifs.enPlus) return refait\n    const aPart = await lireLesMouvements(natifs.enPlus)\n    return refait.avecNatifs(aPart, { noms: [...aPart.animations.keys()], seules: natifs.seules })",
  "let tout = refait\n    for (const fichier of [natifs.enPlus, natifs.aussi]) {\n      if (!fichier) continue\n      const aPart = await lireLesMouvements(fichier)\n      tout = tout.avecNatifs(aPart, { noms: [...aPart.animations.keys()], seules: natifs.seules })\n    }\n    return tout")
ch('src/persos/deuxieme/index.ts', "enPlus: () => import('./sauts.glb?inline'), ", "enPlus: () => import('./sauts.glb?inline'), aussi: () => import('./saut-guide.glb?inline'), ")
console.log('BRANCHE')
