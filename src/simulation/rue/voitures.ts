import { angleCourt, borner, hasard } from '../../commun/maths'
import type { Croisement } from '../../ville/elements'
import { boite } from '../../ville/formes'
import type { Corps } from '../corps'
import { preparer, type Solide } from '../terrain'
import type { Axe, Feux } from './feux'
import { choisirUnModele, GABARIT, type Modele, MODELES, NOMS } from './modeles'

/** L'habitacle est plus étroit que la caisse. En mètres. */
const PLUS_ETROIT = 0.34
/** Vitesse en ligne droite et dans un virage, ce qu'elle gagne et ce qu'elle perd au plus par seconde. */
const [CROISIERE, VIRAGE, REPRISE, FREIN] = [9, 5, 3.4, 9]
/** L'écart qu'elle garde avec ce qui est devant elle. */
const ECART = 1.6
/** De chaque côté de sa route, elle évite ce qui est à moins de cette distance. */
const COTE = 1.55
/** Elle regarde jusque-là devant elle. */
const REGARD = 16
/** Entre deux points d'un trajet. */
const PAS = 0.5
/** Elle demande à passer le croisement à cette distance de sa ligne : assez tôt pour ne pas ralentir. */
const DEMANDE = 10
/** Deux trajets se coupent si deux voitures s'y frôleraient de plus près que ça. */
const CROISE = 2.7
/** Arrêtée par lui aussi longtemps, elle klaxonne. */
const PATIENCE = 1.3
/** Il retombe dessus : elle s'enfonce, et rebondit. */
const [RAIDEUR, AMORTI] = [170, 9]

interface Point {
  x: number
  z: number
  cap: number
}

/** Une route d'un bout à l'autre, et où elle s'arrête au feu. */
interface Trajet {
  points: Point[]
  axe: Axe
  arret: number
  /** Le virage : entre ces deux distances, elle ralentit. */
  virage: readonly [de: number, a: number] | null
  /** Par quel bout elle arrive, et par lequel elle s'en va. */
  entree: string
  sortie: string
  /** Passé cette distance, elle a libéré le croisement. */
  libre: number
  /** Les trajets qui coupent le sien dans le croisement. */
  coupe: Set<Trajet>
}

export interface Voiture {
  x: number
  z: number
  cap: number
  avant: Point
  vitesse: number
  trajet: Trajet
  /** Le chemin parcouru, en mètres. */
  place: number
  /** Elle attend dans le noir avant d'entrer, en secondes. */
  attente: number
  /** Le croisement est à elle, jusqu'à ce qu'elle en sorte. */
  engagee: boolean
  /** Depuis combien de temps elle attend son tour devant, en secondes. */
  patiente: number
  modele: Modele
  /** De quoi choisir sa peinture, de 0 à 1. */
  couleur: number
  freine: boolean
  /** De combien elle est enfoncée sur ses roues. */
  enfonce: number
  rebond: number
  bloquee: number
  solides: [Solide, Solide]
}

/** Quelqu'un sur sa route. `ecart` : elle passe plus près que d'habitude de celui qui la laisse passer. */
export interface Gene {
  x: number
  z: number
  ecart?: number
}

type Mobile = { -readonly [N in keyof Solide]: Solide[N] }

/** Celles qui passent au croisement. Elles roulent à droite, s'arrêtent au feu, et ne percutent jamais personne. */
export class Voitures {
  readonly toutes: Voiture[]
  private readonly trajets: Trajet[]
  private readonly tirage = hasard(97)

  constructor(lieu: Croisement) {
    this.trajets = tracer(lieu)
    this.toutes = Array.from({ length: lieu.voitures }, (_, n) => {
      const trajet = this.trajets[n % this.trajets.length]!
      const depart = trajet.points[0]!
      const modele = NOMS[n % NOMS.length]!
      return { ...depart, avant: { ...depart }, vitesse: 0, trajet, place: 0, attente: n * 2.6, engagee: false, patiente: 0, modele, couleur: 0, freine: false, enfonce: 0, rebond: 0, bloquee: 0, solides: mouler(modele) }
    })
  }

  /** Celles qu'on peut toucher. */
  get solides(): Solide[] {
    return this.toutes.flatMap(({ attente, solides }) => (attente > 0 ? [] : solides))
  }

