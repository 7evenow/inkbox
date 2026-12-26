import { angleCourt, borner, hasard } from '../../commun/maths'
import type { Croisement } from '../../ville/elements'
import type { Corps } from '../corps'
import type { Axe, Feux } from './feux'
import type { Voitures } from './voitures'

/** Leur allure en marchant et quand ils s'enfuient, en m/s, et à quelle vitesse ils se tournent, en radians par seconde. */
const [MARCHE, FUITE, PIVOT] = [1.35, 4.6, 7]
/** Temps pour traverser, avec de la marge. Ils y pressent un peu le pas, de cette part. */
const [TRAVERSEE, PRESSE] = [8, 1.35]
/** Une voiture lui coupe la route : il recule à cette vitesse, en m/s. */
const RECUL = 0.7
/** Il passe en trombe à cette distance : ils sursautent, s'écartent, et le regardent. */
const [FROLE, EN_TROMBE, SURPRIS] = [1.7, 6, 1.7]
/** Il leur arrive quelque chose quand ils sont entre ces distances de lui, en mètres. */
const [PRES, LOIN] = [11, 42]
/** Ils ne se laissent pas traverser. */
const LARGEUR = 0.62

export type EtatDePassant = 'marche' | 'attend' | 'regarde' | 'fuit' | 'tremble' | 'appelle' | 'remercie'

/** Un endroit où ils passent, et ceux qu'on rejoint d'ici. `axe` : il faut traverser devant les voitures de cette rue. */
export interface Noeud {
  x: number
  z: number
  liens: { vers: number; axe?: Axe }[]
}

/** Quelqu'un du quartier. */
export class Passant {
  x = 0
  y = 0
  z = 0
  cap = 0
  avant = { x: 0, y: 0, z: 0, cap: 0 }
  vitesse = 0
  etat: EtatDePassant = 'marche'
  /** Une voiture lui barre le passage : il la laisse partir. */
  cede = false
  /** Le temps qu'il reste dans cet état, en secondes. */
  reste = 0

  /** `ecart` et `allure` : chacun marche un peu à côté du milieu, et à sa vitesse. */
  constructor(
    public de: number,
    public vers: number,
    readonly ecart: number,
    readonly allure: number,
  ) {}

  /** Rien ne lui arrive. */
  get tranquille(): boolean {
    return this.etat === 'marche' || this.etat === 'attend'
  }

  /** On s'en prend à lui : il ne bouge plus, jusqu'à ce qu'on le libère. */
  trembler(): void {
    this.etat = 'tremble'
    this.reste = Infinity
  }

  /** Il a besoin d'aide : il s'arrête et fait de grands signes, jusqu'à ce qu'on le libère. */
  appeler(): void {
    this.etat = 'appelle'
    this.reste = Infinity
  }

  /** Il se tourne vers quelque chose, sans bouger. */
  regarder({ x, z }: { x: number; z: number }, dt: number): void {
    if (Math.hypot(x - this.x, z - this.z) < 0.05) return
    this.cap += borner(angleCourt(Math.atan2(x - this.x, z - this.z) - this.cap), -PIVOT * dt, PIVOT * dt)
  }

  /** C'est fini. Il remercie pendant ce temps, ou s'enfuit s'il n'y a personne à remercier. */
  liberer(merci: number): void {
    this.etat = merci > 0 ? 'remercie' : 'fuit'
    this.reste = merci > 0 ? merci : 4
  }
}

/** Les gens du quartier : ils marchent sur les trottoirs, attendent leur tour pour traverser, et réagissent à lui. */
export class Passants {
  readonly tous: Passant[]
  readonly noeuds: readonly Noeud[]
  private readonly tirage = hasard(53)

  constructor(private readonly lieu: Croisement) {
    this.noeuds = relier(lieu)
    this.tous = Array.from({ length: lieu.passants }, (_, n) => {
      const de = (n * 5) % this.noeuds.length
      const vers = this.noeuds[de]!.liens.find(({ axe }) => !axe)!.vers
      const [un, deux] = [this.noeuds[de]!, this.noeuds[vers]!]
      const part = this.tirage()
      const passant = new Passant(de, vers, (this.tirage() - 0.5) * 1.1, 0.85 + this.tirage() * 0.35)
      const place = { x: un.x + (deux.x - un.x) * part, y: lieu.haut, z: un.z + (deux.z - un.z) * part, cap: Math.atan2(deux.x - un.x, deux.z - un.z) }
      return Object.assign(passant, place, { avant: { ...place } })
    })
  }

