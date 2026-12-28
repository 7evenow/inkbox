// diff.cjs graine image : quels objets diffèrent à cette image, et par quoi
const fs = require('fs')
const [a, b] = ['ref', 'neuf'].map((n) => JSON.parse(fs.readFileSync(`x-${n}-${process.argv[2]}-${process.argv[3]}.detail.json`)))
const compte = (l) => { const m = new Map(); for (const o of l) m.set(o.t, (m.get(o.t) ?? 0) + 1); return m }
const [ma, mb] = [compte(a.tous), compte(b.tous)]
const reste = (l, autre) => l.filter((o) => { const n = autre.get(o.t) ?? 0; if (n > 0) { autre.set(o.t, n - 1); return false } return true })
const ra = reste(a.tous, compte(b.tous)), rb = reste(b.tous, compte(a.tous))
console.log('image', process.argv[3], a.mouvement, b.mouvement, 'seuls dans ref', ra.length, 'seuls dans neuf', rb.length)
for (const x of ra) {
  // Le plus proche dans l'autre liste : celui qui partage le plus de morceaux.
  const scene = x.t.split(' ')[0]
  let mieux = null, score = -1
  for (const y of rb) { if (y.t.split(' ')[0] !== scene || y.genre !== x.genre) continue; const s = Object.keys(x.morceaux).filter((k) => x.morceaux[k] === y.morceaux[k]).length; if (s > score) [mieux, score] = [y, s] }
  if (!mieux) { console.log(' ', scene, x.genre, 'sommets', x.sommets, 'sans pareil', x.morceaux.reglage); continue }
  const d = Object.keys(x.morceaux).filter((k) => x.morceaux[k] !== mieux.morceaux[k])
  const u = Object.keys(x.uni).filter((k) => x.uni[k] !== mieux.uni[k])
  console.log(' ', scene, x.genre, 'sommets', x.sommets, mieux.sommets, 'diffère par', d.join(), d.includes('reglage') ? x.morceaux.reglage + ' / ' + mieux.morceaux.reglage : '', 'uniformes', u.join())
}