  /** `gens` : ceux qu'il ne faut pas renverser. Renvoie celles qui klaxonnent. */
  avancer(corps: Corps, gens: readonly Gene[], feux: Feux, dt: number): Voiture[] {
    const klaxons: Voiture[] = []
    for (const voiture of this.toutes) {
      voiture.avant = { x: voiture.x, z: voiture.z, cap: voiture.cap }
      if (voiture.attente > 0) {
        this.entrer(voiture, dt)
        continue
      }
      const devantLui = this.place(voiture, corps.y < MODELES[voiture.modele].capot - 0.1 ? [corps] : [])
      const autres = this.toutes.filter((autre) => autre !== voiture && autre.attente <= 0 && surSaVoie(voiture, autre)).flatMap(long)
      const libre = Math.min(this.auCroisement(voiture, feux, dt), devantLui, this.place(voiture, gens), this.place(voiture, autres))
      const { virage } = voiture.trajet
      const tourne = virage !== null && voiture.place > virage[0] - 3 && voiture.place < virage[1]
      const voulue = Math.min(tourne ? VIRAGE : CROISIERE, Math.sqrt(Math.max(0, 2 * FREIN * 0.55 * (libre - ECART))))
      voiture.freine = voulue < voiture.vitesse - 0.3 || voiture.vitesse < 0.1
      voiture.vitesse += borner(voulue - voiture.vitesse, -FREIN * 1.6 * dt, REPRISE * dt)
      const surElle = this.porte(voiture, corps)
      this.suivre(voiture, dt)
      if (surElle) emporter(corps, voiture)
      this.osciller(voiture, dt)

      const gene = voiture.vitesse < 0.3 && devantLui < ECART + 1.5
      voiture.bloquee = gene ? voiture.bloquee + dt : 0
      if (voiture.bloquee > PATIENCE) {
        voiture.bloquee = -2.2
        klaxons.push(voiture)
      }
    }
    return klaxons
  }

  /** Il vient de tomber dessus, à cette vitesse. */
  enfoncer(corps: Corps, choc: number): Voiture | null {
    const voiture = this.toutes.find((une) => une.attente <= 0 && this.porte(une, corps))
    if (voiture) voiture.rebond -= Math.min(2.2, choc * 0.14)
    return voiture ?? null
  }

  private porte({ solides }: Voiture, { x, y, z, auSol }: Corps): boolean {
    return auSol && y > 0.5 && solides.some((solide) => Math.abs(y - solide.haut) < 0.08 && dedans(solide, x, z, 0.25))
  }

  private osciller(voiture: Voiture, dt: number): void {
    voiture.rebond += (-RAIDEUR * voiture.enfonce - AMORTI * voiture.rebond) * dt
    voiture.enfonce += voiture.rebond * dt
  }

  /** Dans le noir, elle attend que la voie soit libre, puis part par un trajet au hasard. */
  private entrer(voiture: Voiture, dt: number): void {
    voiture.attente -= dt
    if (voiture.attente > 0) return
    const trajet = this.trajets[Math.floor(this.tirage() * this.trajets.length)]!
    const occupe = this.toutes.some((autre) => autre !== voiture && autre.attente <= 0 && autre.trajet.entree === trajet.entree && autre.place < 13)
    if (occupe) {
      voiture.attente = 0.8
      return
    }
    const modele = choisirUnModele(this.tirage())
    Object.assign(voiture, trajet.points[0]!, { trajet, place: 0, engagee: false, patiente: 0, vitesse: CROISIERE * 0.8, bloquee: 0, couleur: this.tirage(), modele, solides: mouler(modele) })
    voiture.avant = { ...trajet.points[0]! }
    this.poser(voiture)
  }

  private suivre(voiture: Voiture, dt: number): void {
    const { trajet: { points } } = voiture
    voiture.place += voiture.vitesse * dt
    const rang = voiture.place / PAS
    const [un, deux] = [points[Math.floor(rang)], points[Math.floor(rang) + 1]]
    if (!un || !deux) {
      voiture.attente = 1.5 + this.tirage() * 4
      return
    }
    const part = rang - Math.floor(rang)
    voiture.x = un.x + (deux.x - un.x) * part
    voiture.z = un.z + (deux.z - un.z) * part
    voiture.cap = un.cap + angleCourt(deux.cap - un.cap) * part
    this.poser(voiture)
  }

