import type { Rue } from '../simulation/rue/rue'
import type { Troncon } from '../ville/elements'
import { creer } from './elements'

/** Ses couleurs, les mêmes que celles de la page. */
const [ENCRE, PAPIER, CREME, VIOLET, LILAS, CORAIL, ROUGE] = ['#17141f', '#fffdf6', '#f3eee0', '#a68ee8', '#e6defa', '#ff6b42', '#ec2f3c'] as const
/** Les rues qui sortent du quartier sortent aussi du cadre. Du côté du pont, il reste un peu de place. En mètres. */
const [COUPE, PONT] = [3, 14]
const TITRE = '"Dela Gothic One", Impact, sans-serif'

interface Lui {
  readonly x: number
  readonly z: number
  readonly cap: number
}

/** Le plan du quartier, en grand : ses rues, lui, ce qui se passe, et les coins que la bande tient. Tant qu'il est ouvert, la partie attend. */
export class Carte {
  ouverte = false
  private readonly toile = creer('canvas')
  private readonly ici = creer('p', { role: 'status' })
  private readonly tenus = creer('span')
  private readonly racine: HTMLElement
  /** Ce qui ne bouge pas, dessiné une fois par taille. */
  private fond: HTMLCanvasElement | null = null
  private temps = 0
  /** Ce qu'elle montre, en mètres. */
  private readonly cadre: { x: number; z: number; large: number; haut: number }

  constructor(page: HTMLElement, private readonly rue: Rue) {
    const { noeuds } = rue.lieu
    const [xs, zs] = [noeuds.map(({ x }) => x), noeuds.map(({ z }) => z)]
    const [x1, x2, z1, z2] = [Math.min(...xs) + COUPE, Math.max(...xs) + PONT, Math.min(...zs) + COUPE, Math.max(...zs) - COUPE]
    this.cadre = { x: x2, z: z2, large: x2 - x1, haut: z2 - z1 }
    const legende = (signe: string, texte: string | Node) => creer('li', { class: signe }, creer('i'), texte)
    this.racine = creer(
      'section',
      { id: 'carte', 'aria-label': 'La carte du quartier' },
      creer(
        'div',
        { class: 'plan' },
        this.toile,
        creer('aside', {}, creer('h2', {}, 'Le quartier'), this.ici, creer('ul', {}, legende('toi', 'Toi'), legende('evenement', 'Ce qui se passe'), legende('tenu', this.tenus), legende('libre', 'Coin libéré'), legende('metro', 'Métro')), creer('p', { class: 'fermer-la-carte' }, creer('kbd', {}, 'N'), ' pour revenir au jeu')),
      ),
    )
    this.racine.hidden = true
    page.parentElement!.append(this.racine)
  }

  montrer(oui: boolean): void {
    this.ouverte = oui
    this.racine.hidden = !oui
    if (!oui) return
    const { coins, hasards } = this.rue
    const reste = coins.tous.length - coins.liberes
    this.tenus.textContent = reste > 1 ? `Coins tenus : ${reste}` : reste === 1 ? 'Dernier coin tenu' : 'Plus aucun coin tenu'
    this.ici.textContent = hasards.enCours?.repere ? `En ce moment : ${hasards.enCours.nom.toLowerCase()}` : 'Tout est calme pour l’instant.'
  }

  dessiner(lui: Lui, dt: number): void {
    this.temps += dt
    const { toile } = this
    const pixels = Math.min(devicePixelRatio, 2)
    const [large, haut] = [Math.round(toile.clientWidth * pixels), Math.round(toile.clientHeight * pixels)]
    if (large === 0 || haut === 0) return
    if (!this.fond || this.fond.width !== large || this.fond.height !== haut) {
      toile.width = large
      toile.height = haut
      this.fond = this.tracer(large, haut)
    }
    const pinceau = toile.getContext('2d')!
    pinceau.drawImage(this.fond, 0, 0)
    const taille = large / 640
    for (const { x, z, libre } of this.rue.coins.tous) this.fanion(pinceau, this.place(x, z, large), taille, libre !== null)
    const { enCours } = this.rue.hasards
    if (enCours?.repere) this.alerter(pinceau, this.place(enCours.repere.x, enCours.repere.z, large), taille, enCours.nom, large)
    // Hors du quartier, il reste au bord, du côté où il est.
    const [x, y] = this.place(lui.x, lui.z, large)
    const bord = 13 * taille
    this.pointer(pinceau, [Math.min(Math.max(x, bord), large - bord), Math.min(Math.max(y, bord), haut - bord)], taille, lui.cap)
  }

