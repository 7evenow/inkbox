import { readdirSync } from 'node:fs'
const R = '/home/user/inkbox/'
const [A, P, D] = ['src/affichage/', 'src/persos/premier/affichage/', 'src/persos/deuxieme/affichage/']
const moves = {}
for (const f of ['ampleur', 'balafres', 'bras', 'chemin', 'corde', 'coups', 'course-encre', 'criniere', 'dash', 'eclat', 'epaules', 'esquive', 'filets', 'filets-main', 'fils', 'flaque', 'flash', 'gouttes', 'grace', 'jambes', 'jets', 'manches', 'masse', 'mots', 'peau', 'possession', 'posture', 'propulsion', 'rail', 'rebond', 'scenes', 'signe', 'vague']) moves[`${A}${f}.ts`] = `${P}${f}.ts`
for (const f of readdirSync(R + A + 'formes')) moves[`${A}formes/${f}`] = `${P}formes/${f}`
for (const f of readdirSync(R + A + 'nuanceurs')) if (/^(balafre|fibre|flaque|flash|lame|masse|mot|signe)(-|\.)|^vague\.glsl$/.test(f)) moves[`${A}nuanceurs/${f}`] = `${P}nuanceurs/${f}`
for (const f of ['souplesse', 'coudes']) moves[`${A}${f}.ts`] = `${D}${f}.ts`
for (const f of ['reserve', 'visee', 'barre']) moves[`src/interface/${f}.ts`] = `src/persos/premier/interface/${f}.ts`
export default { moves }
