import * as THREE from 'three'
import { type Brin, Brins } from '../../src/affichage/brins'
import type { Perso } from '../../src/affichage/perso'
import { Coudes } from '../../src/persos/deuxieme/affichage/coudes'

/**
 * Les étoffes souples du deuxième perso sur le corps commun. Pour la page d'essai ; quand il passera dans le jeu, ce fichier remplacera `src/persos/deuxieme/affichage/souplesse.ts`.
 * Un pull lourd : son bas revient vite sous lui. Deux pans par côté qui ne tiennent qu'à la ceinture. Des manches dont le poids passe toujours dessous.
 */
const VESTE: readonly Brin[] = (['devant', 'dos'] as const).map((ou) => ({
  os: [[`ourlet${ou}`, 0.3]], dernier: 0.195, ressort: 170, mollit: 1, calme: 11, air: 1.2, pese: 8, flotte: 0, dehors: [0, 0, ou === 'devant' ? 1 : -1], glisse: 0.12,
}))
const PAIRES: readonly Brin[] = [
  { os: [['macaron', 0.14], ['flamme', 0.42]], dernier: 0.094, ressort: 620, mollit: 0.45, calme: 13, air: 1.2, pese: 5, flotte: 6 },
  { os: [['cloche', 0.45]], dernier: 0.14, ressort: 150, mollit: 1, calme: 10, air: 1.6, pese: 9, flotte: 0 },
  { os: [['lien', 0.8]], dernier: 0.065, ressort: 150, mollit: 1, calme: 4.5, air: 1.5, pese: 9, flotte: 0, dehors: [0, 0, 1] },
]
export class Souplesse {
  private readonly coudes: Coudes
  private readonly brins: Brins
  private readonly manches: Manches
  private readonly pans: Pans

  constructor(perso: Perso) {
    this.coudes = new Coudes(perso)
    this.manches = new Manches(perso)
    this.pans = new Pans(perso)
    const paires = (['G', 'D'] as const).flatMap((cote) =>
      PAIRES.map((brin): Brin => {
        const os = brin.os.map(([nom, plie]) => [nom + cote, plie] as const)
        if (!brin.dehors) return { ...brin, os }
        const [x, y, z] = brin.dehors
        return { ...brin, os, dehors: [cote === 'G' ? x : -x, y, z] }
      }),
    )
    this.brins = new Brins(perso, [...VESTE, ...paires])
  }

  avancer(dt: number): void {
    this.coudes.ecarter()
    this.manches.avancer(dt)
    this.brins.avancer(dt)
    this.pans.avancer(dt)
  }

  oublier(): void {
    this.manches.oublier()
    this.pans.oublier()
    this.brins.oublier()
  }
}

/** De combien une manche descend sous un bras à l'horizontale, en mètres ; ce qui la ramène, et ce qui la calme. */
const [DESCEND, RAPPEL, CALME] = [0.032, 160, 15]

/** Le poids des manches : bras le long du corps, l'ampleur est la même tout autour ; plus il se lève, plus elle passe dessous. */
class Manches {
  private readonly deux: { manche: THREE.Object3D; bras: THREE.Object3D; repos: THREE.Vector3; ou: THREE.Vector3; elan: THREE.Vector3 }[]
  private pose = false

  constructor(perso: Perso) {
    this.deux = ['G', 'D'].map((c) => {
      const manche = perso.os(`manche${c}`)
      return { manche, bras: perso.os(`bras${c}`), repos: manche.position.clone(), ou: new THREE.Vector3(), elan: new THREE.Vector3() }
    })
  }

  oublier(): void {
    this.pose = false
    for (const { manche, repos } of this.deux) manche.position.copy(repos)
  }

  avancer(dt: number): void {
    const temps = Math.min(dt, 0.05), pas = Math.max(1, Math.ceil(temps * 240)), h = temps / pas
    for (const { manche, bras, repos, ou, elan } of this.deux) {
      bras.matrixWorld.decompose(place, tour, taille)
      axe.set(0, 1, 0).applyQuaternion(tour)
      but.set(0, -1, 0).addScaledVector(axe, axe.y).multiplyScalar(DESCEND)
      if (!this.pose) { ou.copy(but); elan.set(0, 0, 0) }
      for (let i = 0; i < pas; i++) {
        elan.addScaledVector(but, RAPPEL * h).addScaledVector(ou, -RAPPEL * h).multiplyScalar(1 - CALME * h)
        ou.addScaledVector(elan, h)
      }
      manche.position.copy(ou).applyQuaternion(tour.invert()).divide(taille).add(repos)
      manche.updateMatrixWorld(true)
    }
    this.pose = true
  }
}

