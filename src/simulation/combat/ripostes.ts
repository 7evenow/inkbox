import { angleCourt } from '../../commun/maths'
import type { Jeu } from '../jeu'
import { AUTOUR, type Coup, coup, recule } from './coups'
import { GRAND_TOUR } from './coups-formes'
import { peutLeTraverser } from './enchainement'
import type { Forme } from './formes'
import type { Mannequin } from './mannequin'

/** À plus de cet angle, celui qui attaque est dans son dos, en radians. */
const DANS_LE_DOS = 1.9
/** Une petite touche, qui en annonce une autre. */
const PETIT = 0.03

/** Ce qui finit l'autre une fois son coup dévié. Les moments où elles touchent sont ceux de animations_ripostes.py. */
/** À mains nues : le coude au ventre, puis le poing jusqu'au ciel, en vrille. */
const DRAGON: Coup = {
  ...coup('Riposte dragon', 0.98, 0.2, 0.84, [1.05, 0], 0.08, recule(0.4, 'ventre')),
  encore: [{ a: 0.44, arret: 0.15, effet: { genre: 'projette', plie: false, pousse: 2.2, monte: 9.5, vol: 'culbute' } }],
}
/** Il lui roule par-dessus, et rue dans son dos : l'autre repart d'où venait le perso. */
export const VOLTIGE: Coup = { ...coup('Riposte voltige', 0.96, 0.6, 0.84, [-1.15, 0], 0.14, { genre: 'projette', plie: false, pousse: -13, monte: 3.4, vol: 'culbute' }), attend: 0.12 }
/** Deux tours en l'air, la jambe à plat : le premier les sonne tous, le second les envoie. */
const HELICES: Coup = {
  ...coup('Riposte helices', 1.02, 0.3, 0.84, [1.05, 0], 0.06, recule(0.4, 'tour')),
  zone: { rayon: 2.6, angle: AUTOUR, cote: 0.5 },
  encore: [{ a: 0.56, arret: 0.13, effet: { genre: 'projette', plie: true, pousse: 9, monte: 4.6, vol: 'vrille' } }],
}

/** À la lame : il l'embroche, le soulève au bout, et le jette par-dessus son épaule. */
const EMBROCHE: Coup = {
  ...coup('Riposte embroche', 1.12, 0.17, 0.86, [1.7, 0], 0.1, recule(0, 'ventre')),
  encore: [
    { a: 0.32, arret: 0, effet: { genre: 'suspend', plie: true, pousse: 0, monte: 1.35, tourne: false } },
    { a: 0.56, arret: 0.11, effet: { genre: 'projette', plie: true, pousse: -8.5, monte: 5, vol: 'culbute' } },
  ],
}
/** Un salto arrière, la lame avec lui : elle fait la roue et l'emporte. */
const LUNE: Coup = { ...coup('Riposte lune', 1, 0.36, 0.84, [1.45, 0], 0.15, { genre: 'projette', plie: false, pousse: 3, monte: 9.5, vol: 'culbute' }), zone: { rayon: 2.6, angle: 0.8, cote: 0 } }
/** Un seul trait tout autour de lui. Tous se figent, et ne s'ouvrent qu'après un silence. */
const IAI: Coup = { ...coup('Riposte iai', 1.3, 0.2, 0.6, [1.6, 0], 0.09, { genre: 'tranche', pousse: 0 }), pres: 1.2, zone: { rayon: GRAND_TOUR, angle: AUTOUR, cote: 0 } }

/** Aux tentacules : tressées en une seule mèche, elles le percent, le percent encore, et l'envoient au loin. */
const FOREUSE: Coup = {
  ...coup('Riposte foreuse', 1.1, 0.2, 0.84, [2.9, 0], PETIT, recule(0.3, 'secousse')),
  pres: 2,
  zone: { rayon: 5, angle: 0.3, cote: 0 },
  encore: [
    { a: 0.28, arret: PETIT, effet: recule(0.3, 'secousse', true) },
    { a: 0.36, arret: PETIT, effet: recule(0.3, 'secousse') },
    { a: 0.44, arret: PETIT, effet: recule(0.3, 'secousse', true) },
    { a: 0.6, arret: 0.16, effet: { genre: 'projette', plie: true, pousse: 17, monte: 3.2, vol: 'vrille' } },
  ],
}
/** Elles l'arrachent du sol vers le ciel, puis l'écrasent. */
const ETAU: Coup = {
  ...coup('Riposte etau', 1.12, 0.24, 0.84, [2.8, 0], 0.09, { genre: 'suspend', plie: false, pousse: 0, monte: 2.1, tourne: true }),
  pres: 1.9,
  encore: [{ a: 0.58, arret: 0.17, effet: { genre: 'projette', plie: false, pousse: 0.6, monte: -21 } }],
}
/** Un tour au ras du sol leur prend les jambes, et le tour d'après, dans l'autre sens, les cueille en l'air. */
const COROLLE: Coup = {
  ...coup('Riposte corolle', 1.22, 0.28, 0.86, [2.7, 0], 0.07, { genre: 'suspend', plie: true, pousse: 0.4, monte: 1.1, tourne: true }),
  pres: 1.5,
  zone: { rayon: 4.4, angle: AUTOUR, cote: 0 },
  encore: [{ a: 0.6, arret: 0.14, effet: { genre: 'projette', plie: true, pousse: 10.5, monte: 4.6, vol: 'vrille' } }],
}

/** Avec chacune : celle pour l'autre dans son dos, celle qui n'attend rien de spécial, et celle pour quand ils sont plusieurs. */
export const RIPOSTES: Readonly<Record<Forme, readonly [dos: Coup, seul: Coup, autour: Coup]>> = {
  normale: [VOLTIGE, DRAGON, HELICES],
  lame: [EMBROCHE, LUNE, IAI],
  tentacules: [ETAU, FOREUSE, COROLLE],
}
export const TOUTES_LES_RIPOSTES: readonly Coup[] = Object.values(RIPOSTES).flat()

/** Laquelle vient : celle que demande la situation, sinon chacune son tour. Jamais deux fois la même de suite. */
export function choisirLaRiposte(jeu: Jeu, lui: Mannequin, forme: Forme, derniere: Coup | null): Coup {
  const { corps, combat } = jeu
  const trio = RIPOSTES[forme]
  const possibles = trio.filter((riposte) => riposte !== derniere && (riposte !== VOLTIGE || peutLeTraverser(jeu, lui)))
  const deDos = Math.abs(angleCourt(Math.atan2(lui.x - corps.x, lui.z - corps.z) - corps.cap)) > DANS_LE_DOS
  const voulue = combat.autresAutour(jeu, lui, GRAND_TOUR) ? trio[2] : deDos ? trio[0] : null
  if (voulue && possibles.includes(voulue)) return voulue
  const suivante = derniere ? trio.indexOf(derniere) + 1 : 1
  return trio.map((_, n) => trio[(suivante + n) % trio.length]!).find((riposte) => possibles.includes(riposte))!
}
