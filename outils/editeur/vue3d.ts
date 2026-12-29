/**
 * Par-dessus l'image du jeu : les chemins, la caméra, les lumières et les articulations, qu'on attrape à la souris.
 * Et la vue libre, pour tourner autour de la scène.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { type Place, type Plan, type Point, type Qui, QUI, type RegardDuFilm, type Retouche, type Lampe, type Sol, type Prise as CameraPosee } from '../../src/cinematique/film/format'
import { ancre, CORPS, finDuPlan, marcheDe, partDe, placeDeLaCle, poseA, posesDe, rangDuPlan, suivre } from '../../src/cinematique/film/jouer'
import type { Contexte } from './contexte'
import { OS } from './panneau'
import type { Jouee } from './scenes'
import { angles, BOUTS, corpsIci, PLIS, poseEcrite, Prise, PriseDuCorps, repereDe } from './pose'
import { placeDuPoint } from './prises'
import type { Vol } from './vol'
import { arrondi, PISTES, ranger, type Type } from './pistes'

const COULEURS = { lui: 0xa68ee8, elle: 0xffa14a, oeil: 0x4fe0ff, vise: 0xffe14a, lampe: 0xfff3a0, os: 0xffffff, choisi: 0xff3d7f, tirer: 0x6dff8a, pli: 0x4aa8ff, corps: 0xffd23f, camera: 0x7fd4e8 }
/** Les caméras montrées dans la scène : celles à moins de tant de secondes de l'instant. */
const AUTOUR = 3
/** À combien de pixels on attrape un point. */
const PRISE = 16

interface Poignee {
  readonly id: string
  readonly couleur: number
  readonly taille: number
  lire(): THREE.Vector3
  /** Le tirer à la souris, s'il se tire. `tout` : avec Maj, tout ce qui va avec. */
  poser?(p: THREE.Vector3, tout: boolean): void
  clic?(): void
  /** L'os qu'on tire pour déplacer son membre : une main, un pied, un coude ou un genou. */
  readonly tirer?: string
}

