import * as THREE from 'three'
import { type Brin, Brins } from '../../src/affichage/brins'
import type { Perso } from '../../src/affichage/perso'
import { Coudes } from '../../src/persos/deuxieme/affichage/coudes'

/**
 * Les étoffes souples du deuxième perso sur le corps commun. Pour la page d'essai ; quand il passera dans le jeu, ce fichier remplacera `src/persos/deuxieme/affichage/souplesse.ts`.
 * Un pull lourd : son bas revient vite sous lui. Un pan de chaque côté, qui ne tient qu'à la ceinture. Des manches dont le poids passe toujours dessous.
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

/** De combien une manche descend sous un bras à l'horizontale, en mètres : assez pour que le tissu se pose sur le bras. Ce qui la ramène, et ce qui la calme. */
const [DESCEND, RAPPEL, CALME] = [0.064, 160, 15]
/** Le flanc, en pixels du dessin : sa demi-largeur, sa demi-profondeur, sa profondeur au milieu, et entre quelles hauteurs. */
const FLANC = { x: 78, y: 52, milieu: -14, bas: 560, haut: 700 }
/** La demi-largeur d'une manche au coude, et la place que le bras y laisse. */
const [AMPLE, JEU] = [53, 38]

interface Manche { os: THREE.Object3D; bras: THREE.Object3D; bout: number; repos: THREE.Vector3; ou: THREE.Vector3; elan: THREE.Vector3 }

/** Le poids des manches. Elles ne changent jamais de taille : elles se déplacent autour du bras. Levé, l'ampleur passe dessous ; baissé, elle se répartit autour et s'écarte du flanc au lieu d'y entrer. */
class Manches {
  private readonly toutes: Manche[]
  private readonly torse: THREE.Object3D
  private readonly versRepos: THREE.Matrix4
  private readonly pixel: number
  private pose = false

  constructor(perso: Perso) {
    perso.modele.updateMatrixWorld(true)
    const versModele = perso.modele.matrixWorld.clone().invert()
    this.torse = perso.os('torse')
    this.versRepos = versModele.clone().multiply(this.torse.matrixWorld)
    this.pixel = pixelDe(perso)
    this.toutes = ['G', 'D'].flatMap((c) => [['manche', 'bras', 1], ['manchebout', 'avantbras', 0.25]].map(([nom, bras, bout]): Manche => {
      const os = perso.os(`${nom}${c}`)
      return { os, bras: perso.os(`${bras}${c}`), bout: Number(bout) * 122 * this.pixel, repos: os.position.clone(), ou: new THREE.Vector3(), elan: new THREE.Vector3() }
    }))
  }

  oublier(): void {
    this.pose = false
    for (const { os, repos } of this.toutes) os.position.copy(repos)
  }

  /** De combien ce point du bras doit s'écarter pour que sa manche ne soit pas dans le flanc. */
  private flanc(p: THREE.Vector3): THREE.Vector3 {
    versLa.copy(this.torse.matrixWorld).invert().premultiply(this.versRepos)
    ici.copy(p).applyMatrix4(versLa).divideScalar(this.pixel)
    const dedans = THREE.MathUtils.smoothstep(ici.y, FLANC.bas - 40, FLANC.bas) * (1 - THREE.MathUtils.smoothstep(ici.y, FLANC.haut - 30, FLANC.haut))
    const x = ici.x, z = ici.z - FLANC.milieu, e = Math.hypot(x / (FLANC.x + AMPLE), z / (FLANC.y + AMPLE))
    pousse.set(0, 0, 0)
    if (e >= 1 || e < 1e-3 || !dedans) return pousse
    pousse.set(x, 0, z).multiplyScalar(1 / e - 1).clampLength(0, JEU)
    const de = pousse.length() * this.pixel * dedans
    return pousse.transformDirection(versLa.invert()).multiplyScalar(de)
  }

