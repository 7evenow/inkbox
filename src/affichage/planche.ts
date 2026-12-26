import { hasard } from '../commun/maths'

/** Police des titres du jeu. */
const POLICE = '"Dela Gothic One", Impact, sans-serif'
const COTE = 2048
const MARGE = 8
/** Hauteur d'un texte dans la planche, en pixels. */
const HAUTEUR_TEXTE = 124

/** Une place dans la planche. */
export interface Case {
  x: number
  y: number
  largeur: number
  hauteur: number
  canal: 0 | 1 | 2
}

/** La fresque est faite de couches posées l'une sur l'autre, chacune d'une seule couleur. */
export type CoucheDeFresque = 'tache' | 'relief' | 'contour' | 'corps' | 'masque' | 'eclats'

type Trace = (pinceau: CanvasRenderingContext2D, largeur: number, hauteur: number) => void

const ENCRES = ['#f00', '#0f0', '#00f'] as const

/**
 * Des motifs peints, dans une seule image. Chacun n'y est qu'une fois. Rend `null` quand il n'y a plus de place.
 * Chaque motif n'occupe qu'un des trois canaux de couleur : trois fois plus de place.
 */
export class Planche {
  readonly toile = document.createElement('canvas')
  private readonly pinceau: CanvasRenderingContext2D
  private readonly cases = new Map<string, Case>()
  private readonly rangees = ENCRES.map(() => ({ x: MARGE, y: MARGE, hauteur: 0 }))

  constructor() {
    this.toile.width = this.toile.height = COTE
    this.pinceau = this.toile.getContext('2d')!
    this.pinceau.fillStyle = '#000'
    this.pinceau.fillRect(0, 0, COTE, COTE)
    this.pinceau.globalCompositeOperation = 'lighter'
  }

  texte(texte: string): Case | null {
    return this.tracer(`texte ${texte}`, () => {
      this.pinceau.font = `${HAUTEUR_TEXTE}px ${POLICE}`
      const mesure = this.pinceau.measureText(texte)
      const montant = mesure.actualBoundingBoxAscent
      const hauteur = montant + mesure.actualBoundingBoxDescent
      const largeur = mesure.actualBoundingBoxLeft + mesure.actualBoundingBoxRight
      const trace: Trace = (pinceau) => {
        pinceau.font = `${HAUTEUR_TEXTE}px ${POLICE}`
        pinceau.fillText(texte, mesure.actualBoundingBoxLeft, montant)
      }
      return { largeur, hauteur, trace }
    })
  }

  /** Un rectangle plein. */
  trait(): Case | null {
    return this.tracer('trait', () => ({ largeur: 32, hauteur: 32, trace: (pinceau) => pinceau.fillRect(-4, -4, 40, 40) }))
  }

  /** Trois chevrons, pour dire « par ici ». */
  fleche(): Case | null {
    return this.tracer('fleche', () => ({
      largeur: 200,
      hauteur: 220,
      trace: (pinceau, largeur) => {
        for (let i = 0; i < 3; i++) {
          const y = 8 + i * 72
          pinceau.beginPath()
          for (const [x, dy] of [[0, 62], [largeur / 2, 0], [largeur, 62], [largeur, 100 - i * 14], [largeur / 2, 38 - i * 14], [0, 100 - i * 14]] as const) pinceau.lineTo(x, y + Math.min(dy, 208 - y))
          pinceau.fill()
        }
      },
    }))
  }

  /** Une couche de la fresque « INKBOX ». */
  fresque(couche: CoucheDeFresque): Case | null {
    return this.tracer(`fresque ${couche}`, () => ({ ...TAILLE_FRESQUE, trace: (pinceau) => FRESQUE[couche](pinceau) }))
  }