  /** Le nord est en haut : en regardant vers les z qui montent, les x montent à gauche. */
  private place(x: number, z: number, large: number): [number, number] {
    const echelle = large / this.cadre.large
    return [(this.cadre.x - x) * echelle, (this.cadre.z - z) * echelle]
  }

  private tracer(large: number, haut: number): HTMLCanvasElement {
    const fond = creer('canvas')
    fond.width = large
    fond.height = haut
    const pinceau = fond.getContext('2d')!
    const { noeuds, troncons, lieux } = this.rue.lieu
    const echelle = large / this.cadre.large
    const taille = large / 640
    pinceau.fillStyle = LILAS
    pinceau.fillRect(0, 0, large, haut)
    // Des hachures, comme dans ses dessins à l'encre.
    pinceau.strokeStyle = VIOLET
    pinceau.globalAlpha = 0.28
    pinceau.lineWidth = 1.1 * taille
    for (let x = -haut; x < large; x += 8 * taille) ligne(pinceau, [x, haut], [x + haut, 0])
    pinceau.globalAlpha = 1
    const passer = (couleur: string, epais: (troncon: Troncon) => number) => {
      pinceau.strokeStyle = couleur
      for (const troncon of troncons) {
        const [de, a] = [noeuds[troncon.de]!, noeuds[troncon.a]!]
        pinceau.lineWidth = epais(troncon)
        // Un peu plus longue que nature : pas de couture entre deux bouts de rue.
        const long = Math.hypot(a.x - de.x, a.z - de.z)
        const [dx, dz] = [(a.x - de.x) / long, (a.z - de.z) / long]
        ligne(pinceau, this.place(de.x - dx, de.z - dz, large), this.place(a.x + dx, a.z + dz, large))
      }
      // Au carrefour, la deuxième plus large de ses rues donne l'arrondi : rien ne dépasse.
      noeuds.forEach(({ x, z }, n) => {
        const larges = troncons.filter(({ de, a }) => de === n || a === n).map(epais).sort((un, autre) => autre - un)
        rond(pinceau, ...this.place(x, z, large), (larges[1] ?? larges[0]!) / 2, couleur)
      })
    }
    // Le bord des immeubles, les trottoirs, puis la chaussée.
    passer(ENCRE, ({ chaussee, trottoir }) => 2 * (chaussee + trottoir) * echelle + 4.4 * taille)
    passer(CREME, ({ chaussee, trottoir }) => 2 * (chaussee + trottoir) * echelle)
    passer(PAPIER, ({ chaussee, pieton }) => (pieton ? 0.01 : 2 * chaussee * echelle))
    pinceau.textAlign = 'center'
    pinceau.textBaseline = 'middle'
    for (const { x, z, nom, metro } of lieux) {
      const [px, py] = this.place(x, z, large)
      if (metro) {
        rond(pinceau, px, py, 7.5 * taille, '#2f6fe0', ENCRE, 1.8 * taille)
        ecrire(pinceau, 'M', px, py + 0.6 * taille, 8.5 * taille, PAPIER)
      } else ecrire(pinceau, nom, Math.max(px, 34 * taille), py, 12 * taille, ENCRE, PAPIER)
    }
    return fond
  }

