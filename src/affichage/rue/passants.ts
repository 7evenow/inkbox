import * as THREE from 'three'
import { angleCourt, borner, hasard } from '../../commun/maths'
import type { Passant } from '../../simulation/rue/passants'
import type { Rue } from '../../simulation/rue/rue'
import type { Matiere } from '../../ville/elements'
import { Animations } from '../animations'
import type { Loge } from '../loge'
import { Mains } from '../mains'
import type { Moule } from '../moule'
import { Perso } from '../perso'
import type { Vue } from '../vue'
import { habiller } from './garde-robe'
import { carrosser } from './voitures'

/** Au-delà, on ne les dessine plus. En mètres. */
const LOIN = 75
/** Rien d'eux ne dépasse cette distance autour de leur torse. */
const AMPLE = 1.4
/** Plus près que ça de la caméra, et pas plus bas qu'elle de cette hauteur, ils boucheraient l'image. */
const [DEVANT_L_OEIL, HAUTEUR] = [1.5, 3]
const FONDU = 0.22

/** À peu près un sur trois a un parapluie. */
const PARAPLUIES: readonly Matiere[] = ['corail', 'jaune', 'verreAuto', 'violet', 'mur']
const NUMERO = 31_000

interface Corps {
  readonly perso: Perso
  readonly animations: Animations
  readonly mains: Mains
  readonly montrer: (visible: boolean) => void
  readonly parapluie: readonly THREE.Object3D[]
}

/** Les passants à l'image : ils marchent, attendent sous la pluie, et courent quand ils ont peur. */
export class Passants {
  private readonly corps: Corps[]
  private temps = 0

  constructor(loge: Loge, private readonly moule: Moule, nombre: number) {
    this.corps = Array.from({ length: nombre }, (_, n) => {
      // Le voleur, le dernier, a toujours la même tête : on le reconnaît.
      const { corps, allure: { taille, carrure } } = habiller(moule, hasard(1009 + n * 31), n === nombre - 1)
      const perso = new Perso(corps)
      perso.etendue.radius = AMPLE
      perso.place.scale.set(taille * carrure, taille, taille * carrure)
      const animations = new Animations(perso, ['Repos', 'Marche', 'Course', 'Bloque'], {})
      for (const nom of ['Repos', 'Marche']) animations.piste(nom).place = (n * 0.37) % 1
      const parapluie = n % 3 || n === nombre - 1 ? [] : loge.porter(ouvrirUnParapluie(PARAPLUIES[(n / 3) % PARAPLUIES.length]!, NUMERO + n * 24))
      return { perso, animations, mains: new Mains(perso), montrer: loge.habiter(perso), parapluie }
    })
  }

  avancer({ passants, vol, eveillee }: Rue, { x, z }: Vue, oeil: THREE.Vector3, part: number, dt: number): void {
    // Le dernier corps est celui du voleur, quand il y en a un.
    const tous = [...passants.tous, vol.voleur]
    this.corps.forEach((corps, n) => {
      const passant = tous[n]!
      const visible = eveillee && (passant !== vol.voleur || vol.present) && Math.hypot(passant.x - x, passant.z - z) < LOIN && (oeil.y > passant.y + HAUTEUR || Math.hypot(passant.x - oeil.x, passant.z - oeil.z) > DEVANT_L_OEIL)
      corps.montrer(visible)
      for (const objet of corps.parapluie) objet.visible = visible
      if (visible) this.animer(corps, passant, part, dt)
    })
  }

  private animer({ perso, animations, mains, parapluie }: Corps, passant: Passant, part: number, dt: number): void {
    const { avant, vitesse } = passant
    const { infos } = this.moule
    const court = borner((vitesse - 2) / 1.5, 0, 1)
    const marche = borner(vitesse / 0.8, 0, 1) * (1 - court)
    animations.vider()
    for (const [nom, but] of [['Marche', marche], ['Course', court]] as const) {
      const piste = animations.piste(nom)
      piste.but = but
      piste.boucler((dt * vitesse) / infos[nom]!.vitesse)
    }
    const attente = animations.piste('Repos')
    const peur = animations.piste('Bloque')
    peur.but = passant.etat === 'tremble' ? 1 : 0
    peur.boucler(dt)
    attente.but = Math.max(0, 1 - marche - court - peur.but)
    attente.boucler(dt)
    animations.poser(FONDU, dt)

    const [x, y, z] = [avant.x + (passant.x - avant.x) * part, avant.y + (passant.y - avant.y) * part, avant.z + (passant.z - avant.z) * part]
    const cap = avant.cap + angleCourt(passant.cap - avant.cap) * part
    perso.place.position.set(x, y, z)
    perso.place.rotation.y = cap
    perso.place.updateMatrixWorld(true)
    perso.etendue.center.setFromMatrixPosition(perso.os('torse').matrixWorld)
    mains.liberer()
    if (passant.etat === 'remercie' || passant.etat === 'appelle') {
      // Il fait signe, le bras levé. S'il appelle à l'aide, bien plus vite.
      this.temps += dt
      const balance = Math.sin(this.temps * (passant.etat === 'appelle' ? 15 : 10)) * 0.16
      TORSE.setFromMatrixPosition(perso.os('torse').matrixWorld)
      mains.tenir('G', TORSE.x + Math.cos(cap) * (0.3 + balance), TORSE.y + 0.62, TORSE.z - Math.sin(cap) * (0.3 + balance))
    }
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
