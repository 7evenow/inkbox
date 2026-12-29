/**
 * L'image : le perso dans le rendu du jeu, et par-dessus les points qu'on attrape. Tirer un point corrige la pose ;
 * à côté, on tourne autour.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import type { Figurant } from '../../src/affichage/figurant'
import type { Loge } from '../../src/affichage/loge'
import { CorpsDeMannequin, CorpsDEnnemi } from '../../src/affichage/mannequin'
import { Perso } from '../../src/affichage/perso'
import { Rendu, sansEclair } from '../../src/affichage/rendu'
import type { EffetsDeScene } from '../../src/affichage/scene-effets'
import { hasard } from '../../src/commun/maths'
import { habiller as habillerEnnemi, recruter } from '../../src/ennemis/garde-robe'
import { TOUS_A_LA_LAME, TOUS_AUX_TENTACULES } from '../../src/persos/premier/simulation/combat/coups-formes'
import { PERSOS } from '../../src/persos/tous'
import { habiller as habillerPassant } from '../../src/pnj/garde-robe'
import type { FicheDePerso } from '../../src/persos/contrat'
import { reglagesDeDepart } from '../../src/reglages'
import { Son } from '../../src/son/son'
import type { Arme, Ville } from '../../src/ville/elements'
import { emporter } from '../studio/emportee'
import type { Modele } from './catalogue'
import { BOUTS, orienterOs, PLIS, Prise } from './membres'

export type Forme = 'auto' | 'normale' | 'lame' | 'tentacules'

/** Ce que la page lui fait montrer. */
export interface Instant {
  readonly anim: string
  readonly t: number
  readonly boucle: boolean
  readonly forme: Forme
  /** Sans la correction. */
  readonly original: boolean
  /** Le squelette d'origine en transparence. */
  readonly fantome: boolean
  readonly reperes: boolean
  corriger(os: (nom: string) => THREE.Object3D | null): void
}

/** Ce qu'elle demande à la page quand on touche au perso. */
export interface Retours {
  /** On attrape un point : la lecture s'arrête, et ce qui suit s'annulera d'un coup. */
  prendre(): void
  /** Un os a changé : de son origine à ce qu'on voit, dans le repère de celui du dessus. */
  os(nom: string, origine: THREE.Quaternion, vu: THREE.Quaternion): void
  bassin(ecart: THREE.Vector3): void
  lacher(): void
  choisir(os: string | null): void
}

export const NOMS_DES_OS: Readonly<Record<string, string>> = {
  bassin: 'Bassin (tout le corps)',
  dos: 'Bas du dos',
  torse: 'Torse',
  cou: 'Cou',
  tete: 'Tête',
  epauleG: 'Épaule gauche',
  epauleD: 'Épaule droite',
  avantbrasG: 'Coude gauche',
  avantbrasD: 'Coude droit',
  mainG: 'Main gauche',
  mainD: 'Main droite',
  molletG: 'Genou gauche',
  molletD: 'Genou droit',
  piedG: 'Pied gauche',
  piedD: 'Pied droit',
}

const SQUELETTE: readonly (readonly string[])[] = [
  ['tete', 'cou', 'torse', 'dos', 'bassin'],
  ['torse', 'epauleG', 'brasG', 'avantbrasG', 'mainG'],
  ['torse', 'epauleD', 'brasD', 'avantbrasD', 'mainD'],
  ['bassin', 'cuisseG', 'molletG', 'piedG'],
  ['bassin', 'cuisseD', 'molletD', 'piedD'],
]

const PLATEAU: Ville = {
  nom: 'Atelier',
  elements: [{ forme: 'cylindre', x: 0, y: -0.12, z: 0, rayon: 2.4, hauteur: 0.12, matiere: 'sol' }],
  peintures: [],
  depart: { x: 0, y: 0, z: 0, cap: 0 },
  fond: -100,
  brume: -200,
}

export const ANGLES: Readonly<Record<string, readonly [tour: number, hausse: number]>> = {
  face: [0, 0],
  'trois-quarts': [0.75, 0.12],
  profil: [Math.PI / 2, 0],
  'autre profil': [-Math.PI / 2, 0],
  dos: [Math.PI, 0],
  dessus: [Math.PI / 2, 1.45],
}

const COULEURS = { bout: 0x2fd65c, pli: 0x3f8cff, corps: 0xffc21a, os: 0xffffff, choisi: 0xff3d7f, fantome: 0x2a7fff }
/** À combien de pixels on attrape un point. */
const PRISE = 18
/** Un pied plus bas que ça est posé : il y reste quand on bouge le bassin. En mètres, à la cheville. */
const POSE = 0.22

