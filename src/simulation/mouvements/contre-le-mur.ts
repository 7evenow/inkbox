import type { Jeu } from '../jeu'
import type { Mur } from '../terrain'
import { memeFace, murAPortee, pousseVers, rebordVoulu, vaVers } from './au-mur'
import type { Mouvement } from './contrat'
import { seRecevoir } from './en-lair'

const PORTEE = 0.12
/** Arrivé d'un autre mur, il reste ce temps contre celui-ci, même si on pousse encore vers le premier. */
const SURSIS = 0.35

/** En l'air contre un mur : il freine sa descente, prêt à sauter vers l'autre côté. */
export const contreLeMur: Mouvement = {
  nom: 'contre le mur',
  tient: true,
  rend: true,
  mur: true,

  peutCommencer: (jeu) => murProche(jeu) !== null,

  commencer(jeu) {
    const { appui, corps } = jeu
    const mur = murProche(jeu)
    if (mur) {
      appui.nx = mur.x
      appui.nz = mur.z
    }
    if (jeu.precedent !== 'grimpe') appui.allure = corps.vitesse
    jeu.signaler({ nom: 'prise', genre: 'mur' })
  },

  avancer(jeu, dt) {
    const { corps, appui, terrain, reglages } = jeu
    const { nx, nz } = appui
    if (jeu.sautDemande > 0) return 'appui mural'
    const sursis = jeu.rebondit && jeu.depuisDebut < SURSIS
    if (jeu.lache || (pousseVers(jeu, nx, nz) < -0.3 && !sursis)) return 'chute'
    corps.vx = -nx
    corps.vz = -nz
    const choc = corps.voler(terrain, reglages.saut.chute, reglages.parkour.descente, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    jeu.tournerVers(-nx, -nz, dt)
    if (rebordVoulu(jeu)) return 'hisser'
    return murAPortee(jeu, PORTEE * 2) ? null : 'chute'
  },
}

/** Le mur vers lequel il pousse, ou celui qu'il vient de rejoindre en rebondissant. */
function murProche(jeu: Jeu): Mur | null {
  const { corps, ordres, rebondit } = jeu
  if (corps.auSol || jeu.lache) return null
  const mur = murAPortee(jeu, PORTEE, (nx, nz) => vaVers(jeu, nx, nz) > -0.5)
  if (!mur) return null
  // Sauf s'il vient d'y prendre appui.
  if (rebondit && !memeFace(jeu, jeu.murCouru, mur)) return mur
  return corps.vy < 2 && ordres.force > 0 && pousseVers(jeu, mur.x, mur.z) > 0.5 ? mur : null
}
