import { enRadians } from '../../../commun/maths'
import { type Corps, RAYON, RAYON_PIEDS } from '../../../simulation/corps'
import type { Terrain } from '../../../simulation/terrain'

/** Jusqu'où elle regarde devant elle, et tous les combien, en mètres. Un mur plus bas que ça ne l'arrête pas, et elle est haute de tant. */
const [VOIT, TOUS_LES, ENJAMBE, HAUTE] = [7, 0.4, 0.3, 1.7]
/** Elle garde cette distance des murs, en plus de sa largeur. */
const AU_LARGE = 0.1
/** Plus bas que ça, elle passe par-dessus, à tant au-dessus. En mètres. */
const [PAR_DESSUS, AU_DESSUS] = [3.5, 0.25]
/** Un coin la gêne : elle le contourne, du plus petit angle qui suffit. Si elle ne peut pas monter non plus, elle s'écarte jusqu'à ceux-ci. */
const [CONTOURNE, S_ECARTE] = [[12, 24, 36, 48].map(enRadians), [62, 78, 95, 115].map(enRadians)]
/** Plus loin que ça d'une façade, elle s'en approche encore en montant, avec cette pente. Tout contre, elle monte droit. */
const [TOUT_CONTRE, S_APPROCHE] = [1.2, 1.6]
/** Sous un balcon, elle recule pour en faire le tour, au plus de tant, en mètres. */
const SORT = 2.6
/** Partie du sol, elle le suit quand il descend, avec cette pente, tant qu'il est à moins de ça sous elle, en mètres. */
const [REDESCEND, PAS_PLUS_BAS] = [0.35, 6]

/** Là où elle va maintenant : à plat, de longueur 1, sauf si elle monte. `y` : ce qu'elle gagne en hauteur par mètre à plat. */
export interface Pas {
  x: number
  y: number
  z: number
  /** Une façade : elle monte le long d'elle. */
  grimpe: boolean
}

/** La route qu'elle suit quand elle va trop vite pour qu'on la dirige. Elle regarde devant elle et choisit seule : par-dessus, autour, ou le long de la façade jusqu'au toit. */
export class Route {
  private limite = false
  /** Le côté par où elle contourne : elle n'en change pas pour rien. */
  private cote = 1

  /** `cap` : là où il veut aller. `pente` : ce qu'elle monte ou descend par mètre. */
  constructor(
    private readonly terrain: Terrain,
    readonly cap: number,
    public pente: number,
    public auRas: boolean,
  ) {}

  /** Le prochain pas, ou null si vraiment rien ne passe. */
  choisir(corps: Corps): Pas | null {
    const { cap, terrain } = this
    const pente = this.auRas ? this.suivreLeSol(corps) : this.pente
    const devant = this.libre(corps, cap, corps.y, pente)
    if (devant >= VOIT) return vers(cap, pente)
    const limite = this.limite
    if (!limite) {
      const haut = this.franchir(corps, cap)
      if (haut !== null) return vers(cap, haut / Math.max(devant - RAYON, TOUS_LES))
    }
    const autour = this.contourner(corps, CONTOURNE)
    if (autour !== null) return vers(autour, 0)
    if (!limite && terrain.plafond(corps.x, corps.z, RAYON, corps.y + HAUTE - 0.1) > corps.y + HAUTE + 1) return { ...(devant > TOUT_CONTRE ? vers(cap, S_APPROCHE) : { x: 0, y: 1, z: 0 }), grimpe: true }
    if (!limite) {
      for (let recul = TOUS_LES * 2; recul <= SORT; recul += TOUS_LES) {
        const [x, z] = [corps.x - Math.sin(cap) * recul, corps.z - Math.cos(cap) * recul]
        if (terrain.plafond(x, z, RAYON, corps.y + HAUTE - 0.1) > corps.y + HAUTE + 4) return { ...vers(cap + Math.PI, 0), grimpe: true }
      }
    }
    const ailleurs = this.contourner(corps, S_ECARTE)
    return ailleurs === null ? null : vers(ailleurs, 0)
  }

  /** Jusqu'où rien ne la gêne de ce côté, en mètres. */
  private libre({ x, z }: Corps, cap: number, y: number, pente = 0, jusque = VOIT): number {
    const [dx, dz] = [Math.sin(cap), Math.cos(cap)]
    for (let loin = TOUS_LES; loin <= jusque; loin += TOUS_LES) {
      const bas = y + Math.max(pente, 0) * loin
      const mur = this.terrain.mur(x + dx * loin, z + dz * loin, RAYON + AU_LARGE, bas + ENJAMBE, bas + HAUTE)
      if (!mur) continue
      this.limite = mur.solide.element.role === 'limite'
      return loin - TOUS_LES
    }
    return jusque
  }

  /** De combien monter pour passer par-dessus ce qui la gêne, en mètres. Null : c'est trop haut. */
  private franchir(corps: Corps, cap: number): number | null {
    const plafond = this.terrain.plafond(corps.x, corps.z, RAYON, corps.y + HAUTE - 0.1)
    for (let haut = 0.5; haut <= PAR_DESSUS; haut += 0.5) {
      if (corps.y + haut + HAUTE > plafond) return null
      if (this.libre(corps, cap, corps.y + haut - ENJAMBE) >= VOIT) return haut + AU_DESSUS
    }
    return null
  }

  private contourner(corps: Corps, angles: readonly number[]): number | null {
    for (const angle of angles) {
      for (const cote of [this.cote, -this.cote]) {
        if (this.libre(corps, this.cap + angle * cote, corps.y) < VOIT) continue
        this.cote = cote
        return this.cap + angle * cote
      }
    }
    return null
  }

  private suivreLeSol({ x, y, z }: Corps): number {
    const sol = this.terrain.sol(x, z, RAYON_PIEDS, y + ENJAMBE)
    const dessous = sol ? y - sol.hauteur : Infinity
    return dessous > 0.05 && dessous < PAS_PLUS_BAS ? -REDESCEND : 0
  }
}

const vers = (cap: number, pente: number): Pas => ({ x: Math.sin(cap), y: pente, z: Math.cos(cap), grimpe: false })
