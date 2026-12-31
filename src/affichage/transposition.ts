import * as THREE from 'three'
import type { Mouvements } from './moule'

/**
 * Les gestes du jeu ont été faits pour un premier squelette. Le corps commun a les jambes un peu plus longues, les hanches plus hautes et de vrais doigts :
 * ici, chaque geste passe de l'un à l'autre, une fois pour toutes, au chargement. Un os garde sa direction dans la pose ; un pied près du sol et une main pliée gardent leur place.
 */

/** Les os que les deux squelettes ont, du porteur au porté : lui, celui d'avant, et celui vers qui il pointe s'il s'agit d'un membre. */
const TRONC = [['racine', '', ''], ['bassin', 'racine', ''], ['dos', 'bassin', ''], ['torse', 'dos', ''], ['cou', 'torse', ''], ['tete', 'cou', '']] as const
const MEMBRES = [['epaule', 'torse', 'bras'], ['bras', 'epaule', 'avantbras'], ['avantbras', 'bras', 'main'], ['main', 'avantbras', 'doigts'], ['cuisse', 'bassin', 'mollet'], ['mollet', 'cuisse', 'pied'], ['pied', 'mollet', ''], ['pointe', 'pied', '']] as const
/** Les plis du pantalon : ce qu'ils font en plus de leur repos ne dépend pas de la taille du corps. */
const PLIS = ['toile1', 'toile2', 'bas'] as const
/** Entre quelles hauteurs de cheville un pied quitte le sol, et entre quelles extensions un bras se tend : au-delà, le membre garde sa direction et pas sa place. */
const [AU_SOL, TENDU] = [[0.25, 0.45], [0.85, 0.97]] as const
/** Ici, les pieds et les mains tiennent à quelque chose, même loin du sol. */
const TIENNENT = /^(Mur|Barre|Poteau|Verticale|Gouttiere|Suspendu|Hisser|Franchir|Pied au mur|File au mur)$/

/** D'où vient un geste transposé. Dans une scène, un perso emprunte les gestes d'un autre, qui n'a pas forcément le même squelette. */
const ORIGINAUX = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>()

/** Ces gestes, pour ce corps-là. `transposition` : la sienne, s'il a le squelette du corps commun. */
export function pourLui({ animations, infos }: Mouvements, transposition: Transposition | null): Mouvements {
  return { infos, animations: new Map([...animations].map(([nom, geste]) => {
    const original = ORIGINAUX.get(geste) ?? geste
    return [nom, transposition?.passer(original) ?? original]
  })) }
}

interface Os { nom: string; parent: number; vers: number; ancien: Repos; neuf: Repos; passage: THREE.Quaternion }
/** Un os au repos : tourné et posé dans son porteur, puis dans le corps. */
interface Repos { q: THREE.Quaternion; p: THREE.Vector3; tour: THREE.Quaternion; ou: THREE.Vector3 }

const repos = (modele: THREE.Object3D, nom: string): Repos | null => {
  const os = modele.getObjectByName(nom)
  if (!os) return null
  const retour = modele.matrixWorld.clone().invert().multiply(os.matrixWorld)
  const [ou, tour, taille] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()]
  retour.decompose(ou, tour, taille)
  return { q: os.quaternion.clone(), p: os.position.clone(), tour, ou }
}

export class Transposition {
  private readonly os: readonly Os[]
  private readonly plis: readonly { nom: string; passage: THREE.Quaternion }[]
  private readonly doigts: readonly { nom: string; ancien: THREE.Quaternion; neuf: THREE.Quaternion }[]
  /** De chaque côté : la hanche, le genou, la cheville, puis l'épaule, le coude, le poignet, par leur rang dans `os`. */
  private readonly jambes: readonly [number, number, number][]
  private readonly bras: readonly [number, number, number][]

