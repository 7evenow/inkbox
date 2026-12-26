import { palier } from '../../../commun/maths'
import type { Reglages } from '../../../reglages'
import type { Boucle } from '../../../son/atelier'
import { Bruits } from '../../../son/bruits'
import type { VueDuPremier } from '../affichage/vue'
import { TOUS_AU_FOUET } from '../simulation/combat/coups-au-fouet'
import { TOUS_ELANCES } from '../simulation/combat/coups-elances'
import { TOUS_DE_LA_FLAQUE } from '../simulation/combat/coups-flaque'
import { TOUS_A_LA_LAME, TOUS_AUX_TENTACULES } from '../simulation/combat/coups-formes'
import { SCENES } from '../simulation/combat/finisher'
import type { Forme } from '../simulation/combat/formes'
import { RIPOSTES, TOUTES_LES_RIPOSTES } from '../simulation/combat/ripostes'
import type { Evenement } from '../simulation/evenements'

/** Les gestes d'un finisher, avec cette arme. */
const enScene = (forme: Forme): readonly { nom: string }[] => SCENES[forme].flatMap(({ elan, moi }) => [elan.geste, ...moi.gestes].map(([, nom]) => ({ nom })))

/** Ces coups brassent plus d'air. */
const GRANDS_GESTES: readonly string[] = ['Pied', 'Haut', 'Talon', 'Roue', 'Boulet', 'Tornade', 'Air fleche', 'Air helice', 'Air talon', 'Retourne', 'Salto marteau', 'Balayage', 'Appui', 'Lasso', 'Marteau', 'Lame vrille', 'Lame remonte', 'Lame fendoir', 'Lame eclair', 'Lame moisson', 'Lame guillotine', 'Lame croissant', 'Lame geyser', 'Lame air roue', 'Lame plongeon', 'Attrape', 'Toupie', 'Massue', 'Claque', 'Couronne', 'Harpon', 'Echasses', 'Soleil', 'Paume', 'Fronde', 'Cyclone', 'Final dragon', 'Final envol', 'Final comete', 'Final traine', ...[...TOUTES_LES_RIPOSTES, ...TOUS_AU_FOUET, ...TOUS_ELANCES, ...TOUS_DE_LA_FLAQUE, ...enScene('lame'), ...enScene('tentacules')].map(({ nom }) => nom)]
/** Ceux-là crèvent le sol. */
const SOUS_LE_SOL: readonly string[] = ['Pieux', 'Couronne']
const A_LA_LAME: readonly string[] = ['Fouet lame', 'Flaque lame', 'Chute lame', ...[...TOUS_A_LA_LAME, ...RIPOSTES.lame, ...enScene('lame')].map(({ nom }) => nom)]
const AU_TENTACULE: readonly string[] = ['Chute massue', 'Flaque tentacules', ...[...TOUS_AUX_TENTACULES, ...RIPOSTES.tentacules, ...enScene('tentacules')].map(({ nom }) => nom)]


/** Le bruit de son encre, de ses pouvoirs et de ses coups, en plus de ceux que tout le monde fait. */
export class BruitsDuPremier extends Bruits {
  private courant: Boucle | null = null

  override reagir(evenement: Evenement): void {
    this.faireLeSien(evenement)
    super.reagir(evenement)
  }

