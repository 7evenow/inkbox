import type { Valeurs } from './poses'

/** Un commentaire, posé sur un instant d'une animation, vu d'un certain angle. */
export interface Note {
  readonly id: string
  readonly cle: string
  readonly titre: string
  readonly jeu: boolean
  readonly temps: number
  readonly angle: { readonly tour: number; readonly hausse: number; readonly large: number }
  readonly texte: string
  readonly quand: string
  readonly etat: Etat
  /** Ce que Claude a répondu en la traitant. */
  readonly reponse?: string
}
/** Les retouches d'un geste : le rang de chaque pose, et les valeurs demandées. */
export interface Fiche {
  readonly geste: string
  readonly poses: Readonly<Record<string, Valeurs>>
  readonly quand: string
  readonly etat: Etat
}
type Etat = 'à envoyer' | 'envoyé' | 'fait'

type Donnees = Record<string, unknown>
interface Base {
  doc(chemin: string): { set(donnees: Donnees): Promise<void>; delete(): Promise<void> }
  collection(chemin: string): { onSnapshot(suite: (vue: { docs: { id: string; data(): Donnees | undefined }[] }) => void, rate?: (erreur: unknown) => void): () => void }
}
interface Commentaires {
  anchorFor(element: Element): Promise<unknown>
  sendToClaude(quoi: { anchor: unknown; text: string }): Promise<unknown>
  canSendToClaude(): Promise<string>
}
interface Demander {
  json(question: string, options?: { signal?: AbortSignal; cache?: boolean }): Promise<unknown>
}
interface PageClaude {
  use(nom: string): Promise<unknown>
  hot?: { snapshot(prendre: () => unknown): void; ready?(suite: (etat: unknown) => void): void }
}
export const claude = (window as unknown as { claude?: PageClaude }).claude
const obtenir = async <T>(nom: string): Promise<T | null> => ((await claude?.use(nom).catch(() => null)) as T | null) ?? null

const TIROIR = 'inkbox-studio'
/** Un nom de document : des lettres simples. */
const nomDeFiche = (geste: string) => geste.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-')

/** Ce que Théo écrit et retouche : gardé dans la page, là où Claude peut le lire. Sans la base, dans le navigateur. */
export class Carnet {
  notes: Note[] = []
  readonly fiches = new Map<string, Fiche>()
  /** Prévenu quand quelque chose arrive de la base. */
  change: () => void = () => {}
  private base: Base | null = null
  private commentaires: Commentaires | null = null
  demander: Demander | null = null
  /** Les écritures d'une même fiche se suivent, sans se doubler. */
  private readonly files = new Map<string, Promise<void>>()

  async ouvrir(): Promise<void> {
    this.relireLeTiroir()
    const [base, commentaires, demander] = await Promise.all([obtenir<Base>('db'), obtenir<Commentaires>('comments'), obtenir<Demander>('sample')])
    this.base = base
    this.commentaires = commentaires
    this.demander = demander
    this.change()
    if (!base) return
    base.collection('notes').onSnapshot(({ docs }) => {
      this.notes = docs.map((doc) => ({ ...(doc.data() as unknown as Note), id: doc.id })).sort((a, b) => a.quand.localeCompare(b.quand))
      this.change()
    }, this.perdue)
    base.collection('retouches').onSnapshot(({ docs }) => {
      this.fiches.clear()
      for (const doc of docs) {
        const fiche = doc.data() as unknown as Fiche
        if (typeof fiche?.geste === 'string') this.fiches.set(fiche.geste, fiche)
      }
      this.change()
    }, this.perdue)
  }

  /** Rien ne se garde hors de cet appareil. */
  get enLocal(): boolean {
    return this.base === null
  }

  private readonly perdue = (erreur: unknown): void => {
    console.warn(erreur)
    this.base = null
    this.change()
  }

  ecrireNote(note: Note): Promise<void> {
    this.notes = [...this.notes.filter(({ id }) => id !== note.id), note]
    return this.garder(`notes/${note.id}`, { ...note })
  }

  effacerNote(id: string): Promise<void> {
    this.notes = this.notes.filter((note) => note.id !== id)
    return this.garder(`notes/${id}`, null)
  }

  ecrireFiche(geste: string, poses: Record<string, Valeurs>, etat: Etat = 'à envoyer'): Promise<void> {
    if (Object.keys(poses).length === 0) {
      this.fiches.delete(geste)
      return this.garder(`retouches/${nomDeFiche(geste)}`, null)
    }
    const fiche: Fiche = { geste, poses, quand: new Date().toISOString(), etat }
    this.fiches.set(geste, fiche)
    return this.garder(`retouches/${nomDeFiche(geste)}`, { ...fiche })
  }

  private garder(chemin: string, donnees: Donnees | null): Promise<void> {
    if (!this.base) {
      this.remplirLeTiroir()
      return Promise.resolve()
    }
    const doc = this.base.doc(chemin)
    const suite = (this.files.get(chemin) ?? Promise.resolve()).catch(() => {}).then(() => (donnees ? doc.set(donnees) : doc.delete()))
    this.files.set(chemin, suite)
    return suite
  }

  private remplirLeTiroir(): void {
    try {
      localStorage.setItem(TIROIR, JSON.stringify({ notes: this.notes, fiches: [...this.fiches.values()] }))
    } catch {
      // Ce navigateur ne garde rien : tant pis, la page marche sans.
    }
  }

  private relireLeTiroir(): void {
    try {
      const { notes = [], fiches = [] } = JSON.parse(localStorage.getItem(TIROIR) ?? '{}') as { notes?: Note[]; fiches?: Fiche[] }
      this.notes = notes
      for (const fiche of fiches) this.fiches.set(fiche.geste, fiche)
    } catch {
      // Rien à relire.
    }
  }

  get aEnvoyer(): { notes: Note[]; fiches: Fiche[] } {
    const attend = ({ etat }: { etat: Etat }) => etat === 'à envoyer'
    return { notes: this.notes.filter(attend), fiches: [...this.fiches.values()].filter(attend) }
  }

  /** Envoie tout à Claude, dans la discussion qui a publié le studio. Faux s'il n'y est pas : le message reste à copier. */
  async envoyer(message: string, bouton: Element): Promise<boolean> {
    const { commentaires } = this
    if (this.enLocal || !commentaires || (await commentaires.canSendToClaude().catch(() => 'off')) !== 'available') return false
    await commentaires.sendToClaude({ anchor: await commentaires.anchorFor(bouton), text: couper(message) })
    return true
  }

  async marquerEnvoye(): Promise<void> {
    const { notes, fiches } = this.aEnvoyer
    await Promise.all([...notes.map((note) => this.ecrireNote({ ...note, etat: 'envoyé' })), ...fiches.map(({ geste, poses }) => this.ecrireFiche(geste, { ...poses }, 'envoyé'))])
  }
}

/** Un commentaire fait au plus 4 Ko : le détail est de toute façon dans la base. */
function couper(texte: string): string {
  let court = texte
  while (new TextEncoder().encode(court).length > 3900) court = `${court.slice(0, -200)}…`
  return court
}

