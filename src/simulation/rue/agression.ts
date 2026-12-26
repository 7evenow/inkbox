import { hasard } from '../../commun/maths'
import type { Plan } from '../../ville/reseau'
import type { Mannequin } from '../adversaires/mannequin'
import type { Bande } from '../ennemis/bande'
import type { Jeu } from '../jeu'
import { cache } from './cachette'
import { ecart, type Incident, MERCI } from './incident'
import type { Passant, Passants } from './passants'

/** Il s'approche à cette distance : ils se retournent contre lui. En mètres. */
const REMARQUE = 7
/** Ils arrivent d'un endroit qu'il ne voit pas, à cette distance de leur victime. En mètres. */
const [DE_PRES, DE_LOIN] = [6, 17]
/** Ils le rattrapent en marchant vite, puis au pas de course s'il est loin d'eux. En m/s et en mètres. */
const [PRESSENT, COURENT, LOIN] = [2.6, 4.4, 6]
/** Ils n'arrivent pas à le rejoindre : ils laissent tomber au bout de ce temps. Personne n'est venu : ils s'en vont après celui-ci. En secondes. */
const [ABANDONNENT, PATIENCE] = [16, 60]
/** Il est parti : plus loin que ça, on oublie tout. En mètres. */
const OUBLI = 75
/** Celui qui le tient est à cette distance de lui, comme `COL` dans animations_ennemis.py. Les autres l'entourent d'un peu plus loin. En mètres. */
const [A_BOUT_DE_BRAS, AUTOUR] = [0.74, 1.7]
/** Il le secoue en ce temps, en secondes : la durée du geste. */
const SECOUE = 2.4

/** Trois de la bande arrivent sur un passant. L'un l'attrape par le col et le secoue, les autres font le guet. On les bat, et il remercie. */
export class Agression implements Incident {
  victime: Passant | null = null
  /** Il est arrivé : ils ne s'occupent plus que de lui. */
  engagee = false
  /** Ils l'ont attrapé. */
  tenue = false
  private depuis = 0
  /** Celui qui l'attrape : pas toujours le même. */
  private chef = 0
  private readonly tirage = hasard(71)

  constructor(private readonly plan: Plan) {}

  /** Tant qu'ils marchent vers lui, personne ne se doute de rien. */
  get danger(): boolean {
    return this.tenue
  }

  get repere(): Passant | null {
    return this.tenue && !this.engagee ? this.victime : null
  }

  /** Le chef d'abord. */
  private eux(jeu: Jeu): Mannequin[] {
    const tous = agresseurs(jeu)
    return tous.map((_, n) => tous[(n + this.chef) % tous.length]!)
  }

  oublier(): void {
    this.victime?.liberer(0)
    this.victime = null
  }

  commencer(jeu: Jeu, passants: Passants): boolean {
    // Celui qui ne sait pas se battre n'y pourrait rien : il ne se passe rien devant lui.
    if (!jeu.pouvoirs.seBat || agresseurs(jeu).length === 0) return false
    const victime = passants.choisirUneVictime(jeu.corps, this.tirage())
    const coin = victime && this.trouverUnCoin(jeu, victime)
    if (!coin) return false
    this.victime = victime
    this.engagee = this.tenue = false
    this.depuis = 0
    this.chef = Math.floor(this.tirage() * 3)
    const cap = Math.atan2(victime.x - coin.x, victime.z - coin.z)
    this.eux(jeu).forEach((lui, n) => {
      const place = [[0, 0], [-0.7, -1.2], [0.7, -1.5]][n % 3]!
      lui.arriver(coin.x + Math.cos(cap) * place[0]! + Math.sin(cap) * place[1]!, passants.hauteur(coin.x, coin.z), coin.z - Math.sin(cap) * place[0]! + Math.cos(cap) * place[1]!, cap)
    })
    bande(jeu).revenir()
    bande(jeu).occupee = true
    return true
  }

  /** Sur le même trottoir, là où il ne les verra pas apparaître. */
  private trouverUnCoin({ corps, terrain }: Jeu, { x, z }: Passant): { x: number; z: number } | null {
    const { x: vx, z: vz } = this.plan.ecart(x, z)
    for (let essai = 0; essai < 8; essai++) {
      const loin = (DE_PRES + this.tirage() * (DE_LOIN - DE_PRES)) * (essai % 2 ? 1 : -1)
      const la = { x: x - vz * loin, z: z + vx * loin }
      const { bord, trottoir } = this.plan.ecart(la.x, la.z)
      if (bord > 0.6 && bord < trottoir - 0.3 && cache(terrain, corps, la)) return la
    }
    return null
  }

