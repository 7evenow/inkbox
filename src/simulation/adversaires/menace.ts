import { angleCourt, hasard } from '../../commun/maths'
import { DEGATS, DEGATS_D_ENCRE, PLUS_FORT, PLUS_LONG, PORTEE, PREPARE, REPOUSSE } from '../ennemis/armes'
import type { Jeu } from '../jeu'
import { libre } from './adversaires'
import type { Mannequin } from './mannequin'

/** Frappés, ils se défendent, et se calment au bout de ce temps sans coup, en secondes. */
const COLERE = 9
/** Ils n'attaquent que s'il est à cette distance, et à peu près à leur hauteur. En mètres. */
const [LOIN, A_SA_HAUTEUR] = [6, 1]
/** Leur coup porte à cette distance, dans cet angle devant eux, et passe sous lui s'il est plus haut que ça. */
const [ATTEINT, DEVANT, PAR_DESSOUS] = [1.75, 0.9, 1.1]
/** Un temps mort qui varie de cette part : on ne peut pas compter dans sa tête. */
const VARIE = 0.35
/** Celui qui a paré tant de coups de suite riposte. */
const RIPOSTE = 3
/** Touché, il a au moins ce temps-là pour se reprendre, en secondes. */
const REPIT = 1.6
/** Une bande laisse moins souffler : cette part du temps habituel entre deux attaques, seul face à lui, à deux, puis à trois et plus. Et ce répit-là, une fois qu'il est touché, en secondes. */
const [PRESSE, SOUFFLE] = [[0.7, 0.5, 0.35], 0.8]
/** À trois et plus, un deuxième frappe parfois juste après le premier : ce temps-là entre leurs deux coups, en secondes. Il laisse la place d'esquiver ou de contrer deux fois. */
const DECALE = 0.55
/** À peine relevé, il laisse passer ce temps avant d'attaquer, en secondes. */
const REMIS = 0.9
/** Esquiver sert dans un combat : quelqu'un debout, à cette distance. */
const AUTOUR = 6.5

/** La caméra est à peu près à cette distance derrière lui, en mètres, et voit jusqu'à cet angle de chaque côté, en radians. */
const [RECUL, CHAMP] = [4.5, 0.65]

/** Ceux que le joueur voit, s'il y en a : leur aura le prévient. Un coup qui vient de derrière la caméra serait injuste. */
function plutotEnVue({ corps, ordres: { regard } }: Jeu, eux: readonly Mannequin[]): readonly Mannequin[] {
  if (regard === null) return eux
  const [ox, oz] = [corps.x - Math.sin(regard) * RECUL, corps.z - Math.cos(regard) * RECUL]
  const vus = eux.filter(({ x, z }) => Math.abs(angleCourt(Math.atan2(x - ox, z - oz) - regard)) < CHAMP)
  return vus.length > 0 ? vus : eux
}

/** Qui l'attaque, et quand. Un seul à la fois, ou deux de la même bande l'un après l'autre. Les mannequins d'encre n'attaquent jamais avant qu'il n'ait frappé le premier ; ceux de la bande, dès qu'ils le voient. */
export class Menace {
  private attaquants: Mannequin[] = []
  /** Leur colère, et le temps avant la prochaine attaque. En secondes. */
  private colere = 0
  private attente = 0
  private readonly tirage = hasard(29)

  /** Le perso vient d'en toucher un, ou une bande s'en prend à lui. `part` : ce qu'il a pour souffler avant la première attaque, sur le temps habituel. */
  reveiller({ reglages }: Jeu, part = 0.5): void {
    if (this.colere <= 0) this.attente = reglages.adversaires.attaque * part
    this.colere = COLERE
  }

  /** Celui dont le coup arrive le premier. */
  get attaquant(): Mannequin | null {
    return this.attaquants.reduce<Mannequin | null>((premier, lui) => (premier && premier.avantLeCoup <= lui.avantLeCoup ? premier : lui), null)
  }

  set attaquant(lui: Mannequin) {
    this.attaquants = [lui]
  }

  revenir(): void {
    this.attaquants = []
    this.colere = 0
  }

  /** Une scène commence : personne ne frappe avant qu'elle soit finie. */
  renoncer(): void {
    for (const lui of this.attaquants) lui.renoncer()
    this.attaquants = []
    this.colere = COLERE
  }

  /** Temps avant que le coup en préparation porte. Infini si personne n'attaque. */
  get reste(): number {
    return this.attaquant?.avantLeCoup ?? Infinity
  }

  /** Il les a provoqués il y a peu : le combat dure encore. */
  get enColere(): boolean {
    return this.colere > 0
  }

  /** Il se bat : les adversaires sont en colère, et l'un d'eux est tout près. */
  enCombat(jeu: Jeu): boolean {
    return this.colere > 0 && this.plusProche(jeu, AUTOUR) !== null
  }

  /** En colère, celui qui voit venir le premier coup se couvre, une fois sur tant. Celui qui se prépare à frapper n'y pense pas. */
  seCouvre({ pouvoirs, reglages }: Jeu, cible: Mannequin): boolean {
    return !pouvoirs.enScene && this.colere > 0 && cible.etat === 'garde' && !cible.fuit && this.tirage() * 100 < reglages.adversaires.parade
  }

