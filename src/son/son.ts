import { Atelier } from './atelier'

/** La sortie du son, la même pour tous les persos. Ce qui s'y joue est dans `bruits.ts` pour la base, et dans le dossier de chacun pour le reste. */
export class Son {
  muet = false
  private contexte: BaseAudioContext | null = null
  private ouvert: Atelier | null = null

  /** Null avant le premier clic : tout reste silencieux. */
  get atelier(): Atelier | null {
    return this.ouvert
  }

  /** À appeler pendant un clic : avant, un navigateur interdit tout son. */
  demarrer(contexte: BaseAudioContext | null = ouvrir()): void {
    if (!contexte) return
    this.contexte ??= contexte
    this.ouvert ??= new Atelier(contexte)
  }

  /** Le jeu attend : ce qui jouait s'arrête net, et reprendra où il en était. */
  mettreEnPause(oui: boolean): void {
    const { contexte } = this
    if (contexte && 'suspend' in contexte) void (oui ? (contexte as AudioContext).suspend() : (contexte as AudioContext).resume())
  }
}

/** Ouvre la sortie audio, et la met en pause avec la page. Sans son possible, le jeu reste muet. */
function ouvrir(): AudioContext | null {
  try {
    const contexte = new AudioContext({ latencyHint: 'interactive' })
    document.addEventListener('visibilitychange', () => void (document.hidden ? contexte.suspend() : contexte.resume()))
    // Lancé à la manette, certains navigateurs le laissent muet jusqu'au premier clic ou à la première touche.
    if (contexte.state !== 'running') {
      const reveiller = () => {
        void contexte.resume()
        removeEventListener('pointerdown', reveiller, true)
        removeEventListener('keydown', reveiller, true)
      }
      addEventListener('pointerdown', reveiller, true)
      addEventListener('keydown', reveiller, true)
    }
    return contexte
  } catch {
    return null
  }
}
