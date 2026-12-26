import type { Effet, Vol } from '../../../../simulation/adversaires/effets'
import { type Attaque, type Coup, coup, type Elance } from './coups'

/** Il part au loin, ou s'écrase sur place. S'il lui reste de quoi, il s'en relève. */
const jette = (plie: boolean, pousse: number, monte: number, vol?: Vol): Effet => ({ genre: 'projette', plie, pousse, monte, ...(vol && { vol }), releve: true })
/** Celui-là part de son élan, et rien ne l'arrête : ni une garde, ni lui. */
const lance = (un: Coup, elance: Elance, suite: number): Coup => ({ ...un, elance, suite, ouvre: true })

/** Elle tombe : une explosion vers le ciel la jette sur lui, couchée, le coude devant. Ou cul par-dessus tête, et son talon s'abat comme une hache. Le sol saute sous eux, et tous ceux qui sont autour avec. */
const [FOND, SAUTENT] = [34, jette(true, 5.5, 5.5, 'culbute')]
export const EN_TOMBANT: Readonly<Record<Attaque, Coup>> = {
  poings: {
    ...lance(coup('Chute coude', 'coude', [0.92, 0.34], [0.35, 1.35], [0.04, 1], jette(false, 0.4, -16)), { vitesse: FOND }, 0.84),
    ...{ enLAir: { dessus: 1.05, jusquAuSol: 0.42 }, auxAutres: SAUTENT, souffles: [{ a: 0.12, genre: 'plonge' }, { a: 0.42, genre: 'fracas' }] },
  },
  pieds: {
    ...lance(coup('Chute talon', 'pied', [0.9, 0.34], [0.75, 1.4], [0.04, 1], jette(true, 0.4, -16)), { vitesse: FOND }, 0.84),
    ...{ enLAir: { dessus: 0.75, jusquAuSol: 0.42 }, auxAutres: SAUTENT, souffles: [{ a: 0.1, genre: 'plonge' }, { a: 0.42, genre: 'talon' }] },
  },
}

/** Elle est sur un mur : ses paumes explosent contre lui. Elle part la tête la première, comme un obus. Ou les genoux devant, et ses deux poings lui retombent sur le crâne. */
export const DU_MUR: Readonly<Record<Attaque, Coup>> = {
  poings: { ...lance(coup('Mur obus', 'tete', [0.7, 0.48], [1, 1.05], [0.13, 1], jette(true, 16, 4, 'culbute')), { vitesse: 30 }, 0.84), renverse: true, souffles: [{ a: 0.14, genre: 'jet' }] },
  pieds: {
    ...lance(coup('Mur genoux', 'main', [0.76, 0.53], [0.8, 1.6], [0.13, 1], jette(true, 5, -12)), { vitesse: 30 }, 0.84),
    ...{ deux: true, avant: [{ a: 0.44, membre: 'genou', hauteur: 1.2, fait: { reaction: 'ventre', pousse: 2 } }], souffles: [{ a: 0.13, genre: 'jet' }] },
  },
}

/** Elle glisse : elle lui passe entre les jambes, ses deux paumes l'envoient en l'air, et elle ressort dans son dos. Ou les deux pieds devant, et tous ceux qui sont sur sa route y passent. */
export const EN_GLISSANT: Readonly<Record<Attaque, Coup>> = {
  poings: {
    ...lance(coup('Glisse dessous', 'main', [0.74, 0.38], [0, 0.95], [0.09, 0.9], { genre: 'suspend', plie: true, pousse: 0.3, monte: 3.2, tourne: false }), { vitesse: 19, apres: { genre: 'dessous', loin: 1.7, a: 0.72 } }, 0.8),
    ...{ deux: true, souffles: [{ a: 0.38, genre: 'soulève' }] },
  },
  pieds: { ...lance(coup('Glisse tacle', 'pied', [0.8, 0.3], [0.95, 0.35], [0.08, 0.85], jette(false, -1.5, 5.2, 'culbute')), { vitesse: 19, apres: { genre: 'file', loin: 3.4, a: 0.78 } }, 0.86), deux: true, souffles: [{ a: 0.12, genre: 'jet' }] },
}

/** Elle charge : le bras tendu à la hauteur de son cou, elle passe à côté de lui sans ralentir. Ou les deux pieds dans la poitrine, et elle glisse debout sur lui. */
export const EN_CHARGEANT: Readonly<Record<Attaque, Coup>> = {
  poings: { ...lance(coup('Charge corde a linge', 'main', [0.84, 0.36], [0.25, 1.45], [0.12, 1], jette(false, 3.5, 3.4, 'culbute')), { vitesse: 25, ecart: 0.5, apres: { genre: 'file', loin: 3.2, a: 0.72 } }, 0.86), souffles: [{ a: 0.12, genre: 'accélère' }] },
  pieds: {
    ...lance(coup('Charge surf', 'pied', [1.16, 0.28], [0.95, 1.15], [0.1, 1], jette(false, 3, -9)), { vitesse: 25, apres: { genre: 'surfe', loin: 5.6, a: 0.78 } }, 0.92),
    ...{ deux: true, auxAutres: jette(false, 7, 4, 'vrille'), souffles: [{ a: 0.11, genre: 'jet' }, { a: 0.44, genre: 'pousse' }, { a: 0.6, genre: 'pousse' }] },
  },
}

export const TOUS_LES_ELANCES: readonly Coup[] = [EN_TOMBANT, DU_MUR, EN_GLISSANT, EN_CHARGEANT].flatMap(({ poings, pieds }) => [poings, pieds])
