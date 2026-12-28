import type { FicheDePerso } from '../persos/contrat'
import { hasard } from '../commun/maths'
import { habiller } from '../ennemis/garde-robe'
import type { Partie } from '../partie'
import { Animations } from './animations'
import { CorpsDEnnemi } from './mannequin'
import type { Moule } from './moule'

const X = -1.6
const Z = -11.6
const DUREE = 7.4
const CHOCS = [2, 3.15, 4.65]
const progression = (t: number, debut: number, fin: number) => {
  const x = Math.max(0, Math.min(1, (t - debut) / (fin - debut)))
  return x * x * (3 - 2 * x)
}

function pose(anim: Animations, dt: number, nom: string, place?: number): void {
  anim.vider()
  const piste = anim.piste(nom)
  piste.but = 1
  if (place === undefined) piste.boucler(dt)
  else piste.place = place
  anim.poser(0.065, dt)
}

/** Le temps du duel, on ne déplace que les corps à l'image. La simulation attend. */
export class Duel {
  private readonly rival: CorpsDEnnemi
  private readonly gestes: Animations
  private readonly montrer: (visible: boolean) => void
  private readonly bouton = document.createElement('button')
  private choregraphie: ReturnType<NonNullable<FicheDePerso['duel']>> | undefined
  private joueur: Animations | undefined
  private temps = 0

  constructor(private readonly partie: Partie, moule: Moule, private readonly calme: boolean) {
    const tenue = habiller('colosse', 'poings', hasard(47))
    this.rival = new CorpsDEnnemi(moule.composer(tenue.pieces, tenue.teintes))
    this.gestes = new Animations(this.rival, ['Garde poings', 'Attaque', 'Encaisse ventre', 'Encaisse fort', 'Sonne'], {})
    this.montrer = partie.rendu.ouvrir().habiter(this.rival)
    this.montrer(false)
    this.bouton.className = 'duel'
    this.bouton.textContent = 'H  ·  Défier le colosse'
    this.bouton.hidden = true
    document.body.append(this.bouton)
  }

  get actif(): boolean { return !!this.joueur || !!this.choregraphie }
  get commande(): HTMLButtonElement { return this.bouton }

  attendre(dt: number, disponible: boolean): void {
    const { x, y, z } = this.partie.vue
    const distance = Math.hypot(x - X, z - Z)
    this.bouton.hidden = !disponible || distance > 3.4 || Math.abs(y) > 0.15
    this.montrer(distance < 38)
    if (distance >= 38) return
    this.rival.place.position.set(X, 0, Z)
    this.rival.place.rotation.y = Math.atan2(x - X, z - Z)
    pose(this.gestes, dt, 'Garde poings')
    this.rival.place.updateMatrixWorld(true)
  }

  commencer(): void {
    const { perso } = this.partie
    const corps = perso.presence.parties.corps
    if (perso.pret.fiche.duel) this.choregraphie = perso.pret.fiche.duel(this.partie, this.rival, X, Z, this.calme)
    else this.joueur = new Animations(corps, ['Garde', 'Bloque poing', 'Direct', 'Uppercut'], {})
    this.temps = 0
    document.body.classList.add('cinema')
    this.bouton.textContent = 'H  ·  Passer'
  }

  finir(): void {
    this.choregraphie?.fermer()
    this.choregraphie = undefined
    this.joueur = undefined
    document.body.classList.remove('cinema')
    this.bouton.textContent = 'H  ·  Défier le colosse'
    this.bouton.hidden = true
    this.partie.rendu.eclats.eteindre()
  }