  /** Les deux squelettes, au repos. */
  constructor(ancien: THREE.Object3D, neuf: THREE.Object3D) {
    ancien.updateMatrixWorld(true)
    neuf.updateMatrixWorld(true)
    const suite = [...TRONC, ...(['G', 'D'] as const).flatMap((c) => MEMBRES.map(([nom, porteur, vers]) => [nom + c, MEMBRES.some(([m]) => m === porteur) ? porteur + c : porteur, vers && vers + c] as const))]
    const rangs = new Map(suite.map(([nom], i) => [nom as string, i]))
    const lire = (modele: THREE.Object3D, nom: string): Repos => {
      const r = repos(modele, nom)
      if (!r) throw new Error(`Os introuvable : ${nom}`)
      return r
    }
    this.os = suite.map(([nom, porteur, vers]) => {
      const [a, n] = [lire(ancien, nom), lire(neuf, nom)]
      // De combien son membre a tourné au repos, d'un squelette à l'autre : sa pose doit garder la direction de l'ancien.
      const ecart = new THREE.Quaternion()
      if (vers) ecart.setFromUnitVectors(lire(neuf, vers).ou.sub(n.ou).normalize(), lire(ancien, vers).ou.sub(a.ou).normalize())
      return { nom, parent: porteur ? rangs.get(porteur)! : -1, vers: vers ? (rangs.get(vers) ?? -1) : -1, ancien: a, neuf: n, passage: a.tour.clone().invert().multiply(ecart).multiply(n.tour) }
    })
    const cotes = (noms: readonly [string, string, string]) => (['G', 'D'] as const).map((c) => noms.map((nom) => rangs.get(nom + c)!) as [number, number, number])
    this.jambes = cotes(['cuisse', 'mollet', 'pied'])
    this.bras = cotes(['bras', 'avantbras', 'main'])
    const deux = (noms: readonly string[]) => noms.flatMap((nom) => [`${nom}G`, `${nom}D`]).filter((nom) => ancien.getObjectByName(nom) && neuf.getObjectByName(nom))
    this.plis = deux(PLIS).map((nom) => ({ nom, passage: lire(neuf, nom).q.multiply(lire(ancien, nom).q.invert()) }))
    this.doigts = deux(['doigts']).map((nom) => ({ nom, ancien: lire(ancien, nom).q.invert(), neuf: lire(neuf, nom).q }))
  }

  /** Le même geste, pour l'autre corps. Il n'est calculé qu'une fois. */
  passer(geste: THREE.AnimationClip): THREE.AnimationClip {
    const deja = this.faits.get(geste)
    if (deja) return deja
    const neuf = this.geste(geste)
    this.faits.set(geste, neuf)
    ORIGINAUX.set(neuf, geste)
    return neuf
  }
  private readonly faits = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>()

  /** Ces gestes-là ont été faits pour lui : ils restent tels quels. */
  garder(siens: Mouvements): void {
    for (const geste of siens.animations.values()) this.faits.set(geste, geste)
  }