  private poser({ x, z, cap, solides, modele }: Voiture): void {
    const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
    solides.forEach((solide: Mobile, n) => {
      const recul = n * MODELES[modele].recul
      Object.assign(solide, { x: x - sin * recul, z: z - cos * recul, sin, cos })
    })
  }

  /**
   * Personne n'entre dans le croisement sans être sûr d'en sortir : au vert, et si aucune voiture qui s'y trouve ne coupe sa route.
   * Une fois dedans, elle ne s'arrête plus pour une autre. Deux voitures ne peuvent donc jamais s'y attendre l'une l'autre.
   */
  private auCroisement(voiture: Voiture, feux: Feux, dt: number): number {
    const { place, trajet: { arret, axe, libre, coupe } } = voiture
    if (voiture.engagee) {
      if (place > libre) voiture.engagee = false
      return Infinity
    }
    const reste = arret - place
    if (place > libre) return Infinity
    if (reste < DEMANDE) {
      voiture.patiente += dt
      const gene = this.toutes.some((autre) => {
        if (autre.attente > 0 || !coupe.has(autre.trajet)) return false
        // Celle qui attend depuis plus longtemps passe la première.
        return autre.engagee || (autre.patiente > voiture.patiente && autre.place <= autre.trajet.arret && feux.couleur(autre.trajet.axe) === 'vert')
      })
      if (feux.couleur(axe) === 'vert' && !gene) {
        voiture.engagee = true
        voiture.patiente = 0
        return Infinity
      }
    }
    return Math.max(0, reste) + ECART
  }

  /** La place libre sur sa route, avant le premier d'entre eux. */
  private place({ x, z, place, trajet: { points } }: Voiture, eux: readonly Gene[]): number {
    const presents = eux.filter((lui) => Math.hypot(lui.x - x, lui.z - z) < REGARD + 3)
    if (presents.length === 0) return Infinity
    const debut = Math.floor((place + GABARIT.long / 2) / PAS)
    for (let i = debut; i < Math.min(points.length, debut + REGARD / PAS); i++) {
      const { x: px, z: pz } = points[i]!
      if (presents.some((lui) => Math.hypot(lui.x - px, lui.z - pz) < (lui.ecart ?? COTE))) return Math.max(0, (i - debut) * PAS)
    }
    return Infinity
  }

  /** Une voiture lui barre-t-elle le passage, là ? */
  occupe(x: number, z: number): boolean {
    return this.toutes.some(({ attente, solides: [caisse] }) => attente <= 0 && dedans(caisse, x, z, 0.35))
  }
}

/** Ce qu'on touche d'elle : sa caisse, et son habitacle posé dessus. */
function mouler(modele: Modele): [Solide, Solide] {
  const { long, large, capot, toit, cabine } = MODELES[modele]
  const solide = (bas: number, taille: [number, number, number]) => preparer(boite([0, bas, 0], taille, 'metal', { fin: true }))
  return [solide(0, [large, capot, long]), solide(capot, [large - PLUS_ETROIT, toit - capot, cabine])]
}

/** L'autre est-elle sur la même voie qu'elle ? Au croisement, celles qui se coupent passent chacune leur tour : elles s'ignorent. */
function surSaVoie({ trajet }: Voiture, { trajet: autre, place }: Voiture): boolean {
  return autre.entree === trajet.entree || (autre.sortie === trajet.sortie && place > autre.arret)
}

/** Le long d'une voiture, les trois points que les autres évitent. */
const long = ({ x, z, cap }: Voiture): { x: number; z: number }[] => [-1.6, 0, 1.6].map((d) => ({ x: x + Math.sin(cap) * d, z: z + Math.cos(cap) * d }))

const dedans = ({ x, z, cos, sin, demiL, demiP }: Solide, px: number, pz: number, marge: number): boolean => {
  const [dx, dz] = [px - x, pz - z]
  return Math.abs(dx * cos - dz * sin) < demiL + marge && Math.abs(dx * sin + dz * cos) < demiP + marge
}

