import { angleCourt, borner, hasard, retenir } from '../../commun/maths'
import type { Rues } from '../../ville/elements'
import { type Bras, carrefours, croiser, entre, lelong, type Plan } from '../../ville/reseau'
import type { Corps } from '../corps'
import type { Terrain } from '../terrain'
import { cache } from './cachette'
import type { Objet } from './remise'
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
/** Ils vivent autour de lui : au-delà, ils s'en vont. Ils reviennent entre ces distances, là où il ne les voit pas. En mètres. */
const [PARTI, REVIENT, HORS_DE_VUE] = [100, 28, 78]
/** Où ils marchent, en part du trottoir depuis la chaussée. */
const MILIEU = 0.6
/** Ils ne se laissent pas traverser. */
const LARGEUR = 0.62
/** Un sur trois a un parapluie. */
const ABRITE = 3
/** On lui rend ce qu'il a perdu : il tend les mains, le serre contre lui, et remercie. En secondes, comme « Recoit le sac », dans `sources-perso/rue/animations_rue.py`. */
export const RECOIT: Readonly<Record<Objet, number>> = { sac: 4.6, chat: 5 }

export type EtatDePassant = 'marche' | 'attend' | 'regarde' | 'fuit' | 'tremble' | 'tenu' | 'appelle' | 'remercie' | 'reçoit'
/** Un incident ou un merci l'occupe : une explosion ne l'en sort pas. */
const PRIS: readonly EtatDePassant[] = ['tremble', 'tenu', 'appelle', 'remercie', 'reçoit']

/** Un endroit où ils passent, et ceux qu'on rejoint d'ici. `axe` : il faut traverser devant les voitures de cette rue. */
export interface Noeud {
  x: number
  z: number
  /** Le carrefour dont il attend les feux. */
  feux: number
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
  /** Tenu par le col : où en est le geste, le même que celui de l'autre, de 0 à 1. Et si l'autre le cogne. */
  prise = { place: 0, cogne: false }
  /** Ce qu'on lui rend, puis ce qu'il a : il repart avec. */
  attend: Objet = 'sac'
  porte: Objet | null = null