  private tracer(nom: string, preparer: () => { largeur: number; hauteur: number; trace: Trace }): Case | null {
    const deja = this.cases.get(nom)
    if (deja) return deja
    const { largeur, hauteur, trace } = preparer()
    const place = this.reserver(Math.ceil(largeur), Math.ceil(hauteur))
    if (!place) return null
    const { pinceau } = this
    pinceau.save()
    pinceau.translate(place.x, place.y)
    pinceau.fillStyle = pinceau.strokeStyle = ENCRES[place.canal]
    trace(pinceau, place.largeur, place.hauteur)
    pinceau.restore()
    this.cases.set(nom, place)
    return place
  }

  /** Range les motifs ligne par ligne, dans le premier canal qui a de la place. */
  private reserver(largeur: number, hauteur: number): Case | null {
    for (const [canal, rangee] of this.rangees.entries()) {
      let { x, y, hauteur: haute } = rangee
      if (x + largeur + MARGE > COTE) {
        x = MARGE
        y += haute + MARGE * 2
        haute = 0
      }
      if (y + hauteur + MARGE > COTE) continue
      this.rangees[canal] = { x: x + largeur + MARGE * 2, y, hauteur: Math.max(haute, hauteur) }
      return { x, y, largeur, hauteur, canal: canal as Case['canal'] }
    }
    return null
  }
}

/** Autant de planches qu'il en faut : une nouvelle commence quand un motif ne tient plus dans les autres. */
export class Planches {
  readonly toutes: Planche[] = []

  poser(tracer: (planche: Planche) => Case | null): { planche: Planche; place: Case } {
    for (const planche of this.toutes) {
      const place = tracer(planche)
      if (place) return { planche, place }
    }
    const planche = new Planche()
    const place = tracer(planche)
    if (!place) throw new Error('Ce motif est trop grand pour une planche')
    this.toutes.push(planche)
    return { planche, place }
  }
}

export const TAILLE_FRESQUE = { largeur: 2000, hauteur: 640 }

/** Chaque lettre a sa place, sa taille et son inclinaison : c'est un graff, pas un titre. */
const LETTRES = [
  { texte: 'I', x: 215, y: 470, taille: 400, angle: -0.07 },
  { texte: 'N', x: 455, y: 440, taille: 410, angle: 0.05 },
  { texte: 'K', x: 780, y: 478, taille: 430, angle: -0.05 },
  { texte: 'B', x: 1110, y: 446, taille: 420, angle: 0.04 },
  { texte: 'X', x: 1750, y: 456, taille: 440, angle: -0.06 },
] as const
/** Le O est une tête d'encre : celle du perso transformé. */
const TETE = { x: 1432, y: 318, rayon: 158 }
/** Décalage du relief, en bas à droite. */
const RELIEF = { x: 24, y: 30 }

const COULURES = [
  [232, 470, 9, 74],
  [385, 440, 7, 46],
  [742, 478, 10, 96],
  [905, 470, 7, 52],
  [1040, 446, 8, 62],
  [1205, 446, 10, 104],
  [1660, 456, 8, 58],
  [1838, 456, 10, 88],
] as const

function lettres(pinceau: CanvasRenderingContext2D, poser: (texte: string) => void): void {
  pinceau.textAlign = 'center'
  pinceau.lineJoin = 'round'
  for (const { texte, x, y, taille, angle } of LETTRES) {
    pinceau.save()
    pinceau.translate(x, y)
    pinceau.rotate(angle)
    pinceau.font = `${taille}px ${POLICE}`
    poser(texte)
    pinceau.restore()
  }
}

function coulures(pinceau: CanvasRenderingContext2D, plus: number): void {
  for (const [x, y, demi, longueur] of COULURES) {
    pinceau.beginPath()
    pinceau.roundRect(x - demi - plus, y - 60, 2 * (demi + plus), longueur + 60 + plus, demi + plus)
    pinceau.fill()
    pinceau.beginPath()
    pinceau.arc(x, y + longueur - demi * 0.6, demi * 1.35 + plus, 0, Math.PI * 2)
    pinceau.fill()
  }
}