  avancer(dt: number): void {
    const temps = Math.min(dt, 0.05), pas = Math.max(1, Math.ceil(temps * 240)), h = temps / pas
    for (const { os, bras, bout, repos, ou, elan } of this.toutes) {
      bras.matrixWorld.decompose(place, tour, taille)
      axe.set(0, 1, 0).applyQuaternion(tour)
      but.set(0, -1, 0).addScaledVector(axe, axe.y).multiplyScalar(DESCEND)
      but.add(this.flanc(milieu.copy(place).addScaledVector(axe, bout).add(but)))
      but.addScaledVector(axe, -but.dot(axe)).clampLength(0, DESCEND)
      if (!this.pose) { ou.copy(but); elan.set(0, 0, 0) }
      for (let i = 0; i < pas; i++) {
        elan.addScaledVector(but, RAPPEL * h).addScaledVector(ou, -RAPPEL * h).multiplyScalar(1 - CALME * h)
        ou.addScaledVector(elan, h)
      }
      ou.clampLength(0, DESCEND * 1.1)
      os.position.copy(ou).applyQuaternion(tour.invert()).divide(taille).add(repos)
      os.updateMatrixWorld(true)
    }
    this.pose = true
  }
}

/** Un pan : la pesanteur, ce qui freine son balancement, ce que l'air lui prend quand le corps avance, et combien il garde de l'élan d'une cuisse qui le pousse. */
const [CHUTE, FREIN, AIR, POUSSE] = [9.81, 5, 0.9, 0.35]
/** Jusqu'où il s'écarte de la cuisse quand elle pend, puis quand elle est levée ; jusqu'où il glisse vers l'arrière et vers l'avant ; de combien il se courbe au plus d'un morceau au suivant. En radians : il ne peut donc ni se plier sur lui-même, ni se vriller. */
const [PENDUE, LEVEE, ARRIERE, AVANT, COURBE] = [1.15, 0.3, -0.6, 0.35, 0.16]
/** Quand la cuisse est levée à l'équerre, entre quelles distances de la hanche le pantalon se met à la suivre, en pixels. */
const SUIT = [45, 85]
/** Un pas de calcul, en secondes. */
const PAS = 1 / 180

