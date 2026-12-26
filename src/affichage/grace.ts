import { lisser, melanger, palier } from '../commun/maths'
import { TRAVERSE } from '../persos/premier/simulation/combat/esquive'
import type { Ralenti } from '../persos/premier/simulation/combat/partition'
import type { Evenement } from '../persos/premier/simulation/evenements'
import type { ReglagesDuPremier } from '../persos/premier/reglages'
import type { Camera } from './camera'
import type { Rendu } from './rendu'

/** Pour le coup qui en achève un, pour celui qui couche le dernier, pour celui qui finit un finisher et l'instant où il commence, pour celui qu'il évite au dernier moment, et pour celui qu'il dévie : la vitesse du jeu au plus lent, combien de temps il y reste, et combien il met à en revenir. En secondes. */
const RALENTIS = {
  un: { lent: 0.35, tient: 0.06, revient: 0.2 },
  dernier: { lent: 0.22, tient: 0.14, revient: 0.28 },
  finisher: { lent: 0.14, tient: 0.2, revient: 0.26 },
  entree: { lent: 0.3, tient: 0.14, revient: 0.16 },
  /** Au milieu d'un finisher, la scène dit combien : voir `scene`. */
  scene: { lent: 1, tient: 0, revient: 0 },
  esquive: { lent: 0.25, tient: 0.13, revient: 0.14 },
  contre: { lent: 0.4, tient: 0.03, revient: 0.1 },
  /** Son territoire s'ouvre : le monde se fige pendant que l'encre l'avale. */
  territoire: { lent: 0.2, tient: 0.2, revient: 0.3 },
} as const
/** De combien la caméra se rapproche, de 0 à 1, à quelle vivacité, et à laquelle elle repart. */
const [PRES, VIENT, REPART] = [{ un: 0.55, dernier: 1, finisher: 0, entree: 0, scene: 0, esquive: 0.5, contre: 0.45, territoire: 0 }, 26, 5.5]
/** Un éclair : combien de temps reste chacun de ses dessins, en secondes, et combien il en a. */
const [UN_DESSIN, DESSINS] = [0.045, { un: 2, dernier: 3, finisher: 4, entree: 0, scene: 0, esquive: 0, contre: 0, territoire: 2 }]
/** Le contre arrête tout ce temps-là, en secondes : le ralenti vient ensuite. */
const DEVIE_LE_COUP = 0.1
/** Il est déjà au plus lent quand le coup le traverse : le ralenti commence ce temps-là avant, en secondes. */
const AVANT = 0.05
/** Un seul éclair à la fois : pas de nouveau coup de grâce avant ce temps, en secondes. */
const REPOS = 0.9
/** Tout nouveau geste rend aussitôt au jeu sa vitesse, à cette vivacité. */
const REPREND = 30
const GESTES: readonly Evenement['nom'][] = ['coup', 'saut', 'second saut', 'dash', 'esquive', 'glissade', 'roulade', 'fouet', 'rail', 'planer', 'course d’encre', 'rebond', 'retour']

/** Le coup qui achève : l'image claque en noir et blanc, le jeu ralentit un court instant, et la caméra se rapproche. Pour l'esquive parfaite et le contre, un temps suspendu, sans éclair. Il vit au temps du joueur, jamais au ralenti. */
export class CoupDeGrace {
  /** La vitesse du jeu, de 0 à 1. */
  rythme = 1
  /** Le joueur préfère une image calme : pas d'éclair. */
  calme = false
  private genre: keyof typeof RALENTIS = 'un'
  private scene: Ralenti = RALENTIS.scene
  private age = Infinity
  private arret = 0
  private presse = false
  /** Un finisher se joue : ses coups s'enchaînent sans rien presser. */
  private enScene = false
  private pres = 0
  private readonly ou = { x: 0, y: 0, z: 0 }

  reagir(evenement: Evenement): void {
    if (evenement.nom === 'finisher' || evenement.nom === 'finisher fini' || evenement.nom === 'retour') this.enScene = evenement.nom === 'finisher'
    if (evenement.nom === 'finisher' || evenement.nom === 'ralenti') {
      this.genre = evenement.nom === 'ralenti' ? 'scene' : 'entree'
      if (evenement.nom === 'ralenti') {
        this.scene = evenement
        Object.assign(this.ou, { x: evenement.x, y: evenement.y, z: evenement.z })
      }
      this.arret = this.age = 0
      this.presse = false
    } else if (evenement.nom === 'coup de grâce') {
      if (this.age < REPOS && DESSINS[this.genre] > 0) return
      const { x, y, z, arret, dernier } = evenement
      this.genre = this.enScene ? 'finisher' : dernier ? 'dernier' : 'un'
      Object.assign(this.ou, { x, y, z })
      this.arret = arret
      this.age = 0
      this.presse = false
    } else if (evenement.nom === 'contre' || (evenement.nom === 'esquive' && evenement.parfaite)) {
      this.genre = evenement.nom
      Object.assign(this.ou, { x: evenement.x, y: evenement.y, z: evenement.z })
      this.arret = evenement.nom === 'contre' ? DEVIE_LE_COUP : TRAVERSE - AVANT
      this.age = 0
      this.presse = false
    } else if (evenement.nom === 'flaque') {
      this.genre = 'territoire'
      Object.assign(this.ou, { x: evenement.x, y: evenement.y, z: evenement.z })
      this.arret = this.age = 0
      this.presse = false
    } else if (GESTES.includes(evenement.nom) && !(evenement.nom === 'coup' && evenement.regle)) this.presse = true
  }

  /** `dt` : le temps du joueur. À appeler avant de faire avancer le jeu. */
  avancer({ combat }: ReglagesDuPremier, camera: Camera, dt: number): void {
    const { lent, tient, revient } = this.genre === 'scene' ? this.scene : RALENTIS[this.genre]
    this.age += dt
    // L'arrêt du choc passe à sa vitesse : le ralenti ne commence qu'ensuite.
    const depuis = this.age - this.arret
    const duree = combat.ralenti / 100
    const ralentit = depuis >= 0 && depuis < (tient + revient) * duree && !this.presse
    if (ralentit) this.rythme = melanger(lent, 1, palier(tient * duree, (tient + revient) * duree, depuis))
    else this.rythme = lisser(this.rythme, 1, REPREND, dt)
    const vient = this.age < this.arret + tient && !this.presse
    this.pres = lisser(this.pres, vient ? PRES[this.genre] : 0, vient ? VIENT : REPART, dt)
    camera.approcher(this.ou, (this.pres * combat.zoom) / 100)
  }

  /** Une scène a figé le jeu : l'image n'est plus que de l'encre sur du papier. */
  get dessine(): boolean {
    return this.genre === 'scene' && this.scene.dessine === true && this.age < this.scene.tient
  }

  /** À appeler une fois la caméra placée. */
  eclairer({ combat }: ReglagesDuPremier, camera: Camera, { eclair }: Rendu): void {
    const dessin = Math.floor(this.age / UN_DESSIN)
    eclair.force = this.calme || !(this.dessine || dessin < DESSINS[this.genre]) ? 0 : combat.eclair / 100
    if (eclair.force === 0) return
    const place = camera.situer(this.ou.x, this.ou.y, this.ou.z)
    Object.assign(eclair, { dessin, x: place?.x ?? 0.5, y: place ? 1 - place.y : 0.5 })
  }
}