const TENTACULES = new Set<string>(TOUS_AUX_TENTACULES.map((c) => c.nom))
const LAME = new Set<string>(TOUS_A_LA_LAME.map((c) => c.nom))
const formeDe = (anim: string): 'normale' | 'lame' | 'tentacules' =>
  LAME.has(anim) || /\blame\b/i.test(anim) ? 'lame' : TENTACULES.has(anim) || /tentacules/i.test(anim) ? 'tentacules' : 'normale'

const armeDe = (anim: string): Arme => (/couteau|Estoc|Taillade|Empoigne arme/i.test(anim) ? 'couteau' : /batte|Traine epaule/i.test(anim) ? 'batte' : /tuyau/i.test(anim) ? 'tuyau' : 'poings')

type Lecture = { evaluate(temps: number): ArrayLike<number> }

interface Acteur {
  readonly cle: string
  readonly figurant: Figurant
  /** Sa place dans l'image, avec ses effets : la fermer ne laisse rien de lui. */
  readonly loge: Loge
  readonly repos: { os: THREE.Object3D; place: THREE.Vector3; tour: THREE.Quaternion; taille: THREE.Vector3 }[]
  effets: EffetsDeScene | null
  forme: string
}

export class Vue {
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.05, 300)
  private readonly rendu: Rendu
  private readonly dessus: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly points = new THREE.Group()
  private readonly traits = new THREE.Group()
  private readonly orbite: OrbitControls
  private readonly anneaux: TransformControls
  /** Pour une main ou un pied : les anneaux qui le tournent, en plus des flèches qui le déplacent. */
  private readonly pivot: TransformControls
  private readonly prisePivot = new THREE.Object3D()
  private readonly prise = new THREE.Object3D()
  private acteur: Acteur | null = null
  private instant: Instant | null = null
  /** La pose d'origine de l'image montrée, avant la correction. */
  private readonly origine = new Map<string, THREE.Quaternion>()
  private readonly origineBassin = new THREE.Vector3()
  private fantome: THREE.Vector3[][] = []
  private poignees: { os: string; ou: THREE.Vector3 }[] = []
  private pistes: { clip: THREE.AnimationClip; lectures: { os: string; quoi: 'quaternion' | 'position' | 'scale'; lecture: Lecture }[] } | null = null
  private temps = 0
  choisi: string | null = null
  mode: 'deplacer' | 'tourner' = 'deplacer'

  constructor(
    toile: HTMLCanvasElement,
    private readonly calque: HTMLCanvasElement,
    private readonly retours: Retours,
  ) {
    this.rendu = new Rendu(toile, PLATEAU, 'haute')
    this.dessus = new THREE.WebGLRenderer({ canvas: calque, alpha: true, antialias: true })
    this.dessus.setClearColor(0, 0)
    this.orbite = new OrbitControls(this.camera, calque)
    this.orbite.zoomToCursor = true
    this.orbite.minDistance = 0.5
    this.orbite.maxDistance = 16
    this.orbite.target.set(0, 0.9, 0)
    this.regarder('trois-quarts')
    this.anneaux = new TransformControls(this.camera, calque)
    this.anneaux.setSize(0.8)
    this.pivot = new TransformControls(this.camera, calque)
    this.pivot.setMode('rotate')
    this.pivot.setSpace('local')
    this.pivot.setSize(0.65)
    this.pivot.showE = this.pivot.showXYZE = false
    this.scene.add(this.traits, this.points, this.prise, this.anneaux.getHelper(), this.prisePivot, this.pivot.getHelper())
    this.anneaux.addEventListener('dragging-changed', (e) => this.saisirLesAnneaux(e.value as boolean))
    this.anneaux.addEventListener('objectChange', () => this.tirerLesAnneaux())
    this.pivot.addEventListener('dragging-changed', (e) => this.saisirLePivot(e.value as boolean))
    this.pivot.addEventListener('objectChange', () => this.tournerLeBout())
    // Un seul des deux répond. Sur le point lui-même, on le déplace, même si un anneau vu de profil passe devant ;
    // ailleurs, là où un anneau et une flèche se croisent, l'anneau.
    calque.addEventListener('pointerdown', (e) => {
      const auCentre = !!this.choisi && this.sous(e) === this.choisi
      this.pivot.enabled = !auCentre
      this.anneaux.enabled = auCentre || this.pivot.axis === null
      this.saisir(e)
    }, { capture: true })
    addEventListener('pointerup', () => (this.pivot.enabled = this.anneaux.enabled = true))
  }

  regarder(angle: string): void {
    const [tour, hausse] = ANGLES[angle]!
    const loin = 4.6
    const { target } = this.orbite
    this.camera.position.set(Math.sin(tour) * Math.cos(hausse), Math.sin(hausse), Math.cos(tour) * Math.cos(hausse)).multiplyScalar(loin).add(target)
    this.orbite.update()
  }

  redimensionner(largeur: number, hauteur: number): void {
    if (!largeur || !hauteur) return
    const nettete = Math.min(devicePixelRatio, 2)
    this.rendu.redimensionner(largeur, hauteur, nettete)
    this.dessus.setPixelRatio(nettete)
    this.dessus.setSize(largeur, hauteur, false)
    this.camera.aspect = largeur / hauteur
    this.camera.updateProjectionMatrix()
  }

  /** Met ce perso à l'image, habillé pour cette animation. */
  montrer(modele: Modele, anim: string): void {
    const arme = modele.qui === 'ennemi' ? armeDe(anim) : ''
    const cle = `${modele.qui} ${arme}`
    if (this.acteur?.cle !== cle) {
      this.acteur?.effets?.fermer()
      this.acteur?.loge.fermer()
      this.acteur = this.habiller(modele, cle, arme as Arme)
    }
    const acteur = this.acteur
    const clip = modele.moule.animations.get(anim)!
    const { corps } = acteur.figurant
    this.pistes = {
      clip,
      lectures: clip.tracks.flatMap((piste) => {
        const [os = '', quoi] = piste.name.split('.') as [string, 'quaternion' | 'position' | 'scale']
        return corps.a(os) ? [{ os, quoi, lecture: (piste as unknown as { createInterpolant(): Lecture }).createInterpolant() }] : []
      }),
    }
    acteur.figurant.oublier?.()
  }

  private habiller(modele: Modele, cle: string, arme: Arme): Acteur {
    const { qui, moule } = modele
    const figurant = figurantDe(qui, moule, arme)
    const repos: Acteur['repos'] = []
    figurant.corps.modele.traverse((os) => repos.push({ os, place: os.position.clone(), tour: os.quaternion.clone(), taille: os.scale.clone() }))
    const loge = this.rendu.ouvrir()
    loge.habiter(figurant.corps)
    return { cle, figurant, loge, repos, effets: null, forme: 'normale' }
  }

  /** Ses bras deviennent lame ou tentacules, comme en combat. */
  private armer(acteur: Acteur, instant: Instant, dt: number): void {
    const { figurant } = acteur
    const { effets: faire, corps } = figurant
    if (!faire || !corps.moule.animations.has('Lame taille')) return
    const voulue = instant.forme === 'auto' ? formeDe(instant.anim) : instant.forme
    if (!acteur.effets && voulue === 'normale') return
    acteur.effets ??= faire({ loge: acteur.loge, terrain: null as never, son: new Son(), secouer: () => {} }, corps)
    if (voulue !== acteur.forme) {
      acteur.forme = voulue
      if (voulue === 'normale') acteur.effets.signal('forme', { genre: 'normale' })
      else {
        acteur.effets.signal('deja', { genre: voulue })
        acteur.effets.signal('tenue', { genre: 'humain' })
      }
    }
    const duree = this.pistes!.clip.duration || 1
    acteur.effets.avancer({ anim: instant.anim, place: Math.min(0.999, instant.t / duree), bras: null, cible: null, sol: 0, oeil: this.camera, dt })
  }

  /** La pose d'origine à cet instant, écrite sur le squelette. */
  private poserOrigine(acteur: Acteur, t: number): void {
    for (const { os, place, tour, taille } of acteur.repos) {
      os.position.copy(place)
      os.quaternion.copy(tour)
      os.scale.copy(taille)
    }
    const { corps } = acteur.figurant
    for (const { os, quoi, lecture } of this.pistes!.lectures) corps.os(os)[quoi].fromArray(lecture.evaluate(t) as number[])
  }

  private squelette(corps: Perso): THREE.Vector3[][] {
    corps.place.updateMatrixWorld(true)
    return SQUELETTE.map((chaine) => chaine.filter((n) => corps.a(n)).map((n) => corps.os(n).getWorldPosition(new THREE.Vector3())))
  }

  private poser(instant: Instant, dt: number): void {
    const acteur = this.acteur!
    const { corps } = acteur.figurant
    if (corps.moule.animations.has('Renversee')) emporter(corps.place, instant.anim, instant.t / (this.pistes!.clip.duration || 1))
    this.poserOrigine(acteur, instant.t)
    this.origine.clear()
    for (const nom of Object.keys(NOMS_DES_OS).concat('brasG', 'brasD', 'cuisseG', 'cuisseD')) if (corps.a(nom)) this.origine.set(nom, corps.os(nom).quaternion.clone())
    this.origineBassin.copy(corps.os('bassin').position)
    this.fantome = instant.fantome && !instant.original ? this.squelette(corps) : []
    if (!instant.original) instant.corriger((nom) => (corps.a(nom) ? corps.os(nom) : null))
    corps.place.updateMatrixWorld(true)
    acteur.figurant.apres?.(dt)
    corps.place.updateMatrixWorld(true)
  }

  dessiner(instant: Instant, dt: number): void {
    if (!this.acteur || !this.pistes) return
    this.instant = instant
    this.temps += dt
    this.orbite.update()
    this.camera.updateMatrixWorld(true)
    this.poser(instant, dt)
    this.armer(this.acteur, instant, dt)
    const { corps } = this.acteur.figurant
    this.rendu.dessiner(this.camera, { place: corps.place.position, entoure: false, eclair: sansEclair() }, REGLAGES, this.temps)
    this.reperer(instant)
    this.dessus.render(this.scene, this.camera)
  }

  private reperer(instant: Instant): void {
    const { corps } = this.acteur!.figurant
    this.points.visible = this.traits.visible = instant.reperes
    this.poignees = instant.reperes ? Object.keys(NOMS_DES_OS).filter((n) => corps.a(n)).map((os) => ({ os, ou: corps.os(os).getWorldPosition(new THREE.Vector3()) })) : []
    while (this.points.children.length < this.poignees.length) {
      const point = new THREE.Mesh(BOULE, new THREE.MeshBasicMaterial({ depthTest: false, transparent: true }))
      point.renderOrder = 2
      this.points.add(point)
    }
    const echelle = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    this.points.children.forEach((objet, i) => {
      const point = objet as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      const p = this.poignees[i]
      point.visible = p !== undefined
      if (!p) return
      point.position.copy(p.ou)
      const taille = BOUTS[p.os] || p.os === 'bassin' ? 1 : PLIS[p.os] ? 0.85 : 0.6
      point.scale.setScalar(taille * point.position.distanceTo(this.camera.position) * echelle * 0.024)
      point.material.color.setHex(this.choisi === p.os ? COULEURS.choisi : BOUTS[p.os] ? COULEURS.bout : PLIS[p.os] ? COULEURS.pli : p.os === 'bassin' ? COULEURS.corps : COULEURS.os)
      point.material.opacity = 0.92
    })
    for (const trait of this.traits.children as THREE.Line[]) {
      trait.geometry.dispose()
      ;(trait.material as THREE.Material).dispose()
    }
    this.traits.clear()
    for (const chaine of this.fantome) {
      this.traits.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(chaine), new THREE.LineBasicMaterial({ color: COULEURS.fantome, depthTest: false, transparent: true, opacity: 0.7 })))
    }

    if (!this.choisi || !instant.reperes || !corps.a(this.choisi)) return void (this.anneaux.detach(), this.pivot.detach())
    // Une main ou un pied : les flèches et les anneaux ensemble.
    const bout = !!BOUTS[this.choisi]
    if (bout) {
      if (!this.pivot.dragging) {
        corps.os(this.choisi).getWorldPosition(this.prisePivot.position)
        corps.os(this.choisi).getWorldQuaternion(this.prisePivot.quaternion)
      }
      this.pivot.attach(this.prisePivot)
      if (this.mode !== 'deplacer') this.mode = 'deplacer'
      this.anneaux.setSize(1.15)
    } else {
      this.pivot.detach()
      this.anneaux.setSize(0.8)
    }
    const tire = this.mode === 'deplacer' && (BOUTS[this.choisi] || PLIS[this.choisi] || this.choisi === 'bassin')
    this.anneaux.setMode(tire ? 'translate' : 'rotate')
    this.anneaux.setSpace(tire ? 'world' : 'local')
    if (!this.anneaux.dragging) {
      corps.os(this.choisi).getWorldPosition(this.prise.position)
      if (tire) this.prise.quaternion.identity()
      else corps.os(this.choisi).getWorldQuaternion(this.prise.quaternion)
    }
    this.anneaux.attach(this.prise)
  }

  /** Le point sous la souris. */
  private sous(e: PointerEvent): string | null {
    const cadre = this.calque.getBoundingClientRect()
    let mieux: string | null = null
    let ecart = PRISE
    for (const { os, ou } of this.poignees) {
      const v = ou.clone().project(this.camera)
      if (v.z > 1) continue
      const d = Math.hypot(((v.x + 1) / 2) * cadre.width - (e.clientX - cadre.left), ((1 - v.y) / 2) * cadre.height - (e.clientY - cadre.top))
      // Les bouts des membres passent devant : ce sont eux qu'on vise le plus souvent.
      const prefere = BOUTS[os] ? d - 4 : d
      if (d < PRISE && prefere < ecart) [mieux, ecart] = [os, prefere]
    }
    return mieux
  }

  private rayon(e: PointerEvent): THREE.Ray {
    const cadre = this.calque.getBoundingClientRect()
    const rayon = new THREE.Raycaster()
    rayon.setFromCamera(new THREE.Vector2(((e.clientX - cadre.left) / cadre.width) * 2 - 1, 1 - ((e.clientY - cadre.top) / cadre.height) * 2), this.camera)
    return rayon.ray
  }

  /**
   * Un membre ou le bassin se tire tout de suite : il suit la souris dans le plan face à la caméra, et la molette
   * l'éloigne ou l'approche. Un clic sans bouger le choisit, avec ses flèches ou ses anneaux.
   */
  private saisir(depart: PointerEvent): void {
    if (depart.button !== 0 || !this.instant?.reperes) return
    // Une flèche ou un anneau sous la souris passe avant le point qui se trouve derrière.
    if ((this.pivot.enabled && this.pivot.axis !== null) || (this.anneaux.enabled && this.anneaux.axis !== null)) return
    const os = this.sous(depart)
    if (!os) return
    depart.stopImmediatePropagation()
    depart.preventDefault()
    const tirable = !!(BOUTS[os] || PLIS[os] || os === 'bassin')
    let tirer: ((ou: THREE.Vector3) => void) | null = null
    const plan = new THREE.Plane()
    const decalage = new THREE.Vector3()
    let profondeur = 0
    let dernier = depart
    const viser = (e: PointerEvent) => this.rayon(e).intersectPlane(plan, new THREE.Vector3())
    const suivre = () => {
      const ou = viser(dernier)
      if (ou && tirer) tirer(ou.add(decalage).addScaledVector(plan.normal, profondeur))
    }
    const prendre = () => {
      this.choisi = os
      this.mode = 'deplacer'
      this.retours.choisir(os)
      tirer = this.prendre(os)
      if (!tirer) return
      const ici = this.acteur!.figurant.corps.os(os).getWorldPosition(new THREE.Vector3())
      plan.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(new THREE.Vector3()), ici)
      const ou = viser(depart)
      if (ou) decalage.subVectors(ici, ou)
    }
    const bouger = (e: PointerEvent) => {
      dernier = e
      if (!tirer) {
        if (!tirable || Math.hypot(e.clientX - depart.clientX, e.clientY - depart.clientY) < 3) return
        prendre()
      }
      suivre()
    }
    const molette = (e: WheelEvent) => {
      if (!tirable) return
      e.preventDefault()
      e.stopPropagation()
      if (!tirer) prendre()
      profondeur -= Math.sign(e.deltaY) * 0.03
      suivre()
    }
    const lacher = () => {
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', lacher)
      removeEventListener('pointercancel', lacher)
      removeEventListener('wheel', molette, { capture: true })
      if (tirer) this.retours.lacher()
      else {
        this.choisi = os
        this.mode = tirable ? 'deplacer' : 'tourner'
        this.retours.choisir(os)
      }
    }
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', lacher)
    addEventListener('pointercancel', lacher)
    addEventListener('wheel', molette, { capture: true, passive: false })
  }

  /** Prend un membre ou le bassin tel qu'on le voit. Rend de quoi le mener. */
  private prendre(nom: string): ((ou: THREE.Vector3) => void) | null {
    this.retours.prendre()
    // La page a pu se caler sur un point proche : on repart de la pose de cet instant-là.
    const instant = this.instant!
    this.poser(instant, 0)
    const { corps } = this.acteur!.figurant
    const cap = corps.place.rotation.y
    if (nom === 'bassin') return this.prendreLeBassin()
    const prise = new Prise(corps, nom, cap)
    return (ou) => {
      if (PLIS[nom]) prise.orienter(ou)
      else prise.amener(ou)
      for (const os of prise.noms) this.ecrire(os)
    }
  }

  private ecrire(os: string): void {
    const origine = this.origine.get(os)
    if (origine) this.retours.os(os, origine, this.acteur!.figurant.corps.os(os).quaternion.clone())
  }

  /** Le bassin bouge, les pieds posés restent où ils sont : la jambe se plie ou se tend. */
  private prendreLeBassin(): (ou: THREE.Vector3) => void {
    const { corps } = this.acteur!.figurant
    const bassin = corps.os('bassin')
    const depart = bassin.getWorldPosition(new THREE.Vector3())
    const poses = (['piedG', 'piedD'] as const)
      .map((pied) => ({ pied, ou: corps.os(pied).getWorldPosition(new THREE.Vector3()), os: BOUTS[pied]!.map((n) => ({ os: corps.os(n), tour: corps.os(n).quaternion.clone() })) }))
      .filter(({ ou }) => ou.y < POSE)
    return (ou) => {
      bassin.parent!.updateWorldMatrix(true, false)
      bassin.position.copy(bassin.parent!.worldToLocal(depart.clone().add(ou.clone().sub(depart))))
      bassin.updateWorldMatrix(false, true)
      this.retours.bassin(bassin.position.clone().sub(this.origineBassin))
      for (const pose of poses) {
        for (const { os, tour } of pose.os) os.quaternion.copy(tour)
        corps.place.updateMatrixWorld(true)
        const prise = new Prise(corps, pose.pied, corps.place.rotation.y)
        prise.amener(pose.ou)
        for (const os of prise.noms) this.ecrire(os)
      }
    }
  }

  private tirage: ((ou: THREE.Vector3) => void) | null = null

  private saisirLesAnneaux(oui: boolean): void {
    this.orbite.enabled = !oui
    if (!oui) {
      this.tirage = null
      this.retours.lacher()
      return
    }
    const os = this.choisi!
    if (this.anneaux.mode === 'translate') this.tirage = this.prendre(os)
    else {
      this.retours.prendre()
      this.poser(this.instant!, 0)
    }
  }

  /** On attrape un anneau d'une main ou d'un pied : le membre ne bouge pas, lui seul tourne. */
  private saisirLePivot(oui: boolean): void {
    this.orbite.enabled = !oui
    if (!oui) return this.retours.lacher()
    this.retours.prendre()
    this.poser(this.instant!, 0)
  }

  private tournerLeBout(): void {
    if (!this.pivot.dragging || !this.choisi) return
    orienterOs(this.acteur!.figurant.corps.os(this.choisi), this.prisePivot.quaternion)
    this.ecrire(this.choisi)
  }

  private tirerLesAnneaux(): void {
    if (!this.anneaux.dragging || !this.choisi) return
    if (this.tirage) return this.tirage(this.prise.position.clone())
    const os = this.acteur!.figurant.corps.os(this.choisi)
    orienterOs(os, this.prise.quaternion)
    this.ecrire(this.choisi)
  }
}

