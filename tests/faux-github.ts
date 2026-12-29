/**
 * Un GitHub en mémoire, juste ce que les éditeurs en appellent : des branches, des commits faits de fichiers entiers, des
 * demandes de fusion.
 */
export interface Commit {
  fichiers: Record<string, string>
  parents: string[]
  message: string
}

export class FauxGithub {
  readonly commits = new Map<string, Commit>()
  readonly branches = new Map<string, string>()
  readonly demandes: { tete: string; fusionnee: boolean; ouverte: boolean }[] = []
  private readonly arbres = new Map<string, Record<string, string>>()
  private n = 0

  constructor(fichiers: Record<string, string>) {
    this.branches.set('main', this.commit({ fichiers, parents: [], message: 'départ' }))
  }

  commit(c: Commit): string {
    const sha = `c${++this.n}`
    this.commits.set(sha, c)
    return sha
  }

  ecrire(branche: string, chemin: string, texte: string, message = 'écrit'): void {
    const tete = this.branches.get(branche)!
    this.branches.set(branche, this.commit({ fichiers: { ...this.commits.get(tete)!.fichiers, [chemin]: texte }, parents: [tete], message }))
  }

  lu(branche: string, chemin: string): string {
    return this.commits.get(this.branches.get(branche)!)!.fichiers[chemin]!
  }

  private ancetres(sha: string): string[] {
    const vus = new Set<string>()
    const file = [sha]
    while (file.length) {
      const ici = file.shift()!
      if (vus.has(ici)) continue
      vus.add(ici)
      file.push(...this.commits.get(ici)!.parents)
    }
    return [...vus]
  }

  repondre(methode: string, adresse: string, corps?: string): { statut: number; json: unknown } {
    const url = new URL(adresse)
    const chemin = url.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '')
    const recu = (corps ? JSON.parse(corps) : {}) as Record<string, never>
    const ok = (json: unknown, statut = 200) => ({ statut, json })
    const non = (statut: number) => ({ statut, json: { message: 'non' } })
    let m: RegExpMatchArray | null
    if (chemin === '') return ok({ name: 'inkbox' })
    if (chemin === '/git/blobs') return ok({ sha: 'blob' }, 201)
    if ((m = chemin.match(/^\/git\/ref\/heads\/(.+)$/))) {
      const sha = this.branches.get(m[1]!)
      return sha ? ok({ object: { sha } }) : non(404)
    }
    if (chemin === '/git/refs') {
      this.branches.set((recu.ref as string).replace('refs/heads/', ''), recu.sha)
      return ok({}, 201)
    }
    if ((m = chemin.match(/^\/git\/refs\/heads\/(.+)$/))) {
      if (methode === 'DELETE') {
        this.branches.delete(m[1]!)
        return ok({})
      }
      if (!this.ancetres(recu.sha).includes(this.branches.get(m[1]!)!)) return non(422)
      this.branches.set(m[1]!, recu.sha)
      return ok({})
    }
    if (chemin === '/pulls') return ok([...this.demandes].reverse().map((d) => ({ html_url: 'https://github.com/demande/1', state: d.ouverte ? 'open' : 'closed', merged_at: d.fusionnee ? 'hier' : null, head: { sha: d.tete } })))
    if ((m = chemin.match(/^\/compare\/main\.\.\.(.+)$/))) {
      const [main, tete] = [this.branches.get('main')!, this.branches.get(m[1]!)!]
      const [deMain, deTete] = [this.ancetres(main), this.ancetres(tete)]
      const commun = deTete.find((sha) => deMain.includes(sha))!
      const [avant, apres] = [this.commits.get(commun)!.fichiers, this.commits.get(tete)!.fichiers]
      const propres = deTete.filter((sha) => !deMain.includes(sha)).reverse()
      return ok({
        ahead_by: propres.length,
        behind_by: deMain.filter((sha) => !deTete.includes(sha)).length,
        files: Object.keys(apres).filter((f) => apres[f] !== avant[f]).map((filename) => ({ filename })),
        commits: propres.map((sha) => ({ commit: { message: this.commits.get(sha)!.message } })),
      })
    }
    if ((m = chemin.match(/^\/contents\/(.+)$/))) {
      const ref = url.searchParams.get('ref')!
      const texte = this.commits.get(this.branches.get(ref) ?? ref)?.fichiers[m[1]!]
      return texte === undefined ? non(404) : ok({ content: btoa(String.fromCharCode(...new TextEncoder().encode(texte))) })
    }
    if ((m = chemin.match(/^\/git\/commits\/(.+)$/))) return ok({ tree: { sha: `arbre-de-${m[1]}` } })
    if (chemin === '/git/trees') {
      const base = this.commits.get((recu.base_tree as string).replace('arbre-de-', ''))!.fichiers
      const sha = `a${++this.n}`
      this.arbres.set(sha, { ...base, ...Object.fromEntries((recu.tree as { path: string; content: string }[]).map((f) => [f.path, f.content])) })
      return ok({ sha }, 201)
    }
    if (chemin === '/git/commits') return ok({ sha: this.commit({ fichiers: this.arbres.get(recu.tree)!, parents: recu.parents, message: recu.message }) }, 201)
    if (chemin === '/merges') {
      const [tete, main] = [this.branches.get(recu.base)!, this.branches.get('main')!]
      const deMain = this.ancetres(main)
      const commun = this.commits.get(this.ancetres(tete).find((sha) => deMain.includes(sha))!)!.fichiers
      const [ici, la] = [this.commits.get(tete)!.fichiers, this.commits.get(main)!.fichiers]
      const fusion = { ...ici }
      for (const f of Object.keys(la)) {
        if (la[f] === commun[f]) continue
        if (ici[f] !== commun[f] && ici[f] !== la[f]) return non(409)
        fusion[f] = la[f]!
      }
      this.branches.set(recu.base, this.commit({ fichiers: fusion, parents: [tete, main], message: 'Merge main' }))
      return ok({}, 201)
    }
    return non(404)
  }
}
