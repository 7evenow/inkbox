import * as THREE from 'three'
import { lisser, melanger, palier } from '../commun/maths'
import type { MiseEnScene } from '../persos/premier/affichage/scenes'
import type { Evenement } from '../persos/premier/simulation/evenements'
import type { Reaction, Vol } from '../simulation/adversaires/effets'
import { ENCAISSE, FAUCHE, FENDU, OUVERT, PLAQUE, RELEVE, REVIENT, TOUCHE, UN_TOUR } from '../simulation/adversaires/mannequin'
import { Animations, cote } from './animations'
import { autourDuMilieu, Moities } from './moities'
import type { Perso } from './perso'
import type { Rendu } from './rendu'
import { Sillage } from './sillage'
import type { Vue, VueDeMannequin } from './vue'

/** Au-delà de cette distance, on ne les dessine plus, en mètres. */
const LOIN = 70
/** Au-delà de celle-ci, leur corps est plus simple. */
const SIMPLE = 16
/** Autour du milieu de son corps, rien de lui ne dépasse cette distance, en mètres. */
const AMPLE = 2.4
/** Plus près que ça, leur ombre se dessine aussi. */
const PROCHE = 13
/** Ils se défont en encre en ce temps, en secondes. Achevé au milieu d'une scène, il éclate : c'est presque aussitôt. */
const [SE_DEFAIT, ECLATE] = [0.4, 0.09]
/** Il est entier à cette part de son retour : la suite, c'est lui qui se relève. */
const SE_REFORME = 0.6
/** Leur encre coule plus vite que sur ses manches. */
const COULE = 1.5
/** Touchés, ils tremblent sur place pendant que tout s'arrête : de combien, en mètres, et à quelle vitesse. */
const [TREMBLE, VITE] = [0.022, 260]
/** Ce que lui fait un coup, selon où il le prend. */
const REACTIONS: Readonly<Record<Reaction, string>> = {
  côté: 'Encaisse',
  visage: 'Encaisse visage',
  ventre: 'Encaisse ventre',
  tour: 'Encaisse tour',
  dessus: 'Encaisse dessus',
  secousse: 'Encaisse secousse',
  fort: 'Encaisse fort',
}
const VOLS: Readonly<Record<Vol, string>> = { vrille: 'Vole vrille', culbute: 'Vole culbute' }
const ATTAQUES = ['Attaque', 'Attaque pied', 'Attaque double'] as const
/** Le temps de se fondre dans un choc, en secondes : il se voit tout de suite. */
const CHOC = 0.045
/** Le fondu vers chaque geste, en secondes. */
const GESTES: Readonly<Record<string, number>> = {
  Garde: 0.2,
  Sonne: 0.16,
  'Air cambre': CHOC,
  'Air plie': CHOC,
  Souleve: 0.08,
  Emporte: 0.06,
  Ramene: 0.07,
  Ecrase: 0.06,
  Roule: 0.08,
  'Sonne au sol': 0.25,
  'Se releve': 0.14,
  Bloque: 0.09,
  'Bloque touche': CHOC,
  'Garde cassee': CHOC,
  Fauche: 0.06,
  Plaque: CHOC,
  'Encaisse coupe': CHOC,
  Martele: 0.03,
  Traine: 0.05,
  Pendu: 0.05,
  Ecartele: CHOC,
  Serre: CHOC,
  Revient: 0,
  ...Object.fromEntries(ATTAQUES.map((nom) => [nom, 0.12])),
  ...Object.fromEntries(Object.values(VOLS).map((nom) => [nom, 0.06])),
  ...Object.fromEntries(Object.values(REACTIONS).flatMap((nom) => [[nom, CHOC], [cote(nom, true), CHOC]])),
}
/** Pendant que tout s'arrête, on voit déjà le plus fort du choc : chaque réaction commence là, de 0 à 1. */
const AU_PLUS_FORT = 0.08
/** Ces gestes-là ne se répètent pas : au bout, il reste dans sa pose. */
const UNE_FOIS: readonly string[] = ['Air cambre', 'Air plie', 'Ecrase', 'Roule', 'Encaisse coupe', ...Object.values(VOLS)]

/** Tombé sur le dos, il a fini de rebondir après ce temps, en secondes. */
const RETOMBE = 0.55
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
  readonly montrer: ReturnType<Rendu['habiter']>
  /** Son geste, et depuis combien de temps il est dans cet état. */
  geste: string
  depuis: number
  temps: number
}

