// os.cjs graine image : quels os diffèrent, et de combien
const fs = require('fs')
const [a, b] = ['ref', 'neuf'].map((n) => JSON.parse(fs.readFileSync(`x-${n}-${process.argv[2]}-${process.argv[3]}.detail.json`)).tous.filter((o) => o.matrices))
const ou = (o) => ['hanches', 'racine', 'bassin'].map((n) => o.matrices[n]).find(Boolean)?.slice(12, 15) ?? Object.values(o.matrices)[0].slice(12, 15)
for (const x of a) {
  const y = b.filter((y) => y.kind === x.kind).sort((p, q) => Math.hypot(...ou(p).map((v, i) => v - ou(x)[i])) - Math.hypot(...ou(q).map((v, i) => v - ou(x)[i])))[0]
  if (!y) { console.log(x.kind, 'sans pareil'); continue }
  const ecarts = Object.entries(x.matrices).filter(([n]) => y.matrices[n]).map(([n, m]) => [n, Math.max(...m.map((v, i) => Math.abs(v - y.matrices[n][i])))]).filter(([, e]) => e > 0).sort((p, q) => q[1] - p[1])
  console.log(x.kind, x.sommets, y.sommets, 'os différents', ecarts.length, ecarts.slice(0, 6).map(([n, e]) => n + ' ' + e.toExponential(1)).join(', '), 'absents', Object.keys(x.matrices).filter((n) => !y.matrices[n]).length)
}
