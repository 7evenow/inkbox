import type { Ensemble, TerrainLibre } from '../../ville/elements'
import type { Jeu } from '../jeu'
import { preparer, type Solide, type Terrain } from '../terrain'
import { boitier } from './formes'
import { Monde, type Passant, type Rapier, type Souffle } from './monde'

/** À cette distance de la zone, on va chercher le moteur. Puis tout s'éveille, et ne se rendort qu'un peu plus loin. En mètres. */
const [CHERCHER, EVEIL, SOMMEIL] = [40, 14, 26]
/** Au-delà, ses objets ne gênent personne. En mètres. */
const VOISINAGE = 30
/** Ce qui entoure la zone, et que les objets peuvent toucher. En mètres. */
const AUTOUR = 16
/** Une brique poussée de plus que ça : le muret ne tient plus. En mètres. */
const DEPLACE = 0.12
/** Lancé, il passe au travers de ce qui est à ce temps-là devant lui, en secondes, et il lui donne cette part de sa vitesse. */
const [DEVANT, EMPORTE] = [0.06, 0.75]
/** Un objet lancé casse ce qu'il touche, s'il va au moins à cette vitesse, en m/s. */
const PROJECTILE = 3
/** Deux bruits de choc ne se suivent pas de plus près, en secondes. */
const SILENCE = 0.09

/** Quelqu'un qui bouge par là : le perso, ou un adversaire. */
interface Mobile extends Passant {
  readonly vx: number
  readonly vz: number
}

/** Le jeu tourne deux fois plus vite que cette physique. */
const UN_PAS_SUR = 2

const chercherRapier = async (): Promise<Rapier> => {
  const rapier = await import('@dimforge/rapier3d-compat')
  await rapier.init()
  return rapier
}

/**
 * Les objets qui tombent, roulent et cassent, sur leur bout de terrain. Le reste du jeu n'y touche pas : il garde sa propre physique.
 * Loin d'eux, rien ne tourne, et le moteur n'est même pas chargé.
 */
export class Physique {
  /** Pour chaque objet : son milieu, puis son quaternion. Maintenant, et au pas d'avant. */
  readonly places: Float32Array
  readonly avant: Float32Array
  /** Combien de pas il reste à montrer à chaque objet : 0, il est immobile. */
  readonly remue: Uint8Array
  /** Ce qui ne fait plus un seul bloc. */
  readonly defaits: boolean[]
  /** Change quand tout est remis en place d'un coup. */
  version = 0
  eveillee = false
  /** Où on en est entre `avant` et `places`, de 0 à 1. */
  private demi = 0
  private monde: Monde | null = null
  private rapier: Rapier | null = null
  private cherche: Promise<void> | null = null
  private derange = false
  private depuisBruit = Infinity
  private solides: Solide[] = []
  private readonly fixes: readonly Solide[]
  private readonly voitures: readonly number[]

  constructor(readonly lieu: TerrainLibre, terrain: Terrain, private readonly trouver: () => Promise<Rapier> = chercherRapier) {
    const { objets, ensembles } = lieu
    this.places = new Float32Array(objets.length * 7)
    this.avant = new Float32Array(objets.length * 7)
    this.remue = new Uint8Array(objets.length)
    this.defaits = ensembles.map(() => false)
    this.voitures = objets.flatMap(({ forme }, n) => (forme.genre === 'voiture' ? [n] : []))
    this.fixes = terrain.solides.filter((solide) => this.ecart(solide.x, solide.z) < AUTOUR + Math.hypot(solide.demiL, solide.demiP) && solide.haut > -2)
    this.ranger()
  }

  /** Ce à quoi on se cogne : ce qui tient encore debout, et la voiture. Les petits objets, on les bouscule. */
  gene({ x, z }: { x: number; z: number }): readonly Solide[] {
    return this.ecart(x, z) < VOISINAGE ? this.solides : []
  }

  /** Où montrer les objets entre deux pas. `part` : la même chose, pour le jeu. */
  part(part: number): number {
    return this.monde ? (this.demi + part) / UN_PAS_SUR : 1
  }