/** Une étoffe qui pend : ce qui la freine, ce qui la ramène à sa forme, et de combien elle reste au-dessus du pantalon, en pixels du dessin. */
const [FREIN, FORME, DESSUS, CHUTE] = [7, 40, 8, 9.81]
/** Il reste du côté dehors de la cuisse : jusqu'où il peut aller vers l'avant, puis vers l'arrière, en radians. */
const [AVANT, ARRIERE] = [1.75, -2.1]
/** Il ne remonte pas par-dessus la ceinture : de combien chaque morceau peut monter, selon sa longueur. */
const MONTE = 0.1
/** De combien deux morceaux qui se suivent peuvent se replier l'un sur l'autre (1 : pas du tout). */
const PLI = 0.88
/** Un pas de calcul, en secondes. */
const PAS = 1 / 180

interface Noeud { os: THREE.Object3D; repos: THREE.Quaternion; long: number; la: THREE.Vector3; elan: THREE.Vector3; but: THREE.Vector3; avant: THREE.Vector3 }

/** Les pans orange : cousus à la ceinture, ils pendent, prennent l'élan du corps et glissent sur le pantalon sans y entrer. Deux fils de trois os par pan, tenus l'un à l'autre par le tissu. */
class Pans {
  private readonly deux: { bassin: THREE.Object3D; cuisse: THREE.Object3D; versRepos: THREE.Matrix4; sens: number; fils: Noeud[][]; large: number[]; biais: number[][] }[]
  private readonly tour: { a: THREE.Vector3; b: THREE.Vector3; u: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3; long: number; rangs: number; tours: number; r: readonly number[] }
  private readonly pixel: number
  private pose = false

  constructor(private readonly perso: Perso) {
    let d: readonly number[] = []
    perso.modele.traverse((o) => { if (o.userData['cuisse']) d = o.userData['cuisse'] as number[] })
    // Le dessin : à droite, devant, en haut. Le modèle : à droite, en haut, devant.
    const point = (i: number) => new THREE.Vector3(d[i]!, d[i + 2]!, d[i + 1]!)
    const a = point(0), b = point(3), u = b.clone().sub(a), long = u.length()
    u.normalize()
    const x = new THREE.Vector3(1, 0, 0).addScaledVector(u, -u.x).normalize()
    const y = new THREE.Vector3(0, 0, 1).addScaledVector(u, -u.z)
    y.addScaledVector(x, -y.dot(x)).normalize()
    this.tour = { a, b, u, x, y, long, rangs: d[6]!, tours: d[7]!, r: d.slice(8) }
    perso.modele.updateMatrixWorld(true)
    const versModele = perso.modele.matrixWorld.clone().invert()
    const hanche = perso.os('cuisseG').getWorldPosition(new THREE.Vector3()).applyMatrix4(versModele)
    this.pixel = hanche.y / a.y
    this.deux = (['G', 'D'] as const).map((c) => {
      const cuisse = perso.os(`cuisse${c}`)
      const fils = ['A', 'B'].map((fil) => {
        const os = [1, 2, 3].map((i) => perso.os(`pan${fil}${i}${c}`))
        return os.map((un, i): Noeud => ({ os: un, repos: un.quaternion.clone(), long: os[i + 1]?.position.length() ?? os[1]!.position.length(), la: new THREE.Vector3(), elan: new THREE.Vector3(), but: new THREE.Vector3(), avant: new THREE.Vector3() }))
      })
      const place = { bassin: perso.os('bassin'), cuisse, versRepos: versModele.clone().multiply(cuisse.matrixWorld), sens: c === 'G' ? 1 : -1, fils, large: [] as number[], biais: [] as number[][] }
      this.viser(place.fils)
      place.large = place.fils[0]!.map((n, i) => n.but.distanceTo(place.fils[1]![i]!.but))
      const [a, b] = [place.fils[0]!, place.fils[1]!]
      place.biais = [0, 1].map((i) => [a[i]!.but.distanceTo(b[i + 1]!.but), b[i]!.but.distanceTo(a[i + 1]!.but)])
      return place
    })
  }

