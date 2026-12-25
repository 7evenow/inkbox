import { type Coup, coup, type Effet, type NomDeCharge, recule } from './coups'

/** Tout autour de lui. */
const AUTOUR = Math.PI
/** Un autre à cette distance de lui suffit pour qu'il finisse d'un grand tour. En mètres. */
export const GRAND_TOUR = 3.4

/** Avec sa lame, il touche tous ceux qui sont devant lui. Il fauche de droite à gauche, revient de gauche à droite, tourne en l'air avec elle. */
const TAILLE: Coup = { ...coup('Lame taille', 0.54, 0.36, 0.66, [1.55, 0], 0.06, recule(1.6, 'côté')), zone: { rayon: 2.6, angle: 1.5, cote: 0.4 } }
const REVERS_DE_LAME: Coup = { ...coup('Lame revers', 0.54, 0.34, 0.66, [1.4, 0], 0.07, recule(2.4, 'tour', true)), zone: { rayon: 2.6, angle: 1.5, cote: -0.4 } }
const VRILLE: Coup = { ...coup('Lame vrille', 0.8, 0.46, 0.7, [1.6, 0], 0.11, recule(3.4, 'fort')), zone: { rayon: 2.8, angle: 1.8, cote: 0.5 } }
/** Il la plante droit devant, ou l'arrache du sol vers le ciel. */
const ESTOC: Coup = { ...coup('Lame estoc', 0.62, 0.34, 0.68, [1.85, 0], 0.08, recule(1.8, 'ventre')), zone: { rayon: 3, angle: 0.35, cote: 0 } }
const REMONTE: Coup = { ...coup('Lame remonte', 0.58, 0.36, 0.68, [1.45, 0], 0.08, recule(1.6, 'visage')), zone: { rayon: 2.4, angle: 0.8, cote: 0 } }
/** Quatre traits croisés, vite, puis un grand à plat. */
const PETIT_TRAIT = 0.03
const HACHURE: Coup = {
  ...coup('Lame hachure', 1, 0.17, 0.78, [1.6, 0], PETIT_TRAIT, recule(0.5, 'secousse')),
  zone: { rayon: 2.6, angle: 0.9, cote: 0 },
  encore: [
    { a: 0.27, arret: PETIT_TRAIT, effet: recule(0.5, 'secousse', true) },
    { a: 0.37, arret: PETIT_TRAIT, effet: recule(0.5, 'secousse') },
    { a: 0.47, arret: PETIT_TRAIT, effet: recule(0.5, 'secousse', true) },
    { a: 0.68, arret: 0.12, effet: recule(4, 'fort') },
  ],
}
/** De loin, il arrive derrière sa pointe et traverse tout ce qui est sur sa ligne. */
export const RUEE: Coup = { ...coup('Lame ruee', 0.7, 0.4, 0.74, [1.85, 0], 0.11, recule(3.4, 'ventre')), zone: { rayon: 3.4, angle: 0.35, cote: 0 } }
/** Pour finir : il abat la lame sur lui. Entouré, il fait deux tours au ras du sol, et les envoie tous. */
export const FENDOIR: Coup = { ...coup('Lame fendoir', 0.88, 0.5, 0.8, [1.85, 0], 0.16, { genre: 'projette', plie: false, pousse: 0.8, monte: -14 }), zone: { rayon: 2.4, angle: 0.5, cote: 0 } }
export const MOISSON: Coup = { ...coup('Lame moisson', 1.16, 0.46, 0.8, [1.7, 0], 0.13, { genre: 'projette', plie: true, pousse: 9, monte: 4.4, vol: 'vrille' }), pres: 1.2, zone: { rayon: GRAND_TOUR, angle: AUTOUR, cote: 0.7 } }
/** Ou bien, immobile, puis d'un trait de l'autre côté : il l'a traversé. L'autre n'éclate qu'après un silence, et lui, il est déjà ailleurs. */
export const ECLAIR: Coup = { ...coup('Lame eclair', 1.44, 0.3, 0.44, [-2.3, 0], 0.07, { genre: 'tranche', pousse: 0 }), attend: 0.72, zone: { rayon: 2.6, angle: AUTOUR, cote: 0 } }

/**
 * Avec ses tentacules, il frappe d'où il est, et jamais deux fois du même bras. Le fouet claque à plat, à droite puis à gauche ;
 * la claque s'abat des deux bras par-dessus sa tête ; la rafale pique, pique et pique ; la pique traverse tout ce qui est sur sa ligne.
 */
