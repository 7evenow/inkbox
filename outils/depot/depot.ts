/**
 * Le dépôt GitHub, vu des éditeurs : lire ce qui attend sur la branche d'essai, et y enregistrer. Rien ne s'écrit jamais
 * sur `main` : on propose la branche, et Théo valide sur GitHub.
 *
 * La clé ne sert qu'à l'en-tête des appels à api.github.com. Elle ne va ni dans un fichier, ni dans un message, ni dans la
 * console.
 */

export const DEPOT = '7evenow/inkbox'
export const BRANCHE = 'editeur/essai'
const TIROIR_DE_LA_CLE = 'inkbox-cle-github'

/** La clé gardée dans ce navigateur. */
export const cle = {
  lire(): string | null {
    try {
      return localStorage.getItem(TIROIR_DE_LA_CLE)
    } catch {
      return null
    }
  },
  garder(valeur: string): void {
    localStorage.setItem(TIROIR_DE_LA_CLE, valeur.trim())
  },
  oublier(): void {
    localStorage.removeItem(TIROIR_DE_LA_CLE)
  },
}

/** Ce qui n'a pas marché, dit pour Théo. */
export class Refus extends Error {
  constructor(
    message: string,
    readonly statut = 0,
  ) {
    super(message)
  }
}

export interface Essai {
  /** Ce que la branche d'essai a de plus que `main`, ou `null` si rien n'attend. */
  tete: string | null
  fichiers: readonly string[]
  enregistrements: readonly string[]
  /** `main` a avancé depuis : la branche n'a pas encore ces changements. */
  enRetard: boolean
  /** La demande de fusion déjà ouverte pour elle. */
  demande: string | null
}

type Aller = (adresse: string, options?: RequestInit) => Promise<Response>

export class Depot {
  constructor(
    private readonly lireLaCle: () => string | null = cle.lire,
    private readonly aller: Aller = (adresse, options) => fetch(adresse, options),
  ) {}

  get connecte(): boolean {
    return !!this.lireLaCle()
  }

  /** Essaie la clé : lit le dépôt, puis écrit un contenu que rien ne référence, pour voir qu'elle en a le droit. */
  async verifier(): Promise<void> {
    await this.lireJson('')
    await this.lireJson('/git/blobs', 'POST', { content: 'essai de la clé des éditeurs' })
  }

  private async appeler(chemin: string, methode = 'GET', corps?: unknown): Promise<Response> {
    const laCle = this.lireLaCle()
    const entetes: Record<string, string> = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
    if (laCle) entetes.Authorization = `Bearer ${laCle}`
    let reponse: Response
    try {
      reponse = await this.aller(`https://api.github.com/repos/${DEPOT}${chemin}`, {
        method: methode,
        headers: entetes,
        cache: 'no-store',
        ...(corps === undefined ? {} : { body: JSON.stringify(corps) }),
      })
    } catch {
      throw new Refus('GitHub ne répond pas : vérifie ta connexion.')
    }
    if (reponse.status === 401) throw new Refus('GitHub refuse ta clé : elle est fausse ou périmée. Recolle-en une dans l’accueil.', 401)
    if (reponse.status === 403) {
      if (reponse.headers.get('x-ratelimit-remaining') === '0') throw new Refus('Trop d’appels à GitHub depuis cette heure : réessaie un peu plus tard.', 403)
      throw new Refus('Ta clé n’a pas le droit de faire ça : il lui faut « Contents : Read and write » sur inkbox.', 403)
    }
    return reponse
  }

  private async lireJson<T>(chemin: string, methode = 'GET', corps?: unknown): Promise<T> {
    const reponse = await this.appeler(chemin, methode, corps)
    if (!reponse.ok) throw new Refus(`GitHub a répondu ${reponse.status}.`, reponse.status)
    return (await reponse.json()) as T
  }

  private async teteDe(branche: string): Promise<string | null> {
    const reponse = await this.appeler(`/git/ref/heads/${branche}`)
    if (reponse.status === 404) return null
    if (!reponse.ok) throw new Refus(`GitHub a répondu ${reponse.status}.`, reponse.status)
    return ((await reponse.json()) as { object: { sha: string } }).object.sha
  }

  /** La demande de fusion la plus récente de la branche d'essai. */
  private async derniereDemande(): Promise<{ url: string; ouverte: boolean; fusionnee: boolean; tete: string } | null> {
    const [d] = await this.lireJson<{ html_url: string; state: string; merged_at: string | null; head: { sha: string } }[]>(
      `/pulls?head=${DEPOT.split('/')[0]}:${BRANCHE}&state=all&sort=created&direction=desc&per_page=1`,
    )
    return d ? { url: d.html_url, ouverte: d.state === 'open', fusionnee: !!d.merged_at, tete: d.head.sha } : null
  }

  private comparer(): Promise<{ ahead_by: number; behind_by: number; files?: { filename: string }[]; commits: { commit: { message: string } }[] }> {
    return this.lireJson(`/compare/main...${BRANCHE}`)
  }

  /** Où en est la branche d'essai. Une branche déjà fusionnée compte pour vide. */
  async essai(): Promise<Essai> {
    const vide: Essai = { tete: null, fichiers: [], enregistrements: [], enRetard: false, demande: null }
    const tete = await this.teteDe(BRANCHE)
    if (!tete) return vide
    const demande = await this.derniereDemande()
    if (demande?.fusionnee && demande.tete === tete) return vide
    const ecart = await this.comparer()
    if (ecart.ahead_by === 0) return vide
    return {
      tete,
      fichiers: (ecart.files ?? []).map((f) => f.filename),
      enregistrements: ecart.commits.map((c) => c.commit.message.split('\n')[0]!).filter((m) => !m.startsWith('Merge ')),
      enRetard: ecart.behind_by > 0,
      demande: demande?.ouverte ? demande.url : null,
    }
  }

