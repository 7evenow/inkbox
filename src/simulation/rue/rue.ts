import type { Rues } from '../../ville/elements'
import { Plan } from '../../ville/reseau'
import type { Jeu } from '../jeu'
import type { Terrain } from '../terrain'
import { Agression } from './agression'
import { Braquage } from './braquage'
import { ChatPerdu } from './chat'
import { Coins } from './coins'
import { Feux } from './feux'
import { Hasards } from './hasards'
import { Poursuite } from './poursuite'
import { type Passant, Passants } from './passants'
import { type Gene, Voitures } from './voitures'
import type { Charge, Remise } from './remise'
import { Vol } from './vol'

/** Tout s'anime déjà un peu avant qu'il arrive, en mètres. */
const AVANT = 35

/** Ce qui vit dans les rues : les feux, les voitures et les passants. Rien n'y bouge quand il est ailleurs. */
export class Rue {
  /** Ceux de chaque carrefour. */
  readonly feux: readonly Feux[]
  readonly plan: Plan
  readonly voitures: Voitures
  readonly passants: Passants
  readonly agression: Agression
  readonly braquage: Braquage
  readonly poursuite: Poursuite
  readonly vol: Vol
  readonly chat: ChatPerdu
  /** Ceux que la bande tient. */
  readonly coins: Coins
  /** Ce qui arrive au hasard, un incident à la fois. */
  readonly hasards: Hasards
  /** Ce que ses mains prennent ou donnent, tant que dure le geste. */
  remise: Remise | null = null
  /** Il est là : tout s'anime. */
  eveillee = false

  constructor(
    readonly lieu: Rues,
    private readonly terrain: Terrain,
  ) {
    this.plan = new Plan(lieu)
    this.feux = lieu.noeuds.map((_, n) => new Feux(n * 7.3))
    this.voitures = new Voitures(lieu, terrain)
    this.passants = new Passants(lieu, this.plan, terrain)
    this.agression = new Agression(this.plan)
    this.braquage = new Braquage(lieu.commerces)
    this.poursuite = new Poursuite(this.voitures)
    this.vol = new Vol()
    this.chat = new ChatPerdu(lieu)
    this.coins = new Coins(lieu.coins)
    this.hasards = new Hasards([this.braquage, this.poursuite, this.agression, this.vol, this.chat])
  }

  /** Ce que porte le perso, s'il rapporte quelque chose à quelqu'un. */
  get charge(): Charge | null {
    const { vol, chat } = this
    if (vol.victime && vol.avec === 'lui') return { quoi: 'sac', depuis: vol.depuis, auPassage: vol.auPassage }
    return chat.victime && chat.avec === 'lui' ? { quoi: 'chat', depuis: chat.depuis, auPassage: chat.auPassage } : null
  }

  /** Tout le monde rentre chez soi. */
  oublier(): void {
    this.hasards.oublier()
    this.coins.oublier()
    this.remise = null
    for (const passant of this.passants.tous) passant.porte = null
  }

  /** La rue continue de vivre pendant que le jeu attend, le temps d'une scène : rien de nouveau n'y arrive. */
  animer({ corps }: Jeu, dt: number): void {
    if (!this.eveillee) return
    for (const feux of this.feux) feux.avancer(dt)
    this.passants.avancer(corps, this, [], dt)
    this.voitures.avancer(corps, this.passants.tous.flatMap(surSaRoute), this.feux, dt)
    this.terrain.mobiles = this.voitures.solides
  }

  avancer(jeu: Jeu, dt: number): void {
    const { corps } = jeu
    const { x: [x1, x2], z: [z1, z2] } = this.lieu.zone
    this.eveillee = corps.x > x1 - AVANT && corps.x < x2 + AVANT && corps.z > z1 - AVANT && corps.z < z2 + AVANT
    if (!this.eveillee) {
      this.terrain.mobiles = []
      if (this.hasards.enCours) this.hasards.avancer(jeu, this.passants, dt)
      return
    }
    for (const feux of this.feux) feux.avancer(dt)
    this.hasards.avancer(jeu, this.passants, dt)
    this.braquage.suivre(jeu, dt)
    this.coins.avancer(jeu, dt)
    const { enCours } = this.hasards
    this.passants.avancer(corps, this, [...(enCours?.danger && enCours.victime ? [enCours.victime] : []), ...this.coins.dangers], dt)
    if (jeu.vientDeSeRecevoir) this.voitures.enfoncer(corps, jeu.choc)
    for (const { x, z } of this.voitures.avancer(corps, [...this.passants.tous.flatMap(surSaRoute), ...jeu.adversaires.mannequins.filter(({ depart, etat }) => depart.surgit && etat !== 'défait')], this.feux, dt)) jeu.signaler({ nom: 'klaxon', x, z })
    this.terrain.mobiles = this.voitures.solides
  }
}

/** Là où est un passant, et là où il sera dans une seconde. */
const surSaRoute = ({ x, z, cap, vitesse, cede }: Passant): Gene[] =>
  cede ? [{ x, z, ecart: 1.2 }] : [{ x, z }, { x: x + Math.sin(cap) * vitesse, z: z + Math.cos(cap) * vitesse }]
