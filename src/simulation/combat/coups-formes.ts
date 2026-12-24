import { type Coup, coup, recule } from './coups'

/** Avec sa lame : il fauche de droite à gauche, puis de gauche à droite, et touche tous ceux qui sont devant lui. */
export const TAILLE: Coup = { ...coup('Lame taille', 0.62, 0.4, 0.76, [1.55, 0], 0.08, recule(1.6)), zone: { rayon: 2.6, angle: 1.5, cote: 0.4 } }
export const REVERS_DE_LAME: Coup = { ...coup('Lame revers', 0.58, 0.38, 0.76, [1.4, 0], 0.09, recule(2.4, true)), zone: { rayon: 2.6, angle: 1.5, cote: -0.4 } }
/** Pour finir : il abat la lame sur lui. Entouré, il les envoie tous d'un revers. */
export const FENDOIR: Coup = { ...coup('Lame fendoir', 0.98, 0.52, 0.84, [1.85, 0], 0.16, { genre: 'projette', plie: false, pousse: 0.8, monte: -14 }), zone: { rayon: 2.4, angle: 0.5, cote: 0 } }
export const MOISSON: Coup = { ...REVERS_DE_LAME, arret: 0.13, fort: true, effet: { genre: 'projette', plie: true, pousse: 9, monte: 4.4 }, zone: { rayon: 3, angle: 1.9, cote: -0.7 } }

/** Avec ses tentacules, il frappe d'où il est : le fouet balaie large, la pique traverse tout ce qui est sur sa ligne. */
export const FOUETTE: Coup = { ...coup('Fouette', 0.8, 0.5, 0.78, [3.1, 0], 0.08, recule(3)), pres: 1.9, zone: { rayon: 4.2, angle: 1.5, cote: 0.6 } }
export const PIQUE: Coup = { ...coup('Pique', 0.82, 0.42, 0.8, [7, 0], 0.11, recule(1.8)), pres: 2.3, zone: { rayon: 8, angle: 0.14, cote: 0 } }
/** Pour finir : le même fouet, qui les emporte tous. S'il est seul, il l'attrape, le soulève et l'écrase : voir `ecrasement.ts`. */
export const RAFALE: Coup = { ...FOUETTE, arret: 0.12, fort: true, effet: { genre: 'projette', plie: true, pousse: 9.5, monte: 4.8 }, zone: { rayon: 4.4, angle: 1.7, cote: 1.4 } }
export const ATTRAPE: Coup = coup('Attrape', 1.5, 0.7, 0.88, [2.9, 0], 0.15, { genre: 'projette', plie: true, pousse: 0, monte: -16 })

/** Touche gardée : il se ramasse, la lame en arrière. Lâché, il bondit et l'abat sur tous ceux qui sont devant lui, garde ouverte. Chargé à fond, rien ne l'arrête. */
export const FENDOIR_LOURD: Coup = {
  ...FENDOIR,
  effet: recule(5),
  casse: true,
  zone: { rayon: 2.8, angle: 0.9, cote: 0 },
  charge: { a: 0.18, plein: { ...FENDOIR, arret: 0.22, perce: true, effet: { genre: 'projette', plie: true, pousse: 8, monte: 5 }, zone: { rayon: 3.8, angle: 1.7, cote: 0 } } },
}
/** Personne à attraper : ses tentacules gardés en arrière claquent d'un coup, large. */
export const FOUET_LOURD: Coup = {
  ...FOUETTE,
  effet: recule(5),
  casse: true,
  charge: { a: 0.35, plein: { ...RAFALE, arret: 0.18, perce: true, zone: { rayon: 5, angle: 2, cote: 1.4 } } },
}

export const COUPS_DE_FORMES: readonly Coup[] = [TAILLE, REVERS_DE_LAME, FENDOIR, FOUETTE, PIQUE, ATTRAPE]