  /** Va chercher le moteur, une seule fois. S'il n'arrive pas, tout reste en place, et le jeu continue sans. */
  charger(): Promise<void> {
    this.cherche ??= this.trouver().then(
      (rapier) => void (this.rapier = rapier),
      (raison) => console.warn('La physique des objets n’a pas pu se charger.', raison),
    )
    return this.cherche
  }

  avancer(jeu: Jeu, dt: number): void {
    const { corps } = jeu
    const loin = this.ecart(corps.x, corps.z)
    if (loin < CHERCHER) void this.charger()
    this.eveillee = this.rapier !== null && loin < (this.eveillee ? SOMMEIL : EVEIL)
    if (!this.eveillee) {
      if (this.monde) this.revenir()
      return
    }
    this.monde ??= new Monde(this.rapier!, this.lieu, this.fixes)
    this.depuisBruit += dt
    this.demi = (this.demi + 1) % UN_PAS_SUR
    this.traverser(jeu)
    if (this.demi === 0) this.unPas(jeu)
  }

  /** Un objet est à moins de ça de ce point, en mètres : ce qui vole par là le touche. */
  touche(ou: { x: number; y: number; z: number }, pres: number): boolean {
    return this.eveillee && this.ecart(ou.x, ou.z) < VOISINAGE && this.lieu.objets.some((_, n) => this.loinDe(n, ou) < 3 && this.contient(n, ou, pres))
  }

  /** Ce point est dans la boîte de cet objet, élargie d'autant : on le ramène dans son repère. */
  private contient(n: number, ou: { x: number; y: number; z: number }, pres: number): boolean {
    const { milieu, demi } = boitier(this.lieu.objets[n]!)
    const [x, y, z, a, b, c, d] = this.places.subarray(n * 7, n * 7 + 7) as unknown as [number, number, number, number, number, number, number]
    const [ex, ey, ez] = [ou.x - x, ou.y - y, ou.z - z]
    const la = [
      ex * (1 - 2 * (b * b + c * c)) + ey * 2 * (a * b + d * c) + ez * 2 * (a * c - d * b),
      ex * 2 * (a * b - d * c) + ey * (1 - 2 * (a * a + c * c)) + ez * 2 * (b * c + d * a),
      ex * 2 * (a * c + d * b) + ey * 2 * (b * c - d * a) + ez * (1 - 2 * (a * a + b * b)),
    ]
    return la.every((l, i) => Math.abs(l - milieu[i]!) < demi[i]! + pres)
  }

  /** Quelque chose pousse tout ce qui est là. */
  souffler(jeu: Jeu, souffle: Souffle): void {
    const { monde, lieu: { objets, ensembles, attaches } } = this
    if (!this.eveillee || !monde) return
    ensembles.forEach((ensemble, n) => {
      if (ensemble.casse !== undefined && !this.defaits[n] && souffle.vitesse >= ensemble.casse && distance(ensemble, souffle) < souffle.rayon) this.defaire(jeu, n)
    })
    attaches.forEach(({ rompt }, n) => {
      if (!rompt || souffle.vitesse < rompt.force) return
      for (let i = rompt.de; i < rompt.a; i++) if (this.loinDe(i, souffle) < souffle.rayon) return monde.rompre(n)
    })
    let force = 0
    objets.forEach((_, n) => {
      if (this.loinDe(n, souffle) < souffle.rayon + 4) force = Math.max(force, monde.pousser(n, souffle))
    })
    if (force > 1.5) this.bruit(jeu, souffle, force)
  }

  /** Tout est remis en place. */
  revenir(): void {
    this.monde?.fermer()
    this.monde = null
    this.demi = 0
    if (this.derange) this.ranger()
  }

  private ranger(): void {
    this.lieu.objets.forEach(({ x, y, z, tour = [0, 0, 0, 1] }, n) => this.places.set([x, y, z, ...tour], n * 7))
    this.avant.set(this.places)
    this.remue.fill(0)
    this.defaits.fill(false)
    this.derange = false
    this.version++
    this.compter()
  }