  /** `dangers` : les endroits qu'ils fuient. */
  avancer(corps: Corps, { feux, voitures }: { feux: Feux; voitures: Pick<Voitures, 'occupe'> }, dangers: readonly { x: number; z: number }[], dt: number): void {
    for (const passant of this.tous) {
      const { x, y, z, cap } = passant
      passant.avant = { x, y, z, cap }
      passant.reste -= dt
      this.reagir(passant, corps, dangers)
      const { etat } = passant
      passant.cede = false
      if (etat === 'tremble' || etat === 'appelle') passant.vitesse = 0
      else if (etat === 'regarde' || etat === 'remercie') {
        passant.regarder(corps, dt)
        passant.vitesse = Math.max(0, passant.vitesse - 6 * dt)
      } else if (etat === 'attend') {
        passant.vitesse = 0
        const lien = this.noeuds[passant.de]!.liens.find(({ vers }) => vers === passant.vers)
        if (passant.reste <= 0 && (!lien?.axe || feux.laissePasser(TRAVERSEE))) passant.etat = 'marche'
      } else if (voitures.occupe(x + Math.sin(cap) * 0.8, z + Math.cos(cap) * 0.8)) {
        passant.vitesse = 0
        passant.cede = true
        passant.x -= Math.sin(cap) * RECUL * dt
        passant.z -= Math.cos(cap) * RECUL * dt
      } else this.marcher(passant, dt)
      this.separer(passant, corps)
      passant.y = this.hauteur(passant.x, passant.z)
    }
  }

  private reagir(passant: Passant, { x, y, z, vitesse }: Corps, dangers: readonly { x: number; z: number }[]): void {
    if (passant.etat === 'tremble' || passant.etat === 'appelle') return
    if (passant.etat !== 'remercie' && dangers.some((danger) => Math.hypot(danger.x - passant.x, danger.z - passant.z) < 11)) {
      if (passant.etat !== 'fuit') {
        // Il repart par où il est venu si le danger est devant lui.
        const cible = this.noeuds[passant.vers]!
        const devant = dangers.some((d) => (d.x - passant.x) * (cible.x - passant.x) + (d.z - passant.z) * (cible.z - passant.z) > 0)
        if (devant) [passant.de, passant.vers] = [passant.vers, passant.de]
        passant.etat = 'fuit'
      }
      passant.reste = Math.max(passant.reste, 4)
      return
    }
    if (passant.reste <= 0 && !passant.tranquille) passant.etat = 'marche'
    if (!passant.tranquille) return
    const pres = Math.hypot(x - passant.x, z - passant.z) < FROLE && Math.abs(y - passant.y) < 1.8
    if (pres && vitesse > EN_TROMBE) {
      passant.etat = 'regarde'
      passant.reste = SURPRIS
    }
  }

  private marcher(passant: Passant, dt: number): void {
    const fuit = passant.etat === 'fuit'
    const [un, deux] = [this.noeuds[passant.de]!, this.noeuds[passant.vers]!]
    const long = Math.hypot(deux.x - un.x, deux.z - un.z)
    const [ux, uz] = [(deux.x - un.x) / long, (deux.z - un.z) / long]
    // Il vise le trottoir un peu à côté du milieu, et le rejoint s'il s'en est écarté.
    const fait = (passant.x - un.x) * ux + (passant.z - un.z) * uz
    const cible = Math.min(long, fait + 1.6)
    const [cx, cz] = [un.x + ux * cible - uz * passant.ecart, un.z + uz * cible + ux * passant.ecart]
    passant.regarder({ x: cx, z: cz }, dt)
    const voulue = fuit ? FUITE : MARCHE * passant.allure * (this.noeuds[passant.de]!.liens.some(({ vers, axe }) => axe && vers === passant.vers) ? PRESSE : 1)
    passant.vitesse += borner(voulue - passant.vitesse, -12 * dt, (fuit ? 14 : 4) * dt)
    passant.x += Math.sin(passant.cap) * passant.vitesse * dt
    passant.z += Math.cos(passant.cap) * passant.vitesse * dt
    if (fait > long - 0.5) this.choisir(passant, fuit)
  }

