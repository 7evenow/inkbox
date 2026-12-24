import { angleCourt, borner } from '../../commun/maths'
import { RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import type { PriseDroite } from '../prises'
import { DECOLLE } from './au-mur'
import type { Mouvement } from './contrat'
import { seRecevoir } from './en-lair'
import { lancer } from './lancer'

/** Il l'attrape à cette distance, et tourne à celle-là, sans compter l'épaisseur du poteau. */
const PORTEE = 0.95
const ECART = 0.5
/** Ses mains sont à cette hauteur au-dessus de ses pieds. */
const MAINS = 1.35
/** Moins vite, il tombe à côté. */
const ALLURE_MIN = 2.5
/** Il tourne au moins à cette vitesse, en radians par seconde, sans dépasser la seconde. */
const [ROTATION_MIN, ROTATION_MAX] = [7, 12.5]
/** Il descend doucement en tournant, en m/s. Arrivé un peu au-dessus du bout, il s'y laisse glisser. */
const DESCENTE = 1.6
const AU_DESSUS = 0.5
const GLISSE = 5
const OUBLI = 0.7

/** En l'air, un poteau à portée de main : il tourne autour. Espace le lance là où il pousse. */
export const poteau: Mouvement = {
  nom: 'poteau',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => poteauAPortee(jeu) !== null,

  commencer(jeu) {
    const { corps, appui, ordres } = jeu
    const prise = poteauAPortee(jeu)!
    jeu.priseLachee = prise
    Object.assign(appui, { x: prise.x, z: prise.z, rayon: prise.rayon, bas: prise.bas, haut: prise.haut, allure: corps.vitesse })
    appui.y = corps.y + MAINS
    appui.angle = Math.atan2(corps.x - prise.x, corps.z - prise.z)
    const [tx, tz] = [Math.cos(appui.angle), -Math.sin(appui.angle)]
    // Droit sur le poteau, il tourne du côté où il pousse.
    const vitesse = corps.vx * tx + corps.vz * tz
    const sens = Math.sign(Math.abs(vitesse) > 0.5 ? vitesse : ordres.x * tx + ordres.z * tz) || 1
    appui.rotation = sens * borner(corps.vitesse / (prise.rayon + ECART), ROTATION_MIN, ROTATION_MAX)
    jeu.signaler({ nom: 'prise', genre: 'poteau' })
  },

  avancer(jeu, dt) {
    const { corps, appui, ordres, terrain, reglages } = jeu
    const sens = Math.sign(appui.rotation)
    if (jeu.lache) return lacher(jeu, 'chute')
    if (jeu.sautDemande > 0) {
      // Il part là où il pousse, dès que le poteau n'est plus en travers de sa route.
      const route = appui.angle + (sens * Math.PI) / 2
      const direction = ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : route
      const ecart = Math.cos(direction - appui.angle)
      if (ecart > 0.5 || (ecart > -0.6 && Math.cos(direction - route) > 0.6)) {
        const vitesse = Math.min(reglages.course.record, Math.max(reglages.parkour.lancer, appui.allure * 1.05 + 0.6))
        lancer(jeu, Math.sin(direction), Math.cos(direction), vitesse, 8.2)
        return lacher(jeu, 'envol')
      }
      jeu.garderLeSaut()
    }

    const rayon = appui.rayon + ECART
    const [avantX, avantZ] = [Math.sin(appui.angle) * rayon, Math.cos(appui.angle) * rayon]
    appui.angle = angleCourt(appui.angle + appui.rotation * (reglages.parkour.poteau / 100) * dt)
    const [versX, versZ] = [Math.sin(appui.angle) * rayon, Math.cos(appui.angle) * rayon]
    const descente = appui.y > appui.haut ? GLISSE : DESCENTE
    const y = corps.y - descente * dt
    const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + 0.1)
    corps.tenir(appui.x + versX, y, appui.z + versZ, versX - avantX, -descente * dt, versZ - avantZ, dt)
    appui.y = y + MAINS
    jeu.tournerVers(Math.cos(appui.angle) * sens, -Math.sin(appui.angle) * sens, dt)
    if (sol && sol.hauteur >= y) {
      corps.prendrePied(sol)
      lacher(jeu, '')
      return seRecevoir(jeu, descente)
    }
    return appui.y < appui.bas ? lacher(jeu, 'chute') : null
  },
}

function lacher(jeu: Jeu, suite: string): string {
  jeu.depuisLacher = 0
  return suite
}

function poteauAPortee(jeu: Jeu): PriseDroite | null {
  const { corps, prises } = jeu
  if (corps.auSol || jeu.lache || corps.vitesse < ALLURE_MIN) return null
  const mains = corps.y + MAINS
  for (const prise of prises.poteaux) {
    if (prise === jeu.priseLachee && jeu.depuisLacher < OUBLI) continue
    if (mains < prise.bas || mains > prise.haut + AU_DESSUS) continue
    const [ex, ez] = [prise.x - corps.x, prise.z - corps.z]
    if (Math.hypot(ex, ez) > PORTEE + prise.rayon) continue
    // Il attend d'être à sa hauteur, sauf s'il va droit dessus.
    const approche = (ex * corps.vx + ez * corps.vz) / corps.vitesse
    if (approche > ECART + prise.rayon) continue
    if (jeu.hauteurDuSol() > DECOLLE) return prise
  }
  return null
}
