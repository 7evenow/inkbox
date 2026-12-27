import { type GesteEcrit, type NomDeValeur, retouchable, TOUTES } from './poses'
import type { Retouches } from './retouche'

/** Ce que Claude doit savoir pour retoucher un geste : comment il est écrit, le style voulu, et ses poses d'aujourd'hui. */
export function question(nom: string, { duree, fichier, poses }: GesteEcrit, retouches: Retouches, demande: string, rang: number): string {
  const siennes = poses.map(({ u, valeurs, lieux }, i) => ({
    ...{ pose: i, secondes: Number((u * duree).toFixed(3)) },
    ...(valeurs ? { valeurs: { ...lieux, ...valeurs, ...retouches.get(i) }, retouchables: TOUTES.filter((une: NomDeValeur) => retouchable(poses[i]!, une)) } : { fixe: 'partagée avec d’autres gestes', lieux }),
  }))
  return `Tu retouches une animation de combat d'un jeu vidéo : « ${nom} » (${fichier}), ${duree} s. Une jeune femme qui se bat comme dans la rue, avec des explosions dans les mains.

Comment une pose est écrite. Les points sont en (côté, devant, haut), en unités de dessin : 1000 = 1,79 m. Côté : positif vers SA gauche. Devant : positif vers l'adversaire. Haut : depuis le sol. Elle fait 923 de haut, ses épaules sont à 700, ses hanches à 420, son bras tendu fait 310, sa jambe 390.
- g, d : son poing gauche, son poing droit. cg, cd : ses coudes. Des places dans l'espace : elles ne suivent pas le corps.
- pasG, pasD : ses chevilles, en (écart vers l'extérieur, devant, haut). 68 de haut : le pied est à plat par terre.
- ou : de combien ses hanches se déplacent depuis la position debout, en (côté, devant, haut). Haut négatif : elle descend.
- avant, gauche : de combien de degrés son buste penche vers l'adversaire, et vers sa gauche. tour : de combien il se tord vers sa gauche.
- menton : la tête baissée, en degrés. regarde : tournée vers sa gauche ; à 0, elle regarde l'adversaire.
Si le corps bouge, bouge aussi les poings et les coudes pour que les bras restent possibles : un poing reste à moins de 310 de son épaule.

Le style voulu : fluide avant tout, du poids, le corps entier donne le coup, une seule grande ligne, une silhouette nette. Les hanches partent d'abord, le poing arrive en dernier et passe à travers. Jamais de pose figée, ni les bras en croix.

Les poses d'aujourd'hui :
${JSON.stringify(siennes)}

Ce qu'il demande${rang >= 0 ? ` (il regarde la pose ${rang})` : ''} :
${demande}

Change seulement ce qu'il faut, assez pour que ça se voie, et seulement des valeurs retouchables. Réponds seulement avec ce JSON :
{"reponse": "en français, une ou deux phrases simples, en le tutoyant : ce que tu as changé, sans nombre", "retouches": [{"pose": 2, "valeurs": {"d": [10, 740, 800], "tour": 70}}]}
Si la demande ne peut pas se faire en changeant ces poses (la durée, une pose en plus, un effet), dis-le dans "reponse", et laisse "retouches" vide.`
}
