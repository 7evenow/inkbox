import type { Mannequin as Place } from '../../ville/elements'
import { Bandes } from '../ennemis/bandes'
import type { Jeu } from '../jeu'
import { ACHEVE } from '../vie'
import type { Effet } from './effets'
import { Mannequin } from './mannequin'
import { Menace } from './menace'

/** Un regard, ou un coup, passe à cette hauteur au-dessus des pieds. En mètres. */
const TORSE = 1
/** L'écart que deux mannequins gardent entre eux, en mètres. */
const ENTRE_EUX = 1.1
/** Lancé, un mannequin emporte ceux qu'il touche à cette distance. Ils partent à cette vitesse, vers l'avant et vers le haut, et tout s'arrête un instant. */
const HEURTE = 0.9
const EMPORTE: Effet = { genre: 'projette', plie: true, pousse: 8.5, monte: 3.6 }
const ARRET = 0.08
/** Ceux d'un groupe ne se reforment, ou ne reviennent à leur place, que quand le perso est à cette distance d'elle : un groupe battu le reste tant qu'il est là. En mètres. */
const PARTI = 26
/** Plus loin que ça de toute la bande, il est à l'abri, en mètres. */
const TRANQUILLE = 14
/** Celui qui surgit puis s'en va a fini de se défaire après ce temps, en secondes. */
const DISPARU = 2

/** Les adversaires de la ville, les mêmes pour tous les persos : ils attendent, encaissent, volent et se défendent. Ce qui leur arrive vient du perso qu'on joue. */
export class Adversaires {
  readonly mannequins: Mannequin[]
  readonly menace = new Menace()
  /** Ceux qui ont une arme vivent en bandes. */
  readonly bandes: Bandes
  /** Ceux qui bougent à ce pas : les autres attendent, trop loin de lui. */
  private eveilles: Mannequin[] = []

  constructor(places: readonly Place[] = []) {
    this.mannequins = places.map((place) => new Mannequin(place))
    this.bandes = new Bandes(this.mannequins)
  }

  /** Un de plus, venu d'ailleurs, le temps d'un combat. Il passe après les autres : leurs rangs ne changent pas. */
  inviter(lui: Mannequin): void {
    this.mannequins.push(lui)
  }

  congedier(lui: Mannequin): void {
    const rang = this.mannequins.indexOf(lui)
    if (rang >= 0) this.mannequins.splice(rang, 1)
    this.menace.revenir()
  }

  /** Chacun est à sa place, comme neuf, et personne n'est en colère. */
  revenir(): void {
    this.menace.revenir()
    for (const mannequin of this.mannequins) mannequin.revenir()
    this.bandes.revenir()
  }

  /** Chacun avance d'un pas, là où le dernier coup l'a envoyé. */
  bouger(jeu: Jeu, dt: number): void {
    this.eveilles = []
    this.bandes.avancer(jeu, dt)
    for (const mannequin of this.mannequins) {
      const { x: chezLuiX, z: chezLuiZ, groupe, surgit } = mannequin.depart
      // Il n'est pas là : rien à calculer.
      if (surgit && mannequin.etat === 'défait' && mannequin.depuis > DISPARU) {
        mannequin.ouvre = mannequin.tape = false
        continue
      }
      const seul = groupe === undefined
      const parti = !surgit && (seul || Math.hypot(jeu.corps.x - chezLuiX, jeu.corps.z - chezLuiZ) > PARTI) && !this.bandes.sorti(jeu, mannequin)
      if (parti && !seul) {
        mannequin.rentrer()
        // Il est loin d'eux, et rien ne leur arrive : ils attendent sans rien calculer.
        if (mannequin.etat === 'garde') continue
      }
      this.eveilles.push(mannequin)
      if (mannequin.avancer(jeu.terrain, mannequin.proie ?? jeu.corps, jeu.ville.fond, parti ? jeu.reglages.adversaires.retour : Infinity, dt)) {
        const { x, y, z, cap, etat, choc, seReleve } = mannequin
        jeu.signaler({ nom: 'mannequin écrasé', x, y, z, cap, mur: etat !== 'écrasé', choc, sonne: seReleve })
      }
      if (mannequin.ouvre) jeu.signaler({ nom: 'mannequin ouvert', x: mannequin.x, y: mannequin.y + TORSE, z: mannequin.z })
    }
    // Un même coup net peut en ouvrir plusieurs au même instant : un seul coup de grâce.
    const ouvert = this.mannequins.find(({ ouvre }) => ouvre)
    if (ouvert) this.achever(jeu, ouvert, ouvert.arret)
  }

