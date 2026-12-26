import { hasard } from '../../commun/maths'
import type { Commerce } from '../../ville/elements'
import type { Mannequin } from '../adversaires/mannequin'
import type { Bande } from '../ennemis/bande'
import type { Jeu } from '../jeu'
import { cache } from './cachette'
import { ecart, type Incident, MERCI, type Point } from './incident'
import { Passant, type Passants } from './passants'

/** Il arrive entre ces distances de lui, là où il ne voit pas la vitrine se briser. En mètres. */
const [PRES, LOIN] = [20, 62]
/** Il s'approche à cette distance : ils se retournent contre lui. En mètres. */
const REMARQUE = 8
/** Le sac est plein : ils filent avec. En secondes. */
const PLEIN = 42
/** Il est parti : plus loin que ça de la boutique, on oublie tout. En mètres. */
const OUBLI = 95
/** Le bras dans la vitrine, et les guetteurs sur le trottoir : à cette distance de la façade. En mètres. */
const [A_LA_VITRINE, SUR_LE_TROTTOIR] = [0.78, 2]
/** L'alarme sonne à ce rythme, et continue un peu quand tout est fini. En secondes. */
const [SONNERIE, S_ARRETE] = [1.1, 4]
/** Plus loin que ça, le commerçant est rentré, et la vitrine est réparée. En mètres. */
const REPARE = 60

/** Quatre encagoulés brisent une vitrine et remplissent un sac. On les bat, ou on rattrape celui qui file avec le butin. */
export class Braquage implements Incident {
  boutique: Commerce | null = null
  readonly commercant = new Passant(0, 0, 0, 1)
  /** Il est arrivé : ils ne s'occupent plus que de lui. */
  engagee = false
  /** Le sac de butin : là où il est, et qui le porte. Personne : il est par terre. `numero` : celui du porteur, parmi tous les adversaires. */
  readonly sac: { x: number; y: number; z: number; porteur: Mannequin | null; numero: number } = { x: 0, y: 0, z: 0, porteur: null, numero: 0 }
  /** Où en est le butin. */
  butin: 'rien' | 'en danger' | 'sauvé' | 'perdu' = 'rien'
  private depuis = 0
  private sonne = 0
  private finie = Infinity
  private readonly tirage = hasard(131)

  constructor(private readonly commerces: readonly Commerce[]) {}

  get victime(): Passant | null {
    return this.butin === 'en danger' ? this.commercant : null
  }

  get danger(): boolean {
    return this.butin === 'en danger' && !this.filent
  }

  /** La boutique tant qu'ils y sont, puis celui qui s'enfuit avec le sac. */
  get repere(): Point | null {
    if (this.butin !== 'en danger') return null
    if (this.filent) return this.sac.porteur
    return this.engagee ? null : this.commercant
  }

  /** L'alarme sonne et clignote encore. */
  get alarme(): boolean {
    return this.boutique !== null && this.finie > 0
  }

  /** Ils s'enfuient avec le sac. */
  private get filent(): boolean {
    return this.sac.porteur?.fuit ?? false
  }

  oublier(): void {
    this.boutique = null
    this.butin = 'rien'
    this.sac.porteur = null
  }

  commencer(jeu: Jeu, passants: Passants): boolean {
    const eux = braqueurs(jeu)
    if (!jeu.pouvoirs.seBat || eux.length === 0) return false
    const possibles = this.commerces.filter((boutique) => {
      const loin = ecart(jeu.corps, boutique)
      return loin > PRES && loin < LOIN && cache(jeu.terrain, jeu.corps, devant(boutique, 0, 1)) && this.libre(jeu, boutique)
    })
    const boutique = possibles[Math.floor(this.tirage() * possibles.length)]
    if (!boutique) return false
    this.boutique = boutique
    this.butin = 'en danger'
    this.engagee = false
    this.depuis = this.sonne = 0
    this.finie = Infinity
    const y = passants.hauteur(boutique.x, boutique.z)
    eux.forEach((lui, n) => {
      const { x, z, vers } = placeDe(boutique, n)
      lui.arriver(x, y, z, Math.atan2(vers.x - x, vers.z - z))
      lui.proie = vers
    })
    const siens = bande(jeu)
    siens.revenir()
    siens.occupee = true
    eux.forEach((lui, n) => siens.poser(lui, n < 2 ? 'vide' : 'traine'))
    this.sac.porteur = eux[0]!
    this.sac.numero = jeu.adversaires.mannequins.indexOf(eux[0]!)
    const place = { ...placeDuCommercant(boutique), y, cap: boutique.cap }
    Object.assign(this.commercant, place, { avant: { ...place }, vitesse: 0 })
    this.commercant.appeler()
    jeu.signaler({ nom: 'vitrine', x: boutique.x, z: boutique.z })
    return true
  }

