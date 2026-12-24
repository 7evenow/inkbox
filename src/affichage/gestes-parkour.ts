import { angleCourt, borner, lisser, melanger, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Evenement } from '../simulation/jeu'
import { MAINS_LEVEES } from '../simulation/corps'
import { CENTRE, PULSATION } from '../simulation/mouvements/barre'
import { type Animations, cote } from './animations'
import type { Cote, Mains } from './mains'
import { CHERCHE, type Vue } from './vue'

/** Les animations du parkour. Celles qui ont un côté existent aussi en miroir. */
const SEULES = ['Barre', 'Verticale', 'Gouttiere', 'Contre', 'Suspendu', 'Hisser', 'Plongeon', 'Envol', 'Lache', 'Propulsion']
const DES_DEUX_COTES = ['Mur', 'Poteau', 'Franchir', 'Monter', 'Rebond', 'Balancier', 'Pendu', 'Tendre', "Tendre en l'air", 'Catapulte']
export const DU_PARKOUR = [...SEULES, ...DES_DEUX_COTES.flatMap((nom) => [nom, cote(nom, true)])]

/** Plus bas que ça, il enjambe l'obstacle sans y poser la main. */
const SANS_LA_MAIN = 0.75
/** Dans l'animation du saut couru : il quitte le sol, il est au-dessus de l'obstacle, il retombe. */
const ENJAMBEE = { envol: 0.2, sommet: 0.45, descente: 0.68 }
/** Écart de ses mains sur une barre ou un rebord, de part et d'autre de son corps. */
const LARGEUR = 0.2
/** Ce qu'il parcourt en un tour de ses jambes ou de ses bras, contre un mur ou sur une gouttière. */
const [FOULEE_VERTICALE, FOULEE_DU_TUYAU] = [1.35, 1.1]
const [CADENCE_MIN, CADENCE_MAX] = [1.3, 3.4]
/** Il se rapproche du mur qu'il longe, pour que ses pieds le touchent. */
const VERS_LE_MUR = 0.1
/** Pendu à sa mèche : ce que pèse son angle face à sa vitesse, et à quel point il penche du côté où elle est collée. */
const FOUET = 3
const VERS_L_ACCROCHE = 0.5
/** En dessous de cette ampleur, il ne se balance plus vraiment : il attend. */
const [PENDU, EN_BALANCE] = [0.15, 0.4]
/** Vitesse à laquelle son corps s'aligne sur la corde, et ses jambes sur le balancier. */
const [SUIT_LA_CORDE, FOUETTE] = [11, 13]
/** Vitesse à laquelle il s'aligne sur la barre qu'il attrape, puis se redresse après l'avoir lâchée. */
const [ALIGNE, REDRESSE, REDRESSE_AU_SOL] = [14, 6, 16]
/** Emporté par son fouet, il se jette en avant dans le sens de son vol, puis se redresse avant d'arriver. */
const [SUIT_LE_FOUET, SE_JETTE] = [20, 0.62]
/** Dans « Tendre » : le coup de bras est donné à ce moment-là. Le reste le montre qui tend toujours plus. */
const COUP_DE_BRAS = 0.4
/** Propulsé, il est déjà en train de pousser. Puis il s'ouvre, et se rassemble en ce temps-là, en secondes. */
const PROPULSE = { debut: 0.1, duree: 0.85 }

type Points = readonly (readonly [number, number])[]

/** Suit une ligne brisée : entre deux points, le résultat avance régulièrement. Les abscisses vont en croissant. */
function suivre(points: Points, x: number): number {
  let [x0, y0] = points[0]!
  if (x <= x0) return y0
  for (const [x1, y1] of points) {
    if (x < x1) return melanger(y0, y1, (x - x0) / (x1 - x0))
    x0 = x1
    y0 = y1
  }
  return y0
}

/** Où en est « Hisser », selon ce qu'il lui reste à monter. */
const EN_SE_HISSANT: Points = [[-2.25, 0], [-1.82, 0.2], [-1.15, 0.42], [-0.72, 0.62], [-0.35, 0.82], [0, 1]]
/** Où en sont « Envol » et « Lache », selon sa vitesse de montée. */
const EN_VOL: Points = [[-7, 1], [0, 0.55], [2.5, 0.3], [7, 0]]
const APRES_LA_BARRE: Points = [[-8, 1], [-3, 0.65], [1.5, 0.35], [6, 0]]

