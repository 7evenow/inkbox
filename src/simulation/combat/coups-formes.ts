import { type Coup, coup, recule } from './coups'

/** Tout autour de lui. */
const AUTOUR = Math.PI
/** Un autre à cette distance de lui suffit pour qu'il finisse d'un grand tour. En mètres. */
export const GRAND_TOUR = 3.4

/** Avec sa lame : il fauche de droite à gauche, puis de gauche à droite, puis tourne en l'air avec elle. Il touche tous ceux qui sont devant lui. */
export const TAILLE: Coup = { ...coup('Lame taille', 0.62, 0.4, 0.76, [1.55, 0], 0.08, recule(1.6)), zone: { rayon: 2.6, angle: 1.5, cote: 0.4 } }
const REVERS_DE_LAME: Coup = { ...coup('Lame revers', 0.58, 0.38, 0.76, [1.4, 0], 0.09, recule(2.4, true)), zone: { rayon: 2.6, angle: 1.5, cote: -0.4 } }
const VRILLE: Coup = { ...coup('Lame vrille', 0.88, 0.48, 0.76, [1.6, 0], 0.11, recule(3)), zone: { rayon: 2.8, angle: 1.8, cote: 0.5 } }
/** De loin, il arrive derrière sa pointe et traverse tout ce qui est sur sa ligne. */
export const RUEE: Coup = { ...coup('Lame ruee', 0.78, 0.42, 0.78, [1.85, 0], 0.12, recule(3.4)), zone: { rayon: 3.4, angle: 0.35, cote: 0 } }
/** Pour finir : il abat la lame sur lui. Entouré, il fait deux tours au ras du sol, et les envoie tous. */
export const FENDOIR: Coup = { ...coup('Lame fendoir', 0.98, 0.52, 0.84, [1.85, 0], 0.16, { genre: 'projette', plie: false, pousse: 0.8, monte: -14 }), zone: { rayon: 2.4, angle: 0.5, cote: 0 } }
export const MOISSON: Coup = { ...coup('Lame moisson', 1.16, 0.46, 0.8, [1.7, 0], 0.13, { genre: 'projette', plie: true, pousse: 9, monte: 4.4 }), pres: 1.2, zone: { rayon: GRAND_TOUR, angle: AUTOUR, cote: 0.7 } }

/** Avec ses tentacules, il frappe d'où il est : le fouet balaie large, la pique traverse tout ce qui est sur sa ligne, puis les deux bras se croisent. */
export const FOUETTE: Coup = { ...coup('Fouette', 0.8, 0.5, 0.78, [3.1, 0], 0.08, recule(3)), pres: 1.9, zone: { rayon: 4.2, angle: 1.5, cote: 0.6 } }
export const PIQUE: Coup = { ...coup('Pique', 0.82, 0.42, 0.8, [7, 0], 0.11, recule(1.8)), pres: 2.3, zone: { rayon: 8, angle: 0.14, cote: 0 } }
const CISEAUX: Coup = { ...coup('Ciseaux', 0.92, 0.48, 0.76, [3.1, 0], 0.12, recule(3.4)), pres: 1.9, zone: { rayon: 4.2, angle: 1.3, cote: 0 } }
/** Pour finir, entouré : ils tournent autour de lui et les emportent tous. S'il est seul, il l'attrape, le soulève et l'écrase : voir `ecrasement.ts`. */
export const TOUPIE: Coup = { ...coup('Toupie', 1.2, 0.44, 0.8, [3, 0], 0.12, { genre: 'projette', plie: true, pousse: 9.5, monte: 4.8 }), pres: 1.5, zone: { rayon: 4.4, angle: AUTOUR, cote: 1 } }
export const ATTRAPE: Coup = coup('Attrape', 1.5, 0.7, 0.88, [2.9, 0], 0.15, { genre: 'projette', plie: true, pousse: 0, monte: -16 })

/** Touche gardée : il se ramasse, la lame en arrière. Lâché, il bondit et l'abat sur tous ceux qui sont devant lui, garde ouverte. Chargé à fond, rien ne l'arrête. */
export const FENDOIR_LOURD: Coup = {
  ...FENDOIR,
  effet: recule(5),
  casse: true,
  zone: { rayon: 2.8, angle: 0.9, cote: 0 },
  charge: { a: 0.18, plein: { ...FENDOIR, arret: 0.22, perce: true, effet: { genre: 'projette', plie: true, pousse: 8, monte: 5 }, zone: { rayon: 3.8, angle: 1.7, cote: 0 } } },
}
/** Personne à attraper : il se tord sur ses jambes, ses tentacules ramenés contre lui, puis lâche la toupie. */
export const TOUPIE_LOURDE: Coup = {
  ...TOUPIE,
  effet: recule(5),
  casse: true,
  charge: { a: 0.15, plein: { ...TOUPIE, arret: 0.18, perce: true, zone: { rayon: 5, angle: AUTOUR, cote: 1 } } },
}

/** Avec chaque arme, ses trois coups avant celui qui finit. */
export const A_LA_LAME = [TAILLE, REVERS_DE_LAME, VRILLE] as const
export const AUX_TENTACULES = [FOUETTE, PIQUE, CISEAUX] as const

/** En l'air : deux qui le gardent là-haut, et un qui l'écrase au sol. */
export const LAME_EN_LAIR: readonly Coup[] = [
  coup('Lame air taille', 0.5, 0.34, 0.76, [1.5, -0.2], 0.07, { genre: 'suspend', plie: false, pousse: 1.2, monte: 0.25, tourne: false }),
  coup('Lame air vrille', 0.62, 0.44, 0.78, [1.45, -0.1], 0.08, { genre: 'suspend', plie: false, pousse: 1.4, monte: 0.2, tourne: true }),
  coup('Lame plongeon', 0.7, 0.46, 0.76, [1.25, 0.7], 0.15, { genre: 'projette', plie: false, pousse: 1.5, monte: -21 }),
]
/** Il s'écarte pour frapper : de trop près, ses tentacules et l'autre ne font qu'une tache noire. */
export const TENTACULES_EN_LAIR: readonly Coup[] = [
  { ...coup('Air fouet', 0.5, 0.36, 0.78, [2.8, 0], 0.07, { genre: 'suspend', plie: true, pousse: 0.6, monte: 0, tourne: false }), pres: 2.3 },
  { ...coup('Air ciseaux', 0.6, 0.4, 0.78, [2.8, 0], 0.08, { genre: 'suspend', plie: false, pousse: 0.6, monte: 0.25, tourne: true }), pres: 2.3 },
  { ...coup('Massue', 0.74, 0.48, 0.76, [2.3, 1], 0.16, { genre: 'projette', plie: true, pousse: 1.5, monte: -21 }), pres: 1.8 },
]

/** Tous ceux de chaque arme, pour leur donner une image et un son. */
export const TOUS_A_LA_LAME: readonly Coup[] = [...A_LA_LAME, RUEE, FENDOIR, MOISSON, ...LAME_EN_LAIR]
export const TOUS_AUX_TENTACULES: readonly Coup[] = [...AUX_TENTACULES, TOUPIE, ATTRAPE, ...TENTACULES_EN_LAIR]
