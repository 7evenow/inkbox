import { Atelier } from './atelier'

/** La sortie du son, la même pour tous les persos. Ce qui s'y joue est dans `bruits.ts` pour la base, et dans le dossier de chacun pour le reste. */
export class Son {
  muet = false
  private ouvert: Atelier | null = null

  /** Null avant le premier clic : tout reste silencieux. */
  get atelier(): Atelier | null {
    return this.ouvert
  }

  /** À appeler pendant un clic : avant, un navigateur interdit tout son. */
  demarrer(contexte: BaseAudioContext | null = ouvrir()): void {
    if (contexte) this.ouvert ??= new Atelier(contexte)
  }
}

/** Ouvre la sortie audio, et la met en pause avec la page. Sans son possible, le jeu reste muet. */
function ouvrir(): AudioContext | null {
  try {
    const contexte = new AudioContext({ latencyHint: 'interactive' })
    document.addEventListener('visibilitychange', () => void (document.hidden ? contexte.suspend() : contexte.resume()))
    return contexte
  } catch {
    return null
  }
}