/** Les mannequins d'encre à l'image. Chacun a le corps du perso, sous sa capuche. */
export class Mannequins {
  private readonly corps: Corps[]
  private readonly rendu: Rendu
  /** Un seul se fait couper en deux à la fois. */
  private readonly moities: Moities
  /** Un seul attaque à la fois : un seul trait suffit. */
  private readonly sillage: Sillage

  /** À créer avant les gestes du perso : ils partent de son corps au repos. */
  constructor(rendu: Rendu, perso: Perso, nombre: number) {
    this.rendu = rendu
    this.sillage = new Sillage(rendu)
    this.moities = new Moities(rendu, perso)
    this.corps = Array.from({ length: nombre }, (_, n) => {
      const jumeau = perso.dedoubler()
      // Il se couche en arrière dans le sens où il est tourné.
      jumeau.place.rotation.order = 'YXZ'
      jumeau.etendue.radius = AMPLE
      const animations = new Animations(jumeau, Object.keys(GESTES), {})
      // Ils ne respirent pas tous ensemble.
      animations.piste('Garde').place = (n * 0.37) % 1
      return { perso: jumeau, animations, montrer: rendu.habiter(jumeau), geste: 'Garde', depuis: 0, temps: n }
    })
  }

  /** Le corps de l'un d'eux, pour viser ses os. Et celui de ses jambes : le même, tant qu'il est entier. */
  corpsDe(n: number): Perso {
    return this.corps[n]!.perso
  }

  jambesDe(n: number): Perso {
    return this.moities.jambes ?? this.corpsDe(n)
  }

  reagir(evenement: Evenement): void {
    if (evenement.nom !== 'retour') return
    this.sillage.effacer()
    this.moities.effacer()
    for (const corps of this.corps) corps.geste = 'Garde'
  }

  /** `scene` : celle d'un finisher, s'il y en a une. Ceux qui boucheraient son image s'effacent. */
  avancer({ x, z, mannequins }: Vue, scene: MiseEnScene, dt: number): void {
    this.rendu.entoure = false
    if (!mannequins.some(({ coupe, jambes }) => coupe || jambes)) this.moities.effacer()
    this.corps.forEach((corps, n) => {
      const mannequin = mannequins[n]!
      const parti = mannequin.etat === 'défait' && mannequin.depuis > (mannequin.enPlace ? ECLATE : SE_DEFAIT)
      const loin = Math.hypot(mannequin.x - x, mannequin.z - z)
      const visible = !parti && loin < LOIN && !scene.cache(n)
      if (visible && loin < PROCHE) this.rendu.entoure = true
      corps.montrer(visible, loin > SIMPLE)
      if (visible) this.animer(corps, mannequin, dt)
      if (mannequin.coupe || mannequin.jambes) this.moities.montrer(visible)
    })
    this.tracer(mannequins.findIndex(({ etat, place }) => etat === 'attaque' && place > TRACE[0] && place < TRACE[1]), dt)
  }

  /** Le poing ou le pied qui part laisse un coup de pinceau, comme ceux du perso. */
  private tracer(n: number, dt: number): void {
    const corps = this.corps[n]
    if (corps) {
      const [bout, racine] = corps.geste === 'Attaque pied' ? ['piedD', 'molletD'] : ['mainD', 'avantbrasD']
      BOUT.setFromMatrixPosition(corps.perso.os(bout!).matrixWorld)
      LONG.setFromMatrixPosition(corps.perso.os(racine!).matrixWorld).subVectors(BOUT, LONG).normalize()
    }
    this.sillage.avancer(corps ? BOUT : null, LONG, LARGE, dt)
  }

