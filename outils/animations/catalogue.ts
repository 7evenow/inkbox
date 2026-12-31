/**
 * Toutes les animations du jeu : qui les joue, et dans quel fichier de corrections va ce qu'on y change. Les modèles sont
 * lus sans leurs corrections : l'éditeur montre l'origine, et pose les siennes par-dessus.
 */
import type * as THREE from 'three'
import DE_BASE from '../../src/affichage/corrections.json'
import type { Corrections } from '../../src/affichage/corrections'
import { MANNEQUIN } from '../../src/affichage/mannequin'
import DU_MANNEQUIN from '../../src/affichage/mannequin.corrections.json'
import { type Apparence, type Fichier, type InfosGeste, lireLesMouvements, Moule, type Mouvements } from '../../src/affichage/moule'
import DES_SCENES from '../../src/cinematique/corrections.json'
import * as DUEL from '../../src/cinematique/duel/partition'
import * as FINAL from '../../src/cinematique/final/partition'
import * as FUITE from '../../src/cinematique/fuite/partition'
import * as MUE from '../../src/cinematique/mue/partition'
import { ENNEMI } from '../../src/ennemis/apparence'
import DES_ENNEMIS from '../../src/ennemis/corrections.json'
import DU_DEUXIEME from '../../src/persos/deuxieme/corrections.json'
import DU_PREMIER from '../../src/persos/premier/corrections.json'
import { PERSOS } from '../../src/persos/tous'
import { PNJ } from '../../src/pnj/apparence'
import DES_PASSANTS from '../../src/pnj/corrections.json'
import { type Proprietaire, ranger as classer } from '../catalogue/classement'
import { quiSenSert, type Source, type Usager } from '../catalogue/partage'

/** Un fichier de corrections du jeu. */
export type Groupe = 'commun' | 'premier' | 'deuxieme' | 'ennemis' | 'passants' | 'mannequin' | 'scenes'

export const FICHIERS: Readonly<Record<Groupe, { chemin: string; corrections: Corrections; pour: string }>> = {
  commun: { chemin: 'src/affichage/corrections.json', corrections: DE_BASE, pour: 'Un mouvement de base du jeu.' },
  premier: { chemin: 'src/persos/premier/corrections.json', corrections: DU_PREMIER, pour: 'À lui seul.' },
  deuxieme: { chemin: 'src/persos/deuxieme/corrections.json', corrections: DU_DEUXIEME, pour: 'À elle seule.' },
  ennemis: { chemin: 'src/ennemis/corrections.json', corrections: DES_ENNEMIS, pour: 'Aux ennemis de la bande.' },
  passants: { chemin: 'src/pnj/corrections.json', corrections: DES_PASSANTS, pour: 'Aux passants.' },
  mannequin: { chemin: 'src/affichage/mannequin.corrections.json', corrections: DU_MANNEQUIN, pour: 'Aux mannequins d’encre, et aux ennemis.' },
  scenes: { chemin: 'src/cinematique/corrections.json', corrections: DES_SCENES, pour: 'Un geste des cinématiques.' },
}

export type QuiJoue = 'premier' | 'deuxieme' | 'ennemi' | 'passant' | 'mannequin'

/** Les deux persos d'abord, puis ce qui n'est à personne. */
export const CORPS: Readonly<Record<QuiJoue, string>> = {
  deuxieme: 'Elle',
  premier: 'Lui',
  ennemi: 'Ennemis',
  passant: 'Passants',
  mannequin: 'Mannequins',
}

export interface Animation {
  readonly nom: string
  readonly groupe: Groupe
  /** Où la liste la range : à qui elle est, puis sa catégorie. Le même classement que l'éditeur de cinématiques. */
  readonly perso: Proprietaire
  readonly categorie: string
  /** Qui la joue : plusieurs, et la corriger les touche tous. */
  readonly usagers: readonly Usager[]
}

/** Les fichiers de corrections que plusieurs partagent ; les autres ne sont qu'à un. */
const SOURCES: Partial<Record<Groupe, Source>> = { commun: 'base', mannequin: 'mannequin', scenes: 'scene' }
const A_UN_SEUL: Partial<Record<Groupe, Usager>> = { premier: 'lui', deuxieme: 'elle', ennemis: 'ennemis', passants: 'passants' }

export interface Modele {
  readonly qui: QuiJoue
  /** Avec toutes ses animations d'origine. */
  readonly moule: Moule
  readonly animations: readonly Animation[]
}

const reunir = async (fichiers: readonly Fichier[]): Promise<Mouvements> => {
  const lus = await Promise.all(fichiers.map((f) => lireLesMouvements(f)))
  return { animations: new Map(lus.flatMap(({ animations }) => [...animations])), infos: Object.assign({}, ...lus.map(({ infos }) => infos)) as Record<string, InfosGeste>, origine: lus[0]?.origine }
}

let base: Promise<Mouvements> | null = null
const deBase = (): Promise<Mouvements> => (base ??= reunir([() => import('../../src/affichage/mouvements.glb?inline'), () => import('../../src/affichage/rue/gestes.glb?inline')]))
let scenes: Promise<Mouvements> | null = null
const desScenes = (): Promise<Mouvements> =>
  (scenes ??= reunir([
    () => import('../../src/cinematique/gestes.glb?inline'),
    () => import('../../src/cinematique/duel/gestes.glb?inline'),
    () => import('../../src/cinematique/mue/gestes.glb?inline'),
    () => import('../../src/cinematique/final/gestes.glb?inline'),
    () => import('../../src/cinematique/fuite/gestes.glb?inline'),
  ]))

