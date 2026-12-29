/**
 * Le film qu'on retouche : ses versions d'avant pour annuler, et où il se garde. Dans la page publiée, il va dans sa base,
 * là où Claude peut le lire ; partout, une copie reste dans ce navigateur.
 */
import { BALADE } from '../../src/cinematique/balade'
import type { Film, Retouche } from '../../src/cinematique/film/format'
import { remplacer } from '../depot/jeu'

type Donnees = Record<string, unknown>
interface Base {
  doc(chemin: string): { set(donnees: Donnees): Promise<void>; get(): Promise<{ exists: boolean; data(): Donnees | undefined }> }
}
interface Commentaires {
  anchorFor(element: Element): Promise<unknown>
  sendToClaude(quoi: { anchor: unknown; text: string }): Promise<unknown>
  canSendToClaude(): Promise<string>
}
interface PageClaude {
  use(nom: string): Promise<unknown>
}
const claude = (window as unknown as { claude?: PageClaude }).claude
const obtenir = async <T>(nom: string): Promise<T | null> => ((await claude?.use(nom).catch(() => null)) as T | null) ?? null

/** D'où part un brouillon : de quoi savoir si le jeu a changé depuis. */
const empreinte = (texte: string): string => {
  let somme = 2166136261
  for (let i = 0; i < texte.length; i++) somme = Math.imul(somme ^ texte.charCodeAt(i), 16777619)
  return (somme >>> 0).toString(36)
}
/** Les brouillons déjà passés dans le jeu : les reprendre poserait deux fois leurs retouches sur la scène. */
const INTEGRES: readonly string[] = ['15umhau', '102kqnc', 'uujm2j']

interface Brouillon {
  film: string
  origine: string
  quand: string
  /** Les retouches que la scène avait quand ce brouillon a été écrit : de quoi y ajouter celles qu'elle a reçues depuis. */
  base?: string
}

export type Garde = 'du jeu' | 'dans ce navigateur' | 'en cours' | 'gardé'

const copie = (film: Film): Film => JSON.parse(JSON.stringify(film)) as Film

function relire(brouillon: Partial<Brouillon> | undefined): Film | null {
  try {
    const film = JSON.parse(brouillon?.film ?? '') as Film
    return film?.acteurs?.lui?.places && Array.isArray(film.camera) && film.repliques && film.retouches ? film : null
  } catch {
    return null
  }
}

/** Les retouches d'un brouillon, plus ce que la scène a reçu depuis qu'il est parti, moins ce qu'elle a retiré et qu'il n'avait pas touché. */
function reunir(base: readonly Retouche[], brouillon: readonly Retouche[], scene: readonly Retouche[]): Retouche[] {
  const cles = (liste: readonly Retouche[]) => new Set(liste.map((r) => JSON.stringify(r)))
  const [avant, apres] = [cles(base), cles(scene)]
  const gardees = brouillon.filter((r) => !avant.has(JSON.stringify(r)) || apres.has(JSON.stringify(r)))
  // Au même perso et au même moment, c'est la version du brouillon qui reste : sinon les deux s'ajouteraient.
  const place = (r: Retouche) => `${r.qui} ${r.de} ${r.a}`
  const prises = new Set(gardees.map(place))
  const neuves = scene.filter((r) => !avant.has(JSON.stringify(r)) && !prises.has(place(r)))
  return [...gardees, ...neuves.map((r) => JSON.parse(JSON.stringify(r)) as Retouche)].sort((a, b) => a.de - b.de)
}

export class Carnet {
  film: Film
  /** Où ses brouillons se rangent, dans le navigateur et dans la base. */
  private readonly tiroir: string
  private readonly fiche: string
  private origine: string
  garde: Garde = 'du jeu'
  /** Le brouillon vient d'une version de la scène que le jeu n'a plus. */
  perime = false
  private readonly passe: string[] = []
  private readonly futur: string[] = []
  /** L'état d'avant le changement en cours, pas encore validé. */
  private avant: string | null = null
  private base: Base | null = null
  private commentaires: Commentaires | null = null
  private attente = 0
  private ecriture: Promise<void> = Promise.resolve()
  /** Prévenu quand le film ou son rangement change. `source` : qui l'a changé, pour ne pas se redessiner sous ses doigts. */
  change: (source: string) => void = () => {}

