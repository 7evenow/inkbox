/** Ses poses de vol sont dessinées dans Blender et validées par Théo : en plein vol, c'est bien elles qu'on voit, et rien ne les dilue. */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { filmer, moule, plusSec } from './filmer'

const OS = ['dos', 'torse', 'brasG', 'brasD', 'avantbrasG', 'avantbrasD', 'cuisseG', 'cuisseD', 'molletG', 'molletD']
/** L'orientation de chaque os dans la pose dessinée. */
function dessinee(nom: string): Map<string, THREE.Quaternion> {
  const { modele } = moule.tirer()
  const mixeur = new THREE.AnimationMixer(modele)
  mixeur.clipAction(moule.animations.get(nom)!).play()
  mixeur.setTime(0)
  return new Map(OS.map((os) => [os, modele.getObjectByName(os)!.quaternion.clone()]))
}

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it('à plat, puis en tirant en arrière, son corps prend la pose dessinée, sans à-coup', () => {
    const poses = { plat: dessinee('Vol a plat'), freine: dessinee('Vol freinage') }
    const pires = { plat: 180, freine: 180 }
    let gestes: { epaules: { perso: { os(nom: string): THREE.Object3D } } }
    const images = filmer(3.6, ({ jeu }, t) => {
      if (t === 0) { jeu.corps.y = 60; jeu.corps.auSol = false }
      // Son vol lâché, elle ne freine que s'il tire en arrière.
      jeu.diriger(0, t < 1.9 ? 1 : -1)
      jeu.garder('charge', t > 0.3 && t < 1.6)
      const quoi = t > 1.1 && t < 1.55 ? 'plat' : t > 2.6 && t < 3.4 ? 'freine' : null
      // À l'image la plus fidèle, l'os le plus loin de la pose, en degrés : autour, ses membres vivent.
      if (quoi) pires[quoi] = Math.min(pires[quoi], Math.max(...OS.map((os) => THREE.MathUtils.radToDeg(gestes.epaules.perso.os(os).quaternion.angleTo(poses[quoi].get(os)!)))))
    }, { ips, regler: (g) => { gestes = g as unknown as typeof gestes } })
    const sec = (plusSec(images, 0.9).cm * ips) / 60
    console.info(ips, pires, sec)
    expect(pires.plat).toBeLessThan(25)
    expect(pires.freine).toBeLessThan(15)
    expect(sec).toBeLessThan(24)
  })
})
