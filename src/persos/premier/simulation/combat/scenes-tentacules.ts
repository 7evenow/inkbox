import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Partition } from './partition'
import { balancer } from './trajectoires'

/** Les scènes aux tentacules. Les moments où ses gestes touchent sont ceux de animations_finishers.py. */

/** Le fléau : elles le saisissent, l'arrachent du sol et l'abattent à sa gauche, puis à sa droite, par-dessus sa tête. Il saute, l'emporte tout en haut, et l'écrase devant lui de tout son poids. */
const MOI = -1.9
/** Il est balancé dans un plan debout, un peu devant le perso : il ne lui passe jamais au travers. */
const BALANCE = { autour: [MOI + 0.85, 0, 1.3], vers: 90, rayon: [2.5, 2.5] } as const
const A_GAUCHE = balancer({ ...BALANCE, de: 0.2, a: 0.36, angle: [100, -27], tombe: true })
const REMONTE = balancer({ ...BALANCE, de: 0.41, a: 0.59, angle: [-27, 84], tombe: false })
const A_DROITE = balancer({ ...BALANCE, de: 0.6, a: 0.73, angle: [86, 207], tombe: true })
const ECLABOUSSE: Effet = { genre: 'projette', plie: true, pousse: 7, monte: 4.6, vol: 'culbute' }
const FLEAU: Partition = {
  nom: 'Fléau',
  elan: { geste: [0, 'Final fleau', 0, 0.083], duree: 0.22 },
  moi: {
    gestes: [[0, 'Final fleau', 0.083, 1]],
    sol: [[0, [MOI, 0]], [0.86, [MOI, 0]], [1.17, [MOI + 0.65, 0]], [1.55, [MOI + 0.9, 0]]],
    haut: [[0, [0]], [0.84, [0]], [1.02, [1.9], 'vif'], [1.06, [1.9]], [1.17, [0], 'lourd']],
    cap: [[0, [0]], [0.2, [-10]], [0.36, [22], 'lourd'], [0.41, [22]], [0.73, [-22], 'doux'], [0.8, [-22]], [1.02, [0]]],
  },
  lui: {
    gestes: [
      [0, 'Air cambre', 0, 0.3],
      [0.41, 'Air plie', 0, 0.4],
      [0.79, 'Air cambre', 0, 0.3],
      [1.04, 'Air plie', 0, 0.2],
      [1.17, 'Ecrase', 0, 0.02],
    ],
    sol: [[0, [0, 0]], ...A_GAUCHE.sol, ...REMONTE.sol, ...A_DROITE.sol, [0.79, [MOI + 0.85, -2.23]], [1.02, [MOI - 0.1, -0.3], 'vif'], [1.06, [MOI, 0]], [1.17, [0.75, 0], 'lourd']],
    haut: [[0, [0]], ...A_GAUCHE.haut, ...REMONTE.haut, ...A_DROITE.haut, [0.79, [-0.8]], [1.02, [4.1], 'vif'], [1.06, [4.1]], [1.169, [-0.8], 'lourd'], [1.17, [0]]],
    cap: [[0, [180]], ...A_GAUCHE.cap, [0.79, [90]], [1.02, [180]]],
    bascule: [[0, [0, 0]], [0.1, [-60, 0]], ...A_GAUCHE.bascule, ...REMONTE.bascule, ...A_DROITE.bascule, [0.79, [-117, 0]], [1.02, [-10, 0], 'vif'], [1.06, [0, 0]], [1.169, [-92, 0], 'lourd'], [1.17, [0, 0]]],
  },
  contacts: [
    { quand: 0, coup: 'Final fleau', arret: 0.05 },
    { quand: 0.36, coup: 'Final fleau', rang: 1, arret: 0.08, fort: true, fracas: 18, souffle: { rayon: 2, effet: ECLABOUSSE, autourDeLui: true } },
    { quand: 0.73, coup: 'Final fleau', rang: 2, arret: 0.09, fort: true, fracas: 18, souffle: { rayon: 2, effet: ECLABOUSSE, autourDeLui: true } },
    { quand: 1.17, coup: 'Final fleau', rang: 3, arret: 0.17, fort: true, fracas: 28, souffle: { rayon: 4.2, effet: ECLABOUSSE, autourDeLui: true } },
  ],
  ralentis: [[0.98, { lent: 0.2, tient: 0.18, revient: 0.08 }]],
  fin: { effet: { genre: 'projette', plie: false, pousse: 0, monte: -4 } },
  libre: 1.36,
  duree: 1.55,
}

