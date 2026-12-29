import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { rangDe, ranger } from '../outils/catalogue/classement'

/** Les noms des animations d'un `.glb`, lus dans son en-tête. */
function noms(fichier: string): string[] {
  const octets = readFileSync(join(import.meta.dirname, '../src', fichier))
  const entete = JSON.parse(octets.subarray(20, 20 + octets.readUInt32LE(12)).toString()) as { animations?: { name: string }[] }
  return (entete.animations ?? []).map((a) => a.name)
}

describe('le catalogue des animations', () => {
  const fichiers = [
    ['persos/premier/premier.glb', 'lui'],
    ['persos/premier/encaisses.glb', 'lui'],
    ['persos/deuxieme/deuxieme.glb', 'elle'],
    ['persos/deuxieme/boss.glb', 'elle'],
    ['persos/deuxieme/encaisses.glb', 'elle'],
    ['affichage/mouvements.glb', null],
    ['affichage/mannequin.glb', null],
    ['affichage/rue/gestes.glb', null],
    ['cinematique/gestes.glb', null],
    ['cinematique/duel/gestes.glb', null],
    ['cinematique/mue/gestes.glb', null],
    ['cinematique/final/gestes.glb', null],
    ['cinematique/fuite/gestes.glb', null],
  ] as const

  it('range chaque animation du jeu dans une catégorie connue', () => {
    const inconnues = fichiers.flatMap(([fichier, propre]) => noms(fichier).filter((nom) => rangDe(ranger(nom, propre).categorie) > 100 || !Number.isFinite(rangDe(ranger(nom, propre).categorie))).map((nom) => `${fichier} : ${nom}`))
    expect(inconnues).toEqual([])
  })

  it('range d’abord par le perso à qui l’animation est liée', () => {
    expect(ranger('Parfaite par-dessus', 'elle')).toEqual({ perso: 'elle', categorie: 'Gardes, esquives, contres' })
    expect(ranger('Fouette revers', 'lui')).toEqual({ perso: 'lui', categorie: 'Encre : fouets et formes' })
    expect(ranger('Final releve', null)).toEqual({ perso: 'lui', categorie: 'Cinématiques' })
    expect(ranger('Final envol', 'elle')).toEqual({ perso: 'elle', categorie: 'Finals et voitures' })
    expect(ranger('Cine explique', null)).toEqual({ perso: 'commun', categorie: 'Parler et attendre' })
    expect(ranger('Marche', null)).toEqual({ perso: 'commun', categorie: 'Se déplacer' })
  })
})
