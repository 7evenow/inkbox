import { borner, palier } from '../../commun/maths'
import { MARCHE_EN_LAIR, RAYON, RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import { rebordVoulu } from './au-mur'
import type { Mouvement } from './contrat'

/** Distance entre le mur et lui pendant qu'il se hisse, puis de combien il a passé le bord à la fin. */
const DEVANT = RAYON + 0.02
const DESSUS = 0.34
/** En dessous de cette hauteur restante, son corps bascule par-dessus le bord. */
const BASCULE = 0.75
const AVANCE_MIN = 5
/** Il repart à une allure proche de celle qu'il avait en arrivant. */
const [SORTIE_MIN, SORTIE_MAX] = [5.6, 9.8]

const CONTRE_LE_MUR = ['suspendu', 'grimpe', 'gouttière', 'contre le mur']

/** Sa vitesse de montée, selon ce qu'il lui reste à monter : il bondit, il tire sur ses bras, il pose le pied. */
const vitesseDeMontee = (reste: number): number => (reste > 1.8 ? 7.5 : reste > 0.4 ? 4.8 : 3.6)

/** Un rebord à portée de main : il l'attrape, se tire dessus et repart en courant. */
export const hisser: Mouvement = {
  nom: 'hisser',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => !(jeu.corps.auSol && jeu.sautDemande > 0) && rebordVoulu(jeu) !== null,

  commencer(jeu) {
    const { corps, appui } = jeu
    // Pendu au rebord sans rien demander, il le tient déjà.
    const rebord = rebordVoulu(jeu, jeu.precedent)
    if (rebord) Object.assign(appui, rebord)
    // Déjà contre le mur, il n'avance plus : son élan d'avant compte encore.
    appui.allure = Math.max(corps.vitesse, CONTRE_LE_MUR.includes(jeu.precedent) ? appui.allure : 0)
    corps.quitterLeSol()
    jeu.signaler({ nom: 'prise', genre: 'rebord' })
  },

  avancer(jeu, dt) {
    const { corps, appui, terrain, reglages } = jeu
    const { nx, nz } = appui
    const rythme = reglages.parkour.hisser / 100
    jeu.garderLeSaut()
    const y = Math.min(appui.y, corps.y + vitesseDeMontee(appui.y - corps.y) * rythme * dt)

    // Sa distance au mur : il s'en approche, puis passe par-dessus en basculant.
    const devant = (corps.x - appui.x) * nx + (corps.z - appui.z) * nz
    const but = DEVANT - (DEVANT + DESSUS) * palier(BASCULE, 0, appui.y - y)
    let avance = borner(devant - but, -AVANCE_MIN * dt, Math.max(AVANCE_MIN, appui.allure) * dt)
    // Ce qui dépasse sous le rebord l'arrête : il monte d'abord.
    const [x, z] = [corps.x - nx * avance, corps.z - nz * avance]
    if (avance > 0 && appui.y - y > BASCULE && terrain.mur(x, z, RAYON * 0.9, y + MARCHE_EN_LAIR, y + corps.hauteur)) avance = 0
    corps.porter(corps.x - nx * avance, y, corps.z - nz * avance, dt)
    jeu.tournerVers(-nx, -nz, dt)
    if (y < appui.y || Math.abs(devant - avance - but) > 0.01) return null

    const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, y + 0.25)
    if (!sol || sol.hauteur < y - 0.25) return 'chute'
    corps.prendrePied(sol)
    repartir(jeu)
    return 'course'
  },
}

/** Il repart vers là où il pousse, sauf si c'est vers le vide d'où il vient. */
function repartir({ corps, appui, ordres }: Jeu): void {
  const { nx, nz, allure } = appui
  const devant = ordres.force > 0 && ordres.x * nx + ordres.z * nz < -0.2
  const direction = devant ? Math.atan2(ordres.x, ordres.z) : Math.atan2(-nx, -nz)
  corps.filer(direction, borner(allure * 0.95, SORTIE_MIN, SORTIE_MAX))
}
