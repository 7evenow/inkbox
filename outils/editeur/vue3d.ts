/**
 * Par-dessus l'image du jeu : les chemins, la caméra, les lumières et les articulations, qu'on attrape à la souris.
 * Et la vue libre, pour tourner autour de la scène.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import type { Cinematique } from '../../src/cinematique/cinematique'
import { type Place, type Plan, type Point, type Qui, QUI, type RegardDuFilm, type Retouche, type Lampe, type Sol } from '../../src/cinematique/film/format'
import { ancre, finDuPlan, marcheDe, placeDeLaCle, rangDuPlan, suivre } from '../../src/cinematique/film/jouer'
import type { Contexte } from './contexte'
import { OS } from './panneau'
import { arrondi, PISTES, type Type } from './pistes'

const COULEURS = { lui: 0xa68ee8, elle: 0xffa14a, oeil: 0x4fe0ff, vise: 0xffe14a, lampe: 0xfff3a0, os: 0xffffff, choisi: 0xff3d7f }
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
  private maj = false
  private active = false
  /** Les repères se voient. */
  visibles = true

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly c: Contexte,
    private readonly scenario: () => Cinematique,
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
      if (this.enMain) c.carnet.retenir()
      else c.carnet.finir()
    })
    this.anneaux.addEventListener('objectChange', () => this.tire())
    addEventListener('keydown', (e) => (this.maj = e.shiftKey))
    addEventListener('keyup', (e) => (this.maj = e.shiftKey))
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
  }

  cadrage(): { oeil: Point; vise: Point; champ: number } | null {
    if (!this.active) return null
    return { oeil: this.libre.position.toArray() as Point, vise: this.orbite.target.toArray() as Point, champ: this.libre.fov }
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

  private cliquer(e: PointerEvent): void {
    if (e.button !== 0 || this.anneaux.axis !== null || !this.visibles) return
    const cadre = this.toile.getBoundingClientRect()
    const oeil = this.anneaux.camera
    let mieux: Poignee | null = null
    let ecart = PRISE
    for (const p of this.poignees) {
      const v = p.lire().project(oeil)
      if (v.z > 1) continue
      const d = Math.hypot(((v.x + 1) / 2) * cadre.width - (e.clientX - cadre.left), ((1 - v.y) / 2) * cadre.height - (e.clientY - cadre.top))
      if (d < ecart) [mieux, ecart] = [p, d]
    }
    if (!mieux) return
    mieux.clic?.()
    this.tenue = mieux.poser ? mieux.id : null
  }

  /** Les flèches ou les anneaux viennent de bouger. */
  private tire(): void {
    const { c } = this
    const retouche = this.retoucheChoisie()
    if (retouche && c.os && this.anneaux.mode === 'rotate') {
      const cap = c.ou(c.t)[retouche.qui].cap
      const tour = new THREE.Quaternion().setFromAxisAngle(HAUT, cap).invert().multiply(this.prise.quaternion)
      const angles = new THREE.Euler().setFromQuaternion(tour, 'YXZ')
      const os = c.os
      c.carnet.retenir()
      // On retrouve la retouche dans le film : « annuler » a pu le remplacer.
      retouche.os[os] = [angles.x, angles.y, angles.z].map((a) => Math.round(a * THREE.MathUtils.RAD2DEG * 10) / 10) as Point
      c.carnet.touche('vue')
      return
    }
    const poignee = this.poignees.find((p) => p.id === this.tenue)
    if (!poignee?.poser) return
    c.carnet.retenir()
    poignee.poser(this.prise.position, this.maj)
    c.carnet.touche('vue')
  }

  private retoucheChoisie(): Retouche | null {
    const { choix } = this.c
    return choix?.piste.type === 'retouche' ? (choix.element as Retouche) : null
  }

  private choisirDans(type: Type, element: unknown, qui?: Qui): void {
    const piste = PISTES.find((p) => p.type === type && (!qui || p.qui === qui))!
    this.c.choisir({ piste, element: element as never })
  }

  /** Les points qu'on peut attraper maintenant. */
  private lister(): Poignee[] {
    const { c } = this
    const { film, choix } = c
    const poignees: Poignee[] = []
    const v = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2])
    const ou = c.ou(c.t)

    const retouche = this.retoucheChoisie()
    if (retouche) {
      const { corps } = this.scenario().acteurs[retouche.qui].figurant
      for (const os of Object.keys(OS)) {
        if (!corps.a(os)) continue
        poignees.push({
          id: `os-${os}`,
          couleur: c.os === os ? COULEURS.choisi : retouche.os[os] ? COULEURS.vise : COULEURS.os,
          taille: 0.55,
          lire: () => corps.os(os).getWorldPosition(new THREE.Vector3()),
          clic: () => {
            c.os = os
            c.choisir(c.choix)
          },
        })
      }
      return poignees
    }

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
    if (this.retoucheChoisie()) return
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
    if (retouche && c.os) {
      const { corps } = this.scenario().acteurs[retouche.qui].figurant
      if (!corps.a(c.os)) return void this.anneaux.detach()
      this.anneaux.setMode('rotate')
      this.anneaux.setSpace('local')
      if (!this.enMain) {
        corps.os(c.os).getWorldPosition(this.prise.position)
        const [x, y, z] = retouche.os[c.os] ?? [0, 0, 0]
        const tour = new THREE.Quaternion().setFromEuler(new THREE.Euler(x * THREE.MathUtils.DEG2RAD, y * THREE.MathUtils.DEG2RAD, z * THREE.MathUtils.DEG2RAD, 'YXZ'))
        this.prise.quaternion.setFromAxisAngle(HAUT, c.ou(c.t)[retouche.qui].cap).multiply(tour)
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
  }
}

const BOULE = new THREE.SphereGeometry(1, 14, 10)
const HAUT = new THREE.Vector3(0, 1, 0)