export class Vue3D {
  /** La caméra de la vue libre. */
  readonly libre = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 600)
  private readonly webgl: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly orbite: OrbitControls
  private readonly anneaux: TransformControls
  private readonly prise = new THREE.Object3D()
  private readonly traits = new THREE.Group()
  private readonly points = new THREE.Group()
  private poignees: Poignee[] = []
  /** La poignée que tiennent les flèches, et l'os que tiennent les anneaux. */
  private tenue: string | null = null
  private enMain = false
  /** La main, le pied, le coude ou le genou choisi : ses flèches le déplacent. Et le membre qu'elles tiennent. */
  private membre: string | null = null
  private tiens: Prise | PriseDuCorps | null = null
  /** Les anneaux du perso entier : d'où ils sont partis, et de combien on a tourné, les tours compris. */
  private tourne: { depart: THREE.Quaternion; avant: number; total: number; angle: number } | null = null
  private maj = false
  private active = false
  /** Les repères se voient. */
  visibles = true
  /** « Regard » en cours : on clique qui regarde, puis quoi. */
  private visee: { qui?: Qui } | null = null
  /** Le perso que la vue libre suit quand il se déplace, et où il était. */
  private suivi: { qui: Qui; avant: THREE.Vector3 } | null = null

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly c: Contexte,
    private readonly scenario: () => Jouee,
  ) {
    this.webgl = new THREE.WebGLRenderer({ canvas: toile, alpha: true, antialias: true })
    this.webgl.setClearColor(0, 0)
    this.orbite = new OrbitControls(this.libre, toile)
    this.orbite.enabled = false
    this.orbite.zoomToCursor = true
    this.anneaux = new TransformControls(this.libre, toile)
    this.anneaux.setSize(0.75)
    this.scene.add(this.traits, this.points, this.prise, this.anneaux.getHelper())
    this.anneaux.addEventListener('dragging-changed', (e) => {
      this.enMain = e.value as boolean
      this.orbite.enabled = this.active && !this.enMain
      if (this.enMain) {
        if (this.membre && this.anneaux.mode === 'translate') this.tiens = this.prendre(this.membre)
        else c.carnet.retenir()
        const r = this.retoucheChoisie()
        const axe = 'XYZ'.indexOf(this.anneaux.axis ?? '-')
        this.tourne = r && c.os === CORPS && axe >= 0 ? { depart: this.prise.quaternion.clone(), avant: 0, total: 0, angle: corpsIci(r, c.t).tour[axe]! } : null
        return
      }
      this.tiens = null
      c.carnet.finir()
      // Le panneau montre les angles qu'on vient de changer.
      if (this.membre) c.choisir(c.choix)
    })
    this.anneaux.addEventListener('objectChange', () => this.tire())
    addEventListener('keydown', (e) => (this.maj = e.shiftKey))
    addEventListener('keyup', (e) => (this.maj = e.shiftKey))
    // Avant la vue libre et les anneaux : sur une main, un pied, un coude ou un genou, c'est le membre qu'on tire.
    toile.addEventListener('pointerdown', (e) => this.saisir(e), { capture: true })
    toile.addEventListener('pointerdown', (e) => this.cliquer(e))
  }

  get vueLibre(): boolean {
    return this.active
  }

  /** Passe en vue libre depuis l'image qu'on a sous les yeux, ou revient à la caméra du film. */
  liberer(oui: boolean): void {
    const vue = this.scenario().vue
    if (oui && !this.active && vue) {
      this.libre.position.set(...vue.oeil)
      this.orbite.target.set(...vue.vise)
      this.libre.fov = vue.champ
      this.libre.updateProjectionMatrix()
      this.orbite.update()
    }
    this.active = oui
    this.orbite.enabled = oui
    if (!oui) this.suivi = null
    else this.autour()
  }

  private corps(qui: Qui) {
    return this.scenario().acteurs[qui].figurant.corps
  }

  /** En vue libre avec une pose choisie, on tourne autour de celui qu'on retouche, et on le suit. */
  autour(): void {
    const qui = this.retoucheChoisie()?.qui
    if (!this.active || !qui || this.suivi?.qui === qui) return
    this.corps(qui).os('torse').getWorldPosition(this.orbite.target)
    this.orbite.update()
    this.suivi = { qui, avant: this.corps(qui).place.position.clone() }
  }

  /** Celui que le gros plan montre, s'il y en a un. */
  get enGrosPlan(): Qui | null {
    return this.suivi && this.libre.position.distanceTo(this.orbite.target) < 4 ? this.suivi.qui : null
  }

  /** De près, un peu de trois quarts face à lui. */
  grosPlan(qui: Qui): void {
    const { place } = this.corps(qui)
    this.corps(qui).os('torse').getWorldPosition(this.orbite.target)
    const cap = place.rotation.y + 0.55
    this.libre.position.copy(this.orbite.target).add(new THREE.Vector3(Math.sin(cap) * 2.6, 0.3, Math.cos(cap) * 2.6))
    this.libre.fov = 40
    this.libre.updateProjectionMatrix()
    this.orbite.update()
    this.suivi = { qui, avant: place.position.clone() }
  }

  /** Commence ou abandonne « Regard ». */
  regard(oui = !this.visee): void {
    this.visee = oui ? {} : null
    if (oui) this.visibles = true
    this.c.dire(oui ? 'Clique la tête de celui qui regarde.' : '')
  }

  get viseUnRegard(): boolean {
    return this.visee !== null
  }

  cadrage(): { oeil: Point; vise: Point; champ: number } | null {
    if (!this.active) return null
    return { oeil: this.libre.position.toArray() as Point, vise: this.orbite.target.toArray() as Point, champ: this.libre.fov }
  }

  /** La vue libre se déplace, et le point autour duquel elle tourne avec elle. */
  voler(vol: Vol, dt: number): void {
    if (!this.active) return
    const pas = vol.pas(dt, this.libre)
    if (!pas) return
    this.libre.position.add(pas)
    this.orbite.target.add(pas)
    this.orbite.update()
  }

  redimensionner(largeur: number, hauteur: number): void {
    this.webgl.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.webgl.setSize(largeur, hauteur, false)
    this.libre.aspect = largeur / hauteur
    this.libre.updateProjectionMatrix()
  }

  /** La vue libre prend la caméra du jeu. */
  placer(oeil: THREE.PerspectiveCamera): void {
    if (!this.active) return
    if (this.suivi) {
      const ici = this.corps(this.suivi.qui).place.position
      const pas = ici.clone().sub(this.suivi.avant)
      this.suivi.avant.copy(ici)
      this.libre.position.add(pas)
      this.orbite.target.add(pas)
      this.libre.updateMatrixWorld()
    }
    oeil.position.copy(this.libre.position)
    oeil.quaternion.copy(this.libre.quaternion)
    if (oeil.view?.enabled) oeil.clearViewOffset()
    if (oeil.fov !== this.libre.fov) {
      oeil.fov = this.libre.fov
      oeil.updateProjectionMatrix()
    }
    oeil.updateMatrixWorld(true)
  }

  dessiner(oeil: THREE.PerspectiveCamera): void {
    this.anneaux.camera = oeil
    this.refaire()
    this.webgl.render(this.scene, oeil)
  }

  /** La poignée sous la souris. */
  private sous(e: PointerEvent, parmi: readonly Poignee[], prise = PRISE): Poignee | null {
    const cadre = this.toile.getBoundingClientRect()
    let mieux: Poignee | null = null
    let ecart = prise
    for (const p of parmi) {
      const v = p.lire().project(this.anneaux.camera)
      if (v.z > 1) continue
      const d = Math.hypot(((v.x + 1) / 2) * cadre.width - (e.clientX - cadre.left), ((1 - v.y) / 2) * cadre.height - (e.clientY - cadre.top))
      if (d < ecart) [mieux, ecart] = [p, d]
    }
    return mieux
  }

  private rayon(e: PointerEvent): THREE.Raycaster {
    const cadre = this.toile.getBoundingClientRect()
    const rayon = new THREE.Raycaster()
    rayon.setFromCamera(new THREE.Vector2(((e.clientX - cadre.left) / cadre.width) * 2 - 1, 1 - ((e.clientY - cadre.top) / cadre.height) * 2), this.anneaux.camera as THREE.PerspectiveCamera)
    return rayon
  }

  private cliquer(e: PointerEvent): void {
    if (e.button !== 0 || this.visee || this.anneaux.axis !== null || !this.visibles) return
    const mieux = this.sous(e, this.poignees)
    if (!mieux) return
    mieux.clic?.()
    this.tenue = mieux.poser ? mieux.id : null
  }

  private saisir(e: PointerEvent): void {
    if (e.button !== 0 || !this.visibles) return
    if (this.visee) {
      // Ailleurs que sur une tête, la vue libre tourne comme d'habitude : c'est au lâcher sans avoir bougé qu'on vise.
      const [x, y] = [e.clientX, e.clientY]
      addEventListener('pointerup', (fin) => Math.hypot(fin.clientX - x, fin.clientY - y) < 4 && this.viser(fin), { once: true })
      return
    }
    // Une flèche sous la souris passe avant le point qui se trouve derrière elle.
    if (['X', 'Y', 'Z', 'XY', 'YZ', 'XZ'].includes(this.anneaux.axis ?? '')) return
    const poignee = this.sous(e, this.poignees.filter((p) => p.tirer))
    if (!poignee) return
    e.stopImmediatePropagation()
    e.preventDefault()
    this.tirerLeMembre(e, poignee)
  }

  /** Prend un membre tel qu'on le voit, à un instant où la retouche est entière. */
  private prendre(os: string): Prise | PriseDuCorps | null {
    const { c } = this
    const retouche = this.retoucheChoisie()
    if (!retouche) return null
    c.pause()
    c.carnet.retenir()
    // Un bloc plus court que ses deux fondus ne serait jamais entier : ils se raccourcissent.
    retouche.fondu = Math.min(retouche.fondu, Math.floor(((retouche.a - retouche.de) / 2) * 100) / 100)
    const [de, a] = [retouche.de + retouche.fondu, retouche.a - retouche.fondu]
    if (partDe(retouche, c.t) < 0.999) c.aller(Math.min(a - 1e-3, Math.max(de, c.t)))
    this.caler()
    c.os = null
    this.membre = os
    if (os === CORPS) return new PriseDuCorps(retouche, c.t, c.ou(c.t)[retouche.qui].cap, this.auDessus(retouche.qui))
    return new Prise(c.film, retouche, PLIS[os] ?? os, this.corps(retouche.qui), c.t, c.ou(c.t)[retouche.qui].cap, () => this.caler())
  }

  /**
   * La scène se remet à l'instant montré. Elle remet alors sa caméra à elle : en vue libre on y repose la nôtre, sinon la
   * souris viserait depuis la mauvaise.
   */
  private caler(): void {
    this.scenario().caler(this.c.t)
    this.placer(this.anneaux.camera as THREE.PerspectiveCamera)
  }

  /** La poignée du perso entier : au-dessus de ses hanches, même quand il a la tête en bas. */
  private auDessus(qui: Qui): THREE.Vector3 {
    const ici = this.corps(qui).os('bassin').getWorldPosition(new THREE.Vector3())
    ici.y += 1
    return ici
  }

  /** Le membre qu'on tient va là : par son bout, ou par son coude ou son genou. */
  private mener(prise: Prise | PriseDuCorps, os: string, ou: THREE.Vector3): void {
    if (PLIS[os] && prise instanceof Prise) prise.orienter(ou)
    else prise.amener(ou)
    this.c.carnet.touche('vue')
  }

  /**
   * Le point tiré suit la souris, dans le plan face à la caméra ; la molette l'éloigne ou l'approche. Un clic sans bouger
   * lui donne ses flèches.
   */
  private tirerLeMembre(depart: PointerEvent, poignee: Poignee): void {
    const { c } = this
    const os = poignee.tirer!
    let prise: Prise | PriseDuCorps | null = null
    let dernier = depart
    let profondeur = 0
    const plan = new THREE.Plane()
    const decalage = new THREE.Vector3()
    const viser = (e: PointerEvent) => this.rayon(e).ray.intersectPlane(plan, new THREE.Vector3())
    const suivre = () => {
      const ou = viser(dernier)
      if (ou && prise) this.mener(prise, os, ou.add(decalage).addScaledVector(plan.normal, profondeur))
    }
    const prendre = () => {
      prise = this.prendre(os)
      if (!prise) return
      const { qui } = this.retoucheChoisie()!
      const ici = os === CORPS ? this.auDessus(qui) : this.corps(qui).os(os).getWorldPosition(new THREE.Vector3())
      plan.setFromNormalAndCoplanarPoint(this.anneaux.camera.getWorldDirection(new THREE.Vector3()), ici)
      const ou = viser(depart)
      if (ou) decalage.subVectors(ici, ou)
    }
    const bouger = (e: PointerEvent) => {
      dernier = e
      if (!prise) {
        if (Math.hypot(e.clientX - depart.clientX, e.clientY - depart.clientY) < 3) return
        prendre()
      }
      suivre()
    }
    const molette = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (!prise) prendre()
      profondeur -= Math.sign(e.deltaY) * 0.03
      suivre()
    }
    const lacher = () => {
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', lacher)
      removeEventListener('wheel', molette, { capture: true })
      if (!prise) poignee.clic?.()
      else {
        c.carnet.finir()
        c.choisir(c.choix)
      }
    }
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', lacher)
    addEventListener('wheel', molette, { capture: true, passive: false })
  }

  /** « Regard » : le premier clic dit qui, le second quoi. */
  private viser(e: PointerEvent): void {
    const { c, visee } = this
    if (!visee) return
    const tete = this.sous(e, this.poignees, 34)?.id
    if (!visee.qui) {
      const qui = QUI.find((q) => tete === `tete-${q}`)
      if (!qui) return
      visee.qui = qui
      c.dire('Clique ce qu’il regarde : l’autre, un endroit, ou de nouveau sa tête pour la caméra.')
      return
    }
    const qui = visee.qui
    const autre = qui === 'lui' ? 'elle' : 'lui'
    let vers: RegardDuFilm['vers']
    if (tete === `tete-${autre}`) vers = 'autre'
    else if (tete === `tete-${qui}` || tete === 'camera') vers = 'camera'
    else {
      // Un endroit : à la distance de l'autre, face à la caméra.
      const loin = this.corps(autre).os('tete').getWorldPosition(new THREE.Vector3())
      const plan = new THREE.Plane().setFromNormalAndCoplanarPoint(this.anneaux.camera.getWorldDirection(new THREE.Vector3()), loin)
      const ou = this.rayon(e).ray.intersectPlane(plan, new THREE.Vector3())
      if (!ou) return
      vers = ou.toArray().map(arrondi) as Point
    }
    const piste = PISTES.find((p) => p.type === 'regard' && p.qui === qui)!
    let regard = c.film.regards.find((r) => r.qui === qui && c.t >= r.de && c.t < r.a)
    c.carnet.modifier('carnet', (film) => {
      if (!regard) {
        // Assez tôt pour que sa tête y soit déjà à l'instant cliqué.
        const de = arrondi(Math.max(0, c.t - 0.6))
        regard = { de, a: arrondi(Math.min(film.duree, c.t + 2)), qui, vers, force: 1 }
        film.regards.push(regard)
        ranger(piste, film)
      } else regard.vers = vers
    })
    this.visee = null
    c.choisir({ piste, element: regard! })
    c.dire('Regard posé : étire son bloc pour qu’il dure plus longtemps.')
  }

  /** Les flèches ou les anneaux viennent de bouger. */
  private tire(): void {
    const { c } = this
    const retouche = this.retoucheChoisie()
    if (retouche && c.os === CORPS && this.anneaux.mode === 'rotate') return this.tournerLeCorps(retouche)
    if (retouche && c.os && this.anneaux.mode === 'rotate') {
      const tour = repereDe(retouche, c.t, c.ou(c.t)[retouche.qui].cap).invert().multiply(this.prise.quaternion)
      c.carnet.retenir()
      // On retrouve la retouche dans le film : « annuler » a pu le remplacer.
      poseEcrite(retouche, c.t)[c.os] = angles(tour)
      c.carnet.touche('vue')
      return
    }
    if (this.tiens) return this.mener(this.tiens, this.membre!, this.prise.position)
    const poignee = this.poignees.find((p) => p.id === this.tenue)
    if (!poignee?.poser) return
    c.carnet.retenir()
    poignee.poser(this.prise.position, this.maj)
    c.carnet.touche('vue')
  }

  /** On ajoute de combien l'anneau a tourné depuis l'image d'avant : passé un demi-tour, il continue. */
  private tournerLeCorps(retouche: Retouche): void {
    const { tourne } = this
    const axe = 'XYZ'.indexOf(this.anneaux.axis ?? '-')
    if (!tourne || axe < 0) return
    const ecart = tourne.depart.clone().invert().multiply(this.prise.quaternion)
    const angle = 2 * Math.atan2([ecart.x, ecart.y, ecart.z][axe]!, ecart.w) * THREE.MathUtils.RAD2DEG
    tourne.total += ((((angle - tourne.avant) % 360) + 540) % 360) - 180
    tourne.avant = angle
    this.c.carnet.retenir()
    const ici = corpsIci(retouche, this.c.t)
    const pose = poseEcrite(retouche, this.c.t)
    pose[CORPS] ??= ici.tour
    pose[CORPS][axe] = Math.round(tourne.angle + tourne.total)
    this.c.carnet.touche('vue')
  }

  private retoucheChoisie(): Retouche | null {
    const { choix } = this.c
    return choix?.piste.type === 'retouche' ? (choix.element as Retouche) : null
  }

  private choisirDans(type: Type, element: unknown, qui?: Qui): void {
    const piste = this.c.pistes.find((p) => p.type === type && (!qui || p.qui === qui))!
    this.c.choisir({ piste, element: element as never })
  }

  /** Les points qu'on peut attraper maintenant. */
  private lister(): Poignee[] {
    const { c } = this
    const { film, choix } = c
    const poignees: Poignee[] = []
    const v = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2])
    const ou = c.ou(c.t)

    if (this.visee) {
      for (const qui of QUI) {
        const tete = this.corps(qui).os('tete')
        poignees.push({ id: `tete-${qui}`, couleur: this.visee.qui === qui ? COULEURS.choisi : COULEURS[qui], taille: 1.5, lire: () => tete.getWorldPosition(new THREE.Vector3()) })
      }
      const vue = this.scenario().vue
      if (this.active && this.visee.qui && vue) poignees.push({ id: 'camera', couleur: COULEURS.oeil, taille: 1.2, lire: () => v(vue.oeil) })
      return poignees
    }

    // En vue libre, les caméras posées autour de cet instant : un point chacune, à cliquer.
    const retouche = this.retoucheChoisie()
    const cameras = this.active && !retouche ? c.pistes.find((p) => p.type === 'prise') : undefined
    for (const element of cameras?.liste(film) ?? []) {
      const prise = element as CameraPosee
      if (element !== choix?.element && Math.abs(prise.t - c.t) > AUTOUR) continue
      poignees.push({
        id: `camera-${prise.t}`,
        couleur: element === choix?.element ? COULEURS.choisi : COULEURS.camera,
        taille: element === choix?.element ? 1.4 : 1,
        lire: () => v(placeDuPoint(prise, 'oeil', c.ancre)),
        clic: () => c.choisir({ piste: cameras!, element }),
      })
    }

    if (retouche) {
      const { corps } = this.scenario().acteurs[retouche.qui].figurant
      poignees.push({
        id: 'os-corps',
        couleur: c.os === CORPS || this.membre === CORPS ? COULEURS.choisi : COULEURS.corps,
        taille: 1.3,
        tirer: CORPS,
        lire: () => this.auDessus(retouche.qui),
        clic: () => {
          c.os = CORPS
          this.membre = null
          c.choisir(c.choix)
        },
      })
      for (const os of Object.keys(OS)) {
        if (!corps.a(os)) continue
        const tirer = BOUTS[os] || PLIS[os] ? os : undefined
        const sorte = BOUTS[os] ? COULEURS.tirer : PLIS[os] ? COULEURS.pli : posesDe(retouche).some((p) => p.os[os]) ? COULEURS.vise : COULEURS.os
        poignees.push({
          id: `os-${os}`,
          couleur: c.os === os || this.membre === os ? COULEURS.choisi : sorte,
          taille: tirer ? 0.95 : 0.55,
          tirer,
          lire: () => corps.os(os).getWorldPosition(new THREE.Vector3()),
          // Un clic sur un membre lui donne ses flèches ; sur le reste, des anneaux. Les anneaux d'un membre se prennent dans le panneau.
          clic: () => {
            c.os = tirer ? null : os
            this.membre = tirer ?? null
            c.choisir(c.choix)
          },
        })
      }
      return poignees
    }

    // Une scène écrite en partition : rien d'autre que les poses ne s'y tire.
    if (!c.modifiable) return poignees

    // Où ils sont : un clic choisit ce qu'ils font à cet instant.
    if (this.active && choix?.piste.type !== 'place') {
      for (const qui of QUI) {
        const places = film.acteurs[qui].places
        const ici = places.filter((p, i) => i === 0 || c.t >= p.de).pop()!
        poignees.push({ id: `qui-${qui}`, couleur: COULEURS[qui], taille: 1.2, lire: () => v([ou[qui].x, ou[qui].y + 0.02, ou[qui].z]), clic: () => this.choisirDans('place', ici, qui) })
      }
    }

    if (choix?.piste.type === 'place') {
      const p = choix.element as Place
      const qui = choix.piste.qui!
      const couleur = COULEURS[qui]
      if (p.ou) {
        const place = p.ou
        poignees.push({ id: 'place', couleur, taille: 1.3, lire: () => v(place), poser: (q) => Object.assign(place, q.toArray().map(arrondi)) })
      }
      if (p.posture === 'marche') {
        const points: Sol[] = [...(p.depart ? [p.depart] : []), ...p.par!]
        const y = p.y ?? ou[qui].y
        points.forEach((point, i) =>
          poignees.push({
            id: `chemin-${i}`,
            couleur,
            taille: 1,
            lire: () => v([point[0], y + 0.03, point[1]]),
            poser: (q, tout) => {
              const [dx, dz] = [q.x - point[0], q.z - point[1]]
              for (const autre of tout ? points : [point]) {
                autre[0] = arrondi(autre[0] + dx)
                autre[1] = arrondi(autre[1] + dz)
              }
            },
          }),
        )
      }
    }

    const plan = choix?.piste.type === 'plan' ? (choix.element as Plan) : null
    if (plan) {
      const rang = film.camera.indexOf(plan)
      const fin = finDuPlan(film, rang)
      for (const canal of ['oeil', 'vise'] as const) {
        plan[canal].forEach((cle, i) => {
          const la = () => c.ou(Math.min(plan.de + cle.u * (fin - plan.de), film.duree - 0.01))
          poignees.push({
            id: `${canal}-${i}`,
            couleur: COULEURS[canal],
            taille: i === 0 ? 1.1 : 0.85,
            lire: () => v(placeDeLaCle(cle, la())),
            poser: (q) => {
              const zero = ancre(cle.en, la())
              cle.p = q.toArray().map((x, axe) => arrondi(x - zero[axe]!)) as Point
            },
          })
        })
      }
    } else if (this.active) {
      const vue = this.scenario().vue
      if (vue) poignees.push({ id: 'camera', couleur: COULEURS.oeil, taille: 1, lire: () => v(vue.oeil), clic: () => this.choisirDans('plan', film.camera[rangDuPlan(film, c.t)]) })
    }

    const lampes = choix?.piste.type === 'lampe' ? [choix.element as Lampe] : this.active ? film.lampes.filter((l) => c.t >= l.de && c.t < l.a) : []
    lampes.forEach((l, i) =>
      poignees.push({
        id: `lampe-${i}`,
        couleur: COULEURS.lampe,
        taille: 0.9,
        lire: () => v(l.en),
        ...(choix?.element === l ? { poser: (q: THREE.Vector3) => (l.en = q.toArray().map(arrondi) as Point) } : { clic: () => this.choisirDans('lampe', l) }),
      }),
    )

    if (choix?.piste.type === 'regard') {
      const r = choix.element as RegardDuFilm
      if (Array.isArray(r.vers)) {
        const vers = r.vers
        poignees.push({ id: 'regard', couleur: COULEURS.choisi, taille: 1, lire: () => v(vers), poser: (q) => Object.assign(vers, q.toArray().map(arrondi)) })
      }
    }
    return poignees
  }

  private ligne(points: readonly THREE.Vector3[], couleur: number, opacite: number): void {
    const trait = new THREE.Line(new THREE.BufferGeometry().setFromPoints([...points]), new THREE.LineBasicMaterial({ color: couleur, transparent: true, opacity: opacite, depthTest: false }))
    this.traits.add(trait)
  }

  /** Les chemins, et ce que fait la caméra pendant le plan. */
  private tracer(): void {
    for (const objet of this.traits.children) {
      ;(objet as THREE.Line).geometry.dispose()
      ;((objet as THREE.Line).material as THREE.Material).dispose()
    }
    this.traits.clear()
    const { c } = this
    const { film, choix } = c
    // Une caméra choisie : le trait de ce qu'elle regarde.
    if (this.active && choix?.piste.type === 'prise') {
      const prise = choix.element as CameraPosee
      const bout = (canal: 'oeil' | 'vise') => new THREE.Vector3(...placeDuPoint(prise, canal, c.ancre))
      this.ligne([bout('oeil'), bout('vise')], COULEURS.camera, 0.8)
    }
    // De près, les traits de la caméra passeraient sur les visages.
    if (this.retoucheChoisie() || this.visee || this.suivi || !c.modifiable) return
    const ou = c.ou(c.t)
    for (const qui of QUI) {
      if (!this.active && !(choix?.piste.type === 'place' && choix.piste.qui === qui)) continue
      const places = film.acteurs[qui].places
      places.forEach((p, i) => {
        if (p.posture !== 'marche') return
        const avant = i > 0 ? this.c.ou(p.de)[qui] : null
        const chemin = marcheDe(p, avant)
        const y = (p.y ?? avant?.y ?? ou[qui].y) + 0.04
        const points: THREE.Vector3[] = []
        for (let s = 0; s <= chemin.long + 0.19; s += 0.2) {
          const d = chemin.en(Math.min(s, chemin.long))
          points.push(new THREE.Vector3(d.x, y, d.z))
        }
        this.ligne(points, COULEURS[qui], choix?.element === p ? 1 : 0.4)
      })
    }
    const vue = this.scenario().vue
    if (!vue) return
    const plan = choix?.piste.type === 'plan' ? (choix.element as Plan) : this.active ? film.camera[rangDuPlan(film, c.t)]! : null
    if (!plan) return
    const fin = finDuPlan(film, film.camera.indexOf(plan))
    for (const canal of ['oeil', 'vise'] as const) {
      const points = Array.from({ length: 25 }, (_, i) => new THREE.Vector3(...suivre(plan[canal], i / 24, c.ou(Math.min(plan.de + (i / 24) * (fin - plan.de), film.duree - 0.01)))))
      this.ligne(points, COULEURS[canal], 0.75)
    }
    if (!this.active) return
    // La caméra à cet instant : une pyramide qui montre ce qu'elle cadre.
    const oeil = new THREE.PerspectiveCamera(vue.champ, 16 / 9)
    oeil.position.set(...vue.oeil)
    oeil.lookAt(...vue.vise)
    oeil.updateMatrixWorld(true)
    const loin = Math.min(2.2, oeil.position.distanceTo(new THREE.Vector3(...vue.vise)))
    const h = Math.tan(THREE.MathUtils.degToRad(vue.champ / 2)) * loin
    const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3((x! * h * 16) / 9, y! * h, -loin).applyMatrix4(oeil.matrixWorld))
    for (const coin of coins) this.ligne([oeil.position, coin], COULEURS.oeil, 0.9)
    this.ligne([...coins, coins[0]!], COULEURS.oeil, 0.9)
  }

  private refaire(): void {
    const { c } = this
    this.traits.visible = this.points.visible = this.visibles
    if (!this.visibles) {
      this.anneaux.detach()
      return
    }
    this.tracer()
    this.poignees = this.lister()
    while (this.points.children.length < this.poignees.length) {
      const point = new THREE.Mesh(BOULE, new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.9 }))
      point.renderOrder = 2
      this.points.add(point)
    }
    const oeil = this.anneaux.camera as THREE.PerspectiveCamera
    this.points.children.forEach((objet, i) => {
      const point = objet as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      const p = this.poignees[i]
      point.visible = p !== undefined
      if (!p) return
      point.position.copy(p.lire())
      // La même taille à l'écran, de près comme de loin.
      point.scale.setScalar(p.taille * point.position.distanceTo(oeil.position) * Math.tan(THREE.MathUtils.degToRad(oeil.fov / 2)) * 0.022)
      point.material.color.setHex(p.couleur)
    })

    const retouche = this.retoucheChoisie()
    if (this.visee) return void this.anneaux.detach()
    // Les flèches d'un membre, dans son repère à lui : de côté, en haut, vers l'avant.
    if (retouche && this.membre && !c.os) {
      this.anneaux.setMode('translate')
      this.anneaux.setSpace('local')
      if (!this.enMain) {
        // Le perso entier n'est pas un os : ses flèches sont sur sa poignée.
        if (this.membre === CORPS) this.prise.position.copy(this.auDessus(retouche.qui))
        else this.corps(retouche.qui).os(this.membre).getWorldPosition(this.prise.position)
        this.prise.quaternion.setFromAxisAngle(HAUT, c.ou(c.t)[retouche.qui].cap)
      }
      this.anneaux.attach(this.prise)
      return
    }
    if (retouche && c.os) {
      const { corps } = this.scenario().acteurs[retouche.qui].figurant
      const os = c.os === CORPS ? 'bassin' : c.os
      if (!corps.a(os)) return void this.anneaux.detach()
      this.anneaux.setMode('rotate')
      this.anneaux.setSpace('local')
      if (!this.enMain) {
        corps.os(os).getWorldPosition(this.prise.position)
        const tour = poseA(retouche, c.t).get(c.os) ?? new THREE.Quaternion()
        this.prise.quaternion.copy(repereDe(retouche, c.t, c.ou(c.t)[retouche.qui].cap)).multiply(tour)
      }
      this.anneaux.attach(this.prise)
      return
    }
    const tenue = this.poignees.find((p) => p.id === this.tenue && p.poser)
    if (!tenue) return void this.anneaux.detach()
    this.anneaux.setMode('translate')
    this.anneaux.setSpace('world')
    if (!this.enMain) {
      this.prise.position.copy(tenue.lire())
      this.prise.quaternion.identity()
    }
    this.anneaux.attach(this.prise)
  }

  /** On a choisi autre chose : les flèches lâchent. */
  lacher(): void {
    this.tenue = null
    this.membre = null
  }
}

const BOULE = new THREE.SphereGeometry(1, 14, 10)
const HAUT = new THREE.Vector3(0, 1, 0)
