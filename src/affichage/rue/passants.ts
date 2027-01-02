import * as THREE from 'three'
import { angleCourt, borner, hasard } from '../../commun/maths'
import type { EtatDePassant, Passant } from '../../simulation/rue/passants'
import type { Rue } from '../../simulation/rue/rue'
import type { Matiere } from '../../ville/elements'
import { Animations } from '../animations'
import { Articulations } from '../articulations'
import { Berceau, RECEVOIR } from '../fardeau'
import type { Loge } from '../loge'
import { Mains } from '../mains'
import type { Moule } from '../moule'
import { Perso } from '../perso'
import { devant, type Point, Regard, YEUX } from '../regard'
import type { Vue } from '../vue'
import { habiller, habillerLeCommercant } from '../../pnj/garde-robe'
import { TENU } from '../../ennemis/gestes'
import { DEMARCHES, FUITE, gestesDe, type Manie, REACTIONS } from '../../pnj/gestes'
import { carrosser } from './voitures'

/** Au-delà, on ne les dessine plus. En mètres. */
const LOIN = 75
/** Au-delà, leur ombre ne se voit plus assez pour la calculer. En mètres. */
const OMBRE = 17
/** Au-delà, leurs doigts ne se voient plus assez pour les bouger. En mètres. */
const DOIGTS = 15
/** Rien d'eux ne dépasse cette distance autour de leur torse. */
const AMPLE = 1.4
/** Plus près que ça de la caméra, et pas plus bas qu'elle de cette hauteur, ils boucheraient l'image. */
const [DEVANT_L_OEIL, HAUTEUR] = [1.5, 3]
const FONDU = 0.22
/** Il remarque le perso à cette distance, en mètres, et le suit des yeux ce temps-là, en secondes. */
const [REMARQUE, CURIEUX] = [5.5, 2.4]

/** Ceux qui en ont un : voir `ABRITE`, dans simulation/rue/passants.ts. */
const PARAPLUIES: readonly Matiere[] = ['corail', 'jaune', 'verreAuto', 'violet', 'mur']
const NUMERO = 31_000

interface Corps {
  readonly perso: Perso
  readonly animations: Animations
  readonly mains: Mains
  readonly articulations: Articulations
  readonly berceau: Berceau
  /** Il suit des yeux le perso qui passe. Et depuis combien de temps, en secondes. */
  readonly regard: Regard
  curieux: number
  readonly manie: Manie
  /** Ce qui lui arrivait à l'image d'avant. */
  etat: EtatDePassant
  readonly montrer: ReturnType<Loge['habiter']>
  readonly parapluie: readonly THREE.Object3D[]
}

/** Les passants à l'image : ils marchent, attendent sous la pluie, et courent quand ils ont peur. */
export class Passants {
  private readonly corps: Corps[]

  constructor(loge: Loge, private readonly moule: Moule, passants: readonly Passant[]) {
    const nombre = passants.length + 1
    this.corps = Array.from({ length: nombre }, (_, n) => {
      // Le commerçant, le dernier, a toujours la même tête : on le reconnaît.
      const marchand = n === nombre - 1
      const { pieces, teintes, taille, manie } = marchand ? habillerLeCommercant() : habiller(hasard(1009 + n * 31))
      const perso = new Perso(moule.composer(pieces, teintes))
      perso.etendue.radius = AMPLE
      // Ses articulations et ses doigts se mesurent au repos.
      const articulations = new Articulations(perso, true)
      perso.place.scale.setScalar(taille)
      const animations = new Animations(perso, [...gestesDe(manie), TENU.cogne, TENU.menace], {})
      for (const nom of [manie, DEMARCHES[manie]]) animations.piste(nom).place = (n * 0.37) % 1
      // Il faut une main libre pour tenir un parapluie.
      const parapluie = !passants[n]?.parapluie ? [] : loge.porter(ouvrirUnParapluie(PARAPLUIES[(n / 3) % PARAPLUIES.length]!, NUMERO + n * 24))
      return { perso, animations, articulations, mains: new Mains(perso), berceau: new Berceau(perso), regard: new Regard(perso), curieux: 0, manie, etat: 'marche', montrer: loge.habiter(perso), parapluie }
    })
  }

  /** Le corps de ce passant, et s'il se voit. */
  corpsDe(passants: readonly Passant[], lui: Passant): Perso | null {
    const corps = this.corps[passants.indexOf(lui)]
    return corps?.perso.visible ? corps.perso : null
  }

