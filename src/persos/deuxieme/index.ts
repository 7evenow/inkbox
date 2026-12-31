import CORRECTIONS from './corrections.json'
import { CorpsCommun } from '../../affichage/corps-commun'
import type { FicheDePerso } from '../contrat'
import { EffetsDeSceneDuDeuxieme } from './affichage/cinema'
import { PresenceDuDeuxieme } from './affichage/presence'
import { Souplesse } from './affichage/souplesse'
import { HudDuDeuxieme } from './interface/hud'
import { FICHES_DU_DEUXIEME } from './reglages'
import { Deuxieme } from './simulation/deuxieme'
import type { Jeu } from './simulation/jeu'
import { TEINTES } from './teintes'
import { TOUCHES } from './touches'

/** Le deuxième perso : les explosions. Celles qui la déplacent, la propulsion, la charge, le vol et le super saut, et son corps à corps, aux poings et aux pieds. */
export const deuxieme: FicheDePerso<Jeu, PresenceDuDeuxieme, typeof FICHES_DU_DEUXIEME> = {
  nom: 'Le nouveau',
  resume: 'Les explosions : propulsion, vol, poings et pieds.',
  apparence: { corrections: CORRECTIONS, modele: () => import('./deuxieme.glb?inline'), gestes: [() => import('./gestes.glb?inline'), () => import('./boss.glb?inline'), () => import('./encaisses.glb?inline')], teintes: TEINTES, trait: 'sur sombre', corpsCommun: true, matieres: () => import('./matieres.webp?inline'), relief: () => import('./relief.webp?inline'),
    // La refonte, en cours d'essai : arrêt, marche et course refaits sur son squelette. Retirer ce champ remet les anciens gestes.
    natifs: { fichier: () => import('./natifs.glb?inline'), enPlus: () => import('./sauts.glb?inline'), noms: ['Repos', 'Son attente', 'Marche', 'Course', 'Sprint', 'Freinage', 'Main posture'],
      // Au clavier elle court à 8,8 m/s : c'est là qu'on doit voir sa course, et pas la moitié du sprint.
      seules: { Course: 8.8 },
      appuis: { de: 'Repos', gestes: ['Son poing dans la paume', 'Ses petards', 'Son baillement'] } } },
  figurant(moule) {
    const corps = new CorpsCommun(moule)
    const souplesse = new Souplesse(corps)
    return { corps, apres: (dt) => souplesse.avancer(dt), oublier: () => souplesse.oublier(), effets: (outils) => new EffetsDeSceneDuDeuxieme(outils, corps) }
  },
  reglages: FICHES_DU_DEUXIEME,
  touches: TOUCHES,
  pouvoirs: (reglages) => new Deuxieme(reglages),
  presence: (outils) => new PresenceDuDeuxieme(outils),
  hud: (presence, racine) => new HudDuDeuxieme(presence, racine),
}