  oublier(): void {
    this.pose = false
    for (const { fils } of this.deux) for (const f of fils) for (const n of f) n.os.quaternion.copy(n.repos)
  }

  /** Où serait chaque bout si l'étoffe était raide. */
  private viser(fils: Noeud[][]): void {
    for (const f of fils) {
      f[0]!.os.parent!.matrixWorld.decompose(place, tour, taille)
      debut.copy(f[0]!.os.position).applyMatrix4(f[0]!.os.parent!.matrixWorld)
      for (const n of f) {
        tour.multiply(n.repos)
        n.but.copy(debut).add(axe.set(0, n.long, 0).applyQuaternion(tour))
        debut.copy(n.but)
      }
    }
  }

  /** Ce point est dans le pantalon : il en ressort. Rend de combien il a bougé. */
  private sortir(p: THREE.Vector3, { cuisse, versRepos, sens }: Pans['deux'][number], dessus = DESSUS): THREE.Vector3 {
    const { a, u, x, y, long, rangs, tours, r } = this.tour
    versLa.copy(cuisse.matrixWorld).invert().premultiply(versRepos)
    ici.copy(p).applyMatrix4(versLa).divideScalar(this.pixel)
    ici.x *= sens
    ici.sub(a)
    const le = ici.dot(u)
    const i = ((le / long + 0.25) / 1.4) * (rangs - 1)
    pousse.set(0, 0, 0)
    if (i <= 0 || i >= rangs - 1) return pousse
    const px = ici.dot(x), py = ici.dot(y), loin = Math.max(Math.hypot(px, py), 1e-3), est = Math.atan2(py, px)
    const angle = est >= ARRIERE && est <= AVANT ? est : est > (AVANT + ARRIERE) / 2 + Math.PI || est < ARRIERE ? ARRIERE : AVANT       // passé dedans, il ressort par le bord le plus proche
    const j = ((angle / (2 * Math.PI) + 1) % 1) * tours
    const [i0, j0] = [Math.floor(i), Math.floor(j)], [s, t] = [i - i0, j - j0]
    const lu = (k: number, l: number) => r[k * tours + (l % tours)]!
    const bord = (lu(i0, j0) * (1 - t) + lu(i0, j0 + 1) * t) * (1 - s) + (lu(i0 + 1, j0) * (1 - t) + lu(i0 + 1, j0 + 1) * t) * s
    const juste = Math.max(bord + dessus, loin)
    if (juste === loin && angle === est) return pousse
    pousse.copy(x).multiplyScalar(juste * Math.cos(angle) - px).addScaledVector(y, juste * Math.sin(angle) - py)
    pousse.x *= sens
    const de = pousse.length() * this.pixel
    return pousse.transformDirection(versLa.invert()).multiplyScalar(Math.min(de, 0.03))
  }