  private faireLeSien(evenement: Evenement): void {
    const { atelier } = this
    if (!atelier) return
    switch (evenement.nom) {
      case 'second saut':
        // L'encre claque sous ses pieds.
        atelier.note({ de: 210, vers: 560, duree: 0.13, force: 0.22 })
        atelier.souffle({ de: 1700, vers: 600, duree: 0.07, force: 0.6, finesse: 0.8 })
        break
      case 'jambes brisées':
        // Elles éclatent en flaque, puis l'encre remonte en glougloutant.
        atelier.note({ de: 95, vers: 34, duree: 0.26, force: 0.5 })
        atelier.souffle({ de: 2600, vers: 300, duree: 0.2, force: 1, finesse: 0.7 })
        for (const [retard, de] of [[0.34, 170], [0.45, 220], [0.55, 290], [0.64, 370]] as const) {
          atelier.note({ de, vers: de * 1.7, duree: 0.07, force: 0.13, retard })
        }
        atelier.souffle({ de: 320, vers: 1500, duree: 0.45, force: 0.4, finesse: 0.7, retard: 0.32 })
        break
      case 'planer':
        if (evenement.genre === 'départ') {
          atelier.souffle({ de: 500, vers: 2400, duree: 0.24, force: 0.7, finesse: 0.7 })
          atelier.note({ de: 110, vers: 240, duree: 0.16, force: 0.2 })
        } else atelier.souffle({ de: 1600, vers: 380, duree: 0.18, force: 0.35, finesse: 0.8 })
        break
      case 'dash':
        // L'encre s'arrache, file, puis claque là où il se reforme.
        atelier.souffle({ de: 260, vers: 4200, duree: 0.17, force: 1, finesse: 0.7 })
        atelier.souffle({ de: 3600, vers: 340, duree: 0.24, force: 0.75, finesse: 0.8, retard: 0.13 })
        atelier.note({ de: 74, vers: 38, duree: 0.22, force: 0.4 })
        atelier.note({ de: 980, vers: 210, duree: 0.13, force: 0.1, onde: 'triangle' })
        break
      case 'coup':
        // Le poing ou la jambe fend l'air.
        atelier.souffle({ de: 700, vers: GRANDS_GESTES.includes(evenement.coup) ? 2100 : 2900, duree: 0.13, force: 0.4, finesse: 0.8 })
        // La lame siffle, longue et fine. Les tentacules se tendent dans un grincement mouillé.
        if (A_LA_LAME.includes(evenement.coup)) atelier.souffle({ de: 1500, vers: 5200, duree: 0.24, force: 0.55, finesse: 1.4, retard: 0.06 })
        if (AU_TENTACULE.includes(evenement.coup)) {
          atelier.note({ de: 90, vers: 210, duree: 0.24, force: 0.16, onde: 'triangle' })
          atelier.souffle({ de: 380, vers: 2600, duree: 0.34, force: 0.5, finesse: 0.8 })
        }
        break
      case 'forme':
        // En plein coup, le coup a déjà son bruit : à peine un froissement.
        if (evenement.enFrappant) {
          atelier.souffle(evenement.forme === 'normale' ? { de: 1800, vers: 400, duree: 0.1, force: 0.22, finesse: 0.8 } : { de: 700, vers: 3600, duree: 0.12, force: 0.36, finesse: 1 })
          break
        }
        // L'encre bout, puis la lame se tend d'un trait clair, ou les tentacules éclosent. Rentrées, elles s'aspirent.
        if (evenement.forme === 'normale') {
          atelier.souffle({ de: 2400, vers: 300, duree: 0.24, force: 0.5, finesse: 0.8 })
          atelier.note({ de: 300, vers: 110, duree: 0.14, force: 0.16 })
          break
        }
        atelier.note({ de: 70, vers: 150, duree: 0.24, force: 0.36 })
        atelier.souffle({ de: 300, vers: 2800, duree: 0.26, force: 0.7, finesse: 0.7 })
        if (evenement.forme === 'lame') {
          atelier.souffle({ de: 2600, vers: 6200, duree: 0.2, force: 0.5, finesse: 1.6, retard: 0.12 })
          atelier.note({ de: 1480, vers: 1660, duree: 0.3, force: 0.06, onde: 'triangle', retard: 0.14 })
        } else for (const [retard, de] of [[0.08, 180], [0.14, 240], [0.21, 320]] as const) atelier.note({ de, vers: de * 1.8, duree: 0.08, force: 0.14, retard })
        break
      case 'touché': {
        // Un choc sourd, un claquement sec, et l'encre qui gicle. Les coups forts descendent plus bas et traînent plus.
        const { fort, coup } = evenement
        // Il vient de le traverser : un fil clair, et plus rien. Le reste viendra après le silence.
        if (coup === 'Lame eclair' || (coup === 'Final eclair' && evenement.rang === 0)) {
          atelier.souffle({ de: 1800, vers: 7600, duree: 0.16, force: 1, finesse: 1.8 })
          atelier.note({ de: 2100, vers: 2080, duree: 0.7, force: 0.07, onde: 'triangle', retard: 0.03 })
          break
        }
        // La lame tranche net. Le bout du fouet claque avant le choc.
        if (A_LA_LAME.includes(coup)) atelier.souffle({ de: 6200, vers: 2400, duree: 0.09, force: 0.8, finesse: 1.2 })
        if (AU_TENTACULE.includes(coup)) atelier.souffle({ de: 4200, vers: 1400, duree: 0.045, force: 1, finesse: 0.7 })
        // Une masse énorme s'aplatit : le sol tremble, et l'encre retombe longtemps.
        if (coup === 'Paume') {
          atelier.note({ de: 92, vers: 25, duree: 0.6, force: 0.8 })
          atelier.souffle({ de: 1100, vers: 130, duree: 0.55, force: 1, finesse: 0.6 })
        }
        // Le sol gronde, et les pieux fusent l'un après l'autre.
        if (SOUS_LE_SOL.includes(coup)) {
          atelier.note({ de: 74, vers: 32, duree: 0.45, force: 0.6 })
          for (let i = 0; i < 4; i++) atelier.souffle({ de: 700, vers: atelier.entre(3600, 5600), duree: 0.08, force: 0.7, finesse: 1.3, retard: 0.022 * i })
        }
        atelier.note({ de: fort ? 170 : 220, vers: fort ? 38 : 70, duree: fort ? 0.24 : 0.1, force: fort ? 0.55 : 0.36 })
        atelier.souffle({ de: atelier.entre(2600, 3400), vers: 700, duree: fort ? 0.09 : 0.06, force: fort ? 1 : 0.8, finesse: 0.7 })
        atelier.souffle({ de: 1500, vers: 380, duree: fort ? 0.3 : 0.16, force: fort ? 0.6 : 0.35, finesse: 0.8, retard: 0.03 })
        break
      }
      case 'paré':
        // Mat et court : le coup s'arrête sur ses bras. Sa garde ouverte craque, puis l'encre gicle.
        atelier.note({ de: 260, vers: 130, duree: 0.07, force: 0.32, onde: 'triangle' })
        atelier.souffle({ de: 900, vers: 500, duree: 0.05, force: 0.7, finesse: 0.6 })
        if (!evenement.casse) break
        atelier.note({ de: 180, vers: 40, duree: 0.26, force: 0.55 })
        atelier.souffle({ de: 4200, vers: 900, duree: 0.12, force: 1, finesse: 0.6, retard: 0.02 })
        atelier.souffle({ de: 1700, vers: 380, duree: 0.32, force: 0.6, finesse: 0.8, retard: 0.05 })
        break
      case 'mannequin déchiré':
        // L'encre s'étire jusqu'à craquer, puis tout lâche.
        for (let i = 0; i < 3; i++) atelier.souffle({ de: 3200 + 900 * i, vers: 1400, duree: 0.07, force: 1, finesse: 1.1, retard: 0.018 * i })
        atelier.note({ de: 240, vers: 30, duree: 0.42, force: 0.7 })
        atelier.souffle({ de: 5200, vers: 260, duree: 0.5, force: 1, finesse: 0.7, retard: 0.04 })
        break
      case 'mannequin broyé':
        // Tout craque d'un coup, l'encre gicle, et retombe longtemps.
        for (let i = 0; i < 4; i++) atelier.souffle({ de: atelier.entre(1200, 2600), vers: 500, duree: 0.05, force: 1, finesse: 0.9, retard: 0.014 * i })
        atelier.note({ de: 130, vers: 24, duree: 0.6, force: 0.85 })
        atelier.souffle({ de: 3600, vers: 160, duree: 0.7, force: 1, finesse: 0.6, retard: 0.03 })
        break
      case 'mannequin envoyé':
        // Un coup de canon : le choc, puis l'air qui se déchire derrière lui.
        atelier.note({ de: 150, vers: 26, duree: 0.5, force: 0.85 })
        atelier.souffle({ de: 5200, vers: 400, duree: 0.16, force: 1, finesse: 0.6 })
        atelier.souffle({ de: 900, vers: 3800, duree: 0.42, force: 0.8, finesse: 0.8, retard: 0.05 })
        break
      case 'coup de grâce':
        // Sous le bruit du coup, un grondement qui descend et l'air qu'on aspire. Pour le dernier, plus long.
        atelier.note({ de: 96, vers: 27, duree: evenement.dernier ? 0.8 : 0.4, force: evenement.dernier ? 0.6 : 0.36, retard: 0.02 })
        atelier.souffle({ de: 1400, vers: 160, duree: evenement.dernier ? 0.7 : 0.34, force: 0.45, finesse: 0.7, retard: 0.05 })
        break
      case 'bloqué':
        // Sourd et court, comme un coup dans un sac. La lame tinte à peine.
        atelier.souffle({ de: 1100, vers: 360, duree: 0.09, force: 0.9, finesse: 0.6 })
        atelier.note({ de: 150, vers: 58, duree: 0.14, force: 0.5 })
        if (evenement.forme === 'lame') atelier.note({ de: 1480, vers: 1400, duree: 0.16, force: 0.07, onde: 'triangle' })
        break
      case 'contre':
        // Un claquement net, et une note qui sonne clair. À la lame, elle tinte plus haut ; aux tentacules, elle claque comme un fouet.
        atelier.souffle({ de: 5200, vers: 1500, duree: 0.07, force: 1, finesse: 0.8 })
        atelier.note({ de: 170, vers: 60, duree: 0.16, force: 0.5 })
        atelier.note({ de: evenement.forme === 'lame' ? 1980 : 1320, vers: evenement.forme === 'lame' ? 1860 : 1240, duree: 0.42, force: 0.16, onde: 'triangle' })
        if (evenement.forme === 'tentacules') atelier.souffle({ de: 700, vers: 6400, duree: 0.09, force: 0.9, finesse: 1.2, retard: 0.02 })
        break
      case 'esquive':
        // Un pas glissé, bref. Au bon moment, l'air se creuse, et une note claire s'ouvre.
        atelier.souffle({ de: 700, vers: 2600, duree: evenement.parfaite ? 0.3 : 0.18, force: 0.55, finesse: 0.8 })
        if (!evenement.parfaite) break
        atelier.note({ de: 90, vers: 44, duree: 0.34, force: 0.4 })
        atelier.note({ de: 990, vers: 1320, duree: 0.34, force: 0.15, onde: 'triangle', retard: 0.03 })
        atelier.souffle({ de: 4200, vers: 500, duree: 0.4, force: 0.55, finesse: 0.8 })
        break
      case 'finisher prêt':
        // Deux notes claires, l'une sur l'autre : c'est prêt.
        atelier.note({ de: 660, vers: 660, duree: 0.16, force: 0.14, onde: 'triangle' })
        atelier.note({ de: 990, vers: 990, duree: 0.42, force: 0.16, onde: 'triangle', retard: 0.09 })
        break
      case 'finisher':
        // L'air se vide, une note tombe : le temps se suspend.
        atelier.souffle({ de: 5200, vers: 260, duree: 0.42, force: 0.9, finesse: 0.8 })
        atelier.note({ de: 120, vers: 34, duree: 0.6, force: 0.6 })
        atelier.note({ de: 1320, vers: 990, duree: 0.5, force: 0.12, onde: 'triangle' })
        break
      case 'chargé':
        // Une note claire qui monte : il peut lâcher.
        atelier.note({ de: 660, vers: 990, duree: 0.2, force: 0.16, onde: 'triangle' })
        atelier.note({ de: 60, vers: 96, duree: 0.3, force: 0.34 })
        break
      case 'lâché': {
        // Tout ce qu'il retenait part d'un coup : l'air s'ouvre, et ce qu'il envoie file loin.
        const force = evenement.plein ? 1 : 0.6
        atelier.note({ de: 58, vers: 150, duree: 0.2, force: 0.4 * force })
        atelier.souffle({ de: 420, vers: 5200, duree: 0.26, force, finesse: 0.9 })
        if (evenement.coup === 'Lame croissant') atelier.souffle({ de: 6400, vers: 1500, duree: 0.6, force: 0.7 * force, finesse: 1.5, retard: 0.16 })
        // La main tombe de haut. L'élastique lâche, et il file. Le vent tourne autour de lui, d'une oreille à l'autre.
        if (evenement.coup === 'Paume') atelier.souffle({ de: 1900, vers: 260, duree: 0.3, force, finesse: 0.8, retard: 0.06 })
        if (evenement.coup === 'Fronde') {
          atelier.note({ de: 210, vers: 760, duree: 0.12, force: 0.36 * force })
          atelier.note({ de: 620, vers: 190, duree: 0.24, force: 0.24 * force, onde: 'triangle', retard: 0.08 })
        }
        if (evenement.coup === 'Cyclone') for (let i = 0; i < 6; i++) atelier.souffle({ de: 420 + 130 * i, vers: 1300 + 420 * i, duree: 0.22, force: 0.7 * force, finesse: 0.9, retard: 0.12 * i, cote: i % 2 === 0 ? -0.6 : 0.6 })
        if (evenement.coup === 'Lame geyser') for (let i = 0; i < 9; i++) atelier.souffle({ de: 500, vers: atelier.entre(2600, 5200), duree: 0.09, force: 0.75 * force, finesse: 1.2, retard: 0.19 + 0.035 * i })
        break
      }
      case 'onde arrêtée':
        atelier.note({ de: 160, vers: 40, duree: 0.24, force: 0.5 })
        atelier.souffle({ de: 3600, vers: 420, duree: 0.34, force: 0.9, finesse: 0.7 })
        break
      case 'sol fendu':
        atelier.note({ de: 150, vers: 38, duree: 0.22, force: 0.5 })
        atelier.souffle({ de: 2400, vers: 500, duree: 0.2, force: 0.8, finesse: 0.7 })
        break
      case 'sol écrasé':
        // Le sol encaisse tout son poids : un coup sourd, puis la vague qui s'en va.
        atelier.note({ de: 130, vers: 28, duree: 0.34, force: 0.7 })
        atelier.souffle({ de: 2600, vers: 260, duree: 0.42, force: 0.9, finesse: 0.6 })
        break
      case 'flaque':
        // Un seau d'encre renversé : la claque de ses mains, puis tout qui coule autour de lui.
        atelier.note({ de: 120, vers: 26, duree: 0.7, force: 0.75 })
        atelier.note({ de: 150, vers: 40, duree: 0.24, force: 0.55 })
        atelier.souffle({ de: 900, vers: 220, duree: 0.55, force: 0.7, finesse: 1.4 })
        atelier.souffle({ de: 2400, vers: 700, duree: 0.3, force: 0.3, finesse: 2 })
        break
      case 'plongeon':
        // Avalé : un gargouillis qui descend. Il surgit : la même chose à l'envers, et plus fort.
        atelier.note(evenement.sort ? { de: 70, vers: 260, duree: 0.16, force: 0.5 } : { de: 240, vers: 60, duree: 0.18, force: 0.35 })
        atelier.souffle(evenement.sort ? { de: 500, vers: 3200, duree: 0.24, force: 0.7, finesse: 1.2 } : { de: 1400, vers: 300, duree: 0.22, force: 0.4, finesse: 1.6 })
        break
      case 'jaillit':
        // L'encre crève : un remous qui monte, puis l'arme.
        atelier.note({ de: 60, vers: 190, duree: 0.2, force: 0.6 })
        atelier.souffle({ de: 300, vers: 2600, duree: 0.26, force: 0.8, finesse: 1.2 })
        if (evenement.forme === 'lame') atelier.souffle({ de: 5200, vers: 7600, duree: 0.2, force: 0.35, finesse: 5 })
        break
      case 'fouet':
        if (evenement.genre === 'accrochée') {
          // Il claque sec sur le bord, puis l'élastique grince sous le coup de bras.
          atelier.souffle({ de: 1200, vers: 5200, duree: 0.06, force: 0.8, finesse: 0.8 })
          atelier.souffle({ de: 3000, vers: 700, duree: 0.05, force: 0.9, finesse: 0.8, retard: 0.06 })
          atelier.note({ de: 120, vers: 250, duree: 0.13, force: 0.2, onde: 'triangle', retard: 0.08 })
        } else if (evenement.genre === 'ratée') atelier.souffle({ de: 900, vers: 2600, duree: 0.1, force: 0.4, finesse: 0.9 })
        else if (evenement.genre === 'pas prête') {
          // Un petit bruit sourd et mouillé : l'encre n'est pas revenue.
          atelier.note({ de: 150, vers: 95, duree: 0.08, force: 0.2 })
          atelier.souffle({ de: 700, vers: 300, duree: 0.06, force: 0.3, finesse: 0.9 })
        }
        break
      case 'attiré':
        if (evenement.genre === 'arraché') {
          // L'encre se tend et grince, il tire de tout son poids, et l'autre décolle.
          atelier.note({ de: 90, vers: 300, duree: 0.13, force: 0.3, onde: 'triangle' })
          atelier.note({ de: 150, vers: 60, duree: 0.2, force: 0.4 })
          atelier.souffle({ de: 380, vers: 1900, duree: 0.34, force: 0.8, finesse: 0.7, retard: 0.03 })
        } else {
          // Ses pieds retapent le sol, lourdement.
          atelier.note({ de: 120, vers: 40, duree: 0.16, force: 0.42 })
          atelier.souffle({ de: 900, vers: 260, duree: 0.12, force: 0.5, finesse: 0.7 })
        }
        break
      case 'catapulte': {
        // L'élastique lâche : une note qui rebondit, et l'air qui file. Plus il était tendu, plus ça tape.
        const { force } = evenement
        atelier.note({ de: 170 + 90 * force, vers: 520 + 260 * force, duree: 0.1, force: 0.26 + 0.12 * force })
        atelier.note({ de: 430 + 200 * force, vers: 190, duree: 0.2, force: 0.16 + 0.1 * force, onde: 'triangle', retard: 0.07 })
        atelier.souffle({ de: 420, vers: 2200 + 1200 * force, duree: 0.36 + 0.1 * force, force: 0.6 + 0.35 * force, finesse: 0.7 })
        break
      }
      case 'fouet tendu':
        atelier.note({ de: 130 + 190 * evenement.force, vers: 170 + 230 * evenement.force, duree: 0.12, force: 0.1 + 0.08 * evenement.force, onde: 'triangle' })
        break
      case 'propulsion':
        // Un coup sourd, l'air qui claque puis file longtemps derrière lui, et une note claire : c'était le bon moment.
        atelier.note({ de: 120, vers: 34, duree: 0.3, force: 0.55 })
        atelier.souffle({ de: 500, vers: 5200, duree: 0.12, force: 1, finesse: 0.6 })
        atelier.souffle({ de: 4200, vers: 420, duree: 0.6, force: 0.9, finesse: 0.6, retard: 0.09 })
        atelier.note({ de: 660, vers: 990, duree: 0.24, force: 0.14, onde: 'triangle' })
        break
      case 'course d’encre':
        if (evenement.genre === 'fin') {
          // L'encre retombe, et il reprend corps.
          atelier.souffle({ de: 1900, vers: 380, duree: 0.2, force: 0.5, finesse: 0.8 })
          atelier.note({ de: 420, vers: 170, duree: 0.12, force: 0.12 })
        } else if (evenement.genre === 'mur') {
          // Une éclaboussure à plat contre le mur.
          atelier.souffle({ de: 2400, vers: 700, duree: 0.1, force: 0.8, finesse: 0.7 })
          atelier.note({ de: 160, vers: 60, duree: 0.13, force: 0.32 })
        } else if (evenement.genre === 'envol') atelier.souffle({ de: 700, vers: 3000, duree: 0.4, force: 0.75, finesse: 0.7 })
        else {
          // Il se liquéfie d'un coup, et file.
          atelier.note({ de: 92, vers: 48, duree: 0.24, force: 0.36 })
          atelier.note({ de: 240, vers: 760, duree: 0.12, force: 0.16 })
          atelier.souffle({ de: 380, vers: 3200, duree: 0.34, force: 0.85, finesse: 0.7 })
        }
        break
      case 'rail':
        if (evenement.genre === 'départ') {
          // Un coup de pinceau : l'encre jaillit, et ses semelles se calent dessus.
          atelier.souffle({ de: 500, vers: 3600, duree: 0.22, force: 0.8, finesse: 0.8 })
          atelier.note({ de: 210, vers: 620, duree: 0.16, force: 0.2 })
          atelier.note({ de: 120, vers: 64, duree: 0.1, force: 0.28, retard: 0.05 })
        } else atelier.souffle({ de: 2400, vers: 700, duree: 0.16, force: 0.45, finesse: 0.8 })
        break
      case 'encre':
        // Une goutte tombe dans la réserve.
        atelier.note({ de: 520, vers: 1180, duree: 0.07, force: 0.16 })
        atelier.note({ de: 1250, vers: 1500, duree: 0.09, force: 0.08, retard: 0.05 })
        break
      case 'à sec':
        atelier.note({ de: 150, vers: 92, duree: 0.09, force: 0.22, onde: 'triangle' })
        atelier.souffle({ de: 1500, vers: 500, duree: 0.05, force: 0.35 })
    }
  }