/** La tête d'encre : un rond et une mèche brisée. */
function tete(pinceau: CanvasRenderingContext2D, plus: number): void {
  const { x, y, rayon } = TETE
  pinceau.beginPath()
  pinceau.arc(x, y, rayon + plus, 0, Math.PI * 2)
  pinceau.fill()
  pinceau.beginPath()
  for (const [dx, dy] of [[-34, -140], [6, -206], [44, -196], [66, -262], [150, -292], [94, -238], [84, -178], [40, -168], [52, -120]] as const) pinceau.lineTo(x + dx, y + dy)
  pinceau.closePath()
  pinceau.fill()
  if (plus > 0) {
    pinceau.lineWidth = plus * 2
    pinceau.lineJoin = 'round'
    pinceau.stroke()
  }
}

const FRESQUE: Record<CoucheDeFresque, (pinceau: CanvasRenderingContext2D) => void> = {
  /** Une grande tache de peinture derrière les lettres, et ses éclaboussures. */
  tache(pinceau) {
    const tirage = hasard(23)
    const rond = (x: number, y: number, rayon: number) => {
      pinceau.beginPath()
      pinceau.arc(x, y, rayon, 0, Math.PI * 2)
      pinceau.fill()
    }
    for (let i = 0; i < 46; i++) rond(170 + (i / 45) * 1660, 330 + Math.sin(i * 1.9) * 96 + (tirage() - 0.5) * 70, 80 + tirage() * 96)
    for (let i = 0; i < 90; i++) {
      const angle = tirage() * Math.PI * 2
      rond(1000 + Math.cos(angle) * (900 + tirage() * 80), 325 + Math.sin(angle) * (235 + tirage() * 60), 3 + tirage() ** 3 * 20)
    }
  },
  relief(pinceau) {
    for (let pas = 0; pas <= 6; pas++) {
      pinceau.save()
      pinceau.translate((RELIEF.x * pas) / 6, (RELIEF.y * pas) / 6)
      lettres(pinceau, (texte) => {
        pinceau.lineWidth = 34
        pinceau.strokeText(texte, 0, 0)
      })
      tete(pinceau, 15)
      pinceau.restore()
    }
  },
  contour(pinceau) {
    lettres(pinceau, (texte) => {
      pinceau.lineWidth = 38
      pinceau.strokeText(texte, 0, 0)
      pinceau.fillText(texte, 0, 0)
    })
    coulures(pinceau, 13)
  },
  corps(pinceau) {
    lettres(pinceau, (texte) => pinceau.fillText(texte, 0, 0))
    coulures(pinceau, 0)
  },
  masque(pinceau) {
    tete(pinceau, 0)
  },
  /** Des reflets sur les lettres, et les yeux en pointe de la tête d'encre. */
  eclats(pinceau) {
    lettres(pinceau, (texte) => {
      const taille = parseFloat(pinceau.font)
      const demi = pinceau.measureText(texte).width / 2
      pinceau.save()
      pinceau.lineWidth = taille * 0.028
      pinceau.lineCap = 'round'
      pinceau.beginPath()
      pinceau.moveTo(-demi * 0.72, -taille * 0.4)
      pinceau.lineTo(-demi * 0.72, -taille * 0.62)
      pinceau.moveTo(-demi * 0.72, -taille * 0.32)
      pinceau.lineTo(-demi * 0.72, -taille * 0.31)
      pinceau.stroke()
      pinceau.restore()
    })
    const { x, y } = TETE
    for (const cote of [-1, 1]) {
      pinceau.beginPath()
      pinceau.moveTo(x + cote * 14, y + 34)
      pinceau.quadraticCurveTo(x + cote * 34, y - 34, x + cote * 128, y - 74)
      pinceau.quadraticCurveTo(x + cote * 128, y + 44, x + cote * 68, y + 56)
      pinceau.quadraticCurveTo(x + cote * 34, y + 62, x + cote * 14, y + 34)
      pinceau.fill()
    }
  },
}