  /** Une fois tout le monde à sa place : ils se bousculent, s'écartent, et l'un d'eux attaque peut-être. */
  repondre(jeu: Jeu, dt: number): void {
    this.bousculer(jeu)
    this.ecarter()
    this.menace.avancer(jeu, dt)
  }

  /** Personne ne lui en veut, et aucune bande n'est assez près pour le voir. */
  tranquille({ corps: { x, z } }: Jeu): boolean {
    if (this.menace.enColere) return false
    const pres = (lui: { x: number; z: number }): boolean => Math.hypot(lui.x - x, lui.z - z) < TRANQUILLE
    return !this.mannequins.some((lui) => lui.humain && !lui.absent && (pres(lui) || pres(lui.depart)))
  }

  /** Le perso vient d'en achever un. `dernier` : c'était le dernier debout de son groupe. */
  achever(jeu: Jeu, lui: Mannequin, arret: number): void {
    // Il lui restait de quoi se relever.
    if (lui.humain && !lui.vaincu) return
    jeu.vie.gagner(ACHEVE)
    const { x, y, z, depart: { groupe } } = lui
    jeu.pouvoirs.aAcheve(jeu)
    jeu.signaler({ nom: 'coup de grâce', x, y: y + TORSE, z, arret, dernier: this.mannequins.every((autre) => autre.fini || autre.depart.groupe !== groupe) })
  }

  /** Celui qu'on a lancé en renverse d'autres, qui en renversent d'autres. */
  private bousculer(jeu: Jeu): void {
    for (const lance of this.mannequins) {
      if (!lance.lance || lance.arret > 0) continue
      for (const autre of this.mannequins) {
        const [ex, ey, ez] = [autre.x - lance.x, autre.y - lance.y, autre.z - lance.z]
        const loin = Math.hypot(ex, ez)
        if (!autre.surSesPieds || loin > HEURTE || Math.abs(ey) > TORSE * 1.5) continue
        const [dx, dz] = loin > 0.01 ? [ex / loin, ez / loin] : [Math.sin(lance.cap), Math.cos(lance.cap)]
        autre.recevoir(EMPORTE, dx, dz, ARRET, 0)
        if (lance.jete) this.achever(jeu, autre, ARRET)
        lance.jete = false
        autre.lance = true
        lance.arret = ARRET
        lance.vx *= 0.5
        lance.vz *= 0.5
        jeu.signaler({ nom: 'mannequin heurté', x: autre.x - ex / 2, y: autre.y + TORSE, z: autre.z - ez / 2, dx, dz })
      }
    }
  }

  /** Deux mannequins debout ne se tiennent pas au même endroit : ils se poussent, chacun de la moitié. */
  private ecarter(): void {
    this.eveilles.forEach((un, n) => {
      for (const autre of this.eveilles.slice(n + 1)) {
        const [ex, ez] = [autre.x - un.x, autre.z - un.z]
        const loin = Math.hypot(ex, ez)
        if (loin >= ENTRE_EUX || loin < 0.01 || !un.surSesPieds || !autre.surSesPieds) continue
        const pousse = (0.12 * (ENTRE_EUX - loin)) / loin
        un.x -= ex * pousse
        un.z -= ez * pousse
        autre.x += ex * pousse
        autre.z += ez * pousse
      }
    })
  }
}

/** Rien entre lui et ce mannequin. */
export function libre({ corps, terrain }: Jeu, { x, y, z }: Mannequin): boolean {
  const [ex, ey, ez] = [x - corps.x, y - corps.y, z - corps.z]
  const loin = Math.hypot(ex, ey, ez)
  return loin < 0.1 || terrain.rayon(corps.x, corps.y + TORSE, corps.z, ex / loin, ey / loin, ez / loin, loin) === null
}