  /** `ecart` et `allure` : chacun marche un peu à côté du milieu, et à sa vitesse. */
  constructor(
    public de: number,
    public vers: number,
    readonly ecart: number,
    readonly allure: number,
    /** Il a une main prise : ce n'est pas à lui qu'on arrachera son sac. */
    readonly parapluie = false,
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

  /** Quelqu'un le tient par le col : il ne bouge plus que comme on le bouge. */
  empoigner(): void {
    this.etat = 'tenu'
    this.reste = Infinity
  }

  /** Il a besoin d'aide : il s'arrête et fait de grands signes, jusqu'à ce qu'on le libère. */
  appeler(): void {
    this.etat = 'appelle'
    this.reste = Infinity
  }

  /** On lui rend ce qu'il attendait. */
  recevoir(quoi: Objet): void {
    this.etat = 'reçoit'
    this.attend = quoi
    this.reste = RECOIT[quoi]
  }

  /** Depuis quand on le lui rend, en secondes. */
  get recu(): number {
    return RECOIT[this.attend] - this.reste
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

  constructor(
    private readonly lieu: Rues,
    readonly plan: Plan,
    private readonly terrain: Terrain,
  ) {
    this.noeuds = noeudsDe(lieu)
    this.tous = Array.from({ length: lieu.passants }, (_, n) => new Passant(0, 0, (this.tirage() - 0.5) * 1.1, 0.85 + this.tirage() * 0.35, n % ABRITE === 0))
    for (const passant of this.tous) this.poser(passant, 0, this.noeuds[0]!.liens[0]!.vers, 0)
  }

  /** Il est sur ce chemin, à cette part du trajet. */
  private poser(passant: Passant, de: number, vers: number, part: number): void {
    const [un, deux] = [this.noeuds[de]!, this.noeuds[vers]!]
    const place = { x: un.x + (deux.x - un.x) * part, y: this.lieu.haut, z: un.z + (deux.z - un.z) * part, cap: Math.atan2(deux.x - un.x, deux.z - un.z) }
    Object.assign(passant, place, { de, vers, avant: { ...place }, etat: 'marche', reste: 0, vitesse: MARCHE, cede: false, porte: null })
  }

  /** Trop loin de lui, il disparaît, et quelqu'un d'autre arrive au coin d'une rue. */
  private ramener(passant: Passant, corps: Corps): void {
    for (let essai = 0; essai < 10; essai++) {
      const de = Math.floor(this.tirage() * this.noeuds.length)
      const un = this.noeuds[de]!
      if (Math.hypot(un.x - corps.x, un.z - corps.z) > PARTI + 40) continue
      const chemins = un.liens.filter(({ axe }) => !axe)
      const vers = chemins[Math.floor(this.tirage() * chemins.length)]!.vers
      const deux = this.noeuds[vers]!
      const part = this.tirage()
      const la = { x: un.x + (deux.x - un.x) * part, z: un.z + (deux.z - un.z) * part }
      const loin = Math.hypot(la.x - corps.x, la.z - corps.z)
      // Les longues rues comptent plus que les coins : on y croise plus de monde.
      if (Math.hypot(deux.x - un.x, deux.z - un.z) < this.tirage() * 30) continue
      if (loin < REVIENT || loin > PARTI - 8 || (loin < HORS_DE_VUE && !cache(this.terrain, corps, la))) continue
      return this.poser(passant, de, vers, part)
    }
  }

  /** `dangers` : les endroits qu'ils fuient. */
  avancer(corps: Corps, { feux, voitures }: { feux: readonly Feux[]; voitures: Pick<Voitures, 'occupe'> }, dangers: readonly { x: number; z: number }[], dt: number): void {
    for (const passant of this.tous) {
      if (passant.tranquille && Math.hypot(passant.x - corps.x, passant.z - corps.z) > PARTI) this.ramener(passant, corps)
      const { x, y, z, cap } = passant
      passant.avant = { x, y, z, cap }
      passant.reste -= dt
      this.reagir(passant, corps, dangers)
      const { etat } = passant
      passant.cede = false
      if (etat === 'tremble' || etat === 'appelle' || etat === 'tenu') passant.vitesse = 0
      else if (etat === 'regarde' || etat === 'remercie' || etat === 'reçoit') {
        passant.regarder(corps, dt)
        passant.vitesse = Math.max(0, passant.vitesse - 6 * dt)
      } else if (etat === 'attend') {
        passant.vitesse = 0
        const lien = this.noeuds[passant.de]!.liens.find(({ vers }) => vers === passant.vers)
        if (passant.reste <= 0 && (!lien?.axe || feux[this.noeuds[passant.de]!.feux]!.laissePasser(TRAVERSEE))) passant.etat = 'marche'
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

  /** Une explosion éclate là : ceux qui sont à moins de `rayon` mètres s'enfuient, à l'opposé. */
  effrayer(ou: { x: number; z: number }, rayon: number): void {
    for (const passant of this.tous) if (!PRIS.includes(passant.etat) && Math.hypot(ou.x - passant.x, ou.z - passant.z) < rayon) this.fuir(passant, [ou])
  }

  private reagir(passant: Passant, { x, y, z, vitesse }: Corps, dangers: readonly { x: number; z: number }[]): void {
    if (passant.etat === 'tremble' || passant.etat === 'appelle' || passant.etat === 'tenu') return
    if (!PRIS.includes(passant.etat) && dangers.some((danger) => Math.hypot(danger.x - passant.x, danger.z - passant.z) < 11)) {
      this.fuir(passant, dangers)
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

  private fuir(passant: Passant, dangers: readonly { x: number; z: number }[]): void {
    if (passant.etat !== 'fuit') {
      // Il repart par où il est venu si le danger est devant lui.
      const cible = this.noeuds[passant.vers]!
      const devant = dangers.some((d) => (d.x - passant.x) * (cible.x - passant.x) + (d.z - passant.z) * (cible.z - passant.z) > 0)
      if (devant) [passant.de, passant.vers] = [passant.vers, passant.de]
      passant.etat = 'fuit'
    }
    passant.reste = Math.max(passant.reste, 4)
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
    const { bord, trottoir } = this.plan.ecart(px, pz)
    if (bord > trottoir * MILIEU + 0.95) return
    passant.x = px
    passant.z = pz
  }

  /** Loin des chaussées, le long d'une rue. */
  surUnTrottoir({ x, z, de, vers }: Passant): boolean {
    const [un, deux] = [this.noeuds[de]!, this.noeuds[vers]!]
    return this.plan.ecart(x, z).bord > 1 && Math.hypot(deux.x - un.x, deux.z - un.z) > 12 && Math.min(un.liens.length, deux.liens.length) > 1
  }

  /** Quelqu'un à qui il peut arriver quelque chose : ni sous son nez, ni trop loin pour y aller. `sort` : de 0 à 1. */
  choisirUneVictime(corps: { x: number; z: number }, sort: number): Passant | null {
    const possibles = this.tous.filter((passant) => {
      const loin = Math.hypot(passant.x - corps.x, passant.z - corps.z)
      return passant.tranquille && !passant.parapluie && loin > PRES && loin < LOIN && this.surUnTrottoir(passant)
    })
    return possibles[Math.floor(sort * possibles.length)] ?? null
  }

  hauteur(x: number, z: number): number {
    return borner(this.plan.ecart(x, z).bord / 0.3 + 0.5, 0, 1) * this.lieu.haut
  }
}

/** Les trottoirs : de chaque côté de chaque rue, d'un carrefour au suivant. Au carrefour, on tourne au coin, ou on traverse. */
export function relier(lieu: Pick<Rues, 'noeuds' | 'troncons'>): Noeud[] {
  const lieux = carrefours(lieu)
  const noeuds: Noeud[] = []
  const ajouter = ({ x, z }: { x: number; z: number }, feux: number): number => noeuds.push({ x, z, feux, liens: [] }) - 1
  const lier = (un: number, autre: number, axe?: Axe) => {
    if (un === autre) return
    for (const [de, vers] of [[un, autre], [autre, un]] as const) noeuds[de]!.liens.push(axe ? { vers, axe } : { vers })
  }
  const cote = ({ troncon }: Bras) => troncon.chaussee + troncon.trottoir * MILIEU
  /** Le bout du trottoir de chaque rue, à gauche et à droite en partant du carrefour. */
  const bouts = lieux.map(({ bras }) => bras.map(() => ({ gauche: -1, droite: -1 })))
  lieux.forEach((ici, n) => {
    const { bras, feux, bout } = ici
    bras.forEach((un, i) => {
      const [j, autre] = [(i + 1) % bras.length, bras[(i + 1) % bras.length]!]
      const angle = entre(un, autre)
      const [avance] = croiser(angle, cote(un), cote(autre))
      const [le, la] = [bouts[n]![i]!, bouts[n]![j]!]
      if (bout) {
        le.gauche = ajouter(lelong(ici, un, un.recul, cote(un)), n)
        le.droite = ajouter(lelong(ici, un, un.recul, -cote(un)), n)
      } else if (!feux) {
        le.gauche = la.droite = ajouter(lelong(ici, un, avance, cote(un)), n)
      } else {
        le.gauche = ajouter(lelong(ici, un, un.recul, cote(un)), n)
        la.droite = ajouter(lelong(ici, autre, autre.recul, -cote(autre)), n)
        if (angle < Math.PI - 0.1) {
          const coin = ajouter(lelong(ici, un, avance, cote(un)), n)
          lier(le.gauche, coin)
          lier(coin, la.droite)
        } else lier(le.gauche, la.droite)
      }
    })
    if (feux) bras.forEach(({ axe, troncon }, i) => lier(bouts[n]![i]!.gauche, bouts[n]![i]!.droite, troncon.pieton ? undefined : axe))
  })
  lieux.forEach(({ bras }, n) =>
    bras.forEach(({ vers }, i) => {
      if (vers < n) return
      const retour = lieux[vers]!.bras.findIndex((autre) => autre.vers === n)
      lier(bouts[n]![i]!.gauche, bouts[vers]![retour]!.droite)
      lier(bouts[n]![i]!.droite, bouts[vers]![retour]!.gauche)
    }),
  )
  return noeuds
}

const noeudsDe = retenir((lieu: Rues) => relier(lieu))