  constructor(
    private readonly id = 'balade',
    readonly original: Film = BALADE,
  ) {
    this.film = copie(original)
    this.tiroir = `inkbox-editeur-${id}`
    this.fiche = `films/${id}`
    this.origine = empreinte(JSON.stringify(original))
  }

  async ouvrir(): Promise<void> {
    let local: Brouillon | undefined
    try {
      local = JSON.parse(localStorage.getItem(this.tiroir) ?? 'null') as Brouillon | undefined
    } catch {
      // Ce navigateur ne garde rien.
    }
    this.reprendre(local, 'dans ce navigateur')
    // La base répond quand elle répond : la page n'attend pas pour s'ouvrir.
    void Promise.all([obtenir<Base>('db'), obtenir<Commentaires>('comments')]).then(async ([base, commentaires]) => {
      this.base = base
      this.commentaires = commentaires
      if (!base) return
      const lu = await base.doc(this.fiche).get()
      const distant = lu.exists ? (lu.data() as unknown as Brouillon) : undefined
      // Rien n'a été touché ici entre-temps, et la base est plus récente : on la prend.
      if (distant && this.passe.length === 0 && (!local || distant.quand > local.quand)) this.reprendre(distant, 'gardé')
    }).catch((erreur: unknown) => console.warn(erreur))
  }

  private reprendre(brouillon: Brouillon | undefined, garde: Garde): void {
    let film = relire(brouillon)
    if (!film || INTEGRES.includes(empreinte(brouillon!.film))) return
    const change = brouillon!.origine !== this.origine && brouillon!.film !== JSON.stringify(this.original)
    // Une scène du toit : seules ses retouches se changent ici. Quand la scène change, on garde celles du brouillon et on
    // lui ajoute les nouvelles, sans rien demander. Avant le 29 décembre, aucune de ces scènes n'en avait.
    const toit = this.id !== 'balade'
    if (toit) film = { ...copie(this.original), retouches: reunir(brouillon!.base ? (JSON.parse(brouillon!.base) as Retouche[]) : [], film.retouches, this.original.retouches), ...(film.lissages ? { lissages: film.lissages } : {}), ...(film.raccords ? { raccords: film.raccords } : {}), ...(film.lignes ? { lignes: film.lignes } : {}), ...(film.prises ? { prises: film.prises } : {}) }
    this.film = film
    this.garde = garde
    this.perime = !toit && change
    this.change('carnet')
  }

  /** À appeler avant de toucher au film. Plusieurs appels de suite ne font qu'un seul « annuler ». */
  retenir(): void {
    this.avant ??= JSON.stringify(this.film)
  }

  /** Le film vient de changer. */
  touche(source: string): void {
    this.change(source)
  }

  /** Le changement est fini : il s'annulera d'un coup, et il se garde. */
  finir(): void {
    if (this.avant === null || this.avant === JSON.stringify(this.film)) {
      this.avant = null
      return
    }
    this.passe.push(this.avant)
    if (this.passe.length > 200) this.passe.shift()
    this.avant = null
    this.futur.length = 0
    this.garder()
  }

  modifier(source: string, faire: (film: Film) => void): void {
    this.retenir()
    faire(this.film)
    this.touche(source)
    this.finir()
  }

  get peutAnnuler(): boolean {
    return this.passe.length > 0
  }

  get peutRefaire(): boolean {
    return this.futur.length > 0
  }

  annuler(): void {
    this.voyager(this.passe, this.futur)
  }

  refaire(): void {
    this.voyager(this.futur, this.passe)
  }

  private voyager(de: string[], vers: string[]): void {
    this.finir()
    const texte = de.pop()
    if (texte === undefined) return
    vers.push(JSON.stringify(this.film))
    this.film = JSON.parse(texte) as Film
    this.garder()
    this.change('carnet')
  }

  /** Remet la scène telle qu'elle est dans le jeu. S'annule. */
  repartir(): void {
    this.perime = false
    this.retenir()
    this.film = copie(this.original)
    this.finir()
    this.change('carnet')
  }