/** Les poses du parkour. Le jeu place le corps ; ici on choisit l'instant montré, et où vont les mains. */
export class GestesDeParkour {
  /** Inclinaison du corps autour de son centre, vers l'avant : il suit son balancier, ou la pente de son dash. */
  bascule = 0
  /** De combien il penche à sa gauche, pendu à sa mèche. */
  roulis = 0
  /** Il bascule autour de ce point : la hauteur de son centre, ou de ses mains. */
  pivot = CENTRE
  /** De combien il se rapproche d'un mur, à sa gauche. */
  versLaGauche = 0
  /** Un pied vient de se poser sur un mur. */
  piedPose = false
  /** De 0 à 1 : la force qu'il met à tendre son fouet. */
  effort = 0
  /** Le pied sur lequel il retombe. */
  retombe: Cote = 'D'
  private miroir = false
  /** Ce qui l'a lancé en l'air, et depuis combien de temps. */
  private lance: 'Rebond' | 'Plongeon' | 'Lache' | 'Propulsion' | null = null
  private depuisLance = 0
  private depuisParkour = Infinity
  private ecartDeBascule = 0
  /** Où en est son balancier, en tours. */
  private balancier = 0

  constructor(
    private readonly animations: Animations,
    private readonly mains: Mains,
  ) {}

  /** `phase` : où en sont ses pas. Il pousse sur le pied qui touche le sol. */
  reagir(evenement: Evenement, vue: Vue, phase: number): void {
    switch (evenement.nom) {
      case 'obstacle':
        // Deux obstacles de suite : il change de main.
        this.miroir = this.depuisParkour < 0.12 ? !this.miroir : phase >= 0.5
        this.lancer(evenement.genre === 'plongeon' ? 'Plongeon' : null)
        break
      case 'rebond':
        this.miroir = !this.miroir
        this.lancer('Rebond')
        break
      case 'lancer':
        this.lancer('Lache')
        break
      case 'mèche':
        if (evenement.genre !== 'ratée') this.lancer(evenement.genre === 'lâchée' ? 'Lache' : null)
        break
      case 'propulsion':
        this.lancer('Propulsion')
        break
      case 'fouet':
        if (evenement.genre === 'accrochée') this.lancer(null)
        break
      case 'prise':
        if (evenement.genre === 'barre') this.ecartDeBascule = angleCourt(this.bascule + vue.appui.angle)
        this.lancer(null)
        break
      case 'saut':
      case 'second saut':
      case 'reception':
      case 'retour':
        this.lancer(null)
    }
  }

  /** Vrai si la pose est à lui. Faux si le reste du corps doit s'en charger. */
  montrer(vue: Vue, reglages: Reglages, dt: number): boolean {
    this.versLaGauche = 0
    this.piedPose = false
    this.ecartDeBascule *= Math.exp(-ALIGNE * dt)
    if (vue.mouvement === 'barre') this.bascule = this.ecartDeBascule - vue.angle
    else if (vue.mouvement === 'dash') this.bascule = -vue.trait.pente
    else if (vue.mouvement === 'fouet' && vue.fouet.etape === 'file') this.filerVersLeBord(vue, dt)
    else if (vue.mouvement !== 'mèche') this.bascule *= Math.exp(-(vue.auSol ? REDRESSE_AU_SOL : REDRESSE) * dt)
    this.suivreLaCorde(vue, dt)
    this.effort = vue.mouvement === 'fouet' && vue.fouet.etape === 'tendu' ? vue.fouet.charge : 0
    const aLui = this.choisir(vue, reglages, dt)
    this.depuisParkour = aLui ? 0 : this.depuisParkour + dt
    return aLui
  }

  /** Lancé par un mur, une barre ou un obstacle, il a sa propre pose en l'air. `part` : ce que le reste du corps lui laisse. */
  voler(vue: Vue, dt: number, part: number): void {
    this.chercherLaBarre(vue)
    if (!this.lance) return
    this.depuisLance += dt
    if (this.lance === 'Propulsion') {
      this.animations.piste('Propulsion').place = Math.min(1, PROPULSE.debut + this.depuisLance / PROPULSE.duree)
      return this.animations.remplacer('Propulsion', part)
    }
    const [pose, places] = this.lance === 'Lache' ? (['Lache', APRES_LA_BARRE] as const) : (['Envol', EN_VOL] as const)
    this.animations.piste(pose).place = suivre(places, vue.vy)
    this.animations.remplacer(pose, part)
    if (this.lance === 'Lache') return
    // Le geste qui l'a lancé finit de se dérouler, puis laisse la place.
    const nom = this.lance === 'Rebond' ? cote('Rebond', this.miroir) : 'Plongeon'
    const piste = this.animations.piste(nom)
    piste.place = this.lance === 'Rebond' ? Math.min(1, this.depuisLance / piste.duree) : Math.min(1, piste.place + 1.7 * dt)
    this.animations.remplacer(nom, part * palier(0.55, 0.3, this.depuisLance))
  }