  avancer(dt: number): void {
    const temps = Math.min(dt, 0.05), pas = Math.max(1, Math.ceil(temps / PAS)), h = temps / pas
    for (const cote of this.deux) {
      const { fils, large, biais } = cote
      this.viser(fils)
      dessusDuBassin.set(0, 1, 0).transformDirection(cote.bassin.matrixWorld)
      for (const f of fils) for (const n of f) if (!this.pose || n.la.distanceTo(n.but) > 1.5) { n.la.copy(n.but); n.elan.set(0, 0, 0) }
      const racines = fils.map((f, k) => (RACINES[k] ??= new THREE.Vector3()).copy(f[0]!.os.position).applyMatrix4(f[0]!.os.parent!.matrixWorld))
      for (let e = 0; e < pas; e++) {
        for (const f of fils) f.forEach((n, i) => {
          n.avant.copy(n.la)
          n.elan.addScaledVector(ecart.subVectors(n.but, n.la), (FORME / (1 + i * 0.6)) * h)
          n.elan.y -= CHUTE * h
          n.elan.multiplyScalar(Math.exp(-FREIN * h))
          n.la.addScaledVector(n.elan, h)
        })
        for (let tourne = 0; tourne < 3; tourne++) {
          large.forEach((l, i) => {                                           // le tissu entre les deux fils ne s'étire pas, et ne se froisse pas trop
            const [a, b] = [fils[0]![i]!.la, fils[1]![i]!.la]
            const d = ecart.subVectors(b, a).length(), veut = Math.min(Math.max(d, l * 0.75), l * 1.04)
            ecart.multiplyScalar((d - veut) / Math.max(d, 1e-6) / 2)
            a.add(ecart)
            b.sub(ecart)
            const s = this.sortir(milieu.addVectors(a, b).multiplyScalar(0.5), cote, i ? DESSUS : 0)
            for (const f of fils) ecarter(f[i]!, s)
          })
          for (let i = 0; i < 2; i++) {                                       // il ne part pas en biais, et ne se plie pas en accordéon
            tendre(fils[0]![i]!.la, fils[1]![i + 1]!.la, biais[i]![0]!, 0.85, 1.05)
            tendre(fils[1]![i]!.la, fils[0]![i + 1]!.la, biais[i]![1]!, 0.85, 1.05)
          }
          fils.forEach((f, k) => {
            tendre(racines[k]!, f[1]!.la, f[0]!.long + f[1]!.long, PLI, 1, true)
            tendre(f[0]!.la, f[2]!.la, f[1]!.long + f[2]!.long, PLI, 1)
          })
          fils.forEach((f, k) => f.forEach((n, i) => {
            const haut = i ? f[i - 1]!.la : racines[k]!
            ecarter(n, this.sortir(milieu.addVectors(haut, n.la).multiplyScalar(0.5), cote, i ? DESSUS : -8))
            ecarter(n, this.sortir(n.la, cote, i ? DESSUS : 2))
            ecart.subVectors(n.la, haut)
            const monte = ecart.dot(dessusDuBassin) - MONTE * n.long
            if (monte > 0) ecart.addScaledVector(dessusDuBassin, -monte)
            n.la.copy(haut).addScaledVector(ecart, n.long / Math.max(ecart.length(), 1e-6))
          }))
        }
        if (h > 0) for (const f of fils) for (const n of f) n.elan.subVectors(n.la, n.avant).divideScalar(Math.max(h, 1e-5)).clampLength(0, 6)
      }
      fils.forEach((f, k) => {
        f[0]!.os.parent!.matrixWorld.decompose(place, tour, taille)
        debut.copy(racines[k]!)
        for (const n of f) {
          libre.copy(tour).multiply(n.repos)
          axe.set(0, 1, 0).applyQuaternion(libre)
          pli.setFromUnitVectors(axe, ecart.subVectors(n.la, debut).normalize()).multiply(libre)
          n.os.quaternion.copy(tour.invert()).multiply(pli)
          tour.copy(pli)
          debut.copy(n.la)
        }
        f[0]!.os.updateMatrixWorld(true)
      })
    }
    this.pose = true
  }
}

/** Rapproche ou écarte deux points pour que leur distance reste entre ces deux parts de `long`. */
function tendre(a: THREE.Vector3, b: THREE.Vector3, long: number, moins: number, plus: number, tenu = false): void {
  const d = ecart.subVectors(b, a).length(), veut = Math.min(Math.max(d, long * moins), long * plus)
  if (d === veut) return
  ecart.multiplyScalar((d - veut) / Math.max(d, 1e-6) / (tenu ? 1 : 2))
  if (!tenu) a.add(ecart)
  b.sub(ecart)
}

/** Poussé par la jambe, le tissu se déplace mais n'est pas lancé : sinon un genou qui monte l'enverrait par-dessus la ceinture. */
function ecarter(n: Noeud, de: THREE.Vector3): void {
  n.la.add(de)
  n.avant.addScaledVector(de, 0.96)
}

const RACINES: THREE.Vector3[] = []
const dessusDuBassin = new THREE.Vector3()
const debut = new THREE.Vector3(), ici = new THREE.Vector3(), pousse = new THREE.Vector3(), ecart = new THREE.Vector3(), milieu = new THREE.Vector3()
const versLa = new THREE.Matrix4(), libre = new THREE.Quaternion(), pli = new THREE.Quaternion()
const place = new THREE.Vector3(), taille = new THREE.Vector3(), axe = new THREE.Vector3(), but = new THREE.Vector3()
const tour = new THREE.Quaternion()