  avancer(jeu: Jeu, _passants: Passants, dt: number): boolean {
    const victime = this.victime!
    const { corps } = jeu
    const eux = this.eux(jeu)
    const siens = bande(jeu)
    this.depuis += dt
    if (eux.every((lui) => lui.fini || lui.fuit)) {
      siens.occupee = false
      if (this.tenue) {
        victime.liberer(MERCI)
        jeu.signaler({ nom: 'secouru', x: victime.x, z: victime.z })
      }
      this.victime = null
      return false
    }
    if (ecart(corps, victime) > OUBLI || !jeu.pouvoirs.seBat) {
      for (const lui of eux) lui.disparaitre()
      siens.occupee = false
      this.oublier()
      return false
    }
    if (this.engagee) {
      // Il les a semés : ils s'en vont, et leur victime aussi.
      if (siens.etat === 'calme') this.partir(siens)
      return true
    }
    const venu = eux.some((lui) => lui.etat !== 'garde' || (ecart(corps, lui) < REMARQUE && Math.abs(corps.y - lui.y) < 2 && siens.voit(jeu, lui)))
    if (venu) {
      this.engagee = true
      if (this.tenue) victime.trembler()
      siens.attaquer(jeu)
    } else if (this.tenue) this.secouer(eux, siens, victime)
    else if (this.depuis > ABANDONNENT) this.partir(siens)
    else this.approcher(jeu, eux, siens, victime)
    if (this.tenue && this.depuis > PATIENCE) this.partir(siens)
    return true
  }

  /** Ils détalent. La victime, elle, n'a personne à remercier. */
  private partir(siens: Bande): void {
    if (this.tenue) this.victime!.liberer(0)
    this.tenue = false
    siens.fuir()
  }

  private approcher(jeu: Jeu, eux: readonly Mannequin[], siens: Bande, victime: Passant): void {
    const [chef] = eux
    if (ecart(chef!, victime) < A_BOUT_DE_BRAS + 0.25) {
      this.tenue = true
      this.depuis = 0
      victime.empoigner()
      jeu.signaler({ nom: 'agression', x: victime.x, z: victime.z })
      return
    }
    for (const lui of eux) {
      const loin = ecart(lui, victime)
      if (lui !== chef && loin < AUTOUR) siens.poser(lui, 'traine')
      else siens.envoyer(lui, loin > LOIN ? 'court' : 'marche', victime.x - lui.x, victime.z - lui.z, loin > LOIN ? COURENT : PRESSENT)
    }
  }

  /** Le chef ne bouge plus, et tient sa victime face à lui. Les autres prennent place de chaque côté. */
  private secouer(eux: readonly Mannequin[], siens: Bande, victime: Passant): void {
    const chef = eux[0]!
    const cap = Math.atan2(victime.x - chef.x, victime.z - chef.z)
    siens.poser(chef, 'empoigne')
    chef.proie = victime
    victime.cap = cap + Math.PI
    victime.x += (chef.x + Math.sin(cap) * A_BOUT_DE_BRAS - victime.x) * 0.15
    victime.z += (chef.z + Math.cos(cap) * A_BOUT_DE_BRAS - victime.z) * 0.15
    victime.prise.place = (chef.depuisHumeur / SECOUE) % 1
    victime.prise.cogne = chef.depart.arme === 'poings' || chef.depart.arme === 'poing américain'
    eux.slice(1).forEach((lui, n) => {
      const cote = cap + (n % 2 ? 1.25 : -1.25)
      const [bx, bz] = [victime.x + Math.sin(cote) * AUTOUR - lui.x, victime.z + Math.cos(cote) * AUTOUR - lui.z]
      const loin = Math.hypot(bx, bz)
      lui.proie = victime
      if (loin > (lui.humeur === 'traine' ? 0.6 : 0.2)) siens.envoyer(lui, 'marche', bx, bz, Math.min(1.6, loin * 3))
      else siens.poser(lui, 'traine')
    })
  }
}

const agresseurs = ({ adversaires: { mannequins } }: Jeu): Mannequin[] => mannequins.filter(({ depart }) => depart.surgit === 'agression')

/** Leur groupe n'est à personne d'autre. */
const bande = (jeu: Jeu): Bande => jeu.adversaires.bandes.de(agresseurs(jeu)[0]!.depart.groupe!)!
