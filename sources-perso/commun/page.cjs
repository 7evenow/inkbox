// La page d'un perso habillé : celle du corps nu, plus ses teintes et ses étoffes souples, (souplesse.ts).
// Usage : node page.cjs DOSSIER     (à côté de deuxieme-commun.glb ; demande `npm i --no-save esbuild`)
const { buildSync } = require('esbuild')
const fs = require('fs')
const path = require('path')

const sortie = path.resolve(process.argv[2])
buildSync({
  stdin: { contents: "export { Souplesse, SOUPLESSE } from './souplesse'\nexport { EN_TOILE } from './toile'\nexport { TEINTES } from '../../src/persos/deuxieme/teintes'", resolveDir: __dirname, loader: 'ts' },
  bundle: true, format: 'esm', external: ['three'], minify: true, outfile: path.join(sortie, 'habits.js'),
})
let page = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8')
for (const [de, vers] of [
  ['const HABITS = null', "import * as HABITS from './habits.js'"],
  ['commun.glb', 'deuxieme-commun.glb'],
  ['<title>Le corps commun', '<title>Le deuxième sur le corps commun'],
  ['<h1>Le corps commun', '<h1>Le deuxième, rhabillé'],
  ['Une seule peau, de la tête aux pieds.', 'Ses habits et ses cheveux, sur le nouveau corps.'],
  ["d'un mannequin de jeu, d'un seul tenant", "du deuxième personnage du jeu, habillé"],
  [', et on affiche les boucles du modelage', ''],
  ['Tes gestes actuels, sans retouche', 'Tes gestes actuels'],
  ['Le corps arrive…</div>', 'Le perso arrive…</div>'],
  ['`Le corps arrive…', '`Le perso arrive…'],
]) {
  if (!page.includes(de)) throw new Error(`Introuvable dans page.html : ${de}`)
  page = page.replace(de, () => vers)
}
fs.writeFileSync(path.join(sortie, 'index.html'), page)
