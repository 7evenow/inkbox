/** Pendant la montée d'un saut, ses épaules tournent dans le bon sens. Et en chargeant, son corps ne s'écrase presque plus. */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Perso } from '../../src/affichage/perso'
import { filmer, plusSec } from './filmer'

interface Bras { t: number; vy: number; /** De combien l'avant-bras s'ouvre plus que le haut du bras. */ dehors: number; /** Le pli du coude, vu de l'os : positif comme à la course. */ pli: number; /** Où pointe son pouce, autour de l'avant-bras : vers le dehors, et vers l'avant. */ pouce: [number, number]; hauteur: number }

function sauter(ips: number, force: number, garde = 0.06, pose = 0) {
  const bras: Bras[] = []
  let perso!: Perso
  let repos: Record<string, THREE.Vector3> = {}
  const P = (nom: string) => perso.os(nom).getWorldPosition(new THREE.Vector3())
  const pouce = (c: string, signe: number, sens: THREE.Quaternion): [number, number] => {
    const axe = P(`main${c}`).sub(P(`avantbras${c}`)).normalize()
    const la = P(`pouce2${c}`).sub(P(`main${c}`)).projectOnPlane(axe).normalize().applyQuaternion(sens.clone().invert())
    return [signe * la.x, la.z]
  }
  const images = filmer(garde + 1.2, ({ jeu }, t) => {
    jeu.pouvoirs.reglages.elan.pose = pose
    jeu.diriger(0, force)
    if (t >= 0.5 && t < 0.5 + 1 / ips) jeu.presser('saut')
    jeu.garder('saut', t >= 0.5 && t < 0.5 + garde)
    const sens = perso.modele.getWorldQuaternion(new THREE.Quaternion())
    for (const [c, signe] of [['G', 1], ['D', -1]] as const) {
      const haut = P(`avantbras${c}`).sub(P(`bras${c}`)).normalize()
      const plie = P(`main${c}`).sub(P(`avantbras${c}`)).normalize().projectOnPlane(haut).normalize()
      const avant = repos[c]!.clone().applyQuaternion(perso.os(`bras${c}`).getWorldQuaternion(new THREE.Quaternion())).projectOnPlane(haut).normalize()
      bras.push({
        t, vy: jeu.corps.vy, hauteur: perso.modele.getWorldScale(new THREE.Vector3()).y,
        pouce: pouce(c, signe, sens),
        dehors: signe * plie.dot(new THREE.Vector3(1, 0, 0).applyQuaternion(sens)),
        pli: signe * THREE.MathUtils.radToDeg(Math.atan2(avant.clone().cross(plie).dot(haut), avant.dot(plie))),
      })
    }
  }, { ips, regler: (gestes) => {
    perso = (gestes as unknown as { enLAir: { perso: Perso } }).enLAir.perso
    perso.place.updateMatrixWorld(true)
    const sens = perso.modele.getWorldQuaternion(new THREE.Quaternion())
    repos = Object.fromEntries(['G', 'D'].map((c) => [c, new THREE.Vector3(0, 0, 1).applyQuaternion(sens).applyQuaternion(perso.os(`bras${c}`).getWorldQuaternion(new THREE.Quaternion()).invert())]))
  } })
  return { images, bras }
}

describe.each([60, 144])('à %i images par seconde', (ips) => {
  it.each([['sur place', 0, 0], ['lancée', 1, 0], ['sur place, avec l’animation', 0, 1], ['lancée, avec l’animation', 1, 1]] as const)('%s, ses avant-bras ne partent plus sur les côtés en montant', (_, force, pose) => {
    const { images, bras } = sauter(ips, force, 0.06, pose)
    const debut = bras.find(({ t, vy }) => t > 0.5 && vy > 2)!.t
    const montee = bras.filter(({ t, vy }) => t > debut + 0.12 && vy > 1)
    expect(montee.length).toBeGreaterThan(4)
    for (const { dehors, pli } of montee) {
      expect(dehors).toBeLessThan(0.25)
      expect(pli).toBeGreaterThan(-16)
    }
    expect((plusSec(images, 0.6).cm * ips) / 60).toBeLessThan(22)
  })

  it.each([['sur place', 0, 0], ['lancée', 1, 0], ['sur place, avec l’animation', 0, 1], ['lancée, avec l’animation', 1, 1]] as const)('super saut %s : en montant, ses pouces sont devant et ses paumes contre elle', (_, force, pose) => {
    const { images, bras } = sauter(ips, force, 1, pose)
    const debut = bras.find(({ t, vy }) => t > 0.6 && vy > 4)!.t
    const montee = bras.filter(({ t, vy }) => t > debut + 0.37 && vy > 4)
    expect(montee.length).toBeGreaterThan(4)
    for (const { pouce: [dehors, devant] } of montee) {
      expect(dehors).toBeLessThan(0.2)
      // Avec l'animation, ses mains finissent paumes vers l'arrière : jamais dehors, mais pas toujours pouces devant.
      if (pose === 0) expect(devant).toBeGreaterThan(0.5)
    }
    expect((plusSec(images, debut + 0.1).cm * ips) / 60).toBeLessThan(26)
  })

  it('en chargeant, elle se ramasse sans que son corps s’écrase', () => {
    const { images, bras } = sauter(ips, 0, 1)
    const charge = bras.filter(({ t }) => t > 0.55 && t < 1.45)
    expect(Math.min(...charge.map(({ hauteur }) => hauteur)) / bras[0]!.hauteur).toBeGreaterThan(0.94)
    const bassin = (t: number) => images.find((une) => une.t >= t)!.elle.bassin.y
    expect(bassin(1.4)).toBeLessThan(bassin(0.4) * 0.8)
  })
})
