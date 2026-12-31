import * as THREE from 'three'
import { hasard } from '../commun/maths'

/**
 * Les textures du décor, calculées au lancement : aucune image à télécharger.
 * Chaque couche se répète sans couture et ne contient aucune couleur, pour servir sous toutes les teintes :
 *  R, V : le relief (la normale, à plat) ; B : la peinture, plus claire au-dessus de 0,5 et plus sombre en dessous ; A : les joints.
 */

export const COTE = 512

export interface Couche {
  readonly nom: string
  /** Ce que la texture couvre avant de se répéter, en mètres. Les nuanceurs reprennent ces mesures. */
  readonly large: number
  readonly haut: number
  /** En un point, en mètres : la hauteur du relief (en mètres), la peinture et le joint. */
  readonly en: (x: number, y: number) => readonly [relief: number, peinture: number, joint: number]
}

const borne = (v: number): number => Math.min(1, Math.max(0, v))
const passage = (de: number, a: number, v: number): number => {
  const t = borne((v - de) / (a - de))
  return t * t * (3 - 2 * t)
}

/** Un bruit doux qui se répète : `cases` cases de large sur la texture, et autant de haut. */
function bruit(graine: number): (u: number, v: number, cases: number) => number {
  const tirage = hasard(graine)
  const table = Float32Array.from({ length: 4096 }, () => tirage())
  const en = (i: number, j: number): number => table[(i * 61 + j) & 4095]!
  return (u, v, cases) => {
    const [x, y] = [u * cases, v * cases]
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [fx, fy] = [x - i, y - j]
    const [a, b] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)]
    const [i0, j0] = [((i % cases) + cases) % cases, ((j % cases) + cases) % cases]
    const [i1, j1] = [(i0 + 1) % cases, (j0 + 1) % cases]
    const bas = en(i0, j0) + (en(i1, j0) - en(i0, j0)) * a
    const haut = en(i0, j1) + (en(i1, j1) - en(i0, j1)) * a
    return bas + (haut - bas) * b
  }
}

const gros = bruit(11)
const fin = bruit(23)
const tache = bruit(37)

/** Un nombre de 0 à 1 propre à une case. */
const sort = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** La distance au bord le plus proche dans une case de `large` sur `haut`, et laquelle. */
function carreau(x: number, y: number, large: number, haut: number): [bord: number, i: number, j: number] {
  const [i, j] = [Math.floor(x / large), Math.floor(y / haut)]
  const [fx, fy] = [x - i * large, y - j * haut]
  return [Math.min(fx, large - fx, fy, haut - fy), i, j]
}

/**
 * Le mur peint des dessins animés : de grandes auréoles aux bords nets, cernées d'un peu plus sombre,
 * des reprises plus claires, et quelques traînées verticales.
 */
const peint: Couche = {
  nom: 'peint',
  large: 8,
  haut: 8,
  en(x, y) {
    const [u, v] = [x / 8, y / 8]
    // Le bruit se tord lui-même : les taches n'ont plus rien de rond.
    const du = (gros(u, v, 6) - 0.5) * 0.13 + (fin(u, v, 17) - 0.5) * 0.05
    const dv = (gros(v, u, 6) - 0.5) * 0.13 + (fin(v, u, 17) - 0.5) * 0.05
    const sombre = tache(u + du, v + dv, 4) * 0.68 + tache(u + du, v + dv, 11) * 0.32
    const clair = tache(v + dv + 0.37, u + du, 5) * 0.7 + fin(u + du, v + dv, 13) * 0.3
    const petit = tache(u - dv, v + du, 19)
    let teinte = 0.5
    teinte -= 0.075 * passage(0.555, 0.57, sombre) + 0.055 * passage(0.535, 0.555, sombre) * (1 - passage(0.57, 0.6, sombre))
    teinte -= 0.05 * passage(0.66, 0.68, sombre)
    teinte += 0.085 * passage(0.6, 0.615, clair)
    teinte -= 0.045 * passage(0.74, 0.77, petit)
    teinte += (fin(u, v, 128) - 0.5) * 0.035
    const coulure = passage(0.7, 0.82, fin(u, 0.31, 64)) * passage(0.45, 0.75, gros(u, v, 5))
    teinte -= 0.07 * coulure
    return [(sombre - 0.5) * 0.006 + (fin(u, v, 96) - 0.5) * 0.0015, teinte, 0]
  },
}

/** Le carrelage des façades japonaises : de petits carreaux allongés, alignés, à joints clairs. */
const carrelage: Couche = {
  nom: 'carrelage',
  large: 1.92,
  haut: 1.92,
  en(x, y) {
    const [bord, i, j] = carreau(x, y, 0.24, 0.12)
    const s = sort(((i % 8) + 8) % 8, ((j % 16) + 16) % 16)
    const joint = 1 - passage(0.006, 0.011, bord)
    const teinte = 0.5 + (s < 0.16 ? -0.085 : s > 0.86 ? 0.07 : (s - 0.5) * 0.03) + (fin(x / 1.92, y / 1.92, 64) - 0.5) * 0.03
    return [passage(0.004, 0.018, bord) * 0.009, teinte, joint]
  },
}

