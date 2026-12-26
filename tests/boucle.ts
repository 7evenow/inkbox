import type { RobotDe } from './robots'

/** Ce qu'un tour de la boucle a donné. */
export interface Bilan {
  /** Durée de chaque tour, en secondes. */
  tours: number[]
  /** Le plus long moment passé presque arrêté, en secondes, et où. */
  arret: number
  ou: string
  /** Tous les mouvements utilisés. */
  vus: Set<string>
}

/** En dessous de cette vitesse, montée et descente comprises, il est à l'arrêt. */
const ARRET = 2.5
/** L'axe du retour. */
const RETOUR = 15

/**
 * Un joueur sage fait le tour de la boucle : il court vers la suite,
 * et n'appuie sur Espace que là où c'est peint au sol, ou en tenant une prise.
 */
export function faireLaBoucle(robot: RobotDe, nombre: number): Bilan {
  const { corps, jeu } = robot
  const bilan: Bilan = { tours: [], arret: 0, ou: '', vus: new Set() }
  let lent = 0

  const sauter = () => {
    jeu.presser('saut')
    jeu.ordres.sautGarde = true
  }
  const vers = (x: number, z: number) => jeu.diriger(x - corps.x, z - corps.z)
  const ici = () => `${jeu.mouvement} en x ${corps.x.toFixed(1)}, y ${corps.y.toFixed(1)}, z ${corps.z.toFixed(1)}`

  /** Donne les mêmes ordres jusqu'à ce que ce soit fait. */
  const jusqua = (fini: () => boolean, ordres: () => void) => {
    const debut = jeu.temps
    while (!fini()) {
      ordres()
      // Il lâche Espace en retombant : il saute, il ne plane pas.
      if (corps.vy < -2.3) jeu.ordres.sautGarde = false
      robot.pas()
      bilan.vus.add(jeu.mouvement)
      lent = Math.hypot(corps.vitesse, corps.vy) < ARRET && jeu.temps > 1 ? lent + 1 / 120 : 0
      if (lent > bilan.arret) Object.assign(bilan, { arret: lent, ou: ici() })
      if (jeu.temps - debut > 12) throw new Error(`Il n'avance plus : ${ici()}`)
    }
  }

  for (let tour = 0; tour < nombre; tour++) {
    const depart = jeu.temps
    // L'aller : tout droit. Espace au bord du premier toit, à chaque barre, puis au bord du second.
    jusqua(() => corps.z > 30.4, () => vers(0, corps.z + 8))
    sauter()
    jusqua(() => corps.z > 50.6, () => {
      vers(0, corps.z + 8)
      if (jeu.mouvement === 'barre' && jeu.sautDemande <= 0) sauter()
    })
    sauter()
    jusqua(() => jeu.mouvement === 'poteau', () => vers(0.2, 60))
    // Le virage, puis le long de la fresque.
    jusqua(() => jeu.mouvement !== 'poteau', () => {
      jeu.diriger(1, 0.05)
      if (jeu.sautDemande <= 0 && jeu.depuisDebut > 0.12) sauter()
    })
    jusqua(() => corps.x > 14, () => jeu.diriger(1, 0.05))
    // Le retour : la gouttière, le toit, puis d'un mur à l'autre dans le couloir.
    jusqua(() => corps.z < 49, () => vers(RETOUR, 47))
    jusqua(() => corps.z < 28.3, () => vers(RETOUR, corps.z - 6))
    sauter()
    let cote = 1
    jusqua(() => corps.z < 11, () => {
      if (jeu.mouvement === 'course murale' && jeu.depuisDebut > 0.35 && jeu.sautDemande <= 0) {
        sauter()
        cote = corps.x > RETOUR ? -1 : 1
      }
      jeu.diriger(0.35 * cote, -1)
    })
    jusqua(() => corps.z < -13.5, () => vers(RETOUR, corps.z - 6))
    jusqua(() => corps.x < 4, () => vers(3, -20))
    jusqua(() => corps.z > -14, () => vers(0, corps.z + 5))
    bilan.tours.push(jeu.temps - depart)
  }
  return bilan
}