  /** Rien ne les gêne devant la vitrine : ni lampadaire, ni distributeur. */
  private libre({ terrain }: Jeu, boutique: Commerce): boolean {
    return [...[0, 1, 2, 3].map((n) => placeDe(boutique, n)), placeDuCommercant(boutique)].every(({ x, z }) => terrain.mur(x, z, 0.35, 0.5, 1.6) === null)
  }

  avancer(jeu: Jeu, _passants: Passants, dt: number): boolean {
    const boutique = this.boutique!
    const { corps } = jeu
    const eux = braqueurs(jeu)
    const siens = bande(jeu)
    this.depuis += dt
    if ((ecart(corps, boutique) > OUBLI && !this.filent) || !jeu.pouvoirs.seBat) {
      for (const lui of eux) lui.disparaitre()
      siens.occupee = false
      this.oublier()
      return false
    }
    this.suivreLeSac()
    if (this.butin === 'perdu') return this.finir(siens)
    // Le sac est par terre, et plus personne ne le défend.
    if (!this.sac.porteur && eux.every((lui) => lui.fini || lui.fuit)) {
      this.butin = 'sauvé'
      jeu.signaler({ nom: 'secouru', x: this.commercant.x, z: this.commercant.z })
      return this.finir(siens)
    }
    if (this.engagee) {
      // Il les a semés : ils repartent avec le sac.
      if (siens.etat === 'calme') this.filer(siens)
    } else if (eux.some((lui) => lui.etat !== 'garde' || (ecart(corps, lui) < REMARQUE && Math.abs(corps.y - lui.y) < 2 && siens.voit(jeu, lui)))) {
      this.engagee = true
      siens.attaquer(jeu)
    } else if (this.depuis > PLEIN) this.filer(siens)
    return true
  }

  /** À chaque pas, même quand c'est fini : l'alarme s'arrête, le commerçant remercie, puis tout redevient comme avant. */
  suivre(jeu: Jeu, dt: number): void {
    const { boutique, commercant } = this
    if (!boutique) return
    const { x, y, z, cap } = commercant
    commercant.avant = { x, y, z, cap }
    commercant.reste -= dt
    if (commercant.etat === 'remercie' && commercant.reste <= 0) commercant.etat = 'attend'
    commercant.regarder(commercant.etat === 'appelle' && !this.engagee && ecart(jeu.corps, commercant) > 25 ? boutique : jeu.corps, dt)
    this.finie -= dt
    this.sonne -= dt
    if (this.alarme && this.sonne <= 0) {
      this.sonne = SONNERIE
      jeu.signaler({ nom: 'alarme', x: boutique.x, z: boutique.z })
    }
    if (this.butin !== 'en danger' && ecart(jeu.corps, boutique) > REPARE) this.oublier()
  }

  private finir(siens: Bande): false {
    siens.occupee = false
    this.finie = S_ARRETE
    this.commercant.etat = this.butin === 'sauvé' ? 'remercie' : 'attend'
    this.commercant.reste = MERCI
    return false
  }

  private filer(siens: Bande): void {
    this.engagee = true
    siens.fuir()
  }

  /** Celui qui le porte tombe : le sac tombe avec lui. Il disparaît au coin d'une rue : tout est perdu. */
  private suivreLeSac(): void {
    const { porteur } = this.sac
    if (!porteur) return
    if (porteur.absent) {
      this.butin = 'perdu'
      this.sac.porteur = null
      return
    }
    const { x, y, z } = porteur
    Object.assign(this.sac, { x, y, z })
    if (porteur.fini) this.sac.porteur = null
  }
}

/** Devant la façade : de côté, et à cette distance d'elle. */
export function devant({ x, z, cap }: Commerce, cote: number, dehors: number): { x: number; z: number } {
  const [s, c] = [Math.sin(cap), Math.cos(cap)]
  return { x: x + c * cote + s * dehors, z: z - s * cote + c * dehors }
}

/** Les deux premiers ont le bras dans la vitrine, les deux autres surveillent la rue, chacun de son côté. */
function placeDe(boutique: Commerce, n: number): { x: number; z: number; vers: Point } {
  const cote = n % 2 ? 1 : -1
  const [ici, la] = n < 2
    ? [devant(boutique, cote * boutique.large / 4, A_LA_VITRINE), devant(boutique, cote * boutique.large / 4, -3)]
    : [devant(boutique, cote * (boutique.large / 2 + 0.2), SUR_LE_TROTTOIR), devant(boutique, cote * (boutique.large / 2 + 5), 9)]
  return { ...ici, vers: { ...la, y: 0 } }
}

/** Sorti de sa boutique, un peu à l'écart. */
const placeDuCommercant = (boutique: Commerce): { x: number; z: number } => devant(boutique, boutique.large / 2 + 2.6, 1.7)

const braqueurs = ({ adversaires: { mannequins } }: Jeu): Mannequin[] => mannequins.filter(({ depart }) => depart.surgit === 'braquage')

/** Leur groupe n'est à personne d'autre. */
const bande = (jeu: Jeu): Bande => jeu.adversaires.bandes.de(braqueurs(jeu)[0]!.depart.groupe!)!
