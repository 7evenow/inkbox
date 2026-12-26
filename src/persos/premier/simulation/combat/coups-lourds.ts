import type { Effet } from '../../../../simulation/adversaires/effets'
import { AUTOUR, type Coup, coup, type NomDeCharge, recule } from './coups'

/**
 * Touche gardée : trois coups lourds, chacun son tour. Il se ramasse, et sa lame grandit. Lâché, le coup ouvre une garde ; chargé à fond, rien ne l'arrête.
 * La guillotine : il roule en l'air, un tour entier, et l'abat jusque dans le sol, sur tous ceux qui sont devant lui.
 */
const GUILLOTINE_BASE = coup('Lame guillotine', 0.92, 0.4, 0.76, [2.05, 0], 0.16, recule(5, 'fort'))
const GUILLOTINE: Coup = {
  ...GUILLOTINE_BASE,
  casse: true,
  zone: { rayon: 2.8, angle: 0.9, cote: 0 },
  charge: {
    geste: 'Charge guillotine',
    plein: { ...GUILLOTINE_BASE, arret: 0.22, perce: true, effet: { genre: 'projette', plie: true, pousse: 8, monte: 5, vol: 'culbute' }, zone: { rayon: 3.8, angle: 1.7, cote: 0 } },
  },
}
/** Le croissant : presque au sol, la lame contre sa hanche. Il la tire d'un trait, et l'encre continue toute seule, à plat, loin devant lui. */
const CROISSANT_BASE = coup('Lame croissant', 0.92, 0.2, 0.62, [1.9, 0], 0.1, recule(5, 'tour'))
const EN_CROISSANT = { genre: 'croissant', loin: 15, vite: 27, large: 1.7 } as const
const CROISSANT: Coup = {
  ...CROISSANT_BASE,
  casse: true,
  zone: { rayon: 2.9, angle: 1.2, cote: -0.4 },
  onde: { ...EN_CROISSANT, effet: recule(5, 'tour') },
  charge: {
    geste: 'Charge croissant',
    plein: { ...CROISSANT_BASE, arret: 0.16, perce: true, effet: { genre: 'tranche', pousse: 0 }, zone: { rayon: 3.4, angle: 1.4, cote: 0 }, onde: { ...EN_CROISSANT, large: 2.4, effet: { genre: 'tranche', pousse: 0 } } },
  },
}
/** Le geyser : la lame plantée dans le sol, il y pousse son encre, puis l'arrache vers le ciel. Des lames sortent du sol l'une après l'autre et soulèvent tout le monde. */
const HAUT_DANS_LE_CIEL: Effet = { genre: 'suspend', plie: false, pousse: 0.6, monte: 2.6, tourne: true }
const GEYSER_BASE = coup('Lame geyser', 0.9, 0.22, 0.56, [1.75, 0], 0.12, { genre: 'suspend', plie: false, pousse: 0.6, monte: 1.9, tourne: false })
const EN_GEYSER = { genre: 'geyser', loin: 8, vite: 23, large: 1 } as const
const GEYSER: Coup = {
  ...GEYSER_BASE,
  casse: true,
  zone: { rayon: 2.4, angle: 0.7, cote: 0 },
  onde: { ...EN_GEYSER, effet: GEYSER_BASE.effet },
  charge: {
    geste: 'Charge geyser',
    plein: { ...GEYSER_BASE, arret: 0.18, perce: true, effet: HAUT_DANS_LE_CIEL, zone: { rayon: 2.8, angle: 1, cote: 0 }, onde: { ...EN_GEYSER, loin: 11, large: 1.5, effet: HAUT_DANS_LE_CIEL } },
  },
}
export const LOURDS_A_LA_LAME: readonly Coup[] = [GUILLOTINE, CROISSANT, GEYSER]

/**
 * Avec ses tentacules, quatre coups lourds, chacun son tour. La paume : ses bras portent une main plus grande que lui, qui grandit encore, et il l'abat.
 * Elle écrase au sol tous ceux qui sont dessous.
 */
