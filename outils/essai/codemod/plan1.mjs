import { readdirSync } from 'node:fs'
const R = '/home/user/inkbox/'
const moves = {}
for (const f of readdirSync(R + 'src/simulation/combat')) moves[`src/simulation/combat/${f}`] = ['mannequin.ts', 'menace.ts'].includes(f) ? `src/simulation/adversaires/${f}` : `src/persos/premier/simulation/combat/${f}`
for (const f of readdirSync(R + 'src/simulation/pouvoirs')) moves[`src/simulation/pouvoirs/${f}`] = `src/persos/premier/simulation/pouvoirs/${f}`
for (const f of ['planer.ts', 'jambes.ts']) moves[`src/simulation/mouvements/${f}`] = `src/persos/premier/simulation/pouvoirs/${f}`
const P = 'src/persos/premier/simulation/'
const lui = ['src/persos/premier/', 'src/affichage/', 'src/son/', 'src/partie.ts', 'src/principal.ts', 'tests/']
export default {
  moves,
  symboles: {
    'src/simulation/combat/combat.ts#libre': 'src/simulation/adversaires/adversaires.ts',
    ...Object.fromEntries(['Effet', 'Reaction', 'Vol'].map((n) => [`src/simulation/combat/coups.ts#${n}`, 'src/simulation/adversaires/effets.ts'])),
    ...Object.fromEntries(['Evenement', 'GenreDeSaut', 'GenreDePrise'].map((n) => [`src/simulation/jeu.ts#${n}`, 'src/simulation/evenements.ts'])),
    'src/simulation/jeu.ts#GenreDeGrappin': P + 'evenements.ts',
    ...Object.fromEntries(['appuiPourPlaner', 'appuiGarde'].map((n) => [`src/simulation/mouvements/en-lair.ts#${n}`, P + 'pouvoirs/planer.ts'])),
  },
  selon: [
    { de: 'src/simulation/jeu.ts#Jeu', dans: lui, vers: P + 'jeu.ts' },
    { de: 'src/simulation/mouvements/contrat.ts#Mouvement', dans: ['src/persos/premier/'], vers: P + 'jeu.ts' },
    { de: 'src/simulation/jeu.ts#Evenement', dans: lui, vers: P + 'evenements.ts' },
  ],
}
