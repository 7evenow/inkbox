/*
 * La carte de poids de ses cheveux pour le vent : de combien chaque point cède. Rien à la racine, tout à la pointe, et chaque morceau à sa mesure :
 * les couettes (les flammes qui sortent des macarons) et les mèches de la nuque sont souples, la frange cède peu, les boucles courtes du dessus presque pas,
 * les macarons pas du tout. La page des looks et le jeu la calculent tous les deux ici.
 */

const lisse = (v, de, a) => { const t = Math.min(1, Math.max(0, (v - de) / (a - de))); return t * t * (3 - 2 * t) }
const ecart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

/** Les morceaux d'un seul tenant, le plus gros d'abord : une mèche chacun. `coins` : les sommets de ses triangles, trois par trois. */
function meches(points, coins) {
  const chef = points.map((_, i) => i), de = (i) => { while (chef[i] !== i) i = chef[i] = chef[chef[i]]; return i }
  const lier = (a, b) => { chef[de(a)] = de(b) }
  const ou = new Map()
  points.forEach((v, i) => { const k = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; if (ou.has(k)) lier(i, ou.get(k)); else ou.set(k, i) })
  for (let i = 0; i < coins.length; i += 3) { lier(coins[i], coins[i + 1]); lier(coins[i + 1], coins[i + 2]) }
  const tas = new Map()
  points.forEach((_, i) => { const c = de(i); if (!tas.has(c)) tas.set(c, []); tas.get(c).push(i) })
  return [...tas.values()].sort((a, b) => b.length - a.length)
}

/** Ce morceau du modèle bouge au vent. */
export const auVent = (nom) => /^(Cheveux2|Boucles2|Frange2|Flammes2_)/.test(nom)

/**
 * Pour chaque point d'un morceau de cheveux : de combien il cède, puis le décalage propre à sa mèche.
 * `points` : leurs places au repos, en mètres, debout sur le sol. `macaron` : le milieu du macaron dont sortent ces flammes.
 */
export function poidsAuVent(nom, points, coins, macaron) {
  const poids = new Float32Array(points.length * 2)
  const crane = { x: 0, y: 1.48, z: 0 }
  meches(points, coins).forEach((m, rang) => {
    let bas = Infinity, haut = -Infinity, pres = Infinity, loin = -Infinity
    const ecarts = m.map((i) => ecart(points[i], crane))
    m.forEach((i, k) => { bas = Math.min(bas, points[i].y); haut = Math.max(haut, points[i].y); pres = Math.min(pres, ecarts[k]); loin = Math.max(loin, ecarts[k]) })
    const taille = haut - bas || 1, long = loin - pres || 1
    const phase = (rang * 2.39996 + nom.length) % (Math.PI * 2)
    m.forEach((i, k) => {
      const v = points[i], tombe = (haut - v.y) / taille, pointe = (ecarts[k] - pres) / long
      let cede
      if (nom.startsWith('Flammes2_')) cede = lisse(ecart(v, macaron), 0.06, 0.2)
      // Le gros morceau est la calotte : seul ce qui pend sous les oreilles bouge. Les autres sont les mèches de la nuque.
      else if (nom === 'Cheveux2') cede = rang === 0 ? 0.6 * (1 - lisse(v.y, 1.36, 1.5)) : 0.9 * tombe ** 1.4
      else if (nom === 'Frange2') cede = 0.22 * tombe ** 1.5
      else cede = 0.1 * pointe ** 2
      poids[2 * i] = cede
      poids[2 * i + 1] = phase
    })
  })
  return poids
}