const FOUETTE: Coup = { ...coup('Fouette', 0.58, 0.31, 0.6, [3.1, 0], 0.05, recule(2.2, 'côté')), pres: 1.9, zone: { rayon: 4.2, angle: 1.5, cote: 0.6 } }
const FOUETTE_REVERS: Coup = { ...coup('Fouette revers', 0.56, 0.3, 0.6, [3.1, 0], 0.05, recule(2.2, 'tour', true)), pres: 1.9, zone: { rayon: 4.2, angle: 1.5, cote: -0.6 } }
const CLAQUE: Coup = { ...coup('Claque', 0.8, 0.38, 0.66, [2.9, 0], 0.11, recule(1.4, 'dessus')), pres: 2.1, zone: { rayon: 4, angle: 0.7, cote: 0 } }
const PETITE_PIQUE = 0.03
const MITRAILLE: Coup = {
  ...coup('Mitraille', 0.98, 0.16, 0.76, [3, 0], PETITE_PIQUE, recule(0.5, 'secousse')),
  pres: 2.1,
  zone: { rayon: 4.2, angle: 0.4, cote: 0 },
  encore: [
    { a: 0.26, arret: PETITE_PIQUE, effet: recule(0.5, 'secousse', true) },
    { a: 0.36, arret: PETITE_PIQUE, effet: recule(0.5, 'secousse') },
    { a: 0.46, arret: PETITE_PIQUE, effet: recule(0.5, 'secousse', true) },
    { a: 0.6, arret: 0.12, effet: recule(4.2, 'fort') },
  ],
}
const CISEAUX: Coup = { ...coup('Ciseaux', 0.76, 0.36, 0.64, [3.1, 0], 0.1, recule(2.6, 'ventre')), pres: 1.9, zone: { rayon: 4.2, angle: 1.3, cote: 0 } }
/** De loin. */
export const PIQUE: Coup = { ...coup('Pique', 0.64, 0.3, 0.64, [7, 0], 0.08, recule(1.8, 'ventre')), pres: 2.3, zone: { rayon: 8, angle: 0.14, cote: 0 } }
/**
 * Pour finir, chacun son tour, et tous aussi vifs que les autres coups. Il plante ses bras dans le sol, et ils ressortent en pieux sous l'autre :
 * il s'envole, à lui de le suivre. Il l'arrache du sol et l'accueille d'une ruade. Ou ils le soulèvent comme des échasses, et il lui retombe dessus.
 */
export const PIEUX: Coup = { ...coup('Pieux', 0.88, 0.36, 0.6, [3.1, 0], 0.14, { genre: 'suspend', plie: false, pousse: 0.3, monte: 2.7, tourne: true }), pres: 1.7, perce: true, zone: { rayon: 4.4, angle: 0.4, cote: 0 } }
const HARPON: Coup = { ...coup('Harpon', 0.92, 0.46, 0.7, [1.12, 0], 0.15, { genre: 'projette', plie: true, pousse: 13, monte: 4.2, vol: 'culbute' }), accroche: 0.2, perce: true }
export const ECHASSES: Coup = { ...coup('Echasses', 0.96, 0.48, 0.72, [0.36, 0], 0.16, { genre: 'projette', plie: false, pousse: 0.4, monte: -14 }), attend: 0.15, perce: true }
/** Entouré : les pieux sortent tout autour de lui, et tous s'envolent. Ou ses bras tournent, et les emportent tous. */
const COURONNE: Coup = { ...coup('Couronne', 1.04, 0.4, 0.7, [2.6, 0], 0.15, { genre: 'suspend', plie: false, pousse: 0.6, monte: 2.4, tourne: true }), pres: 1.4, perce: true, zone: { rayon: 4.4, angle: AUTOUR, cote: 0 } }
export const TOUPIE: Coup = { ...coup('Toupie', 1.02, 0.4, 0.78, [3, 0], 0.12, { genre: 'projette', plie: true, pousse: 9.5, monte: 4.8, vol: 'vrille' }), pres: 1.5, zone: { rayon: 4.4, angle: AUTOUR, cote: 1 } }
/** Touche gardée : il l'attrape, le soulève et l'écrase. Voir `ecrasement.ts`. */
export const ATTRAPE: Coup = coup('Attrape', 1.16, 0.64, 0.84, [2.9, 0], 0.15, { genre: 'projette', plie: true, pousse: 0, monte: -16 })

/**
 * Touche gardée : trois coups lourds, chacun son tour. Il se ramasse, et sa lame grandit. Lâché, le coup ouvre une garde ; chargé à fond, rien ne l'arrête.
 * La guillotine : il roule en l'air, un tour entier, et l'abat jusque dans le sol, sur tous ceux qui sont devant lui.
 */
