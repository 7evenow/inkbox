import type { Effet } from '../../../../simulation/adversaires/effets'
import { type Attaque, type Coup, coup, type EnLAir } from './coups'

/** Il reste là-haut, `monte` mètres plus haut. */
const tient = (comment: 'plié' | 'cambré' | 'tourne', pousse: number, monte: number): Effet => ({ genre: 'suspend', plie: comment === 'plié', pousse, monte, tourne: comment === 'tourne' })
const place = (dessus: number, plus?: Omit<EnLAir, 'dessus'>): { enLAir: EnLAir } => ({ enLAir: { dessus, ...plus } })

/** Il est là-haut, elle est au sol : une explosion sous sa paume la fait monter derrière son poing. Ou la tête en bas, les deux pieds devant. */
export const VA_LE_CHERCHER: Readonly<Record<Attaque, Coup>> = {
  poings: { ...coup('Fusee poing', 'main', [0.6, 0.5], [0.62, 1.3], [0.09, 0.85], tient('cambré', 0.8, 0.9)), ...place(-0.62), suite: 0.66, souffles: [{ a: 0.15, genre: 'décolle' }] },
  pieds: { ...coup('Fusee pieds', 'pied', [0.62, 0.5], [0.34, 0.95], [0.1, 0.9], tient('plié', 0.5, 1.2)), ...place(-0.62), suite: 0.72, deux: true, souffles: [{ a: 0.2, genre: 'décolle' }] },
}

/** Là-haut, elle ne le lâche plus : un crochet qu'une explosion lance, ou trois coups de genou. Puis elle passe par-dessus lui et y laisse tomber son coude, ou dans son dos, et son tibia lui casse les reins. */
export const LE_TRAVAILLE: readonly Readonly<Record<Attaque, Coup>>[] = [
  {
    poings: { ...coup('Air crochet', 'main', [0.52, 0.42], [1.2, 1.42], [0.09, 0.8], tient('tourne', 2.6, 0.2)), ...place(0), suite: 0.56, souffles: [{ a: 0.24, genre: 'accélère' }] },
    pieds: { ...coup('Air genoux', 'genou', [0.74, 0.57], [0.92, 1], [0.09, 0.85], tient('plié', 2.2, 0.5)), ...place(-0.1), suite: 0.68, avant: [{ a: 0.17, autre: true }, { a: 0.35 }] },
  },
  {
    poings: { ...coup('Air massue', 'coude', [0.58, 0.5], [0.62, 1], [0.095, 0.95], tient('plié', 0.6, -0.9)), ...place(0.5, { saute: 1.1 }), suite: 0.64, souffles: [{ a: 0.12, genre: 'dessous' }] },
    pieds: { ...coup('Air faux', 'pied', [0.52, 0.48], [1.1, 1.05], [0.1, 0.9], tient('cambré', 2, 0.1)), ...place(0), suite: 0.64, contourne: true, souffles: [{ a: 0.1, genre: 'côté' }] },
  },
]

/** Et elle le renvoie au sol. La paume sur sa poitrine, à bout portant : il part comme une météorite, et le recul la renverse. Ou elle lui descend dessus à pieds joints, et le sol saute sous eux. */
export const AU_SOL: Readonly<Record<Attaque, Coup>> = {
  poings: { ...coup('Detonation', 'main', [0.86, 0.34], [0.78, 1.2], [0.14, 1], { genre: 'projette', plie: false, pousse: 3, monte: -27 }), ...place(1, { recul: [3.6, 7.5] }), suite: 0.86, souffles: [{ a: 0.34, genre: 'détone' }] },
  pieds: { ...coup('Pilon', 'pied', [0.9, 0.34], [0.12, 1], [0.12, 1], { genre: 'projette', plie: false, pousse: 0, monte: -13 }), ...place(0.95, { saute: 0.5, jusquAuSol: 0.68 }), suite: 0.9, deux: true, souffles: [{ a: 0.35, genre: 'plonge' }, { a: 0.68, genre: 'talon' }] },
}

export const TOUS_EN_L_AIR: readonly Coup[] = [VA_LE_CHERCHER, ...LE_TRAVAILLE, AU_SOL].flatMap(({ poings, pieds }) => [poings, pieds])