  /** L'adversaire debout le plus proche. */
  plusProche({ corps, adversaires }: Jeu, loin = Infinity): Mannequin | null {
    let choix: Mannequin | null = null
    for (const mannequin of adversaires.mannequins) {
      const distance = Math.hypot(mannequin.x - corps.x, mannequin.y - corps.y, mannequin.z - corps.z)
      if (!mannequin.debout || distance >= loin) continue
      choix = mannequin
      loin = distance
    }
    return choix
  }

  /** À appeler une fois les mannequins avancés. */
  avancer(jeu: Jeu, dt: number): void {
    if (jeu.pouvoirs.enScene || jeu.vie.aTerre !== null) {
      this.attendre(REPIT)
      return
    }
    this.colere -= dt
    this.attente -= dt
    if (this.attaquants.length === 0) {
      if (this.colere > 0) this.lancer(jeu)
      return
    }
    for (const lui of this.attaquants) if (lui.tape) this.porter(jeu, lui)
    this.attaquants = this.attaquants.filter((lui) => lui.avantLeCoup < Infinity)
  }

  private lancer(jeu: Jeu): void {
    if (jeu.reglages.adversaires.attaque === 0 || !jeu.corps.auSol) return
    const las = jeu.adversaires.mannequins.find(({ etat, pares, arret }) => etat === 'couvert' && pares >= RIPOSTE && arret <= 0)
    if (las) return this.designer(jeu, las)
    if (this.attente > 0) return
    const prets = jeu.adversaires.mannequins.filter((mannequin) => mannequin.etat === 'garde' && mannequin.humeur === 'combat' && mannequin.depuisReleve > REMIS && this.aPortee(jeu, mannequin, LOIN, A_SA_HAUTEUR) && libre(jeu, mannequin))
    if (prets.length === 0) return
    // Plutôt un autre que celui qu'il frappe.
    const autres = prets.filter((mannequin) => mannequin !== jeu.pouvoirs.cible)
    const choix = plutotEnVue(jeu, autres.length > 0 ? autres : prets)
    const premier = choix[Math.floor(this.tirage() * choix.length)]!
    this.designer(jeu, premier)
    if (!premier.humain) return
    this.attente *= PRESSE[Math.min(prets.length, PRESSE.length) - 1]!
    const suivants = prets.filter((lui) => lui !== premier && lui.humain)
    if (suivants.length < 2 || this.tirage() * 100 >= jeu.reglages.adversaires.duo) return
    const enVue = plutotEnVue(jeu, suivants)
    const second = enVue[Math.floor(this.tirage() * enVue.length)]!
    second.attaquer(premier.prepare + DECALE)
    this.attaquants.push(second)
    this.attente += DECALE
  }

  private designer(jeu: Jeu, attaquant: Mannequin): void {
    const { attaque, signe } = jeu.reglages.adversaires
    const { arme } = attaquant.depart
    const prepare = signe * (arme ? PREPARE[arme] : 1) * (attaquant.prochainImparable ? PLUS_LONG : 1)
    this.attaquant = attaquant
    attaquant.attaquer(prepare)
    this.attendre(attaque + prepare)
    jeu.signaler({ nom: 'menace', imparable: attaquant.imparable })
  }

  private porter(jeu: Jeu, attaquant: Mannequin): void {
    const { corps } = jeu
    const { arme } = attaquant.depart
    const [dx, dz] = [Math.sin(attaquant.cap), Math.cos(attaquant.cap)]
    const vers = Math.atan2(corps.x - attaquant.x, corps.z - attaquant.z)
    const touche = this.aPortee(jeu, attaquant, ATTEINT + PORTEE[arme ?? 'poings'], PAR_DESSOUS) && Math.abs(angleCourt(vers - attaquant.cap)) < DEVANT
    // Trompé, il est resté figé un instant : son coup part après la fin de l'esquive, mais il ne porte plus.
    if (!touche || jeu.intouchable || attaquant.trompe) return jeu.signaler({ nom: 'attaque', touche: false, dx, dz })
    this.attendre(Math.max(this.attente, arme ? SOUFFLE : REPIT))
    const { imparable } = attaquant
    if (!imparable && jeu.pouvoirs.pare(jeu, dx, dz)) return
    jeu.signaler({ nom: 'attaque', touche: true, dx, dz })
    jeu.vie.perdre(((arme ? DEGATS[arme] : DEGATS_D_ENCRE) * (imparable ? PLUS_FORT : 1) * jeu.reglages.adversaires.degats) / 100)
    jeu.pouvoirs.encaisser(jeu, dx, dz, (arme ? REPOUSSE[arme] : 1) * (imparable ? PLUS_FORT : 1))
    if (jeu.vie.aTerre === null) return
    jeu.signaler({ nom: 'à terre' })
    this.renoncer()
  }

  private attendre(duree: number): void {
    this.attente = duree * (1 + VARIE * (2 * this.tirage() - 1))
  }

  private aPortee({ corps }: Jeu, { x, y, z }: Mannequin, loin: number, haut: number): boolean {
    return Math.hypot(x - corps.x, z - corps.z) < loin && Math.abs(y - corps.y) < haut
  }
}