  private geste(geste: THREE.AnimationClip): THREE.AnimationClip {
    const { os, jambes, bras } = this
    const pistes = new Map(geste.tracks.map((piste) => [piste.name, piste]))
    const siennes = os.map(({ nom, ancien }) => ({ tour: lecteur(pistes.get(`${nom}.quaternion`), ancien.q.toArray()), place: lecteur(pistes.get(`${nom}.position`), ancien.p.toArray()) }))
    const temps = instants(geste.tracks)
    const sorties = os.map(() => new Float32Array(temps.length * 4))
    const racine = new Float32Array(temps.length * 3)
    const avant = os.map(() => new THREE.Quaternion())
    const [A, N] = [cadre(os.length), cadre(os.length)]
    const tient = TIENNENT.test(geste.name)
    temps.forEach((t, k) => {
      os.forEach(({ parent, passage, neuf }, i) => {
        const { tour, place } = siennes[i]!
        A.tour[i]!.fromArray(tour(t)).normalize()
        A.ou[i]!.fromArray(place(t))
        if (i === 0) A.ou[i]!.toArray(racine, k * 3)
        if (parent >= 0) {
          A.ou[i]!.applyQuaternion(A.tour[parent]!).add(A.ou[parent]!)
          A.tour[i]!.premultiply(A.tour[parent]!)
        }
        N.tour[i]!.copy(A.tour[i]!).multiply(passage)
        if (parent < 0) N.ou[i]!.copy(A.ou[i]!)
        else N.ou[i]!.copy(neuf.p).applyQuaternion(N.tour[parent]!).add(N.ou[parent]!)
      })
      jambes.forEach((jambe, c) => {
        const [h, , p] = jambe
        // Ses hanches sont plus étroites : ses pieds se rapprochent d'autant, droit sous elles.
        if (!tient) ecarte.set(os[h]!.neuf.ou.x - os[h]!.ancien.ou.x, 0, 0).applyQuaternion(cap.copy(A.tour[1]!).multiply(retour.copy(os[1]!.ancien.tour).invert())).setY(0)
        else ecarte.set(0, 0, 0)
        this.plier(jambe, A, N, but.copy(A.ou[p]!).add(ecarte), tient ? 1 : 1 - THREE.MathUtils.smoothstep(A.ou[p]!.y, ...AU_SOL), c)
      })
      for (const [c, membre] of bras.entries()) {
        const [e, , m] = membre, long = this.longueur(membre, 'ancien')
        this.plier(membre, A, N, but.copy(A.ou[m]!), tient ? 1 : 1 - THREE.MathUtils.smoothstep(A.ou[e]!.distanceTo(A.ou[m]!) / long, ...TENDU), 2 + c)
      }
      os.forEach(({ parent }, i) => {
        local.copy(N.tour[i]!)
        if (parent >= 0) local.premultiply(retour.copy(N.tour[parent]!).invert())
        // Une rotation s'écrit de deux façons : la plus proche de celle d'avant, pour ne pas faire le grand tour.
        if (k && local.dot(avant[i]!) < 0) local.set(-local.x, -local.y, -local.z, -local.w)
        avant[i]!.copy(local).toArray(sorties[i]!, k * 4)
      })
    })
    const faites: THREE.KeyframeTrack[] = [new THREE.VectorKeyframeTrack('racine.position', temps, racine)]
    os.forEach(({ nom }, i) => faites.push(new THREE.QuaternionKeyframeTrack(`${nom}.quaternion`, temps, sorties[i]!)))
    for (const { nom, passage } of this.plis) {
      const [tour, taille] = [pistes.get(`${nom}.quaternion`), pistes.get(`${nom}.scale`)]
      if (tour) faites.push(changer(tour, (q) => q.premultiply(passage)))
      if (taille) faites.push(taille)
    }
    // L'os des doigts ne porte plus rien : il dit à quel point la main est fermée (voir `Articulations`).
    for (const { nom, ancien, neuf } of this.doigts) {
      const piste = pistes.get(`${nom}.quaternion`)
      if (piste) faites.push(changer(piste, (q) => q.premultiply(ancien).premultiply(neuf)))
    }
    return new THREE.AnimationClip(geste.name, geste.duration, faites)
  }

  private longueur([a, b, c]: readonly [number, number, number], de: 'ancien' | 'neuf'): number {
    const { os } = this
    return os[a]![de].ou.distanceTo(os[b]![de].ou) + os[b]![de].ou.distanceTo(os[c]![de].ou)
  }

