// Un coin de toit et la ville autour : assez pour voir ce qu'un look fait au décor.
import * as THREE from 'three'
import { duDecor, FAMILLES as F } from './matieres.js'

const TONS = {
  sol: [[222, 217, 230], [160, 150, 208]],
  mur: [[252, 250, 244], [198, 190, 234]],
  beton: [[229, 225, 234], [176, 167, 214]],
  corail: [[255, 107, 66], [196, 66, 74]],
  jaune: [[255, 204, 84], [214, 146, 84]],
  violet: [[166, 142, 232], [112, 88, 190]],
  encre: [[52, 46, 68], [28, 24, 38]],
  immeuble: [[246, 244, 243], [196, 189, 232]],
  brique: [[226, 112, 84], [150, 62, 86]],
  crepi: [[244, 208, 150], [190, 138, 148]],
}

export function decor() {
  const scene = []
  let numero = 500
  const poser = (geometrie, ton, famille, [x, y, z], { motif = 0, carte = null, tourne = 0, ombre = true } = {}) => {
    const matiere = duDecor(...TONS[ton], famille, numero++, motif, carte)
    const objet = new THREE.Mesh(geometrie, matiere)
    objet.position.set(x, y, z)
    objet.rotation.y = tourne
    objet.userData = { peint: matiere, ombre }
    scene.push(objet)
    return objet
  }
  const boite = (l, h, p) => new THREE.BoxGeometry(l, h, p)
  const bloc = (l, h, p, x, z, tourne = 0) => {
    poser(boite(l, h, p), 'mur', F.mur, [x, h / 2, z], { tourne })
    poser(boite(l + 0.06, 0.09, p + 0.06), 'corail', F.accent, [x, h + 0.045, z], { tourne })
  }

  // Le toit, et l'immeuble qui le porte.
  poser(boite(22, 0.4, 20), 'sol', F.sol, [0, -0.2, -2], { motif: 1 })
  poser(boite(21.6, 14, 19.6), 'immeuble', F.ville, [0, -7.4, -2], { motif: 2 })
  for (const [l, p, x, z] of [[22, 0.35, 0, -11.8], [0.35, 19, -10.8, -2.3], [0.35, 19, 10.8, -2.3]]) {
    poser(boite(l, 0.55, p), 'beton', F.mur, [x, 0.275, z])
    poser(boite(l + 0.04, 0.07, p + 0.04), 'encre', F.mur, [x, 0.585, z])
  }

  bloc(1.7, 0.85, 1.1, -2.7, -2.6, 0.25)
  bloc(1.2, 1.5, 1.2, -4.3, -4.2)
  bloc(2.4, 0.55, 1.0, 2.9, -3.6, -0.2)
  bloc(3.4, 2.4, 0.5, 1.2, -8)

  // Une rampe.
  const coin = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.8, 0), new THREE.Vector2(1.8, 0.8)])
  poser(new THREE.ExtrudeGeometry(coin, { depth: 1.3, bevelEnabled: false }), 'corail', F.accent, [-6.6, 0, -2.4])

  // Des barres.
  for (const x of [4.3, 6.1]) {
    poser(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 14), 'corail', F.accent, [x, 1.1, -1.8])
    poser(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 18), 'encre', F.mur, [x, 0.03, -1.8])
  }
  const barre = poser(new THREE.CylinderGeometry(0.045, 0.045, 1.8, 14), 'jaune', F.accent, [5.2, 1.9, -1.8])
  barre.rotation.z = Math.PI / 2

  // La citerne.
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) poser(boite(0.14, 1.7, 0.14), 'encre', F.mur, [6.6 + x, 0.85, -8 + z])
  poser(new THREE.CylinderGeometry(1.25, 1.25, 1.8, 28), 'crepi', F.mur, [6.6, 2.6, -8])
  poser(new THREE.ConeGeometry(1.4, 0.7, 28), 'violet', F.mur, [6.6, 3.85, -8])
  poser(new THREE.CylinderGeometry(1.28, 1.28, 0.1, 28), 'encre', F.mur, [6.6, 2.2, -8])

  // L'enseigne.
  const toile = document.createElement('canvas')
  toile.width = 1024; toile.height = 256
  const g = toile.getContext('2d')
  g.font = '190px "Dela Gothic One", Impact, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'
  g.fillText('INKBOX', 512, 140, 960)
  const image = new THREE.CanvasTexture(toile)
  image.colorSpace = THREE.NoColorSpace
  poser(new THREE.PlaneGeometry(3.1, 0.78), 'mur', F.mur, [1.2, 1.75, -7.73], { motif: 3, carte: image, ombre: false })

  // Un réverbère : la source de la lumière chaude, la nuit.
  for (const objet of [
    poser(new THREE.CylinderGeometry(0.055, 0.075, 3.35, 14), 'encre', F.mur, [3.9, 1.675, 0.6]),
    poser(boite(0.9, 0.08, 0.08), 'encre', F.mur, [3.47, 3.32, 0.6], { ombre: false }),
    poser(boite(0.42, 0.14, 0.26), 'jaune', F.allumee, [3, 3.2, 0.6], { ombre: false }),
  ]) objet.userData.lampe = true

  // La ville, tirée toujours pareil.
  let graine = 7
  const sort = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  const tons = ['immeuble', 'immeuble', 'immeuble', 'brique', 'crepi']
  for (let i = 0; i < 90; i++) {
    const angle = (i / 90) * Math.PI * 2 + sort() * 0.07
    const loin = 24 + sort() * 42
    const l = 4 + sort() * 6, h = 7 + sort() * 11 + (loin - 24) * 0.18 + (sort() > 0.9 ? 8 : 0)
    const x = Math.sin(angle) * loin, z = Math.cos(angle) * loin - 2
    const ton = tons[Math.floor(sort() * tons.length)]
    poser(boite(l, h, l), ton, F.ville, [x, h / 2 - 16, z], { motif: 2, tourne: Math.round(sort() * 4) * 0.12, ombre: false })
    poser(boite(l + 0.2, 0.35, l + 0.2), 'encre', F.ville, [x, h - 16 + 0.17, z], { tourne: 0, ombre: false }).rotation.y = scene[scene.length - 2].rotation.y
  }
  return scene
}
