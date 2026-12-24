import * as THREE from 'three'
import { lisser, palier } from '../commun/maths'
import { ENCAISSE, FAUCHE, OUVERT, PLAQUE, REVIENT, TOUCHE, UN_TOUR } from '../simulation/combat/mannequin'
import type { Evenement } from '../simulation/jeu'
import { Animations, cote } from './animations'
import type { Perso } from './perso'
import type { Rendu } from './rendu'
import { Sillage } from './sillage'
import type { Vue, VueDeMannequin } from './vue'

/** Au-delà de cette distance, on ne les dessine plus, en mètres. */
const LOIN = 70
/** Plus près que ça, leur ombre se dessine aussi. */
const PROCHE = 13
/** Ils se défont en encre en ce temps, en secondes. */
const SE_DEFAIT = 0.4
/** Leur encre coule plus vite que sur ses manches. */
const COULE = 1.5
/** Touchés, ils tremblent sur place pendant que tout s'arrête : de combien, en mètres, et à quelle vitesse. */
const [TREMBLE, VITE] = [0.022, 260]
/** Le fondu vers chaque geste, en secondes : un choc se voit tout de suite. */
const GESTES: Readonly<Record<string, number>> = {
  Garde: 0.16,
  Attaque: 0.1,
  Sonne: 0.12,
  Encaisse: 0.03,
  [cote('Encaisse', true)]: 0.03,
  Souleve: 0.04,
  Emporte: 0.035,
  Ecrase: 0.05,
  Bloque: 0.09,
  'Bloque touche': 0.02,
  'Garde cassee': 0.03,
  Fauche: 0.03,
  Plaque: 0.03,
}

/** Un coup paré le secoue pendant ce temps, en secondes. Le perso lui tient la tête : il est plié, comme à cet endroit de « Garde cassee ». */
const [PARE, PLIE] = [0.34, 0.62]

/** Il laisse un trait derrière son poing entre ces deux moments de son attaque, de cette largeur. */
const [TRACE, LARGE] = [[0.52, 0.76], 0.9]
/** Son encre rougit à cette vitesse quand il se prépare, et se calme de même. */
const ROUGIT = 14

/** Un mannequin à l'image : son corps, ses gestes, et le temps qu'il a passé dans l'encre. */
interface Corps {
  readonly perso: Perso
  readonly animations: Animations
  readonly montrer: (visible: boolean) => void
  geste: string
  temps: number
}

/** Les mannequins d'encre à l'image. Chacun a le corps du perso, sous sa capuche. */
export class Mannequins {
  private readonly corps: Corps[]
  private readonly rendu: Rendu
  /** Un seul attaque à la fois : un seul trait suffit. */
  private readonly sillage: Sillage

  /** À créer avant les gestes du perso : ils partent de son corps au repos. */
  constructor(rendu: Rendu, perso: Perso, nombre: number) {
    this.rendu = rendu
    this.sillage = new Sillage(rendu)
    this.corps = Array.from({ length: nombre }, (_, n) => {
      const jumeau = perso.dedoubler()
      // Il se couche en arrière dans le sens où il est tourné.
      jumeau.place.rotation.order = 'YXZ'
      const animations = new Animations(jumeau, Object.keys(GESTES), {})
      // Ils ne respirent pas tous ensemble.
      animations.piste('Garde').place = (n * 0.37) % 1
      return { perso: jumeau, animations, montrer: rendu.habiter(jumeau), geste: 'Garde', temps: n }
    })
  }

  /** Le corps de l'un d'eux, pour viser ses os. */
  corpsDe(n: number): Perso {
    return this.corps[n]!.perso
  }

  reagir(evenement: Evenement): void {
    if (evenement.nom !== 'retour') return
    this.sillage.effacer()
    for (const corps of this.corps) corps.geste = 'Garde'
  }

  avancer({ x, z, mannequins }: Vue, dt: number): void {
    this.rendu.entoure = false
    this.corps.forEach((corps, n) => {
      const mannequin = mannequins[n]!
      const parti = mannequin.etat === 'défait' && mannequin.depuis > SE_DEFAIT
      const loin = Math.hypot(mannequin.x - x, mannequin.z - z)
      const visible = !parti && loin < LOIN
      if (visible && loin < PROCHE) this.rendu.entoure = true
      corps.montrer(visible)
      if (visible) this.animer(corps, mannequin, dt)
    })
    const frappe = mannequins.findIndex(({ etat, place }) => etat === 'attaque' && place > TRACE[0] && place < TRACE[1])
    this.tracer(frappe < 0 ? null : this.corps[frappe]!.perso, dt)
  }