  private unPas(jeu: Jeu): void {
    const { places, avant, remue, lieu: { objets, ensembles } } = this
    const monde = this.monde!
    monde.passer(jeu.corps, jeu.intouchable ? null : jeu.corps)
    for (const lui of jeu.adversaires.mannequins) if (this.ecart(lui.x, lui.z) < AUTOUR) monde.passer(lui, lui.debout || lui.enLAir ? { ...ici(lui), hauteur: jeu.corps.debout } : null)
    this.percuter(jeu)
    avant.set(places)
    monde.avancer()
    objets.forEach((_, n) => {
      if (monde.lire(n, places)) remue[n] = 2
      else if (remue[n]! > 0) remue[n]!--
    })
    this.derange ||= remue.some((reste) => reste > 0)
    ensembles.forEach(({ de, a, casse }, n) => {
      if (casse !== undefined || this.defaits[n]) return
      for (let i = de; i < a; i++) if (this.deplace(i) > DEPLACE) return this.defaire(jeu, n)
    })
    if (this.voitures.some((n) => remue[n]! > 0)) this.compter()
  }

  /** Une planche ou une boule lancée sur une vitre la casse, et garde son élan. */
  private percuter(jeu: Jeu): void {
    const { lieu: { objets, ensembles }, remue, places } = this
    ensembles.forEach((ensemble, n) => {
      if (ensemble.casse === undefined || this.defaits[n]) return
      for (let i = 0; i < objets.length; i++) {
        if (remue[i] === 0 || (i >= ensemble.de && i < ensemble.a)) continue
        const { x, y, z } = this.monde!.vitesse(i)
        const vite = Math.hypot(x, y, z)
        if (vite < PROJECTILE) continue
        const [px, py, pz] = [places[i * 7]! + x * DEVANT, places[i * 7 + 1]! + y * DEVANT, places[i * 7 + 2]! + z * DEVANT]
        const taille = Math.min(...boitier(objets[i]!).demi)
        if (distance(ensemble, { x: px, y: py, z: pz }) > taille + 0.1) continue
        return this.souffler(jeu, { x: px, y: py, z: pz, rayon: taille + 1, vitesse: Math.max(ensemble.casse, vite * EMPORTE), vers: [x / vite, y / vite, z / vite] })
      }
    })
  }

  /** Assez lancé, il passe au travers : le perso, ou celui qu'il vient d'envoyer voler. */
  private traverser(jeu: Jeu): void {
    this.lieu.ensembles.forEach((ensemble, n) => {
      if (this.defaits[n]) return
      const passer = ({ x, y, z, vx, vz, hauteur }: Mobile) => {
        const vite = Math.hypot(vx, vz)
        if (this.defaits[n] || vite < ensemble.passe) return
        const devant = { x: x + vx * DEVANT, y: y + hauteur / 2, z: z + vz * DEVANT }
        if (distance(ensemble, devant) > hauteur / 4) return
        this.souffler(jeu, { ...devant, rayon: 1.5, vitesse: Math.max(ensemble.casse ?? 0, vite * EMPORTE), vers: [vx / vite, 0, vz / vite] })
        this.defaire(jeu, n)
      }
      passer(jeu.corps)
      for (const lui of jeu.adversaires.mannequins) if (this.ecart(lui.x, lui.z) < AUTOUR) passer({ ...ici(lui), vx: lui.vx, vz: lui.vz, hauteur: jeu.corps.debout })
    })
  }

  private defaire(jeu: Jeu, n: number): void {
    if (this.defaits[n]) return
    const { solide: { x, z }, casse, verre } = this.lieu.ensembles[n]!
    this.defaits[n] = this.derange = true
    if (casse !== undefined) this.monde!.casser(n)
    this.compter()
    if (verre) jeu.signaler({ nom: 'vitrine', x, z })
    else this.bruit(jeu, { x, z }, 12)
  }