  /** La masse d'encre rebondit : un choc mou, puis ça gicle. */
  eclabousser(force: number): void {
    const { atelier } = this
    if (!atelier || this.pas === 0) return
    const dose = (0.3 + 0.7 * force) * this.pas
    atelier.note({ de: atelier.entre(120, 145), vers: 52, duree: 0.1, force: 0.26 * dose })
    atelier.souffle({ de: atelier.entre(1300, 1700), vers: 420, duree: 0.13, force: 0.5 * dose, finesse: 0.8 })
  }

  override suivre(vue: VueDuPremier, reglages: Reglages): void {
    super.suivre(vue, reglages)
    const { atelier } = this
    if (!atelier) return
    const vitesse = Math.hypot(vue.vitesse, vue.auSol ? 0 : vue.vy)
    // L'encre qui file : un bouillonnement plus aigu quand il monte.
    // Ses jets, quand il plane, bouillonnent aussi.
    const coule = Math.max(vue.liquide ? palier(3, 20, vitesse) : 0, vue.mouvement === 'planer' ? 0.8 : 0)
    // Et celle qui monte jusqu'à son arme, tant qu'il charge : de plus en plus haut, puis elle tient.
    const charge = vue.mouvement === 'coup' && vue.frappe.retenu ? Math.min(1, vue.frappe.charge) : 0
    this.courant ??= atelier.boucle(3)
    this.courant.regler(coule * 0.3 + charge * 0.24, charge > 0 ? 240 + 980 * charge ** 1.6 : 520 + vitesse * 26 + 180 * Math.sin(vue.y * 1.7 + vue.x * 0.9 + vue.z * 0.9))
  }

  override fermer(): void {
    super.fermer()
    this.courant?.arreter()
  }

  protected override frotter(vue: VueDuPremier, vitesse: number): [force: number, hauteur: number] {
    const [force, hauteur] = super.frotter(vue, vitesse)
    // Sur le rail, un glissement plus clair, qui monte avec l'allure.
    return [force + (vue.mouvement === 'rail' ? palier(4, 20, vitesse) : 0) * 0.3, hauteur]
  }
}
