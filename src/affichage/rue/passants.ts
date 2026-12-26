import * as THREE from 'three'
import { angleCourt, borner } from '../../commun/maths'
import type { Passant } from '../../simulation/rue/passants'
import type { Rue } from '../../simulation/rue/rue'
import type { Matiere } from '../../ville/elements'
import { Animations } from '../animations'
import type { Loge } from '../loge'
import { Mains } from '../mains'
import type { Moule } from '../moule'
import COULEUR from '../nuanceurs/passant.frag.glsl?raw'
import SOMMETS from '../nuanceurs/passant.vert.glsl?raw'
import { type Couleur, enUnites } from '../palette'
import { type Nuanceurs, Perso } from '../perso'
import type { Vue } from '../vue'
import { carrosser } from './voitures'

/** Au-delà, on ne les dessine plus. En mètres. */
const LOIN = 75
/** Rien d'eux ne dépasse cette distance autour de leur torse. */
const AMPLE = 1.4
/** Plus près que ça de la caméra, et pas plus bas qu'elle de cette hauteur, ils boucheraient l'image. */
const [DEVANT_L_OEIL, HAUTEUR] = [1.5, 3]
const FONDU = 0.22

/** Ce qu'ils portent, pièce par pièce du modèle. Le rang de chacune est celui de sa couleur. */
const HABITS = ['veste', 'pantalon', 'chaussures', 'semelles', 'peau', 'doublure'] as const
const PORTE: Readonly<Record<string, (typeof HABITS)[number]>> = {
  Pantalon: 'pantalon', Baskets: 'chaussures', Lacets: 'semelles', Semelles: 'semelles', Embouts: 'semelles',
  Mains_ombre: 'peau', Visage_capuche: 'peau', Capuche_interieur: 'doublure', Cou_ombre: 'doublure', Ceinture: 'doublure', Couture_capuche: 'doublure',
}
/** Le masque des adversaires, et ce qui pend à leur ceinture : eux n'en ont pas. */
const SANS = ['Yeux_pointe_capuche', 'Pan_ceinture', 'Noeud', 'Boucle', 'Clous']

const VESTES: readonly Couleur[] = [[238, 176, 44], [206, 72, 62], [74, 132, 178], [226, 222, 212], [104, 86, 158], [72, 128, 98], [214, 118, 148], [64, 70, 92], [178, 120, 74]]
const PANTALONS: readonly Couleur[] = [[52, 58, 84], [84, 78, 88], [122, 104, 88], [40, 40, 54]]
const PEAUX: readonly Couleur[] = [[242, 200, 168], [198, 142, 104], [128, 84, 62], [226, 176, 138], [88, 58, 46]]
/** Un sur deux a un parapluie. */
const PARAPLUIES: readonly Matiere[] = ['corail', 'jaune', 'verreAuto', 'violet', 'mur']
const NUMERO = 31_000

const DES_PASSANTS: Nuanceurs = {
  sommets: [SOMMETS],
  aplats: [COULEUR],
  trait: ['void main() { tracer(pieceDe(vNumero), familleDe(vNumero)); }'],
  ombre: ['void main() { couleur = vec4(1.); }'],
  motifs: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3000 },
}

/** Le corps d'un passant : la silhouette des mannequins, en vêtements de tous les jours. */
class CorpsDePassant extends Perso {
  override readonly nuanceurs = DES_PASSANTS
  override readonly uniformes: { uHabits: { value: THREE.Vector3[] } }

  constructor(moule: Moule, n: number) {
    super(moule.avec('habit', 1, () => {
      const rangs = new Map<number, number>()
      for (const { nom, triangles } of moule.pieces) for (const sommet of triangles) rangs.set(sommet, HABITS.indexOf(PORTE[nom] ?? 'veste'))
      return (sommet) => [rangs.get(sommet) ?? 0]
    }))
    const veste = VESTES[n % VESTES.length]!
    const couleurs: Record<(typeof HABITS)[number], Couleur> = {
      veste,
      pantalon: PANTALONS[n % PANTALONS.length]!,
      chaussures: n % 3 ? [58, 52, 66] : [232, 228, 220],
      semelles: [226, 222, 214],
      peau: PEAUX[(n * 2) % PEAUX.length]!,
      doublure: veste.map((ton) => Math.round(ton * 0.5)) as unknown as Couleur,
    }
    this.uniformes = { uHabits: { value: HABITS.map((nom) => new THREE.Vector3(...enUnites(couleurs[nom]))) } }
    const pieces = moule.pieces.filter(({ nom }) => !SANS.includes(nom))
    for (const [forme, motif] of [[this.pleins, false], [this.motifs, true]] as const) garder(forme, pieces.filter((piece) => piece.motif === motif))
  }
}

function garder(forme: THREE.BufferGeometry, pieces: readonly { triangles: Uint32Array }[]): void {
  const index = forme.getIndex()!
  let place = 0
  for (const { triangles } of pieces) {
    ;(index.array as Uint32Array).set(triangles, place)
    place += triangles.length
  }
  forme.setDrawRange(0, place)
}

interface Corps {
  readonly perso: CorpsDePassant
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
      const perso = new CorpsDePassant(moule, n)
      perso.etendue.radius = AMPLE
      const taille = 0.94 + ((n * 7) % 5) * 0.03
      perso.place.scale.setScalar(taille)
      const animations = new Animations(perso, ['Attente', 'Marche', 'Course', 'Bloque'], {})
      for (const nom of ['Attente', 'Marche']) animations.piste(nom).place = (n * 0.37) % 1
      const parapluie = n % 2 ? [] : loge.porter(ouvrirUnParapluie(PARAPLUIES[(n / 2) % PARAPLUIES.length]!, NUMERO + n * 24))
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
    const attente = animations.piste('Attente')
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
    const taille = perso.place.scale.x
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