/** De grands panneaux préfabriqués : un joint creux à chaque étage et tous les 2,4 m, et les trous du coffrage. */
const panneaux: Couche = {
  nom: 'panneaux',
  large: 7.2,
  haut: 7,
  en(x, y) {
    const [bord, i, j] = carreau(x, y, 2.4, 3.5)
    const [fx, fy] = [x - i * 2.4, y - j * 3.5]
    const trou = Math.hypot(Math.min(Math.abs(fx - 0.32), Math.abs(fx - 2.08)), Math.min(Math.abs(fy - 0.45), Math.abs(fy - 3.05)))
    const creux = 1 - passage(0.035, 0.05, trou)
    const joint = Math.max(1 - passage(0.016, 0.028, bord), creux * 0.8)
    const teinte = 0.5 + (sort(((i % 3) + 3) % 3, ((j % 2) + 2) % 2) - 0.5) * 0.09
    return [passage(0.008, 0.05, bord) * 0.022 - creux * 0.012, teinte, joint]
  },
}

/** L'étanchéité d'un toit : des lés soudés, et de larges flaques séchées. */
const toit: Couche = {
  nom: 'toit',
  large: 6,
  haut: 6,
  en(x, y) {
    const [u, v] = [x / 6, y / 6]
    const [, , j] = carreau(x, y, 6, 1.5)
    const rang = ((j % 4) + 4) % 4
    const fy = y - j * 1.5
    const fx = (((x + rang * 1.7) % 3) + 3) % 3
    const couture = 1 - passage(0.012, 0.022, Math.min(fy, 1.5 - fy, fx, 3 - fx))
    const du = (gros(u, v, 7) - 0.5) * 0.14
    const nappe = tache(u + du, v - du, 5) * 0.65 + tache(u - du, v, 14) * 0.35
    const teinte = 0.5 - 0.06 * passage(0.59, 0.605, nappe) + 0.06 * passage(0.61, 0.63, tache(v + du, u, 6)) + (fin(u, v, 160) - 0.5) * 0.015
    return [passage(0.012, 0.05, Math.min(fy, 1.5 - fy)) * -0.004 + (fin(u, v, 48) - 0.5) * 0.003, teinte, couture * 0.55]
  },
}

/** Les pavés des trottoirs, posés en damier : deux en long, puis deux en travers. */
const paves: Couche = {
  nom: 'pavés',
  large: 1.6,
  haut: 1.6,
  en(x, y) {
    const [i, j] = [Math.floor(x / 0.4), Math.floor(y / 0.4)]
    const couche = (((i + j) % 2) + 2) % 2 === 0
    const [bord, a, b] = couche ? carreau(x - i * 0.4, y - j * 0.4, 0.4, 0.2) : carreau(x - i * 0.4, y - j * 0.4, 0.2, 0.4)
    const s = sort((((i % 4) + 4) % 4) * 7 + a, (((j % 4) + 4) % 4) * 5 + b)
    const teinte = 0.5 + (s - 0.5) * 0.3 + (fin(x / 1.6, y / 1.6, 64) - 0.5) * 0.05
    return [passage(0.004, 0.022, bord) * 0.008, teinte, 1 - passage(0.008, 0.015, bord)]
  },
}

/** Le relief des briques déjà dessinées par le nuanceur : mêmes mesures, même décalage d'un rang sur deux. */
const briques: Couche = {
  nom: 'briques',
  large: 4.96,
  haut: 3.84,
  en(x, y) {
    const rang = Math.floor(y / 0.24)
    const [bord, i] = carreau(x + ((((rang % 2) + 2) % 2) * 0.62) / 2, y, 0.62, 0.24)
    const grain = fin(x / 4.96, y / 3.84, 96) - 0.5
    return [passage(0.008, 0.028, bord) * 0.012 + grain * 0.004 + (sort(((i % 8) + 8) % 8, ((rang % 16) + 16) % 16) - 0.5) * 0.003, 0.5, 0]
  },
}

/** Dans l'ordre des numéros que lisent les nuanceurs. */
export const COUCHES: readonly Couche[] = [peint, carrelage, panneaux, toit, paves, briques]

/** Calcule une couche : quatre octets par point, rangée du bas d'abord. */
export function calculer({ large, haut, en }: Couche, cote = COTE, image = new Uint8Array(cote * cote * 4)): Uint8Array {
  const reliefs = new Float32Array(cote * cote)
  const [px, py] = [large / cote, haut / cote]
  for (let j = 0; j < cote; j++) {
    for (let i = 0; i < cote; i++) {
      const [relief, peinture, joint] = en((i + 0.5) * px, (j + 0.5) * py)
      const n = j * cote + i
      reliefs[n] = relief
      image[n * 4 + 2] = Math.round(borne(peinture) * 255)
      image[n * 4 + 3] = Math.round(borne(joint) * 255)
    }
  }
  const en2 = (i: number, j: number): number => reliefs[((j + cote) % cote) * cote + ((i + cote) % cote)]!
  for (let j = 0; j < cote; j++) {
    for (let i = 0; i < cote; i++) {
      const dx = (en2(i + 1, j) - en2(i - 1, j)) / (2 * px)
      const dy = (en2(i, j + 1) - en2(i, j - 1)) / (2 * py)
      const long = Math.hypot(dx, dy, 1)
      const n = j * cote + i
      image[n * 4] = Math.round((-dx / long / 2 + 0.5) * 255)
      image[n * 4 + 1] = Math.round((-dy / long / 2 + 0.5) * 255)
    }
  }
  return image
}

/** Toutes les couches, en une seule texture que les nuanceurs du décor lisent. */
export function texturesDuDecor(): THREE.DataArrayTexture {
  const taille = COTE * COTE * 4
  const tout = new Uint8Array(taille * COUCHES.length)
  COUCHES.forEach((couche, n) => calculer(couche, COTE, tout.subarray(n * taille, (n + 1) * taille)))
  const texture = new THREE.DataArrayTexture(tout, COTE, COTE, COUCHES.length)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}
