import fs from 'node:fs'
let t = fs.readFileSync('outils/tournage/filmer-sauts.mjs', 'utf8')
const a = t.indexOf('const SC = {'), b = t.indexOf('const bilan = {}')
t = t.slice(0, a) + `const SC = {
      'petit saut': [[0.6, 0], [0.05, 0, 1], [2.0, 0]],
      'sauts repetes': [[0.6, 0], ...Array.from({ length: 4 }, () => [[0.05, 0, 1], [0.85, 0]]).flat(), [1.2, 0]],
      'course a la reception': [[0.6, 0], [0.05, 0, 1], [0.6, 0], [1.6, 1]],
      'chute': [[3.2, 0]],
    }
    ` + t.slice(b)
t = t.replace("J.corps.auSol = false; J.corps.vz = 6 }", "J.corps.auSol = false }")
t = t.replace("garde: !!garde, pistes, pied })", "garde: !!garde, doigts: +G.doigtsNatifs.toFixed(2), pistes, pied })")
t = t.replace(/if \(i % \(nom === .*?=== 0\) \{/, "if (i % (nom === 'chute' ? 8 : nom === 'petit saut' ? 4 : 7) === 0) {")
fs.writeFileSync('outils/tournage/filmer-guide.mjs', t)