  filmer(dt: number): void {
    const { partie, rival, gestes, joueur } = this
    if (this.choregraphie) {
      if (this.choregraphie.avancer(dt)) this.finir()
      return
    }
    if (!joueur) return
    const t = this.temps += dt
    const { perso, camera, rendu, son } = partie
    const corps = perso.presence.parties.corps
    const p = (a: number, b: number) => progression(t, a, b)
    // Face-à-face, entrée du colosse, blocage et direct au corps.
    // La phase de contact varie selon le clip. Tenir la pose quelques images au choc.
    const frappe = (debut: number, choc: number, fin: number, contact: number) =>
      contact * p(debut, choc) + (1 - contact) * p(choc + 0.095, fin)
    const avance = p(1.45, 1.98)
    const recul = p(3.15, 3.62)
    const final = p(4.65, 5.42)
    const centre = Z - 1.2
    const a = -1.2 + 0.23 * avance + 0.12 * p(2.78, 3.15) + 0.54 * p(4, 4.65)
    const b = 1.2 - 1.04 * avance + 0.52 * recul + 1.55 * final
    corps.place.position.set(X, 0, centre + a)
    corps.place.rotation.y = 0
    rival.place.position.set(X, 1.25 * final * (1 - final), centre + b)
    rival.place.rotation.y = Math.PI
    if (t >= 1.45 && t < 2.85) pose(gestes, dt, 'Attaque', frappe(1.45, 2, 2.68, 0.65))
    else if (t >= 3.15 && t < 4.25) pose(gestes, dt, 'Encaisse ventre', p(3.15, 4.25))
    else if (t >= 4.65 && t < 5.9) pose(gestes, dt, 'Encaisse fort', p(4.65, 5.9))
    else pose(gestes, dt, t >= 5.9 ? 'Sonne' : 'Garde poings')
    if (t >= 1.75 && t < 2.65) pose(joueur, dt, 'Bloque poing', p(1.75, 2.65))
    else if (t >= 2.65 && t < 3.82) pose(joueur, dt, 'Direct', frappe(2.65, 3.15, 3.82, 0.3))
    else if (t >= 3.82 && t < 5.8) pose(joueur, dt, 'Uppercut', frappe(3.82, 4.65, 5.6, 0.36))
    else pose(joueur, dt, 'Garde')
    corps.place.updateMatrixWorld(true)
    rival.place.updateMatrixWorld(true)

    const { oeil } = camera
    const milieu = centre + (a + b) / 2
    const large = Math.max(1, 1.25 / oeil.aspect)
    oeil.fov = 46
    oeil.clearViewOffset()
    if (t < 1.45 && !this.calme) {
      oeil.position.set(X + 0.82, 1.45, centre - 1.8 * large + 0.6 * p(0, 1.45))
      oeil.lookAt(X, 1.28, centre + b)
    } else {
      const proche = !this.calme && t >= 3.82 && t < 4.9
      const distance = proche ? 2.28 : 3.15 + final
      oeil.position.set(X + distance * large, proche ? 0.54 : 1.24, milieu + (this.calme || proche ? 0 : 0.85 * Math.sin(t * 1.6)))
      oeil.lookAt(X, proche ? 1.18 : 0.94, milieu)
    }
    rendu.eclats.eteindre()
    for (const choc of CHOCS) {
      const age = t - choc
      if (age < 0 || age > 0.28) continue
      if (age < dt && !son.muet) {
        son.atelier?.souffle({ de: 2700, vers: 190, duree: 0.16, force: 0.35 })
        son.atelier?.note({ de: 160, vers: 38, duree: choc === 4.65 ? 0.4 : 0.18, force: 0.42 })
      }
      if (this.calme) continue
      const lieu = { x: X, y: choc === 3.15 ? 1 : 1.36, z: milieu }
      const force = (1 - age / 0.28) ** 2
      rendu.eclats.allumer({ ...lieu, portee: 3, couleur: [1, 0.45, 0.12], force: 3 * force })
      rendu.eclats.ondes.push({ ...lieu, rayon: age * 5, force })
      oeil.position.y += 0.06 * force * Math.sin(age * 90)
    }
    oeil.updateMatrixWorld()
    if (t >= DUREE) this.finir()
  }
}