  private animer(corps: Corps, mannequin: VueDeMannequin, dt: number): void {
    const { perso, animations } = corps
    const { x, y, z, cap, etat, depuis, depuisTour, arret, penche, roulis, etire, enPlace, jambes, coupe } = mannequin
    corps.temps += dt
    const fige = arret > 0
    this.jouer(corps, mannequin, fige ? 0 : dt)
    animations.poser(GESTES[corps.geste]!, dt)

    const secoue = fige ? Math.sin(corps.temps * VITE) * TREMBLE : 0
    // Un coup de pied lui fait faire un tour complet, vif au départ.
    const tour = depuisTour < UN_TOUR ? 2 * Math.PI * (1 - depuisTour / UN_TOUR) ** 2.2 : 0
    perso.place.position.set(x + Math.cos(cap) * secoue, y, z - Math.sin(cap) * secoue)
    perso.place.rotation.set(penche, cap + tour, -roulis)
    // Étiré, il s'amincit d'autant.
    perso.place.scale.set(1 / Math.sqrt(etire), etire, 1 / Math.sqrt(etire))
    if (etat === 'scène' || enPlace) autourDuMilieu(perso.place)
    if (jambes) this.moities.dechirer(perso, jambes)
    if (coupe) this.moities.ouvrir(perso, coupe, etat === 'fendu' ? depuis : FENDU + depuis)
    perso.place.updateMatrixWorld(true)
    perso.etendue.center.setFromMatrixPosition(perso.os('torse').matrixWorld)

    const { uVide, uCoule, uMenace } = perso.fondu
    uMenace.value = lisser(uMenace.value, etat === 'attaque' && mannequin.place < TOUCHE ? 1 : 0, ROUGIT, dt)
    uCoule.value += dt * COULE
    uVide.value = etat === 'défait' ? palier(0, enPlace ? ECLATE : SE_DEFAIT, depuis) : etat === 'revient' ? palier(REVIENT * SE_REFORME, 0, depuis) : 0
  }

  private jouer(corps: Corps, mannequin: VueDeMannequin, dt: number): void {
    const { animations } = corps
    const { etat, depuis } = mannequin
    const nom = gesteDe(mannequin)
    const piste = animations.piste(nom)
    // Un nouveau geste, ou le même coup qui retombe : il y va d'un coup, et chaque os garde son élan.
    if (nom !== corps.geste || depuis < corps.depuis) {
      if (nom !== 'Garde') piste.place = 0
      animations.couper(GESTES[nom]!)
    }
    corps.geste = nom
    corps.depuis = depuis
    animations.vider()
    piste.but = 1
    if (etat === 'encaisse') piste.place = melanger(AU_PLUS_FORT, 1, Math.min(1, depuis / ENCAISSE[mannequin.reaction]))
    else if (etat === 'attaque') piste.place = mannequin.place
    else if (nom === 'Bloque touche') piste.place = Math.min(1, mannequin.depuisPare / PARE)
    else if (etat === 'ouvert') piste.place = Math.min(1, depuis / OUVERT)
    else if (etat === 'saisi') piste.place = PLIE
    else if (nom === 'Ramene') piste.place = mannequin.placeDuGeste
    else if (nom === 'Fauche') piste.place = Math.min(1, depuis / FAUCHE)
    else if (nom === 'Plaque') piste.place = etat === 'défait' ? 1 : Math.min(1, depuis / PLAQUE)
    else if ((etat === 'scène' && nom !== 'Garde') || mannequin.coupe || mannequin.enPlace) piste.place = mannequin.placeDuGeste
    else if (etat === 'relève') piste.place = Math.min(1, depuis / RELEVE)
    else if (etat === 'revient') piste.place = Math.min(1, depuis / REVIENT)
    else if (UNE_FOIS.includes(nom)) piste.place = Math.min(1, piste.place + dt / piste.duree)
    else piste.boucler(dt)
  }
}

const [BOUT, LONG] = [new THREE.Vector3(), new THREE.Vector3()]

function gesteDe({ etat, reaction, miroir, plie, vol, roule, attaque, auSol, contreUnMur, depuisPare, seReleve, depuis, geste, coupe, enPlace }: VueDeMannequin): string {
  if (etat === 'scène' || coupe || enPlace) return geste
  const enVol = vol ? VOLS[vol] : plie ? 'Emporte' : 'Souleve'
  switch (etat) {
    case 'encaisse':
      return cote(REACTIONS[reaction], miroir)
    case 'attaque':
      return ATTAQUES[attaque % ATTAQUES.length]!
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
    case 'tranché':
      return 'Encaisse coupe'
    case 'suspendu':
      return plie ? 'Air plie' : 'Air cambre'
    case 'projeté':
      return enVol
    case 'tenu':
      return geste
    case 'relève':
      return 'Se releve'
    case 'écrasé':
      if (seReleve && depuis > RETOMBE) return 'Sonne au sol'
      return roule ? 'Roule' : 'Ecrase'
    // Il se défait dans la pose où il était : contre un mur, au sol, ou en plein vol.
    case 'défait':
      if (contreUnMur) return 'Plaque'
      return auSol ? (roule ? 'Roule' : 'Ecrase') : enVol
    case 'revient':
      return 'Revient'
    default:
      return 'Garde'
  }
}