const GUILLOTINE_BASE = coup('Lame guillotine', 0.92, 0.4, 0.76, [2.05, 0], 0.16, recule(5, 'fort'))
export const GUILLOTINE: Coup = {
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
export const CROISSANT: Coup = {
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
export const GEYSER: Coup = {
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
/** Personne à attraper : il se tord sur ses jambes, ses tentacules ramenés contre lui, puis lâche la toupie. */
export const TOUPIE_LOURDE: Coup = {
  ...TOUPIE,
  effet: recule(5, 'fort'),
  casse: true,
  charge: { geste: 'Charge toupie', plein: { ...TOUPIE, arret: 0.18, perce: true, zone: { rayon: 5, angle: AUTOUR, cote: 1 } } },
}

/** Avec chaque arme, trois coups avant celui qui finit. À chaque fois une autre suite, et chaque coup part d'où finit celui d'avant. */
export const SUITES_A_LA_LAME: readonly (readonly Coup[])[] = [
  [TAILLE, REVERS_DE_LAME, VRILLE],
  [TAILLE, REMONTE, HACHURE],
  [ESTOC, REVERS_DE_LAME, VRILLE],
  [ESTOC, REMONTE, HACHURE],
]
export const FINS_A_LA_LAME: readonly Coup[] = [FENDOIR, ECLAIR]
export const SUITES_AUX_TENTACULES: readonly (readonly Coup[])[] = [
  [FOUETTE, FOUETTE_REVERS, CLAQUE],
  [FOUETTE, FOUETTE_REVERS, MITRAILLE],
  [FOUETTE, FOUETTE_REVERS, CISEAUX],
]
export const FINS_AUX_TENTACULES: readonly Coup[] = [PIEUX, HARPON, ECHASSES]
export const FINS_ENTOURE: readonly Coup[] = [TOUPIE, COURONNE]

/** En l'air : deux qui le gardent là-haut, et un qui l'écrase au sol. */
const AIR_TAILLE = coup('Lame air taille', 0.5, 0.34, 0.72, [1.5, -0.2], 0.07, { genre: 'suspend', plie: false, pousse: 1.2, monte: 0.25, tourne: false })
const PLONGEON = coup('Lame plongeon', 0.7, 0.46, 0.76, [1.25, 0.7], 0.15, { genre: 'projette', plie: false, pousse: 1.5, monte: -21 })
export const LAME_EN_LAIR: readonly (readonly Coup[])[] = [
  [AIR_TAILLE, coup('Lame air vrille', 0.62, 0.44, 0.74, [1.45, -0.1], 0.08, { genre: 'suspend', plie: false, pousse: 1.4, monte: 0.2, tourne: true }), PLONGEON],
  [
    AIR_TAILLE,
    {
      ...coup('Lame air roue', 0.84, 0.24, 0.68, [1.4, 0.1], 0.06, { genre: 'suspend', plie: true, pousse: 0.8, monte: 0.15, tourne: false }),
      encore: [{ a: 0.46, arret: 0.08, effet: { genre: 'suspend', plie: false, pousse: 1.2, monte: 0.2, tourne: true } }],
    },
    PLONGEON,
  ],
]
/** Il s'écarte pour frapper : de trop près, ses tentacules et l'autre ne font qu'une tache noire. */
export const TENTACULES_EN_LAIR: readonly (readonly Coup[])[] = [[
  { ...coup('Air fouet', 0.46, 0.36, 0.74, [2.8, 0], 0.07, { genre: 'suspend', plie: true, pousse: 0.6, monte: 0, tourne: false }), pres: 2.3 },
  { ...coup('Air ciseaux', 0.54, 0.4, 0.74, [2.8, 0], 0.08, { genre: 'suspend', plie: false, pousse: 0.6, monte: 0.25, tourne: true }), pres: 2.3 },
  { ...coup('Massue', 0.66, 0.48, 0.76, [2.3, 1], 0.16, { genre: 'projette', plie: true, pousse: 1.5, monte: -21 }), pres: 1.8 },
]]

/** Tous ceux de chaque arme, pour leur donner une image et un son. */
export const TOUS_A_LA_LAME: readonly Coup[] = [...new Set([...SUITES_A_LA_LAME.flat(), RUEE, ...FINS_A_LA_LAME, MOISSON, ...LOURDS_A_LA_LAME, ...LAME_EN_LAIR.flat()])]
/** Ce qu'il fait tant qu'il retient un coup lourd. */
export const CHARGES: readonly NomDeCharge[] = [...LOURDS_A_LA_LAME, TOUPIE_LOURDE].map(({ charge }) => charge!.geste)
export const TOUS_AUX_TENTACULES: readonly Coup[] = [...new Set([...SUITES_AUX_TENTACULES.flat(), PIQUE, ...FINS_AUX_TENTACULES, ...FINS_ENTOURE, ATTRAPE, ...TENTACULES_EN_LAIR.flat()])]