  private garder(): void {
    const brouillon: Brouillon = { film: JSON.stringify(this.film), origine: this.origine, quand: new Date().toISOString(), base: JSON.stringify(this.original.retouches) }
    this.garde = 'dans ce navigateur'
    try {
      localStorage.setItem(this.tiroir, JSON.stringify(brouillon))
    } catch {
      // Ce navigateur ne garde rien : tant pis.
    }
    clearTimeout(this.attente)
    this.attente = window.setTimeout(() => void this.deposer(brouillon), 900)
    this.change('garde')
  }

  private deposer(brouillon: Brouillon): Promise<void> {
    const { base } = this
    if (!base) return Promise.resolve()
    this.garde = 'en cours'
    this.change('garde')
    this.ecriture = this.ecriture
      .then(() => base.doc(this.fiche).set({ ...brouillon }))
      .then(() => {
        this.garde = 'gardé'
      })
      .catch((erreur: unknown) => {
        console.warn(erreur)
        this.garde = 'dans ce navigateur'
      })
      .then(() => this.change('garde'))
    return this.ecriture
  }

  /** Ce film vient d'être enregistré : c'est lui, maintenant, la scène d'origine, et il n'y a plus de brouillon. */
  adopter(enregistre: Film): void {
    remplacer(this.original, enregistre)
    this.origine = empreinte(JSON.stringify(this.original))
    this.perime = false
    clearTimeout(this.attente)
    try {
      localStorage.removeItem(this.tiroir)
    } catch {
      // Ce navigateur ne garde rien.
    }
    this.garde = 'du jeu'
    this.change('carnet')
  }

  /** Ce qui n'est plus comme dans le jeu, en quelques mots. */
  resume(): string {
    const noms: Readonly<Record<string, string>> = { repliques: 'répliques', gestes: 'gestes', regards: 'regards', retouches: 'poses retouchées', camera: 'plans de caméra', lampes: 'lumières', fondus: 'fondus' }
    const lignes: string[] = []
    const compter = (nom: string, a: readonly unknown[], b: readonly unknown[]) => {
      const avant = new Set(a.map((x) => JSON.stringify(x)))
      const apres = new Set(b.map((x) => JSON.stringify(x)))
      const neufs = [...apres].filter((x) => !avant.has(x)).length
      const partis = [...avant].filter((x) => !apres.has(x)).length
      if (neufs || partis) lignes.push(`${nom} : ${neufs} changés ou ajoutés, ${partis} d'avant disparus`)
    }
    for (const [cle, nom] of Object.entries(noms)) compter(nom, this.original[cle as 'gestes'], this.film[cle as 'gestes'])
    compter('caméras', this.original.prises ?? [], this.film.prises ?? [])
    compter('animations coupées et raccordées', this.original.raccords ?? [], this.film.raccords ?? [])
    compter('lissages entre gestes', this.original.lissages ?? [], this.film.lissages ?? [])
    for (const qui of ['lui', 'elle'] as const) compter(`places de ${qui}`, this.original.acteurs[qui].places, this.film.acteurs[qui].places)
    if (this.film.duree !== this.original.duree) lignes.push(`durée : ${this.film.duree} s`)
    return lignes.join('\n')
  }

  /** Envoie à Claude, dans la discussion qui a publié la page. Faux s'il n'y est pas. */
  async envoyer(mot: string, bouton: Element): Promise<boolean> {
    await this.deposer({ film: JSON.stringify(this.film), origine: this.origine, quand: new Date().toISOString(), base: JSON.stringify(this.original.retouches) })
    const { commentaires } = this
    if (this.garde !== 'gardé' || !commentaires || (await commentaires.canSendToClaude().catch(() => 'off')) !== 'available') return false
    const texte = `Éditeur Inkbox : mes retouches de « ${this.original.titre} » (${this.id}) sont prêtes (base de la page, document ${this.fiche}).\n${this.resume()}${mot ? `\n\n${mot}` : ''}`
    await commentaires.sendToClaude({ anchor: await commentaires.anchorFor(bouton), text: texte.slice(0, 1800) })
    return true
  }
}