  /** Le contenu d'un fichier à cet endroit (branche ou commit). */
  async lire(chemin: string, ref: string): Promise<string> {
    const { content } = await this.lireJson<{ content: string }>(`/contents/${chemin}?ref=${encodeURIComponent(ref)}`)
    const octets = atob(content.replace(/\s/g, ''))
    return new TextDecoder().decode(Uint8Array.from(octets, (o) => o.charCodeAt(0)))
  }

  /**
   * La branche d'essai, prête à recevoir : créée à neuf depuis `main` si elle n'existe pas ou a été fusionnée, et mise à
   * jour avec `main` sinon. Rend son dernier commit.
   */
  async preparer(): Promise<string> {
    const main = await this.teteDe('main')
    if (!main) throw new Refus('La branche main est introuvable.')
    let tete = await this.teteDe(BRANCHE)
    if (tete) {
      const demande = await this.derniereDemande()
      if (demande?.fusionnee && demande.tete === tete) {
        const efface = await this.appeler(`/git/refs/heads/${BRANCHE}`, 'DELETE')
        if (!efface.ok && efface.status !== 422) throw new Refus(`GitHub a répondu ${efface.status}.`, efface.status)
        tete = null
      }
    }
    if (!tete) {
      await this.lireJson('/git/refs', 'POST', { ref: `refs/heads/${BRANCHE}`, sha: main })
      return main
    }
    const ecart = await this.comparer()
    if (ecart.behind_by === 0) return tete
    if (ecart.ahead_by === 0) {
      await this.lireJson(`/git/refs/heads/${BRANCHE}`, 'PATCH', { sha: main })
      return main
    }
    const fusion = await this.appeler('/merges', 'POST', { base: BRANCHE, head: 'main', commit_message: 'Merge main dans la branche des éditeurs' })
    if (fusion.status === 409)
      throw new Refus('Le jeu a changé au même endroit que tes enregistrements : demande à Claude de démêler la branche des éditeurs.', 409)
    if (!fusion.ok) throw new Refus(`GitHub a répondu ${fusion.status}.`, fusion.status)
    return (await this.teteDe(BRANCHE))!
  }

  /**
   * Enregistre plusieurs fichiers en un seul commit sur la branche d'essai. Chaque `changer` reçoit le contenu qui s'y
   * trouve et rend le nouveau : ce qu'un autre a enregistré entre-temps n'est pas écrasé. Rend faux si rien ne change.
   */
  async enregistrer(changer: Readonly<Record<string, (actuel: string) => string>>, message: string): Promise<boolean> {
    if (!this.connecte) throw new Refus('Connecte-toi d’abord depuis l’accueil des éditeurs.')
    for (let essai = 0; ; essai++) {
      const tete = await this.preparer()
      const fichiers: { path: string; mode: string; type: string; content: string }[] = []
      for (const [chemin, faire] of Object.entries(changer)) {
        const avant = await this.lire(chemin, tete)
        const apres = faire(avant)
        if (apres !== avant) fichiers.push({ path: chemin, mode: '100644', type: 'blob', content: apres })
      }
      if (!fichiers.length) return false
      const { tree } = await this.lireJson<{ tree: { sha: string } }>(`/git/commits/${tete}`)
      const arbre = await this.lireJson<{ sha: string }>('/git/trees', 'POST', { base_tree: tree.sha, tree: fichiers })
      const commit = await this.lireJson<{ sha: string }>('/git/commits', 'POST', { message, tree: arbre.sha, parents: [tete] })
      const pose = await this.appeler(`/git/refs/heads/${BRANCHE}`, 'PATCH', { sha: commit.sha })
      if (pose.ok) return true
      // Quelqu'un a écrit entre la lecture et l'écriture : on recommence une fois sur sa version.
      if (pose.status !== 422 || essai > 0) throw new Refus(`GitHub a répondu ${pose.status}.`, pose.status)
    }
  }

  /** La page de GitHub où ouvrir la demande de fusion : c'est là que Théo valide. */
  lienDeDemande(titre = 'Retouches des éditeurs'): string {
    return `https://github.com/${DEPOT}/compare/main...${BRANCHE}?quick_pull=1&title=${encodeURIComponent(titre)}`
  }
}

/** Du JSON rangé comme les fichiers du jeu : ce qui tient sur une ligne y reste, pour que les différences se lisent. */
export function enJson(valeur: unknown, marge = ''): string {
  const serre = (v: unknown): string => {
    if (Array.isArray(v)) return `[${v.map(serre).join(', ')}]`
    if (v && typeof v === 'object') {
      const paires = Object.entries(v).filter(([, x]) => x !== undefined)
      return paires.length ? `{${paires.map(([k, x]) => `${JSON.stringify(k)}: ${serre(x)}`).join(', ')}}` : '{}'
    }
    return JSON.stringify(v) ?? 'null'
  }
  const court = serre(valeur)
  if (court.length + marge.length <= 160 && !(marge === '' && court.length > 2)) return court
  const dedans = `${marge}  `
  if (Array.isArray(valeur)) return `[\n${valeur.map((v) => dedans + enJson(v, dedans)).join(',\n')}\n${marge}]`
  const paires = Object.entries(valeur as object).filter(([, x]) => x !== undefined)
  return `{\n${paires.map(([k, v]) => `${dedans}${JSON.stringify(k)}: ${enJson(v, dedans)}`).join(',\n')}\n${marge}}`
}
