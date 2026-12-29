/** Ce qui entre dans le jeu doit entrer dans les éditeurs : ces listes sont écrites à la main, on vérifie qu'elles sont à jour. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import fichiers from '../outils/depot/fichiers.json'

const racine = resolve(import.meta.dirname, '..')
const tous = (dossier: string): string[] =>
  readdirSync(join(racine, dossier), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? tous(`${dossier}/${f.name}`) : [`${dossier}/${f.name}`]))

/** Les modèles qu'un fichier de code charge. */
const charges = (source: string): string[] =>
  [...readFileSync(join(racine, source), 'utf8').matchAll(/import\('([^']+\.glb)\?inline'\)/g)].map((m) => relative(racine, resolve(racine, dirname(source), m[1]!)))

describe('les éditeurs', () => {
  it('montrent toutes les animations du jeu', () => {
    // Ce que lit l'éditeur d'animations : son catalogue, et les fiches de ceux qu'il ouvre.
    const vus = new Set(
      ['outils/animations/catalogue.ts', 'src/affichage/mannequin.ts', 'src/ennemis/apparence.ts', 'src/pnj/apparence.ts', 'src/persos/premier/index.ts', 'src/persos/deuxieme/index.ts'].flatMap(charges),
    )
    // Le chat n'est dans aucun éditeur.
    const oublies = tous('src').filter((f) => f.endsWith('.glb') && f !== 'src/chat/chat.glb' && !vus.has(f))
    expect(oublies).toEqual([])
  })

  it('ouvrent toutes les cinématiques, et savent les enregistrer', () => {
    const scenes = readFileSync(join(racine, 'outils/editeur/scenes.ts'), 'utf8')
    for (const dossier of readdirSync(join(racine, 'src/cinematique'))) {
      if (!existsSync(join(racine, 'src/cinematique', dossier, 'partition.ts'))) continue
      expect(scenes, dossier).toContain(`id: '${dossier}'`)
      expect(fichiers, dossier).toContain(`src/cinematique/${dossier}/retouches.json`)
    }
  })
})
