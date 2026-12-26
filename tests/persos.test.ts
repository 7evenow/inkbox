import { NodeIO, type Node } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { describe, expect, it } from 'vitest'
import type { Fichier } from '../src/affichage/moule'
import { reunir } from '../src/commandes/touches'
import type { FicheDePerso } from '../src/persos/contrat'
import { PERSOS, QUI } from '../src/persos/tous'
import { MOUVEMENTS_COMMUNS } from '../src/simulation/mouvements/table'
import { neufs } from './robots'

/** Ouvre un modèle comme il est dans le jeu, et range ses os par leur nom. */
async function osDe(fichier: Fichier): Promise<Map<string, Node>> {
  const { default: adresse } = await fichier()
  // Il se prépare en arrière-plan : le lire trop tôt échoue.
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const modele = await io.readBinary(Buffer.from(adresse.slice(adresse.indexOf(',') + 1), 'base64'))
  const os = modele.getRoot().listNodes().filter((noeud) => !noeud.getMesh())
  return new Map(os.map((un) => [un.getName(), un]))
}

/** L'angle entre deux rotations, en degrés. */
function angle(a: readonly number[], b: readonly number[]): number {
  const cosinus = Math.abs(a.reduce((somme, valeur, i) => somme + valeur * b[i]!, 0))
  return (2 * Math.acos(Math.min(1, cosinus)) * 180) / Math.PI
}

/** Chaque fiche, relue avant même d'ouvrir le jeu. Un perso ajouté au registre y passe tout seul. */
describe.each(QUI)('la fiche de « %s »', (qui) => {
  const fiche: FicheDePerso = PERSOS[qui]

  it('son nom n’est qu’à lui', () => {
    expect(QUI.filter((autre) => PERSOS[autre].nom === fiche.nom)).toEqual([qui])
  })

  it('ses touches ne se gênent pas, et laissent les communes à leur place', () => {
    expect(() => reunir(fiche.touches)).not.toThrow()
  })

  it('il garde tous les mouvements communs, dans le même ordre', () => {
    const { mouvements } = neufs(qui)
    expect(mouvements.filter((mouvement) => MOUVEMENTS_COMMUNS.includes(mouvement))).toEqual(MOUVEMENTS_COMMUNS)
  })

  it('son squelette est celui des mouvements communs : ils lui vont', async () => {
    const [communs, siens] = await Promise.all([osDe(() => import('../src/affichage/mouvements.glb?inline')), osDe(fiche.apparence.modele)])
    const ecarts = [...communs].flatMap(([nom, modele]) => {
      const os = siens.get(nom)
      if (!os) return [`${nom} manque`]
      const parent = modele.getParentNode()?.getName()
      if (os.getParentNode()?.getName() !== parent) return [`${nom} n’est pas accroché à ${parent}`]
      const loin = Math.hypot(...os.getTranslation().map((valeur, i) => valeur - modele.getTranslation()[i]!))
      const tourne = angle(os.getRotation(), modele.getRotation())
      return loin > 1e-3 || tourne > 0.1 ? [`${nom} : à ${(loin * 1000).toFixed(1)} mm et ${tourne.toFixed(2)}° de sa place au repos`] : []
    })
    expect(ecarts).toEqual([])
  })
})

describe('les touches', () => {
  it('deux actions sur la même touche sont refusées', () => {
    expect(() => reunir([{ action: 'une', clavier: ['KeyE'] }, { action: 'autre', clavier: ['KeyE'] }])).toThrow('même touche')
    expect(() => reunir([{ action: 'une', clavier: ['Space'] }])).toThrow('même touche')
  })

  it('un perso peut récrire l’aide d’une touche commune, mais pas la changer de place', () => {
    const aide = { clavier: ['[Espace]', 'Sauter, puis s’envoler'] } as const
    expect(reunir([{ action: 'saut', aide }]).find(({ action }) => action === 'saut')).toMatchObject({ clavier: ['Space'], aide })
    expect(() => reunir([{ action: 'saut', clavier: ['KeyE'] }])).toThrow('changer de place')
  })
})