/** Ce que habiller.py a mesuré sur le pantalon, en pixels et en degrés. */
interface Mesures { a: number[]; b: number[]; tours: number[]; hauts: number[]; noeuds: { p: number[]; h: number; angle: number; loin: number[][] }[] }
/** Un morceau du pan : sa longueur, et son angle au repos, écarté de la cuisse puis autour d'elle. */
interface Morceau { os: THREE.Object3D; long: number; ecarte: number; tourne: number; versOs: THREE.Quaternion }
/** Le bout d'un morceau : son angle autour de la cuisse au repos, et à quelle distance de l'axe il doit rester. */
interface Bout { angle: number; loin: readonly number[][]; la: THREE.Vector3 }
/** Le repère de la cuisse : son départ, puis le long d'elle, vers le dehors du pan, et sur son côté. */
type Repere = [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
interface Pan {
  cuisse: THREE.Object3D; bassin: THREE.Object3D; pend: THREE.Vector3; plie: number
  repos: Repere; ici: Repere; de: Repere; vers: Repere
  haut: THREE.Vector3; bouts: Bout[]; morceaux: Morceau[]; milieu: [number, number]; dehors: number
  sens: THREE.Vector3; elan: THREE.Vector3; vitesse: THREE.Vector3; courbe: number; ecarte: number; tourne: number
}

/**
 * Les pans orange : cousus à la ceinture, et nulle part ailleurs. Chacun est un panneau d'étoffe lourde, qui se balance d'une pièce et se courbe un peu.
 * Il pend, il se pose sur la cuisse qui monte, il glisse autour d'elle et prend l'élan du corps ; mais il s'écarte toujours assez de la cuisse pour rester hors du pantalon, plis compris.
 */
class Pans {
  readonly deux: Pan[]
  private readonly tours: readonly number[]
  private readonly hauts: readonly number[]
  private readonly pixel: number
  private pose = false

  constructor(perso: Perso) {
    let texte = ''
    perso.modele.traverse((o) => { if (o.userData['pan']) texte = o.userData['pan'] as string })
    const lu = JSON.parse(texte) as Mesures
    this.tours = lu.tours
    this.hauts = lu.hauts
    this.pixel = pixelDe(perso)
    const modele = perso.modele.matrixWorld
    this.deux = (['G', 'D'] as const).map((c) => {
      // Le dessin : à droite, devant, en haut. Le modèle : à droite, en haut, devant.
      const point = ([x, d, h]: number[]) => new THREE.Vector3(c === 'G' ? x! : -x!, h, d).multiplyScalar(this.pixel).applyMatrix4(modele)
      const cuisse = perso.os(`cuisse${c}`), bassin = perso.os('bassin'), inverse = cuisse.matrixWorld.clone().invert()
      const a = point(lu.a), u = point(lu.b).sub(a).normalize()
      const cote = new THREE.Vector3(c === 'G' ? 1 : -1, 0, 0).transformDirection(modele), devant = new THREE.Vector3(0, 0, 1).transformDirection(modele)
      cote.addScaledVector(u, -cote.dot(u)).normalize()
      devant.addScaledVector(u, -devant.dot(u)).addScaledVector(cote, -devant.dot(cote)).normalize()
      const lieux = lu.noeuds.map(({ p }) => point(p)), angles = lu.noeuds.map(({ angle }) => THREE.MathUtils.degToRad(angle))
      const dehors = (angles[1]! + angles[2]! + angles[3]!) / 3
      const r = cote.clone().multiplyScalar(Math.cos(dehors)).addScaledVector(devant, Math.sin(dehors))
      const t = devant.clone().multiplyScalar(Math.cos(dehors)).addScaledVector(cote, -Math.sin(dehors))
      const morceaux = [1, 2, 3].map((i): Morceau => {
        const os = perso.os(`pan${i}${c}`), sens = new THREE.Vector3().subVectors(lieux[i]!, lieux[i - 1]!), long = sens.length()
        const [ecarte, tourne] = anglesDe(sens.normalize(), u, r, t)
        repere(sens, va.copy(r).multiplyScalar(Math.cos(ecarte)).addScaledVector(u, -Math.sin(ecarte)), tour)
        return { os, long, ecarte, tourne, versOs: tour.clone().invert().multiply(os.getWorldQuaternion(new THREE.Quaternion())) }
      })
      const quatre = (): Repere => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
      return {
        cuisse, bassin, pend: u.clone().transformDirection(bassin.matrixWorld.clone().invert()), plie: 0, dehors, morceaux,
        repos: [a.clone().applyMatrix4(inverse), ...[u, r, t].map((v) => v.clone().transformDirection(inverse))] as Repere, ici: quatre(), de: quatre(), vers: quatre(),
        milieu: anglesDe(va.subVectors(lieux[3]!, lieux[0]!).normalize(), u, r, t), haut: new THREE.Vector3(),
        bouts: lu.noeuds.slice(1).map(({ loin }, i) => ({ angle: angles[i + 1]!, loin, la: new THREE.Vector3() })),
        sens: new THREE.Vector3(), elan: new THREE.Vector3(), vitesse: new THREE.Vector3(), courbe: 0, ecarte: 0, tourne: 0,
      }
    })
  }

  oublier(): void { this.pose = false }

  /** À quelle distance de l'axe de la cuisse ce bout doit rester, à cette hauteur et à cet angle. */
  private loin(b: Bout, h: number, tourne: number, plie: number): number {
    const [i, x] = entre(this.tours, THREE.MathUtils.radToDeg(tourne)), [j, y] = entre(this.hauts, h / this.pixel)
    const [p, q] = [b.loin[i]!, b.loin[i + 1]!]
    // Au-dessus de la hanche, la cuisse s'arrête ; et plus elle se lève, plus le tissu du pantalon reste en arrière, avec le bassin.
    return ((p[j]! * (1 - y) + p[j + 1]! * y) * (1 - x) + (q[j]! * (1 - y) + q[j + 1]! * y) * x) * this.pixel * THREE.MathUtils.smoothstep(h / this.pixel, -60 + SUIT[0]! * plie, SUIT[1]! * plie)
  }

  /** Pose les trois bouts : écarté de la cuisse d'un angle, tourné autour d'elle d'un autre, en plus de sa forme au repos. Rend de combien le plus enfoncé entre dans le pantalon. */
  private etendre(pan: Pan, ecarte: number, tourne: number): number {
    const { ici: [a, u, r, t], bouts, morceaux, haut, courbe, plie, dehors } = pan
    let manque = -Infinity
    ici.copy(haut)
    morceaux.forEach((m, i) => {
      direction(va, m.ecarte + ecarte + courbe * i, m.tourne + tourne, u, r, t)
      const b = bouts[i]!
      b.la.copy(ici.addScaledVector(va, m.long))
      const x = versLui.subVectors(ici, a).dot(r), y = versLui.dot(t), h = versLui.dot(u)
      manque = Math.max(manque, this.loin(b, h, Math.atan2(y, x) + dehors - b.angle, plie) - Math.hypot(x, y))
    })
    return manque
  }

  avancer(dt: number): void {
    const temps = Math.min(dt, 0.05), pas = Math.max(1, Math.ceil(temps / PAS)), h = temps / pas
    for (const pan of this.deux) {
      const { cuisse, bassin, repos, ici: jambe, de, vers, bouts, morceaux, haut, milieu: [e0, t0], sens, elan, vitesse } = pan
      // Le corps avance d'image en image ; le tissu, bien plus souvent : on lui donne la jambe entre les deux.
      const depuis = place.copy(haut), arrivee = morceaux[0]!.os.getWorldPosition(but)
      vers.forEach((v, i) => {
        de[i]!.copy(v)
        if (i) v.copy(repos[i]!).transformDirection(cuisse.matrixWorld)
        else v.copy(repos[0]).applyMatrix4(cuisse.matrixWorld)
      })
      pan.plie = Math.min(1, vers[1].angleTo(ici.copy(pan.pend).transformDirection(bassin.matrixWorld)) / (Math.PI / 2))
      if (!this.pose || depuis.distanceTo(arrivee) > 0.6) {
        depuis.copy(arrivee)
        vers.forEach((v, i) => de[i]!.copy(v))
        direction(sens, e0, t0, vers[1], vers[2], vers[3])
        elan.set(0, 0, 0)
        vitesse.set(0, 0, 0)
        pan.courbe = 0
      }
      const long = morceaux.reduce((n, m) => n + m.long, 0) * 0.6
      // Ce qu'il ressent : la pesanteur, l'élan de la ceinture qui part sans lui, et l'air.
      const allure = pousse.subVectors(arrivee, depuis).divideScalar(Math.max(temps, 1e-3))
      const tire = axe.subVectors(vitesse, allure).divideScalar(Math.max(temps, 1e-3)).clampLength(0, 22)
      tire.addScaledVector(allure, -AIR).y -= CHUTE
      vitesse.copy(allure)
      for (let e = 0; e < pas; e++) {
        const part = (e + 1) / pas
        haut.lerpVectors(depuis, arrivee, part)
        const [u, r, t] = [jambe[1], jambe[2], jambe[3]]
        const avantE = pan.ecarte
        jambe.forEach((v, i) => { v.lerpVectors(de[i]!, vers[i]!, part); if (i) v.normalize() })
        elan.addScaledVector(tire, h / long).multiplyScalar(Math.exp(-FREIN * h)).addScaledVector(sens, -elan.dot(sens))
        sens.addScaledVector(elan, h).normalize()
        const [vuE, vuT] = anglesDe(sens, u, r, t)
        // Il se courbe un peu vers où il tombe, et traîne derrière son propre mouvement.
        normale(dehorsDuPan, vuE, vuT, u, r, t)
        const veut = THREE.MathUtils.clamp(0.012 * tire.dot(dehorsDuPan) - 0.05 * elan.dot(dehorsDuPan), -COURBE, COURBE)
        pan.courbe += (veut - pan.courbe) * (1 - Math.exp(-14 * h))
        const tourne = THREE.MathUtils.clamp(vuT - t0, ARRIERE, AVANT)
        // Le plus près de la cuisse où il est tout entier hors du pantalon.
        let [dedans, dehors] = [-0.7, 1.3]
        if (this.etendre(pan, dedans, tourne) <= 0) dehors = dedans
        else for (let k = 0; k < 9; k++) { const m = (dedans + dehors) / 2; if (this.etendre(pan, m, tourne) > 0) dedans = m; else dehors = m }
        const ecarte = THREE.MathUtils.clamp(vuE - e0, dehors, Math.max(dehors, dehors + THREE.MathUtils.lerp(PENDUE, LEVEE, pan.plie)))
        if (ecarte !== vuE - e0 || tourne !== vuT - t0) {
          // La cuisse l'arrête et le porte ; elle ne le lance presque pas.
          direction(sens, ecarte + e0, tourne + t0, u, r, t)
          normale(dehorsDuPan, ecarte + e0, tourne + t0, u, r, t)
          const allant = elan.dot(dehorsDuPan), porte = THREE.MathUtils.clamp((ecarte - avantE) / Math.max(h, 1e-4), -8, 8) * POUSSE
          if (ecarte > vuE - e0 ? allant < porte : allant > porte) elan.addScaledVector(dehorsDuPan, porte - allant)
          if (tourne !== vuT - t0) elan.addScaledVector(t, -elan.dot(t))
        }
        pan.ecarte = ecarte
        pan.tourne = tourne
      }
      // Les os : chacun suit son morceau, et regarde du même côté que les autres.
      this.etendre(pan, pan.ecarte, pan.tourne)
      morceaux.forEach(({ os, versOs, ecarte }, i) => {
        repere(va.subVectors(bouts[i]!.la, i ? bouts[i - 1]!.la : haut), normale(dehorsDuPan, ecarte + pan.ecarte + pan.courbe * i, morceaux[i]!.tourne + pan.tourne, jambe[1], jambe[2], jambe[3]), tour)
        os.parent!.getWorldQuaternion(libre)
        os.quaternion.copy(libre.invert().multiply(tour).multiply(versOs))
        os.updateMatrixWorld(true)
      })
    }
    this.pose = true
  }
}

/** Une direction, dite par deux angles dans le repère de la cuisse : écartée d'elle, puis tournée sur son côté. */
function direction(vers: THREE.Vector3, ecarte: number, tourne: number, u: THREE.Vector3, r: THREE.Vector3, t: THREE.Vector3): THREE.Vector3 {
  return vers.copy(u).multiplyScalar(Math.cos(ecarte) * Math.cos(tourne)).addScaledVector(t, Math.cos(ecarte) * Math.sin(tourne)).addScaledVector(r, Math.sin(ecarte))
}

/** Le dehors d'un tissu qui part dans cette direction. */
function normale(vers: THREE.Vector3, ecarte: number, tourne: number, u: THREE.Vector3, r: THREE.Vector3, t: THREE.Vector3): THREE.Vector3 {
  return direction(vers, ecarte + Math.PI / 2, tourne, u, r, t)
}

function anglesDe(d: THREE.Vector3, u: THREE.Vector3, r: THREE.Vector3, t: THREE.Vector3): [number, number] {
  return [Math.asin(THREE.MathUtils.clamp(d.dot(r), -1, 1)), Math.atan2(d.dot(t), d.dot(u))]
}

/** Entre quelles cases d'une liste régulière tombe cette valeur, et à quelle part de la suivante. */
function entre(liste: readonly number[], valeur: number): [number, number] {
  const x = THREE.MathUtils.clamp((valeur - liste[0]!) / (liste[1]! - liste[0]!), 0, liste.length - 1), i = Math.min(Math.floor(x), liste.length - 2)
  return [i, x - i]
}

/** L'orientation d'un morceau d'étoffe : sa longueur le long de Y, son dehors vers Z. */
function repere(long: THREE.Vector3, vers: THREE.Vector3, tour: THREE.Quaternion): void {
  const y = croix.copy(long).normalize(), z = versLui.copy(vers).addScaledVector(y, -vers.dot(y)).normalize()
  tour.setFromRotationMatrix(versLa.makeBasis(ici.crossVectors(y, z), y, z))
}

/** Combien mesure un pixel du dessin sur ce modèle. La hanche est à 462,4 pixels du sol. */
function pixelDe(perso: Perso): number {
  perso.modele.updateMatrixWorld(true)
  return perso.os('cuisseG').getWorldPosition(new THREE.Vector3()).applyMatrix4(perso.modele.matrixWorld.clone().invert()).y / 462.4
}

const [ici, pousse, milieu, place, taille, axe, but, dehorsDuPan, va, croix, versLui] = Array.from({ length: 11 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
const versLa = new THREE.Matrix4()
const [libre, tour] = [new THREE.Quaternion(), new THREE.Quaternion()]