  avancer({ passants, braquage, eveillee }: Rue, { x, y, z }: Vue, oeil: THREE.Vector3, part: number, dt: number): void {
    const tous = [...passants.tous, braquage.commercant]
    this.corps.forEach((corps, n) => {
      const passant = tous[n]!
      const loin = Math.hypot(passant.x - x, passant.z - z)
      const visible = eveillee && (passant !== braquage.commercant || braquage.boutique !== null) && loin < LOIN && (oeil.y > passant.y + HAUTEUR || Math.hypot(passant.x - oeil.x, passant.z - oeil.z) > DEVANT_L_OEIL)
      const ombre = visible && loin < OMBRE
      corps.montrer(visible, undefined, ombre)
      corps.parapluie.forEach((objet, passe) => (objet.visible = passe < 2 ? visible : ombre))
      if (!visible) return
      this.animer(corps, passant, n % 3 !== 0 && loin < REMARQUE ? { x, y: y + YEUX, z } : null, part, dt)
      if (loin < DOIGTS) corps.articulations.suivre()
      else corps.articulations.aider()
    })
  }

  /** `lui` : le perso, s'il passe assez près pour qu'on le remarque. */
  private animer(corps: Corps, passant: Passant, lui: Point | null, part: number, dt: number): void {
    const { perso, animations, mains, manie, parapluie } = corps
    const { avant, vitesse } = passant
    const { infos } = this.moule
    const court = borner((vitesse - 2) / 1.5, 0, 1)
    const marche = borner(vitesse / 0.8, 0, 1) * (1 - court)
    animations.vider()
    for (const [nom, but] of [[DEMARCHES[manie], marche], [FUITE, court]] as const) {
      const piste = animations.piste(nom)
      piste.but = but
      piste.boucler((dt * vitesse) / infos[nom]!.vitesse)
    }
    // Ce qui lui arrive l'emporte sur sa manie.
    const tenu = passant.etat === 'tenu'
    const recoit = passant.etat === 'reçoit'
    const reaction = tenu ? TENU[passant.prise.cogne ? 'cogne' : 'menace'] : recoit ? RECEVOIR[passant.attend] : REACTIONS[passant.etat]
    const immobile = Math.max(0, 1 - marche - court)
    const geste = animations.piste(reaction ?? manie)
    geste.but = immobile
    if (reaction && corps.etat !== passant.etat) geste.place = 0
    if (tenu) geste.place = passant.prise.place
    else if (recoit) geste.place = Math.min(1, passant.recu / geste.duree)
    else if (!reaction || infos[reaction]!.boucle) geste.boucler(dt)
    else geste.place = Math.min(1, geste.place + dt / geste.duree)
    corps.etat = passant.etat
    animations.poser(FONDU, dt)
    if (recoit && passant.porte === 'chat') corps.berceau.prendre()
    else corps.berceau.poser(passant.porte === 'chat', vitesse, dt)

    const [x, y, z] = [avant.x + (passant.x - avant.x) * part, avant.y + (passant.y - avant.y) * part, avant.z + (passant.z - avant.z) * part]
    const cap = avant.cap + angleCourt(passant.cap - avant.cap) * part
    perso.place.position.set(x, y, z)
    perso.place.rotation.y = cap
    perso.place.updateMatrixWorld(true)
    // Il le suit des yeux un moment, puis retourne à ses affaires jusqu'à ce qu'il s'éloigne.
    const ici = { x, y, z, cap }
    const voit = lui !== null && reaction === undefined && devant(ici, lui)
    corps.curieux = voit ? corps.curieux + dt : lui ? corps.curieux : 0
    corps.regard.avancer(ici, voit && corps.curieux < CURIEUX ? lui : null, 0.8, dt)
    perso.etendue.center.setFromMatrixPosition(perso.os('torse').matrixWorld)
    mains.liberer()
    if (parapluie.length === 0) return mains.avancer(null, dt)

    // Il tient le manche devant son épaule droite, et le parapluie suit son buste.
    const taille = perso.place.scale.y
    TORSE.setFromMatrixPosition(perso.os('torse').matrixWorld)
    const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
    const [px, py, pz] = [TORSE.x - cos * 0.17 + sin * 0.24, y + 1.16 * taille + (TORSE.y - y - 1.15 * taille) * 0.5, TORSE.z + sin * 0.17 + cos * 0.24]
    mains.tenir('D', px, py, pz)
    mains.avancer(null, dt)
    for (const objet of parapluie) {
      objet.position.set(px, py, pz)
      objet.rotation.set(court * 0.5 - 0.12, cap, -0.1, 'YXZ')
      objet.updateMatrixWorld()
    }
  }
}

const TORSE = new THREE.Vector3()

/** Autour de la main qui le tient : le manche, et huit pans de toile. */
function ouvrirUnParapluie(matiere: Matiere, numero: number): THREE.BufferGeometry {
  return carrosser(({ bloc, toile }) => {
    bloc('encre', [0, 0.34, 0], [0.028, 0.96, 0.028])
    toile(matiere, 0.82, 0.24, 0.66)
  }, numero)
}
