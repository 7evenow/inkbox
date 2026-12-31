import { describe, expect, it } from 'vitest'
import { Nettete } from '../src/affichage/nettete'

/** Fait vivre des images dont la durée dépend de la finesse, et renvoie la finesse finale. */
function jouer(nettete: Nettete, duree: (valeur: number) => number, images = 2000): number {
  for (let i = 0; i < images; i++) nettete.suivre(duree(nettete.valeur))
  return nettete.valeur
}

describe('la finesse du dessin', () => {
  it('reste au plus net quand l’appareil suit', () => {
    expect(jouer(new Nettete(2, 1e9), () => 1 / 60)).toBe(2)
  })

  it('baisse jusqu’à retrouver une image fluide', () => {
    // Un appareil qui passe son temps à calculer des pixels : 30 images par seconde au plus net.
    const duree = (valeur: number) => (1 / 30) * (valeur / 2) ** 2
    const valeur = jouer(new Nettete(2, 1e9), duree)
    expect(valeur).toBeLessThan(2)
    expect(1 / duree(valeur)).toBeGreaterThan(48)
  })

  it('ne se dégrade pas pour rien sur un écran à 30 images par seconde', () => {
    expect(jouer(new Nettete(1.5, 1e9), () => 1 / 30)).toBe(1.5)
  })

  it('retrouve 60 images par seconde sur un écran qui n’en montre que 60, 30 ou 20', () => {
    // L'écran attend son tour : une image un peu trop longue à dessiner en prend deux.
    const duree = (valeur: number) => Math.ceil(((1 / 38) * (valeur / 2) ** 2) * 60 - 1e-9) / 60
    const nettete = new Nettete(2, 1e9)
    expect(duree(jouer(nettete, duree, 1000))).toBeCloseTo(1 / 60)
  })

  it('baisse aussi quand le nombre de pixels est déjà plafonné', () => {
    const nettete = new Nettete(2, 3_700_000)
    const depart = nettete.pour(1440, 900)
    const duree = () => (1 / 30) * (nettete.pour(1440, 900) / depart) ** 2
    jouer(nettete, duree)
    expect(1 / duree()).toBeGreaterThan(52)
  })

  it('remonte quand l’appareil a de nouveau de la marge, sans insister quand il n’en a pas', () => {
    const nettete = new Nettete(2, 1e9)
    const lourd = (valeur: number) => Math.max(1 / 60, (1 / 30) * (valeur / 2) ** 2)
    jouer(nettete, lourd)
    let changements = 0
    for (let i = 0; i < 60 * 120; i++) if (nettete.suivre(lourd(nettete.valeur))) changements++
    expect(changements).toBeLessThan(10)
    expect(jouer(nettete, () => 1 / 60, 45 * 400)).toBe(2)
  })

  it('ne tient pas compte d’une pause', () => {
    expect(jouer(new Nettete(1, 1e9), () => 3)).toBe(1)
  })

  it('ne descend jamais sous le plancher demandé', () => {
    const nettete = new Nettete(2, 1e9, 1)
    for (let i = 0; i < 4000; i++) nettete.suivre(1 / (20 + 10 / nettete.valeur))
    expect(nettete.valeur).toBeGreaterThanOrEqual(1)
  })

  it('plafonne le nombre de pixels sur un grand écran', () => {
    const nettete = new Nettete(2, 4_000_000)
    expect(nettete.pour(1000, 500)).toBe(2)
    expect(nettete.pour(4000, 2000) ** 2 * 4000 * 2000).toBeCloseTo(4_000_000)
  })
})