  private lancer(par: typeof this.lance): void {
    this.lance = par
    this.depuisLance = 0
  }

  private choisir(vue: Vue, reglages: Reglages, dt: number): boolean {
    switch (vue.mouvement) {
      case 'franchir':
        this.franchir(vue)
        return true
      case 'saut de chat':
        this.plonger(vue)
        return true
      case 'monter':
        this.monter(vue)
        return true
      case 'hisser':
        this.hisser(vue)
        return true
      case 'suspendu':
        this.seul('Suspendu').boucler(dt)
        this.tenirLeRebord(vue, 1)
        return true
      case 'barre':
        this.seBalancer(vue)
        return true
      case 'mèche':
        this.fouetter(vue, dt)
        return true
      case 'fouet':
        this.tirer(vue)
        return true
      case 'poteau':
        this.tourner(vue, dt)
        return true
      case 'gouttière':
        this.grimperAuTuyau(vue, dt)
        return true
      case 'course murale':
        this.longerLeMur(vue, reglages, dt)
        return true
      case 'grimpe':
        this.courirVersLeHaut(vue, dt)
        return true
      case 'contre le mur':
        this.seul('Contre').boucler(dt)
        this.toucherLeMur(vue)
        return true
      default:
        return false
    }
  }

  /** Une seule animation à l'écran. */
  private seul(nom: string) {
    const piste = this.animations.piste(nom)
    piste.but = 1
    return piste
  }

  /** D'une main par-dessus l'obstacle, les jambes de l'autre côté. */
  private franchir(vue: Vue): void {
    const { face, fond, dessus, y, longueur } = vue.trajet
    this.retombe = this.miroir ? 'D' : 'G'
    // Au-delà, il retombe : il tend la jambe vers le sol.
    const retombe = vue.fait >= longueur ? palier(0.2, 0.02, vue.avantLeSol) : 0
    const main = face + Math.min(0.8, (fond - face) / 2)
    if (dessus - y < SANS_LA_MAIN) {
      const { envol, sommet, descente } = ENJAMBEE
      this.retombe = this.miroir ? 'G' : 'D'
      const place = suivre([[0, envol], [main, sommet], [Math.max(longueur, main + 0.3), descente]], vue.fait)
      this.seul(cote('Saut en course', this.miroir)).place = melanger(place, 0.77, retombe)
      return
    }
    const place = suivre([[0, 0], [Math.max(0.1, main - 0.6), 0.3], [main + 0.05, 0.5], [main + 0.6, 0.72], [longueur + 1.4, 0.84]], vue.fait)
    this.seul(cote('Franchir', this.miroir)).place = melanger(place, 1, retombe)
    const pose = palier(main - 1.1, main - 0.7, vue.fait) * palier(main + 0.6, main + 0.4, vue.fait)
    this.poserSurLObstacle(vue, this.miroir ? 'G' : 'D', main, 0.25, pose)
  }

  /** Les deux mains au bout de l'obstacle, et les genoux qui passent entre les bras. */
  private plonger(vue: Vue): void {
    const { face, fond } = vue.trajet
    const main = fond - Math.min(0.35, (fond - face) / 2)
    const piste = this.seul('Plongeon')
    piste.place = suivre([[0, 0], [main * 0.45, 0.22], [Math.max(0.2, main - 0.42), 0.42], [main + 0.15, 0.6], [main + 0.6, 0.8]], vue.fait)
    const pose = palier(main - 1.1, main - 0.7, vue.fait) * palier(main + 0.5, main + 0.3, vue.fait)
    this.poserSurLObstacle(vue, 'G', main, 0.17, pose)
    this.poserSurLObstacle(vue, 'D', main, 0.17, pose)
  }

  /** Une main et un genou d'abord, puis le pied, et il court déjà. */
  private monter(vue: Vue): void {
    const { face, longueur, dessus, y } = vue.trajet
    this.retombe = this.miroir ? 'G' : 'D'
    this.seul(cote('Monter', this.miroir)).place = suivre([[0, 0], [face * 0.5, 0.45], [Math.max(0.2, face + 0.05), 0.74], [longueur, 1]], vue.fait)
    if (dessus - y < SANS_LA_MAIN) return
    const pose = palier(face - 1, face - 0.6, vue.fait) * palier(face + 0.2, face, vue.fait)
    this.poserSurLObstacle(vue, this.miroir ? 'D' : 'G', face + 0.12, 0.27, pose)
  }