  /** Plie un membre pour que son bout arrive où il faut. `part` : 1, à la place même de l'ancien ; 0, dans la même direction et aussi tendu, quelle que soit sa longueur. */
  private plier(membre: readonly [number, number, number], A: Cadre, N: Cadre, la: THREE.Vector3, part: number, rang: number): void {
    const { os } = this, [a, b, c] = membre
    const [l1, l2] = [os[a]!.neuf.ou.distanceTo(os[b]!.neuf.ou), os[b]!.neuf.ou.distanceTo(os[c]!.neuf.ou)]
    const [de, coude, bout] = [N.ou[a]!, N.ou[b]!, N.ou[c]!]
    corde.subVectors(A.ou[c]!, A.ou[a]!)
    const tendu = corde.length() / this.longueur(membre, 'ancien')
    // De quel côté il plie : là où est le coude de l'ancien. Tendu, il garde le côté d'avant.
    pli.subVectors(A.ou[b]!, A.ou[a]!)
    corde.normalize()
    pli.addScaledVector(corde, -pli.dot(corde))
    vise.copy(corde).multiplyScalar(tendu * (l1 + l2)).add(de).lerp(la, part)
    axe.subVectors(vise, de)
    const d = THREE.MathUtils.clamp(axe.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9995)
    axe.normalize()
    const cote = COTES[rang]!
    if (pli.length() > 4e-3) cote.copy(pli).normalize()
    pli.copy(cote).addScaledVector(axe, -cote.dot(axe)).normalize()
    const long = (d * d + l1 * l1 - l2 * l2) / (2 * d), haut = Math.sqrt(Math.max(0, l1 * l1 - long * long))
    genou.copy(de).addScaledVector(axe, long).addScaledVector(pli, haut)
    vise.copy(de).addScaledVector(axe, d)
    // Chaque os tourne juste assez pour pointer au bon endroit : il ne vrille pas.
    versLui(N.tour[a]!, corde.subVectors(coude, de), pli.subVectors(genou, de))
    coude.copy(genou)
    versLui(N.tour[b]!, corde.copy(os[c]!.neuf.p).applyQuaternion(N.tour[b]!), pli.subVectors(vise, genou))
    bout.copy(vise)
  }
}

interface Cadre { tour: THREE.Quaternion[]; ou: THREE.Vector3[] }
const cadre = (n: number): Cadre => ({ tour: Array.from({ length: n }, () => new THREE.Quaternion()), ou: Array.from({ length: n }, () => new THREE.Vector3()) })

function versLui(tour: THREE.Quaternion, de: THREE.Vector3, vers: THREE.Vector3): void {
  tour.premultiply(local.setFromUnitVectors(de.normalize(), vers.normalize()))
}

/** Ce que vaut une piste à un instant ; sans piste, son repos. */
function lecteur(piste: THREE.KeyframeTrack | undefined, repos: number[]): (temps: number) => ArrayLike<number> & number[] {
  if (!piste) return () => repos
  const lecture = (piste as unknown as { createInterpolant(): { evaluate(temps: number): number[] } }).createInterpolant()
  return (temps) => lecture.evaluate(temps)
}

/** Tous les instants où quelque chose est dit, une fois chacun. */
function instants(pistes: readonly THREE.KeyframeTrack[]): Float32Array {
  const tous = Float32Array.from(new Set(pistes.flatMap(({ times }) => [...times]))).sort()
  return tous.filter((t, i) => i === 0 || t - tous[i - 1]! > 1e-3)
}

function changer(piste: THREE.KeyframeTrack, faire: (q: THREE.Quaternion) => THREE.Quaternion): THREE.KeyframeTrack {
  const valeurs = new Float32Array(piste.values.length)
  for (let i = 0; i < valeurs.length; i += 4) faire(local.fromArray(piste.values, i)).toArray(valeurs, i)
  return new THREE.QuaternionKeyframeTrack(piste.name, piste.times, valeurs)
}

const [cap, retour, local] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
const [ecarte, but, corde, pli, vise, axe, genou] = Array.from({ length: 7 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
/** Avant d'avoir plié une fois : les genoux vers l'avant, les coudes vers l'arrière. */
const COTES = [1, 1, -1, -1].map((z) => new THREE.Vector3(0, 0, z))
