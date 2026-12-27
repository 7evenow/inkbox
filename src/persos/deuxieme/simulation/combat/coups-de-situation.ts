import { type Attaque, type Coup, coup, COUPS_ENCHAINES, ECRASE, recule } from './coups'
import { TOUS_LES_CONTRES } from './coups-de-contre'
import { TOUS_LES_ELANCES } from './coups-elances'
import { TOUS_EN_L_AIR } from './coups-en-l-air'

/** Il est loin : une explosion la jette sur lui. À genoux au ras du sol, le poing au ventre. Ou elle lui grimpe dessus : un pied dans le ventre, l'autre dans la figure. */
export const DE_LOIN: Readonly<Record<Attaque, Coup>> = {
  poings: { ...coup('A genoux', 'main', [0.62, 0.5], [1.32, 1.02], [0.1, 0.9], recule('ventre', 1.6)), suite: 0.68, souffles: [{ a: 0.14, genre: 'jet' }] },
  pieds: {
    ...coup('Escalier', 'pied', [0.72, 0.58], [1.34, 1.3], [0.1, 0.9], recule('dessus', 1.4)),
    ...{ suite: 0.8, avant: [{ a: 0.36, autre: true, hauteur: 1.02, fait: { reaction: 'ventre', pousse: 0.4 } }], souffles: [{ a: 0.14, genre: 'jet' }] },
  },
}

/** Il est dans son dos. Le coude dans les côtes, puis le revers du poing en plein nez. Ou les deux mains au sol, et les deux semelles dans le ventre. */
export const DANS_SON_DOS: Readonly<Record<Attaque, Coup>> = {
  poings: {
    ...coup('Coude arriere', 'main', [0.58, 0.48], [1.05, 1.46], [0.09, 0.8], recule('visage', 1.6)),
    ...{ suite: 0.8, derriere: true, avant: [{ a: 0.27, membre: 'coude', distance: 0.84, hauteur: 1.05, fait: { reaction: 'ventre', pousse: 1.4 } }] },
  },
  pieds: { ...coup('Ruade double', 'pied', [0.66, 0.4], [1.02, 1.12], [0.1, 0.9], recule('fort', 3.4)), suite: 0.82, derriere: true, deux: true },
}

/** Un mur derrière lui. Elle l'y emporte à coups d'épaule, et son poing l'y encastre. Ou elle l'y envoie du pied, il en revient, et elle le cueille au vol. */
export const CONTRE_UN_MUR: Readonly<Record<Attaque, Coup>> = {
  poings: {
    ...coup('Belier', 'main', [0.88, 0.62], [1.3, 1.36], [0.13, 1], { genre: 'projette', plie: false, pousse: 15, monte: 1.6 }),
    ...{ suite: 0.82, auMur: 'le suit', avant: [{ a: 0.27, autre: true, membre: 'coude', distance: 1.02, hauteur: 1.15, fait: { reaction: 'fort', pousse: 14 } }] },
    souffles: [{ a: 0.13, genre: 'jet' }, { a: 0.62, genre: 'encastre' }],
  },
  pieds: {
    ...coup('Reprise de volee', 'pied', [1, 0.65], [1.25, 1.4], [0.13, 1], { genre: 'projette', plie: false, pousse: 15, monte: 3, vol: 'vrille' }),
    ...{ suite: 0.86, auMur: 'l’attend', avant: [{ a: 0.23, autre: true, distance: 1.2, hauteur: 1.05, fait: { reaction: 'fort', pousse: 14 } }], souffles: [{ a: 0.47, genre: 'jet' }] },
  },
}

/** Ils sont plusieurs. Une explosion la jette de l'un à l'autre, et le dernier prend les deux poings. Ou son talon défonce le sol, et tout ce qui est autour vole. */
const AU_SUIVANT = { suite: 0.62, souffles: [{ a: 0.13, genre: 'jet' }] } as const
const COUDE_VOLANT: Coup = { ...coup('Coude volant', 'coude', [0.5, 0.46], [1.14, 1.45], [0.1, 0.9], { genre: 'projette', plie: true, pousse: 6.5, monte: 4.6, vol: 'culbute' }), ...AU_SUIVANT, puis: ECRASE }
export const ENTOUREE: Readonly<Record<Attaque, Coup>> = {
  poings: { ...coup('Ricochet', 'main', [0.5, 0.46], [1.24, 1.45], [0.1, 0.9], { genre: 'projette', plie: false, pousse: 8, monte: 4, vol: 'vrille' }), ...AU_SUIVANT, puis: COUDE_VOLANT },
  pieds: { ...coup('Seisme', 'pied', [0.8, 0.48], [1.1, 0.2], [0.13, 1], { genre: 'projette', plie: true, pousse: 6, monte: 7, vol: 'culbute' }), suite: 0.78, rayon: 3.8, souffles: [{ a: 0.48, genre: 'talon' }] },
}

/** Tous ses coups, une fois chacun. */
export const TOUS_LES_COUPS: readonly Coup[] = [...COUPS_ENCHAINES, ...[DE_LOIN, DANS_SON_DOS, CONTRE_UN_MUR, ENTOUREE].flatMap(({ poings, pieds }) => [poings, pieds]), COUDE_VOLANT, ...TOUS_EN_L_AIR, ...TOUS_LES_ELANCES, ...TOUS_LES_CONTRES]