const REGLAGES = reglagesDeDepart()
const BOULE = new THREE.SphereGeometry(1, 14, 10)

/** Un corps tout neuf, habillé comme le jeu le montre. */
function figurantDe(qui: Modele['qui'], moule: Modele['moule'], arme: Arme): Figurant {
  let figurant: Figurant
  if (qui === 'premier' || qui === 'deuxieme') figurant = (PERSOS[qui] as FicheDePerso).figurant?.(moule) ?? { corps: new Perso(moule) }
  else if (qui === 'mannequin') figurant = { corps: new CorpsDeMannequin(moule) }
  else if (qui === 'ennemi') {
    const sort = hasard(4001)
    const dur = habillerEnnemi(recruter(arme, sort), arme, sort)
    figurant = { corps: new CorpsDEnnemi(moule.composer(dur.pieces, dur.teintes)) }
  } else {
    const { pieces, teintes } = habillerPassant(hasard(1009))
    figurant = { corps: new Perso(moule.composer(pieces, teintes)) }
  }
  return figurant
}

/** Un corps à part pour jouer l'aperçu : celui de l'image reste à sa place. */
export const corpsDApercu = ({ qui, moule }: Modele, anim: string): Perso => figurantDe(qui, moule, (qui === 'ennemi' ? armeDe(anim) : '') as Arme).corps