/** Debout sur elle, il avance et tourne avec elle. */
function emporter(corps: Corps, { x, z, cap, avant }: Voiture): void {
  const tour = angleCourt(cap - avant.cap)
  const [dx, dz] = [corps.x - avant.x, corps.z - avant.z]
  const [s, c] = [Math.sin(tour), Math.cos(tour)]
  corps.x = x + dx * c + dz * s
  corps.z = z - dx * s + dz * c
  corps.cap += tour
}

/** Les trajets entre les trois porches : tout droit, ou en tournant. On entre et on sort par le nord, le sud ou l'ouest. */
function tracer({ x, z, chaussee, loin }: Croisement): Trajet[] {
  const voie = chaussee / 2
  const BOUTS = {
    // D'où elle vient : sa voie, et vers où elle roule.
    nord: { entre: [voie, loin], sort: [-voie, loin], vers: [0, -1] },
    sud: { entre: [-voie, -loin], sort: [voie, -loin], vers: [0, 1] },
    ouest: { entre: [-loin, voie], sort: [-loin, -voie], vers: [1, 0] },
  } as const
  const PAIRES = [['nord', 'sud'], ['sud', 'nord'], ['nord', 'ouest'], ['ouest', 'nord'], ['ouest', 'sud'], ['sud', 'ouest']] as const
  const rayon = chaussee + 1.6
  const trajets = PAIRES.map(([de, a]): Trajet => {
    const { entre, vers } = BOUTS[de]
    const { sort, vers: oppose } = BOUTS[a]
    const droit = entre[0] === sort[0] || entre[1] === sort[1]
    const [u1, v1] = [entre[0] + vers[0] * (loin - rayon), entre[1] + vers[1] * (loin - rayon)]
    const [u2, v2] = [sort[0] + oppose[0] * (loin - rayon), sort[1] + oppose[1] * (loin - rayon)]
    // Le coin du virage : là où les deux voies se croisent.
    const [cu, cv] = vers[0] === 0 ? [entre[0], sort[1]] : [sort[0], entre[1]]
    const brut: [number, number][] = []
    const ligne = (p: readonly [number, number], q: readonly [number, number]) => {
      const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.1))
      for (let i = 0; i < n; i++) brut.push([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n])
    }
    if (droit) ligne(entre, sort)
    else {
      ligne(entre, [u1, v1])
      for (let i = 0; i < 160; i++) {
        const t = i / 160
        brut.push([(1 - t) ** 2 * u1 + 2 * t * (1 - t) * cu + t * t * u2, (1 - t) ** 2 * v1 + 2 * t * (1 - t) * cv + t * t * v2])
      }
      ligne([u2, v2], sort)
    }
    const points = espacer(brut).map(([u, v], i, tous) => {
      const [p, q] = [tous[Math.max(0, i - 1)]!, tous[Math.min(tous.length - 1, i + 1)]!]
      return { x: x + u, z: z + v, cap: Math.atan2(q[0] - p[0], q[1] - p[1]) }
    })
    const avantLeVirage = loin - rayon
    const arret = loin - 9.8 - GABARIT.long / 2
    const dernier = points.reduce((rang, point, i) => (Math.abs(point.x - x) < 9.8 && Math.abs(point.z - z) < 9.8 ? i : rang), 0)
    return { points, axe: vers[0] === 0 ? 'z' : 'x', arret, libre: dernier * PAS + GABARIT.long / 2, coupe: new Set(), virage: droit ? null : [avantLeVirage, avantLeVirage + 11], entree: de, sortie: a }
  })
  const dedans = ({ points, arret, libre }: Trajet) => points.slice(Math.floor(arret / PAS), Math.ceil(libre / PAS))
  for (const un of trajets) {
    for (const autre of trajets) {
      if (un.entree !== autre.entree && dedans(un).some((p) => dedans(autre).some((q) => Math.hypot(p.x - q.x, p.z - q.z) < CROISE))) un.coupe.add(autre)
    }
  }
  return trajets
}

/** Les mêmes points, tous à la même distance l'un de l'autre. */
function espacer(points: readonly [number, number][]): [number, number][] {
  const sortie: [number, number][] = [points[0]!]
  let reste = PAS
  for (let i = 1; i < points.length; i++) {
    reste -= Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1])
    if (reste > 0) continue
    sortie.push(points[i]!)
    reste += PAS
  }
  return sortie
}