  /** `avance` : distance sur le chemin. `ecart` : de combien la main s'éloigne de son axe. */
  private poserSurLObstacle({ trajet }: Vue, main: Cote, avance: number, ecart: number, force: number): void {
    const { x, z, dx, dz, dessus } = trajet
    const versLaGauche = main === 'G' ? ecart : -ecart
    this.mains.tenir(main, x + dx * avance + dz * versLaGauche, dessus + 0.02, z + dz * avance - dx * versLaGauche, force)
  }

  private hisser(vue: Vue): void {
    const reste = vue.appui.y - vue.y
    this.retombe = 'D'
    this.seul('Hisser').place = suivre(EN_SE_HISSANT, -reste)
    this.tenirLeRebord(vue, palier(0.3, 0.55, reste))
  }

  private tenirLeRebord({ appui }: Vue, force: number): void {
    const { x, y, z, nx, nz } = appui
    for (const [main, sens] of [['G', LARGEUR], ['D', -LARGEUR]] as const) {
      this.mains.tenir(main, x - nz * sens - nx * 0.05, y + 0.02, z + nx * sens - nz * 0.05, force)
    }
  }

  /** Il pend à la barre : ses jambes fouettent au rythme du balancier. */
  private seBalancer(vue: Vue): void {
    const { x, y, z, nx, nz, rotation } = vue.appui
    const tour = Math.atan2(2 * Math.sin(vue.angle / 2), rotation / PULSATION) / (2 * Math.PI)
    this.seul('Barre').place = (tour + 1) % 1
    this.mains.tenir('G', x - nz * LARGEUR, y, z + nx * LARGEUR)
    this.mains.tenir('D', x + nz * LARGEUR, y, z - nx * LARGEUR)
  }

  /** Tout son corps pend dans l'axe de la corde, ses mains au bout. */
  private suivreLaCorde({ mouvement, corde, cap, x, y, z }: Vue, dt: number): void {
    const pendu = mouvement === 'mèche'
    this.pivot = lisser(this.pivot, pendu ? MAINS_LEVEES : CENTRE, SUIT_LA_CORDE, dt)
    if (!pendu) {
      this.roulis *= Math.exp(-REDRESSE * dt)
      return
    }
    const versLaGauche = (corde.x - x) * Math.cos(cap) - (corde.z - z) * Math.sin(cap)
    const penche = Math.atan2(versLaGauche, Math.max(1, corde.y - y - MAINS_LEVEES)) * VERS_L_ACCROCHE
    this.bascule = lisser(this.bascule, -corde.angle * Math.cos(corde.cap - cap), SUIT_LA_CORDE, dt)
    this.roulis = lisser(this.roulis, borner(penche, -0.6, 0.6), SUIT_LA_CORDE, dt)
  }

  /** Un coup de bras, puis il tend de tout son poids. Quand l'élastique lâche, il est arraché, la poitrine d'abord. */
  private tirer({ auSol, fouet: { etape, cote: sens, coup, charge, fait } }: Vue): void {
    const nom = etape === 'file' ? 'Catapulte' : auSol ? 'Tendre' : "Tendre en l'air"
    this.retombe = sens > 0 ? 'D' : 'G'
    this.seul(cote(nom, sens < 0)).place = nom === 'Catapulte' ? fait : nom === 'Tendre' ? melanger(coup * COUP_DE_BRAS, 1, charge) : coup
  }

  private filerVersLeBord({ fouet: { fait }, vitesse, vy }: Vue, dt: number): void {
    this.bascule = lisser(this.bascule, Math.atan2(vitesse, vy) * SE_JETTE * (1 - palier(0.25, 0.85, fait)), SUIT_LE_FOUET, dt)
  }

