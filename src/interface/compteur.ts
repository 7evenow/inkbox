/** Images par seconde réellement affichées, et la pire image récente : pour voir les saccades. Ne touche à la page que deux fois par seconde. */
export function compteurDImages(): (maintenant: number) => void {
  const boite = document.createElement('div')
  boite.id = 'compteur-images'
  boite.setAttribute('aria-hidden', 'true')
  boite.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:50;pointer-events:none;padding:3px 8px;border-radius:6px;background:rgba(0,0,0,.65);color:#fff;font:600 14px ui-monospace,Consolas,monospace;font-variant-numeric:tabular-nums'
  document.body.append(boite)
  let avant = performance.now()
  let depuis = avant
  let images = 0
  let pire = 0
  const pires: number[] = []
  // Appelé par la boucle du jeu à chaque image affichée : pas de seconde boucle à côté de la sienne.
  return (maintenant: number): void => {
    pire = Math.max(pire, maintenant - avant)
    avant = maintenant
    images++
    if (maintenant - depuis < 500) return
    // La pire image des deux dernières secondes reste affichée, le temps de la lire.
    pires.push(pire)
    if (pires.length > 4) pires.shift()
    boite.textContent = `${Math.round((images * 1000) / (maintenant - depuis))} i/s · pire ${Math.max(...pires).toFixed(0)} ms`
    depuis = maintenant
    images = 0
    pire = 0
  }
}