  /** Le poing qui s'abat laisse un coup de pinceau, comme ceux du perso. */
  private tracer(perso: Perso | null, dt: number): void {
    if (perso) {
      POING.setFromMatrixPosition(perso.os('mainD').matrixWorld)
      BRAS.setFromMatrixPosition(perso.os('avantbrasD').matrixWorld).subVectors(POING, BRAS).normalize()
    }
    this.sillage.avancer(perso && POING, BRAS, LARGE, dt)
  }

  private animer(corps: Corps, mannequin: VueDeMannequin, dt: number): void {
    const { perso, animations } = corps
    const { x, y, z, cap, etat, depuis, depuisTour, arret, penche } = mannequin
    corps.temps += dt
    const fige = arret > 0
    if (!fige) this.jouer(corps, mannequin, dt)
    animations.poser(GESTES[corps.geste]!, fige ? 0 : dt)

    const secoue = fige ? Math.sin(corps.temps * VITE) * TREMBLE : 0
    // Un coup de pied lui fait faire un tour complet, vif au départ.
    const tour = depuisTour < UN_TOUR ? 2 * Math.PI * (1 - depuisTour / UN_TOUR) ** 2.2 : 0
    perso.place.position.set(x + Math.cos(cap) * secoue, y, z - Math.sin(cap) * secoue)
    perso.place.rotation.set(penche, cap + tour, 0)
    perso.place.updateMatrixWorld(true)

    const { uVide, uCoule, uMenace } = perso.fondu
    uMenace.value = lisser(uMenace.value, etat === 'attaque' && mannequin.place < TOUCHE ? 1 : 0, ROUGIT, dt)
    uCoule.value += dt * COULE
    uVide.value = etat === 'défait' ? palier(0, SE_DEFAIT, depuis) : etat === 'revient' ? palier(REVIENT, 0, depuis) : 0
  }

  private jouer(corps: Corps, mannequin: VueDeMannequin, dt: number): void {
    const { animations } = corps
    const { etat, depuis } = mannequin
    const nom = gesteDe(mannequin)
    const piste = animations.piste(nom)
    if (nom !== corps.geste && nom !== 'Garde') piste.place = 0
    corps.geste = nom
    animations.vider()
    piste.but = 1
    if (etat === 'encaisse') piste.place = Math.min(1, depuis / ENCAISSE)
    else if (etat === 'attaque') piste.place = mannequin.place
    else if (nom === 'Bloque touche') piste.place = Math.min(1, mannequin.depuisPare / PARE)
    else if (etat === 'ouvert') piste.place = Math.min(1, depuis / OUVERT)
    else if (etat === 'saisi') piste.place = PLIE
    else if (nom === 'Fauche') piste.place = Math.min(1, depuis / FAUCHE)
    else if (nom === 'Plaque') piste.place = etat === 'défait' ? 1 : Math.min(1, depuis / PLAQUE)
    else if (nom === 'Ecrase') piste.place = Math.min(1, piste.place + dt / piste.duree)
    else piste.boucler(dt)
  }
}

const [POING, BRAS] = [new THREE.Vector3(), new THREE.Vector3()]

function gesteDe({ etat, miroir, plie, auSol, contreUnMur, depuisPare }: VueDeMannequin): string {
  switch (etat) {
    case 'encaisse':
      return cote('Encaisse', miroir)
    case 'attaque':
      return 'Attaque'
    case 'couvert':
      return depuisPare < PARE ? 'Bloque touche' : 'Bloque'
    case 'ouvert':
    case 'saisi':
      return 'Garde cassee'
    case 'fauché':
      return 'Fauche'
    case 'plaqué':
      return 'Plaque'
    case 'sonné':
      return 'Sonne'
    case 'suspendu':
    case 'projeté':
      return plie ? 'Emporte' : 'Souleve'
    case 'tenu':
      return 'Emporte'
    case 'écrasé':
      return 'Ecrase'
    // Il se défait dans la pose où il était : contre un mur, au sol, ou en plein vol.
    case 'défait':
      if (contreUnMur) return 'Plaque'
      return auSol ? 'Ecrase' : 'Emporte'
    default:
      return 'Garde'
  }
}