/** L'écartèlement : une à la poitrine, l'autre aux jambes. Elles le ramènent d'un coup sur son genou, le montent au-dessus de sa tête, et tirent. Il saute, le déchire en deux, et abat chaque moitié de son côté. */
const ICI = -1.9
const AU_DESSUS = ICI + 0.12
const CEDE = 0.56
/** Les deux moitiés tombent chacune de son côté, sur le même arc. */
const ARC = { de: 0.6, a: 0.74, autour: [AU_DESSUS, 0, 1.25], rayon: [2.35, 2.55], angle: [72, -23], tombe: true } as const
const [SON_BUSTE, SES_JAMBES] = [balancer({ ...ARC, vers: 90 }), balancer({ ...ARC, vers: -90 })]
const ECARTELE: Partition = {
  nom: 'Écartèlement',
  elan: { geste: [0, 'Final dechire', 0, 0.108], duree: 0.22 },
  moi: {
    gestes: [[0, 'Final dechire', 0.108, 1]],
    sol: [[0, [ICI, 0]], [0.74, [ICI, 0]], [1.16, [ICI + 0.3, 0]]],
    haut: [[0, [0]], [0.47, [0]], [CEDE, [0.75], 'vif'], [0.61, [0.78]], [0.74, [0], 'lourd']],
  },
  lui: {
    gestes: [[0, 'Air cambre', 0, 0.25], [0.16, 'Encaisse ventre', 0.1, 0.3], [0.28, 'Ecartele', 0, 1], [0.74, 'Ecartele', 1, 1]],
    sol: [[0, [0, 0]], [0.16, [ICI + 0.72, 0], 'lourd'], [0.22, [ICI + 0.74, 0]], [0.36, [AU_DESSUS, 0], 'vif'], [CEDE, [AU_DESSUS, 0]], ...SON_BUSTE.sol],
    haut: [[0, [0]], [0.16, [0.3], 'vif'], [0.22, [0.42]], [0.36, [1.75], 'vif'], [0.46, [1.72]], [CEDE, [2.55], 'vif'], ...SON_BUSTE.haut],
    cap: [[0, [180]], [0.2, [180]], [0.35, [90], 'doux']],
    bascule: [[0, [0, 0]], [0.08, [-24, 0]], [0.16, [26, 0]], [0.22, [34, 0]], [0.36, [90, 0]], [CEDE, [90, 0]], [0.6, [78, 0]], [0.74, [113, 0], 'lourd']],
    etire: [[0.36, [1]], [0.47, [1.15], 'vif'], [CEDE, [1.36], 'lourd'], [CEDE + 0.001, [1]]],
  },
  dechire: {
    quand: CEDE,
    jambes: {
      sol: [[CEDE, [AU_DESSUS, 0]], ...SES_JAMBES.sol],
      haut: [[CEDE, [2.55]], ...SES_JAMBES.haut],
      cap: [[0, [90]]],
      bascule: [[CEDE, [90, 0]], [0.6, [102, 0]], [0.74, [67, 0], 'lourd']],
    },
  },
  contacts: [
    { quand: 0, coup: 'Final dechire', arret: 0.04 },
    { quand: 0.16, coup: 'Genou', arret: 0.08, fort: true },
    { quand: CEDE, coup: 'Final dechire', rang: 2, arret: 0.09, fort: true },
    { quand: 0.74, coup: 'Final dechire', rang: 3, arret: 0.17, fort: true, fracas: 28, souffle: { rayon: 4.6, effet: ECLABOUSSE } },
  ],
  ralentis: [[0.41, { lent: 0.2, tient: 0.2, revient: 0.06 }]],
  fin: { effet: { genre: 'eclate', pousse: 0 } },
  libre: 0.93,
  duree: 1.16,
}

/** La poigne : ses deux bras ne font plus qu'une main, plus grande que lui. Elle l'attrape comme une poupée, le lève au ciel, serre, et le broie : la déflagration emporte tous les autres. */
const LOIN_DE_LUI = -2.9
const POIGNE: Partition = {
  nom: 'Poigne',
  elan: { geste: [0, 'Final poigne', 0, 0.127], duree: 0.24 },
  moi: { gestes: [[0, 'Final poigne', 0.127, 1]], sol: [[0, [LOIN_DE_LUI, 0]], [0.96, [LOIN_DE_LUI + 0.3, 0]]] },
  lui: {
    gestes: [[0, 'Serre', 0, 0.5], [0.3, 'Serre', 0.5, 1]],
    sol: [[0, [0, 0]], [0.06, [0.05, 0]], [0.28, [LOIN_DE_LUI + 1.75, 0], 'doux']],
    haut: [[0, [0]], [0.06, [0.05]], [0.28, [2.3], 'vif'], [0.46, [2.45]]],
    bascule: [[0, [0, 0]], [0.08, [-10, 0]], [0.28, [34, 8], 'vif'], [0.46, [28, 0]]],
  },
  contacts: [
    { quand: 0, coup: 'Final poigne', arret: 0.06, fort: true },
    { quand: 0.33, coup: 'Final poigne', rang: 1, arret: 0 },
    { quand: 0.46, coup: 'Final poigne', rang: 2, arret: 0.18, fort: true, broie: true, souffle: { rayon: 4.8, effet: ECLABOUSSE, autourDeLui: true } },
  ],
  ralentis: [[0.3, { lent: 0.24, tient: 0.24, revient: 0.05 }]],
  fin: { effet: { genre: 'eclate', pousse: 0 } },
  libre: 0.66,
  duree: 0.96,
}

export const AUX_TENTACULES: readonly Partition[] = [FLEAU, ECARTELE, POIGNE]