  /** Arrivé quelque part, il choisit la suite. Au bout de la rue, il s'arrête un moment, puis fait demi-tour. */
  private choisir(passant: Passant, fuit: boolean): void {
    const ici = passant.vers
    const { liens } = this.noeuds[ici]!
    const autres = liens.filter(({ vers, axe }) => vers !== passant.de && !(fuit && axe))
    const lien = autres[Math.floor(this.tirage() * autres.length)] ?? liens.find(({ vers }) => vers === passant.de)!
    passant.de = ici
    passant.vers = lien.vers
    if (fuit) return
    if (lien.axe) passant.etat = 'attend'
    else if (autres.length === 0) {
      passant.etat = 'attend'
      passant.reste = 2 + this.tirage() * 5
    }
  }

  /** Lui passe : c'est le passant qui s'écarte. */
  private separer(passant: Passant, { x, y, z }: Corps): void {
    if (Math.abs(y - passant.y) > 1.6) return
    const [dx, dz] = [passant.x - x, passant.z - z]
    const loin = Math.hypot(dx, dz)
    if (loin >= LARGEUR || loin < 0.001) return
    const [px, pz] = [passant.x + (dx / loin) * (LARGEUR - loin), passant.z + (dz / loin) * (LARGEUR - loin)]
    // Jamais dans un mur.
    const [u, v] = [Math.abs(px - this.lieu.x), Math.abs(pz - this.lieu.z)]
    if (Math.min(u, v) > this.lieu.trottoir + 0.95) return
    passant.x = px
    passant.z = pz
  }

  /** Loin des chaussées, et pas au bout de la rue. */
  surUnTrottoir({ x, z }: Passant): boolean {
    const [u, v] = [Math.abs(x - this.lieu.x), Math.abs(z - this.lieu.z)]
    return Math.min(u, v) > this.lieu.chaussee + 1 && Math.max(u, v) < this.lieu.bout - 3
  }

  /** Quelqu'un à qui il peut arriver quelque chose : ni sous son nez, ni trop loin pour y aller. `sort` : de 0 à 1. */
  choisirUneVictime(corps: { x: number; z: number }, sort: number): Passant | null {
    const possibles = this.tous.filter((passant) => {
      const loin = Math.hypot(passant.x - corps.x, passant.z - corps.z)
      return passant.tranquille && loin > PRES && loin < LOIN && this.surUnTrottoir(passant)
    })
    return possibles[Math.floor(sort * possibles.length)] ?? null
  }

  hauteur(x: number, z: number): number {
    const dehors = Math.min(Math.abs(x - this.lieu.x), Math.abs(z - this.lieu.z)) - this.lieu.chaussee
    return borner(dehors / 0.3 + 0.5, 0, 1) * this.lieu.haut
  }
}

/** À chaque coin : l'angle, et le bout du trottoir le long de chaque rue. On traverse d'un angle à l'autre. */
function relier({ x, z, trottoir, bout }: Croisement): Noeud[] {
  const coins = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const
  const noeuds: Noeud[] = coins.flatMap(([cu, cv], n) => {
    const angle = n * 3
    // Le coin d'à côté de l'autre côté de chaque rue.
    const enFace = (u: number, v: number) => coins.findIndex(([a, b]) => a === u && b === v) * 3
    return [
      { x: x + cu * trottoir, z: z + cv * trottoir, liens: [{ vers: angle + 1 }, { vers: angle + 2 }, { vers: enFace(-cu, cv), axe: 'z' as const }, { vers: enFace(cu, -cv), axe: 'x' as const }] },
      { x: x + cu * trottoir, z: z + cv * bout, liens: [{ vers: angle }] },
      { x: x + cu * bout, z: z + cv * trottoir, liens: [{ vers: angle }] },
    ]
  })
  return noeuds
}
