import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { QUI } from '../src/persos/tous'

/**
 * Chaque perso a son dossier, et rien n'en sort : ces tests lisent le code du jeu et refusent tout mélange.
 * Quand l'un d'eux échoue, ce n'est pas lui qu'il faut changer. Le mode d'emploi : `src/persos/LISEZMOI.md`.
 */
const RACINE = join(import.meta.dirname, '../src')
const FICHIERS = readdirSync(RACINE, { recursive: true, encoding: 'utf8' }).filter((nom) => /\.(ts|css|glsl)$/.test(nom))
const lire = (nom: string): string => readFileSync(join(RACINE, nom), 'utf8')
const dossiers = readdirSync(join(RACINE, 'persos'), { withFileTypes: true }).flatMap((entree) => (entree.isDirectory() ? [entree.name] : []))

/** À quel perso est ce fichier : le nom de son dossier. Null s'il est à tout le monde. */
const aQui = (nom: string): string | null => /^persos\/([^/]+)\//.exec(nom)?.[1] ?? null

/** Ce que ce fichier va chercher ailleurs dans `src`, par son chemin. */
function demandes(nom: string): string[] {
  const textes = [...lire(nom).matchAll(/(?:from|import|import\(|@import)\s*'(\.[^']+)'/g)].map(([, chemin]) => chemin!)
  return textes.map((chemin) => relative(RACINE, join(RACINE, dirname(nom), chemin.replace(/\?.*$/, ''))))
}

/** Toutes les demandes que ce test refuse : « qui demande, puis quoi ». */
const refusees = (refuse: (nom: string, demande: string) => boolean): string[] =>
  FICHIERS.flatMap((nom) => demandes(nom).flatMap((demande) => (refuse(nom, demande) ? [`${nom} va chercher ${demande}`] : [])))

/** Seuls ces fichiers savent que plusieurs persos existent. */
const ASSEMBLAGE = ['principal.ts', 'partie.ts', 'incarnation.ts', 'persos/tous.ts', 'persos/troupe.ts']

describe('chaque perso reste chez lui', () => {
  it('le registre porte exactement les noms des dossiers', () => {
    expect([...QUI].sort()).toEqual([...dossiers].sort())
  })

  it('ce qui est à tout le monde ne va jamais rien chercher chez un perso', () => {
    // Seul le registre ouvre leurs dossiers, et seulement par leur fiche.
    expect(refusees((nom, demande) => aQui(nom) === null && dossiers.some((qui) => (demande + '/').startsWith(`persos/${qui}/`)) && !(nom === 'persos/tous.ts' && dossiers.includes(demande.replace('persos/', ''))))).toEqual([])
  })

  it('un perso ne va jamais rien chercher chez un autre', () => {
    expect(refusees((nom, demande) => aQui(nom) !== null && dossiers.some((qui) => qui !== aQui(nom) && (demande + '/').startsWith(`persos/${qui}/`)))).toEqual([])
  })

  it('seul l’assemblage sait que plusieurs persos existent', () => {
    expect(refusees((nom, demande) => ['persos/tous', 'persos/troupe'].includes(demande) && !ASSEMBLAGE.includes(nom))).toEqual([])
  })

  it('aucun fichier commun ne nomme un perso dans son code', () => {
    // La mémoire retrouve les réglages gardés du temps où il n'y avait que le premier.
    const nomme = new RegExp(`['"\`.#-](${dossiers.join('|')})\\b(?=['"\`.])`)
    const communs = FICHIERS.filter((nom) => aQui(nom) === null && !['persos/tous.ts', 'interface/memoire.ts'].includes(nom))
    const code = (nom: string) => lire(nom).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect(communs.filter((nom) => nomme.test(code(nom)))).toEqual([])
  })

  it('les règles du jeu ne savent rien de l’image, du son ni de la page, chez personne', () => {
    const regle = (nom: string) => nom.startsWith('simulation/') || /^persos\/[^/]+\/simulation\//.test(nom)
    const montre = (demande: string) => /^(affichage|son|interface|commandes)\//.test(demande) || /^persos\/[^/]+\/(affichage|son|interface)\//.test(demande) || demande === 'three'
    expect(refusees((nom, demande) => regle(nom) && montre(demande))).toEqual([])
  })
})

describe('le style d’un perso ne touche qu’à lui', () => {
  /** Ce qui n'est dans aucun bloc : les sélecteurs, et les règles comme `@keyframes`. */
  function auPremierRang(css: string): string[] {
    const dehors: string[] = []
    let [niveau, texte] = [0, '']
    for (const lettre of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
      if (lettre === '{' && niveau++ === 0) dehors.push(texte.trim())
      if (lettre === '}') niveau--
      texte = niveau === 0 && lettre !== '}' && lettre !== ';' ? texte + lettre : ''
    }
    return dehors
  }

  it('tout y est rangé sous le nom de sa place dans la page', () => {
    for (const nom of FICHIERS.filter((nom) => nom.endsWith('.css') && aQui(nom) !== null)) {
      const qui = aQui(nom)!
      expect(auPremierRang(lire(nom)).filter((debut) => debut !== `.perso-${qui}` && !debut.startsWith(`@keyframes ${qui}-`)), nom).toEqual([])
    }
  })

  it('le style de tout le monde n’en parle pas', () => {
    for (const nom of FICHIERS.filter((nom) => nom.endsWith('.css') && aQui(nom) === null)) expect(lire(nom), nom).not.toMatch(/\.perso-/)
  })
})