  private bruit(jeu: Jeu, { x, z }: { x: number; z: number }, force: number): void {
    if (this.depuisBruit < SILENCE) return
    this.depuisBruit = 0
    jeu.signaler({ nom: 'fracas', x, z, force: Math.min(1, force / 12) })
  }

  /** Refait la liste de ce à quoi on se cogne. */
  private compter(): void {
    this.solides = [
      ...this.lieu.ensembles.flatMap(({ solide }, n) => (this.defaits[n] ? [] : [preparer(solide)])),
      ...this.voitures.map((n) => this.enSolide(n)),
    ]
  }

  /** La place que prend un objet dans la ville, tourné n'importe comment : une boîte droite, du bon côté. */
  private enSolide(n: number): Solide {
    const objet = this.lieu.objets[n]!
    const { milieu, demi } = boitier(objet)
    const [x, y, z, a, b, c, d] = this.places.subarray(n * 7, n * 7 + 7) as unknown as [number, number, number, number, number, number, number]
    // Ses trois axes dans la ville.
    const axes = [
      [1 - 2 * (b * b + c * c), 2 * (a * b + d * c), 2 * (a * c - d * b)],
      [2 * (a * b - d * c), 1 - 2 * (a * a + c * c), 2 * (b * c + d * a)],
      [2 * (a * c + d * b), 2 * (b * c - d * a), 1 - 2 * (a * a + b * b)],
    ] as [number, number, number][]
    const centre = [x, y, z].map((axe, i) => axe + axes.reduce((somme, sens, j) => somme + sens[i]! * milieu[j]!, 0)) as [number, number, number]
    // Le plus long de ceux qui sont à plat dit où il regarde.
    const couche = axes.map(([ax, , az], j) => Math.hypot(ax, az) * demi[j]!)
    const [ax, , az] = axes[couche.indexOf(Math.max(...couche))]!
    const cap = Math.atan2(ax, az)
    const etendue = (dx: number, dy: number, dz: number) => axes.reduce((somme, sens, j) => somme + Math.abs(sens[0] * dx + sens[1] * dy + sens[2] * dz) * demi[j]!, 0)
    const haut = etendue(0, 1, 0)
    return preparer({
      ...{ forme: 'boite', matiere: objet.matiere, x: centre[0], y: centre[1] - haut, z: centre[2], cap: (cap * 180) / Math.PI },
      ...{ largeur: 2 * etendue(Math.cos(cap), 0, -Math.sin(cap)), hauteur: 2 * haut, profondeur: 2 * etendue(Math.sin(cap), 0, Math.cos(cap)) },
    })
  }

  private deplace(n: number): number {
    const { x, y, z } = this.lieu.objets[n]!
    return this.loinDe(n, { x, y, z })
  }

  private loinDe(n: number, { x, y, z }: { x: number; y: number; z: number }): number {
    const { places } = this
    return Math.hypot(places[n * 7]! - x, places[n * 7 + 1]! - y, places[n * 7 + 2]! - z)
  }

  /** De combien ce point est en dehors de la zone, vu d'en haut. */
  private ecart(x: number, z: number): number {
    const { zone } = this.lieu
    return Math.hypot(Math.max(zone.x[0] - x, 0, x - zone.x[1]), Math.max(zone.z[0] - z, 0, z - zone.z[1]))
  }
}

const ici = ({ x, y, z }: { x: number; y: number; z: number }) => ({ x, y, z })

/** De ce point à ce qui tient encore d'un bloc. */
function distance({ solide }: Ensemble, { x, y, z }: { x: number; y: number; z: number }): number {
  const [demiL, demiP] = solide.forme === 'cylindre' ? [solide.rayon, solide.rayon] : [solide.largeur / 2, solide.profondeur / 2]
  return Math.hypot(Math.max(0, Math.abs(x - solide.x) - demiL), Math.max(solide.y - y, 0, y - solide.y - solide.hauteur), Math.max(0, Math.abs(z - solide.z) - demiP))
}
