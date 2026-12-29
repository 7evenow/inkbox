import { describe, expect, it } from 'vitest'
import { enAttente, retirer } from '../outils/depot/attente'
import { BRANCHE, Depot, enJson, Refus } from '../outils/depot/depot'
import fichiers from '../outils/depot/fichiers.json'
import { CIBLES, remplacer } from '../outils/depot/jeu'
import { FauxGithub } from './faux-github'

const avec = (github: FauxGithub, cle: string | null = 'github_pat_essai') =>
  new Depot(
    () => cle,
    async (adresse, options) => {
      const { statut, json } = github.repondre(options?.method ?? 'GET', adresse, options?.body as string | undefined)
      return new Response(JSON.stringify(json), { status: statut })
    },
  )
const ajouter = (mot: string) => (actuel: string) => `${actuel}${mot}`

describe('la branche d’essai des éditeurs', () => {
  it('se crée au premier enregistrement, sans toucher à main', async () => {
    const github = new FauxGithub({ 'a.json': 'un', 'b.json': 'deux' })
    const depot = avec(github)
    expect((await depot.essai()).tete).toBeNull()
    await depot.enregistrer({ 'a.json': ajouter('+é') }, 'Premier\n\ndétail')
    expect(github.lu(BRANCHE, 'a.json')).toBe('un+é')
    expect(github.lu('main', 'a.json')).toBe('un')
    const essai = await depot.essai()
    expect(essai.fichiers).toEqual(['a.json'])
    expect(essai.enregistrements).toEqual(['Premier'])
    expect(await depot.lire('a.json', essai.tete!)).toBe('un+é')
  })

  it('n’écrit rien quand rien ne change', async () => {
    const github = new FauxGithub({ 'a.json': 'un' })
    expect(await avec(github).enregistrer({ 'a.json': (actuel) => actuel }, 'rien')).toBe(false)
    expect((await avec(github).essai()).tete).toBeNull()
  })

  it('reprend ce que main a reçu avant d’écrire par-dessus', async () => {
    const github = new FauxGithub({ 'a.json': 'un', 'b.json': 'deux' })
    const depot = avec(github)
    await depot.enregistrer({ 'a.json': ajouter('+') }, 'a')
    github.ecrire('main', 'b.json', 'du neuf')
    expect((await depot.essai()).enRetard).toBe(true)
    await depot.enregistrer({ 'a.json': ajouter('+') }, 'encore')
    expect(github.lu(BRANCHE, 'a.json')).toBe('un++')
    expect(github.lu(BRANCHE, 'b.json')).toBe('du neuf')
  })

  it('repart de main après une fusion', async () => {
    const github = new FauxGithub({ 'a.json': 'un' })
    const depot = avec(github)
    await depot.enregistrer({ 'a.json': ajouter('+') }, 'a')
    github.demandes.push({ tete: github.branches.get(BRANCHE)!, fusionnee: true, ouverte: false })
    github.ecrire('main', 'a.json', 'un+')
    expect((await depot.essai()).tete).toBeNull()
    await depot.enregistrer({ 'a.json': ajouter('*') }, 'après')
    expect(github.lu(BRANCHE, 'a.json')).toBe('un+*')
    expect((await depot.essai()).enregistrements).toEqual(['après'])
  })

  it('dit quand main et la branche ont changé le même fichier', async () => {
    const github = new FauxGithub({ 'a.json': 'un' })
    const depot = avec(github)
    await depot.enregistrer({ 'a.json': ajouter('+') }, 'a')
    github.ecrire('main', 'a.json', 'autre')
    await expect(depot.enregistrer({ 'a.json': ajouter('+') }, 'b')).rejects.toThrow(Refus)
    expect(github.lu(BRANCHE, 'a.json')).toBe('un+')
  })

  it('n’enregistre pas sans clé', async () => {
    await expect(avec(new FauxGithub({ 'a.json': 'un' }), null).enregistrer({ 'a.json': ajouter('+') }, 'a')).rejects.toThrow('Connecte-toi')
  })
})

describe('ce qui attend', () => {
  const chemin = 'src/affichage/corrections.json'
  const poser = (anim: string, v: number) => (actuel: string) => `${JSON.stringify({ ...JSON.parse(actuel), [anim]: v })}`

  it('fait une ligne par mouvement, et se retire sans toucher au reste', async () => {
    const github = new FauxGithub({ [chemin]: '{}\n' })
    const depot = avec(github)
    await depot.enregistrer({ [chemin]: poser('Sprint', 1) }, 'a')
    await depot.enregistrer({ [chemin]: poser('Sprint', 2) }, 'b')
    await depot.enregistrer({ [chemin]: poser('File', 3) }, 'c')
    const lignes = await enAttente(depot, await depot.essai())
    expect(lignes.map((l) => l.anim)).toEqual(['Sprint', 'File'])
    await retirer(depot, lignes[0]!)
    expect(JSON.parse(github.lu(BRANCHE, chemin))).toEqual({ File: 3 })
    await retirer(depot, lignes[1]!)
    expect(github.lu(BRANCHE, chemin)).toBe('{}\n')
    expect(await enAttente(depot, await depot.essai())).toEqual([])
  })
})

describe('les données que les éditeurs changent', () => {
  it('sont les mêmes dans la page et dans la version d’essai', () => {
    expect(Object.keys(CIBLES).sort()).toEqual([...fichiers].sort())
  })

  it('se remplacent sans changer d’objet ni de liste', () => {
    const cible = { liste: [1], reste: { a: 1, b: 2 } as Record<string, number>, vieux: true } as Record<string, unknown>
    const [liste, reste] = [cible.liste, cible.reste]
    remplacer(cible, { liste: [2, 3], reste: { b: 4 } })
    expect(cible).toEqual({ liste: [2, 3], reste: { b: 4 } })
    expect(cible.liste).toBe(liste)
    expect(cible.reste).toBe(reste)
  })

  it('s’écrivent en JSON qui se relit à l’identique', () => {
    for (const donnees of Object.values(CIBLES)) expect(JSON.parse(enJson(donnees))).toEqual(donnees)
  })
})