  /** Un coin tenu : leur drapeau noir. Libéré : un fanion clair. */
  private fanion(pinceau: CanvasRenderingContext2D, [x, y]: [number, number], taille: number, libre: boolean): void {
    pinceau.lineWidth = 2.2 * taille
    pinceau.strokeStyle = ENCRE
    ligne(pinceau, [x, y], [x, y - 23 * taille])
    pinceau.beginPath()
    pinceau.moveTo(x, y - 23 * taille)
    pinceau.lineTo(x + 19 * taille, y - 23 * taille)
    pinceau.lineTo(x + 15 * taille, y - 16 * taille)
    pinceau.lineTo(x + 19 * taille, y - 9 * taille)
    pinceau.lineTo(x, y - 9 * taille)
    pinceau.closePath()
    pinceau.fillStyle = libre ? PAPIER : ENCRE
    pinceau.fill()
    pinceau.stroke()
    if (!libre) rond(pinceau, x + 8 * taille, y - 16 * taille, 3.4 * taille, CORAIL)
    rond(pinceau, x, y, 2.6 * taille, ENCRE)
  }

  private alerter(pinceau: CanvasRenderingContext2D, [x, y]: [number, number], taille: number, nom: string, large: number): void {
    const vague = (this.temps * 0.9) % 1
    pinceau.globalAlpha = 1 - vague
    pinceau.lineWidth = 3 * taille
    pinceau.strokeStyle = ROUGE
    pinceau.beginPath()
    pinceau.arc(x, y, (9 + 20 * vague) * taille, 0, 2 * Math.PI)
    pinceau.stroke()
    pinceau.globalAlpha = 1
    rond(pinceau, x, y, 8.5 * taille, ROUGE, PAPIER, 2.6 * taille)
    const marge = 60 * taille
    ecrire(pinceau, nom, Math.min(Math.max(x, marge), large - marge), y + 21 * taille, 12.5 * taille, ROUGE, PAPIER)
  }

  /** Lui : une flèche, tournée comme lui. */
  private pointer(pinceau: CanvasRenderingContext2D, [x, y]: [number, number], taille: number, cap: number): void {
    pinceau.save()
    pinceau.translate(x, y)
    pinceau.rotate(-cap)
    pinceau.scale(taille, taille)
    pinceau.beginPath()
    pinceau.moveTo(0, -14)
    pinceau.lineTo(10, 10)
    pinceau.lineTo(0, 5)
    pinceau.lineTo(-10, 10)
    pinceau.closePath()
    pinceau.lineJoin = 'round'
    pinceau.lineWidth = 6.5
    pinceau.strokeStyle = PAPIER
    pinceau.stroke()
    pinceau.lineWidth = 2.6
    pinceau.strokeStyle = ENCRE
    pinceau.stroke()
    pinceau.fillStyle = VIOLET
    pinceau.fill()
    pinceau.restore()
  }
}

function ligne(pinceau: CanvasRenderingContext2D, [x1, y1]: [number, number], [x2, y2]: [number, number]): void {
  pinceau.beginPath()
  pinceau.moveTo(x1, y1)
  pinceau.lineTo(x2, y2)
  pinceau.stroke()
}

function rond(pinceau: CanvasRenderingContext2D, x: number, y: number, rayon: number, couleur: string, bord?: string, epais = 0): void {
  pinceau.beginPath()
  pinceau.arc(x, y, rayon, 0, 2 * Math.PI)
  pinceau.fillStyle = couleur
  pinceau.fill()
  if (!bord) return
  pinceau.lineWidth = epais
  pinceau.strokeStyle = bord
  pinceau.stroke()
}

/** `halo` : un bord clair, pour se lire sur les rues comme sur les immeubles. */
function ecrire(pinceau: CanvasRenderingContext2D, texte: string, x: number, y: number, haut: number, couleur: string, halo?: string): void {
  pinceau.font = `${haut}px ${TITRE}`
  pinceau.textAlign = 'center'
  pinceau.textBaseline = 'middle'
  if (halo) {
    pinceau.lineJoin = 'round'
    pinceau.lineWidth = haut * 0.38
    pinceau.strokeStyle = halo
    pinceau.strokeText(texte, x, y)
  }
  pinceau.fillStyle = couleur
  pinceau.fillText(texte, x, y)
}
