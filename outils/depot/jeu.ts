/**
 * Les données du jeu que les éditeurs changent (`fichiers.json`). La page est construite sur `main` ; ici on y remet, dans
 * les mêmes objets que lit le jeu, ce qui attend sur la branche d'essai, puis les brouillons d'animation de ce navigateur.
 * À faire avant de lire le moindre modèle : les corrections s'écrivent dans les pistes à la lecture.
 */
import DE_BASE from '../../src/affichage/corrections.json'
import DU_MANNEQUIN from '../../src/affichage/mannequin.corrections.json'
import BALADE from '../../src/cinematique/balade.json'
import DES_SCENES from '../../src/cinematique/corrections.json'
import DU_DUEL from '../../src/cinematique/duel/retouches.json'
import DU_FINAL from '../../src/cinematique/final/retouches.json'
import DE_LA_FUITE from '../../src/cinematique/fuite/retouches.json'
import DE_LA_MUE from '../../src/cinematique/mue/retouches.json'
import DES_ENNEMIS from '../../src/ennemis/corrections.json'
import DU_DEUXIEME from '../../src/persos/deuxieme/corrections.json'
import DU_PREMIER from '../../src/persos/premier/corrections.json'
import DES_PASSANTS from '../../src/pnj/corrections.json'
import type { Depot, Essai } from './depot'

export const CIBLES: Readonly<Record<string, object>> = {
  'src/affichage/corrections.json': DE_BASE,
  'src/affichage/mannequin.corrections.json': DU_MANNEQUIN,
  'src/persos/premier/corrections.json': DU_PREMIER,
  'src/persos/deuxieme/corrections.json': DU_DEUXIEME,
  'src/ennemis/corrections.json': DES_ENNEMIS,
  'src/pnj/corrections.json': DES_PASSANTS,
  'src/cinematique/corrections.json': DES_SCENES,
  'src/cinematique/balade.json': BALADE,
  'src/cinematique/duel/retouches.json': DU_DUEL,
  'src/cinematique/mue/retouches.json': DE_LA_MUE,
  'src/cinematique/final/retouches.json': DU_FINAL,
  'src/cinematique/fuite/retouches.json': DE_LA_FUITE,
}

type Objet = Record<string, unknown>
const compose = (v: unknown): v is object => !!v && typeof v === 'object'

/**
 * Met `neuf` dans `cible` sans changer d'objet : ce qui a déjà pris une référence sur la cible, ou sur une de ses listes,
 * voit la nouvelle valeur.
 */
export function remplacer(cible: object, neuf: object): void {
  if (Array.isArray(cible)) {
    cible.splice(0, cible.length, ...(JSON.parse(JSON.stringify(neuf)) as unknown[]))
    return
  }
  const [ici, la] = [cible as Objet, neuf as Objet]
  for (const nom of Object.keys(ici)) if (!(nom in la)) delete ici[nom]
  for (const [nom, valeur] of Object.entries(la)) {
    const avant = ici[nom]
    if (compose(avant) && compose(valeur) && Array.isArray(avant) === Array.isArray(valeur)) remplacer(avant, valeur)
    else ici[nom] = compose(valeur) ? (JSON.parse(JSON.stringify(valeur)) as unknown) : valeur
  }
}

/** Lit la branche d'essai et la pose sur les données de la page. Avec une clé, la met d'abord à jour avec `main`. */
export async function chargerLEssai(depot: Depot): Promise<Essai> {
  let essai = await depot.essai()
  if (essai.tete && essai.enRetard && depot.connecte) {
    await depot.preparer()
    essai = await depot.essai()
  }
  const tete = essai.tete
  if (tete) {
    const lus = await Promise.all(essai.fichiers.filter((chemin) => CIBLES[chemin]).map(async (chemin) => [chemin, await depot.lire(chemin, tete)] as const))
    for (const [chemin, texte] of lus) remplacer(CIBLES[chemin]!, JSON.parse(texte) as object)
  }
  return essai
}

/** Où va chaque groupe de l'éditeur d'animations (`outils/animations/catalogue.ts`). */
const GROUPES: Readonly<Record<string, string>> = {
  commun: 'src/affichage/corrections.json',
  premier: 'src/persos/premier/corrections.json',
  deuxieme: 'src/persos/deuxieme/corrections.json',
  ennemis: 'src/ennemis/corrections.json',
  passants: 'src/pnj/corrections.json',
  mannequin: 'src/affichage/mannequin.corrections.json',
  scenes: 'src/cinematique/corrections.json',
}

/**
 * Les corrections d'animation faites dans ce navigateur et pas encore enregistrées : les cinématiques les jouent tout de
 * suite. Rend leurs noms.
 */
export function poserLesBrouillonsDAnimation(): string[] {
  let brouillons: { groupe: string; anim: string; correction: string; depuis: string }[]
  try {
    brouillons = JSON.parse(localStorage.getItem('inkbox-animations') ?? '[]') as typeof brouillons
  } catch {
    return []
  }
  const poses: string[] = []
  for (const b of brouillons) {
    const cible = CIBLES[GROUPES[b.groupe] ?? ''] as Objet | undefined
    if (!cible || JSON.stringify(cible[b.anim] ?? {}) !== b.depuis || b.correction === b.depuis) continue
    cible[b.anim] = JSON.parse(b.correction) as unknown
    poses.push(b.anim)
  }
  return poses
}
