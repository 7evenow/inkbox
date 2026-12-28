import { hasard } from '../commun/maths'

interface Bref {
  /** Hauteur au début et à la fin, en hertz. */
  de: number
  vers?: number
  /** En secondes. */
  duree: number
  force: number
  /** Attente avant de commencer, en secondes. */
  retard?: number
}

interface Souffle extends Bref {
  filtre?: 'bandpass' | 'lowpass'
  /** Plus haut : un son plus étroit, presque une note. */
  finesse?: number
  /** De -1 (à gauche) à 1 (à droite). */
  cote?: number
}

interface Note extends Bref {
  onde?: OscillatorType
}

/** Un souffle qui dure. */
export interface Boucle {
  regler(force: number, hauteur: number): void
  arreter(): void
}

/** Durée du bruit blanc d'où sortent tous les souffles, en secondes. */
const BRUIT = 2
/** Force de l'ensemble, le volume à fond. */
const PUISSANCE = 1.4
/** Petite marge après le limiteur. */
const MARGE = 0.92
/**
 * Le limiteur laisse passer les premières millisecondes d'un choc : plusieurs gros bruits d'un coup dépassaient le maximum.
 * Au-dessus du genou, leurs crêtes s'arrondissent sous le plafond. En dessous, le son passe tel quel.
 */
const [GENOU, PLAFOND] = [0.9, 0.99]
/** La plus forte crête que l'arrondi reçoit sans la couper. */
const PORTEE = 4
/** Un son ne commence ni ne finit d'un coup, sinon il claque. */
const ATTAQUE = 0.006
const SILENCE = 0.0008

/** Ce que l'arrondi rend pour chaque force qu'il reçoit. */
export function arrondir(force: number): number {
  const depasse = Math.abs(force) - GENOU
  const reste = PLAFOND - GENOU
  return depasse <= 0 ? force : Math.sign(force) * (GENOU + reste * Math.tanh(depasse / reste))
}

/** Un nombre impair de points : le silence reste le silence. */
const courbeDeLArrondi = (): Float32Array<ArrayBuffer> => Float32Array.from({ length: 8193 }, (_, i) => arrondir((i / 4096 - 1) * PORTEE))

/** Fabrique des bruitages par le calcul : des souffles filtrés et des notes courtes. Aucun fichier son. */
export class Atelier {
  private readonly sortie: GainNode
  private readonly bruit: AudioBuffer
  private readonly tirage = hasard(11)

  constructor(readonly contexte: BaseAudioContext) {
    this.sortie = contexte.createGain()
    this.sortie.gain.value = 0
    // Plusieurs bruits forts en même temps ne doivent pas saturer.
    const limite = contexte.createDynamicsCompressor()
    limite.threshold.value = -12
    limite.ratio.value = 12
    limite.attack.value = 0.001
    limite.release.value = 0.12
    const marge = contexte.createGain()
    // Un `WaveShaper` ne lit qu'entre -1 et 1 : sa courbe compte pour `PORTEE`.
    marge.gain.value = MARGE / PORTEE
    const arrondi = contexte.createWaveShaper()
    arrondi.curve = courbeDeLArrondi()
    this.sortie.connect(limite).connect(marge).connect(arrondi).connect(contexte.destination)

    this.bruit = contexte.createBuffer(1, contexte.sampleRate * BRUIT, contexte.sampleRate)
    const donnees = this.bruit.getChannelData(0)
    for (let i = 0; i < donnees.length; i++) donnees[i] = this.tirage() * 2 - 1
  }

  /** De 0 à 1. */
  regler(volume: number): void {
    this.sortie.gain.setTargetAtTime(volume * PUISSANCE, this.contexte.currentTime, 0.03)
  }

  /** Un nombre au hasard entre deux autres : deux pas ne sonnent jamais pareil. */
  entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }

  /** Un souffle bref : un frottement, un choc, un courant d'air. */
  souffle({ de, vers = de, duree, force, retard = 0, filtre = 'bandpass', finesse = 1, cote = 0 }: Souffle): void {
    const debut = this.contexte.currentTime + retard
    const source = this.source()
    const passe = this.passe(filtre, finesse, de)
    passe.frequency.setValueAtTime(de, debut)
    passe.frequency.exponentialRampToValueAtTime(vers, debut + duree)
    const place = this.contexte.createStereoPanner()
    place.pan.value = cote
    source.connect(passe).connect(this.enveloppe(debut, duree, force)).connect(place).connect(this.sortie)
    source.start(debut, this.tirage() * (BRUIT - 1), duree + 0.05)
  }

  /** Une note brève, qui peut glisser d'une hauteur à une autre. */
  note({ de, vers = de, duree, force, retard = 0, onde = 'sine' }: Note): void {
    const debut = this.contexte.currentTime + retard
    const source = this.contexte.createOscillator()
    source.type = onde
    source.frequency.setValueAtTime(de, debut)
    source.frequency.exponentialRampToValueAtTime(vers, debut + duree)
    source.connect(this.enveloppe(debut, duree, force)).connect(this.sortie)
    source.start(debut)
    source.stop(debut + duree + 0.05)
  }

  /** Un souffle qui dure, jusqu'à ce qu'on l'arrête. Il commence en silence. */
  boucle(finesse: number): Boucle {
    const source = this.source()
    source.loop = true
    const passe = this.passe('bandpass', finesse, 500)
    const gain = this.contexte.createGain()
    gain.gain.value = 0
    source.connect(passe).connect(gain).connect(this.sortie)
    source.start()
    return {
      regler: (force, hauteur) => {
        const { currentTime } = this.contexte
        gain.gain.setTargetAtTime(force, currentTime, 0.05)
        passe.frequency.setTargetAtTime(hauteur, currentTime, 0.08)
      },
      arreter: () => {
        const { currentTime } = this.contexte
        gain.gain.setTargetAtTime(0, currentTime, 0.05)
        source.stop(currentTime + 0.4)
      },
    }
  }

  private source(): AudioBufferSourceNode {
    const source = this.contexte.createBufferSource()
    source.buffer = this.bruit
    return source
  }

  private passe(filtre: BiquadFilterType, finesse: number, hauteur: number): BiquadFilterNode {
    const passe = this.contexte.createBiquadFilter()
    passe.type = filtre
    passe.Q.value = finesse
    passe.frequency.value = hauteur
    return passe
  }

  private enveloppe(debut: number, duree: number, force: number): GainNode {
    const noeud = this.contexte.createGain()
    noeud.gain.setValueAtTime(0, debut)
    noeud.gain.linearRampToValueAtTime(force, debut + ATTAQUE)
    noeud.gain.exponentialRampToValueAtTime(SILENCE, debut + duree)
    return noeud
  }
}