const PAUME_BASE = coup('Paume', 0.92, 0.28, 0.66, [3.4, 0], 0.16, recule(1.4, 'dessus'))
const SOUS_LA_MAIN = { angle: AUTOUR, cote: 0, surElle: true } as const
const PAUME: Coup = {
  ...PAUME_BASE,
  pres: 2.4,
  casse: true,
  zone: { rayon: 1.7, ...SOUS_LA_MAIN },
  charge: {
    geste: 'Charge paume',
    plein: { ...PAUME_BASE, pres: 2.4, arret: 0.22, perce: true, effet: { genre: 'projette', plie: false, pousse: 0.5, monte: -16 }, zone: { rayon: 2.7, ...SOUS_LA_MAIN } },
  },
}
/** La fronde : ses tentacules plantés devant lui, il recule et tend l'élastique. Lâché, il part les pieds les premiers, de très loin s'il le faut, et repart en arrière. */
const FRONDE_BASE = coup('Fronde', 0.84, 0.3, 0.7, [0.92, 0], 0.14, recule(5.5, 'fort'))
const DE_TRES_LOIN = 14
export const FRONDE: Coup = {
  ...FRONDE_BASE,
  loin: DE_TRES_LOIN,
  casse: true,
  zone: { rayon: 1.5, angle: 1.2, cote: 0 },
  charge: {
    geste: 'Charge fronde',
    recule: 1.7,
    plein: { ...FRONDE_BASE, arret: 0.2, perce: true, effet: { genre: 'projette', plie: true, pousse: 17, monte: 4, vol: 'culbute' }, zone: { rayon: 2.6, angle: 1.7, cote: 0 } },
  },
}
/** Celui qu'il attrape : il l'arrache du sol et l'écrase devant lui. Touche gardée, il s'en sert d'abord comme d'une masse, contre le sol, à droite puis à gauche. Voir `ecrasement.ts`. */
const ATTRAPE_BASE = coup('Attrape', 1.16, 0.64, 0.84, [2.9, 0], 0.15, { genre: 'projette', plie: true, pousse: 0, monte: -16 })
export const ATTRAPE: Coup = { ...ATTRAPE_BASE, loin: 8, charge: { geste: 'Charge battage', plein: { ...ATTRAPE_BASE, arret: 0.2 } } }
/** Le cyclone, quand ils sont plusieurs autour de lui, ou personne : tordu sur une jambe, il se dévrille, ses bras les ramassent tous, les soulèvent, et les jettent au loin. */
const CYCLONE_BASE: Coup = { ...coup('Cyclone', 1.34, 0.24, 0.8, [3, 0], 0.09, recule(2, 'tour')), pres: 1.5, zone: { rayon: 4.4, angle: AUTOUR, cote: 1.4 } }
export const CYCLONE: Coup = {
  ...CYCLONE_BASE,
  casse: true,
  encore: [{ a: 0.6, arret: 0.12, effet: recule(5.5, 'fort') }],
  charge: {
    geste: 'Charge cyclone',
    plein: {
      ...CYCLONE_BASE,
      perce: true,
      zone: { rayon: 5.4, angle: AUTOUR, cote: 1.4 },
      effet: { genre: 'suspend', plie: true, pousse: 1.6, monte: 1.5, tourne: true },
      encore: [{ a: 0.6, arret: 0.18, effet: { genre: 'projette', plie: true, pousse: 14, monte: 5.5, vol: 'vrille' } }],
    },
  },
}
export const LOURDS_AUX_TENTACULES: readonly Coup[] = [PAUME, CYCLONE, FRONDE, ATTRAPE]

/** Ce qu'il fait tant qu'il retient un coup lourd. */
export const CHARGES: readonly NomDeCharge[] = [...LOURDS_A_LA_LAME, ...LOURDS_AUX_TENTACULES].map(({ charge }) => charge!.geste)