const sans = ({ corrections: _, ...apparence }: Apparence): Apparence => apparence

/** Les os qu'anime une piste. */
const osDe = (clip: THREE.AnimationClip): string[] => clip.tracks.map((p) => p.name.split('.')[0]!)

async function ouvrir(qui: QuiJoue): Promise<Modele> {
  const communs = await deBase()
  const liste: Animation[] = []
  const vues = new Set<string>()
  const soi = qui === 'premier' ? 'lui' : qui === 'deuxieme' ? 'elle' : null
  /** `aSoi` : le mouvement vient des fichiers du perso ouvert ; sinon il est partagé, ou écrit pour une scène. */
  const ranger = (noms: Iterable<string>, groupe: Groupe, aSoi = false) => {
    for (const nom of noms) {
      if (vues.has(nom)) continue
      vues.add(nom)
      const rangement = classer(nom, aSoi ? soi : null)
      // Un geste de scène écrit pour l'autre perso n'a rien à faire chez celui-ci.
      if (soi && !aSoi && rangement.perso !== 'commun' && rangement.perso !== soi) continue
      const source = SOURCES[groupe]
      liste.push({ nom, groupe, ...rangement, ...(aSoi && soi ? { perso: soi } : {}), usagers: source ? quiSenSert(nom, source) : [A_UN_SEUL[groupe]!] })
    }
  }
  if (qui === 'mannequin' || qui === 'ennemi') {
    const mannequin = await Moule.lire(sans(MANNEQUIN), communs)
    const siennes = (await reunir([MANNEQUIN.modele])).animations.keys()
    if (qui === 'mannequin') {
      ranger(siennes, 'mannequin')
      return { qui, moule: mannequin, animations: liste }
    }
    const moule = await Moule.lire(sans(ENNEMI), mannequin)
    ranger((await reunir([ENNEMI.modele])).animations.keys(), 'ennemis')
    ranger(siennes, 'mannequin')
    return { qui, moule, animations: liste }
  }
  if (qui === 'passant') {
    const moule = await Moule.lire(sans(PNJ), communs)
    ranger((await reunir([PNJ.modele])).animations.keys(), 'passants')
    // Des mouvements communs, les passants n'en jouent que quelques-uns : les autres n'ont rien à faire chez eux.
    ranger([...communs.animations.keys()].filter((nom) => quiSenSert(nom, 'base').includes('passants')), 'commun')
    return { qui, moule, animations: liste }
  }
  const { apparence } = PERSOS[qui]
  const [modele, gestes, deScene, mannequin] = await Promise.all([Moule.lire(sans(apparence), communs), reunir(apparence.gestes ?? []), desScenes(), reunir([MANNEQUIN.modele])])
  const partages = new Set([...communs.animations.values()].flatMap(osDe))
  const siennes = await reunir([apparence.modele])
  // Une des siennes qui ne bouge que ses mèches se joue avec la commune : c'est la commune qu'on corrige.
  const aLui = [...siennes.animations].filter(([nom, clip]) => !communs.animations.has(nom) || osDe(clip).some((os) => partages.has(os))).map(([nom]) => nom)
  ranger(aLui, qui, true)
  ranger([...gestes.animations.keys()], qui, true)
  // Ce que les scènes lui font jouer, d'après leurs partitions.
  const enScene = new Set([DUEL, FINAL, FUITE, MUE].flatMap((p) => p.JEUX[qui === 'premier' ? 'lui' : 'elle'].map((j) => j.anim)))
  ranger([...deScene.animations.keys()], 'scenes')
  ranger([...mannequin.animations.keys()].filter((nom) => enScene.has(nom)), 'mannequin')
  ranger(communs.animations.keys(), 'commun')
  const complet = modele.avecMouvements(mannequin).avecMouvements(modele).avecMouvements(gestes).avecMouvements(deScene)
  const { natifs } = apparence
  return { qui, moule: natifs ? complet.avecNatifs(await lireLesMouvements(natifs.fichier), natifs.noms, natifs.appuis) : complet, animations: liste }
}

const ouverts = new Map<QuiJoue, Promise<Modele>>()
export function modele(qui: QuiJoue): Promise<Modele> {
  let pret = ouverts.get(qui)
  if (!pret) ouverts.set(qui, (pret = ouvrir(qui)))
  return pret
}

const SCENES = [
  { titre: 'Le duel sur le toit', p: DUEL },
  { titre: 'La mue', p: MUE },
  { titre: 'Le final aux voitures', p: FINAL },
  { titre: 'La fuite', p: FUITE },
]

/** Les cinématiques où quelqu'un joue cette animation : la corriger peut y décaler des poses retouchées par-dessus. */
export function scenesQuiLaJouent(nom: string): string[] {
  const titres = SCENES.filter(({ p }) => [...p.JEUX.lui, ...p.JEUX.elle].some((j) => j.anim === nom)).map(({ titre }) => titre)
  if (nom.startsWith('Cine ') || ['Repos', 'Son attente'].includes(nom)) titres.unshift('La balade dans la rue')
  return titres
}