  /** Ramassé derrière, grand ouvert en bas, les jambes jetées devant : son corps suit le balancier. */
  private fouetter({ corde, cap, depuisDebut }: Vue, dt: number): void {
    // Quand il revient en arrière, il se retourne : son avant n'est plus celui de la corde.
    const sens = Math.cos(corde.cap - cap) < 0 ? -1 : 1
    const [angle, allure] = [FOUET * corde.angle * sens, (corde.allure * sens) / Math.sqrt(22 * corde.longueur)]
    const tour = Math.atan2(angle, allure) / (2 * Math.PI)
    this.balancier = depuisDebut < dt * 1.5 ? tour : this.balancier + (angleCourt((tour - this.balancier) * 2 * Math.PI) / (2 * Math.PI)) * (1 - Math.exp(-FOUETTE * dt))
    const aDroite = corde.cote < 0
    this.seul(cote('Balancier', aDroite)).place = ((this.balancier % 1) + 1) % 1
    this.animations.piste(cote('Pendu', aDroite)).boucler(dt)
    this.animations.remplacer(cote('Pendu', aDroite), palier(EN_BALANCE, PENDU, Math.hypot(angle / FOUET, allure)))
  }

  /** En l'air, il tend déjà les mains vers la barre. */
  private chercherLaBarre({ barreVisee, x, y, z }: Vue): void {
    if (!barreVisee) return
    const { axeX, axeZ } = barreVisee
    const leLong = (x - barreVisee.x) * axeX + (z - barreVisee.z) * axeZ
    const [px, pz] = [barreVisee.x + axeX * leLong, barreVisee.z + axeZ * leLong]
    const force = palier(CHERCHE, 0.75, Math.hypot(px - x, barreVisee.y - y - 1.3, pz - z))
    // La main gauche va du côté gauche de la barre, vue par lui.
    const sens = axeX * (pz - z) - axeZ * (px - x) > 0 ? LARGEUR : -LARGEUR
    this.mains.tenir('G', px + axeX * sens, barreVisee.y, pz + axeZ * sens, force)
    this.mains.tenir('D', px - axeX * sens, barreVisee.y, pz - axeZ * sens, force)
  }

  private tourner(vue: Vue, dt: number): void {
    const { x, z, rayon, rotation, haut } = vue.appui
    const aDroite = rotation < 0
    this.seul(cote('Poteau', aDroite)).boucler(dt)
    const [px, pz] = [x + Math.sin(vue.angle) * rayon, z + Math.cos(vue.angle) * rayon]
    this.mains.tenir(aDroite ? 'D' : 'G', px, Math.min(haut, vue.y + 1.62), pz)
    this.mains.tenir(aDroite ? 'G' : 'D', px, Math.min(haut, vue.y + 1.2), pz)
  }

  private grimperAuTuyau(vue: Vue, dt: number): void {
    const piste = this.seul('Gouttiere')
    const cadence = borner(vue.vy / FOULEE_DU_TUYAU, -CADENCE_MAX, CADENCE_MAX)
    this.avancerDUnPas(piste, cadence * dt)
    this.mains.tenirUnTube('G', vue.appui.x, vue.appui.z)
    this.mains.tenirUnTube('D', vue.appui.x, vue.appui.z)
  }

  private longerLeMur(vue: Vue, reglages: Reglages, dt: number): void {
    const { nx, nz } = vue.appui
    // Sa gauche, vue de la ville : (cos, -sin) de son cap.
    const aGauche = Math.cos(vue.cap) * nx - Math.sin(vue.cap) * nz < 0
    const piste = this.seul(cote('Mur', aGauche))
    this.versLaGauche = aGauche ? VERS_LE_MUR : -VERS_LE_MUR
    this.avancerDUnPas(piste, (Math.min(reglages.perso.cadence, vue.vitesse / 4.2) * dt) / piste.duree)
    this.mains.toucherUnMur(aGauche ? 'G' : 'D', vue.x - nx * 0.3, vue.z - nz * 0.3, nx, nz)
  }

  /** Quelques pas à la verticale. À bout d'élan, il se plaque contre le mur. */
  private courirVersLeHaut(vue: Vue, dt: number): void {
    const piste = this.seul('Verticale')
    this.avancerDUnPas(piste, borner(vue.vy / FOULEE_VERTICALE, CADENCE_MIN, CADENCE_MAX) * dt)
    this.animations.remplacer('Contre', palier(3.4, 1.4, vue.vy))
    this.toucherLeMur(vue)
  }

  private toucherLeMur({ x, z, appui: { nx, nz } }: Vue): void {
    for (const main of ['G', 'D'] as const) this.mains.toucherUnMur(main, x - nx * 0.3, z - nz * 0.3, nx, nz)
  }

  /** Deux pas par tour d'animation. */
  private avancerDUnPas(piste: { place: number }, tour: number): void {
    const avant = piste.place
    piste.place = (((avant + tour) % 1) + 1) % 1
    this.piedPose = Math.floor(avant * 2) !== Math.floor(piste.place * 2)
  }
}
