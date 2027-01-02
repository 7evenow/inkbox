import type { Temoin } from '../affichage/temoins'

/** Un effet se montre à partir de cette part, et reste écrit ce temps-là après, en secondes, avec le plus fort qu'il ait fait. */
const [SE_VOIT, RESTE] = [0.03, 1.5]

interface Ligne {
  readonly boite: HTMLElement
  readonly barre: HTMLElement
  readonly texte: HTMLElement
  depuis: number
  pire: number
}

/** L'aide pour régler : le nom et la force de chaque effet calculé, quand il se déclenche. En clair tant qu'il joue, estompé juste après. */
export function aideAuxEffets(): (temoins: Map<string, Temoin> | null, dt: number) => void {
  const racine = document.createElement('div')
  racine.id = 'aide-aux-effets'
  racine.setAttribute('aria-hidden', 'true')
  racine.hidden = true
  racine.style.cssText = 'position:fixed;right:calc(var(--pris-droite, 0px) + 16px);top:80px;z-index:50;pointer-events:none;width:270px;color:#fff;font:600 13px ui-monospace,Consolas,monospace;font-variant-numeric:tabular-nums'
  document.body.append(racine)
  const lignes = new Map<string, Ligne>()
  const ouvrir = (nom: string): Ligne => {
    const [boite, barre, texte] = [document.createElement('div'), document.createElement('div'), document.createElement('div')]
    boite.style.cssText = 'position:relative;margin:3px 0;padding:4px 8px;border-radius:6px;background:rgba(0,0,0,.65);overflow:hidden'
    barre.style.cssText = 'position:absolute;inset:0;background:#e0389a;opacity:.55;transform-origin:left;transform:scaleX(0)'
    texte.style.cssText = 'position:relative;display:flex;justify-content:space-between;gap:8px;white-space:pre'
    boite.append(barre, texte)
    racine.append(boite)
    const ligne = { boite, barre, texte, depuis: Infinity, pire: 0 }
    lignes.set(nom, ligne)
    return ligne
  }
  return (temoins, dt) => {
    racine.hidden = temoins === null
    if (!temoins) return
    for (const nom of temoins.keys()) if (!lignes.has(nom)) ouvrir(nom)
    for (const [nom, ligne] of lignes) {
      // Un effet qui ne dit rien à cette image ne joue pas.
      const { part, mesure } = temoins.get(nom) ?? { part: 0, mesure: '' }
      const joue = part > SE_VOIT
      // Il repart après s'être tu : on oublie le plus fort d'avant.
      if (joue && ligne.depuis > 0.25) ligne.pire = 0
      ligne.depuis = joue ? 0 : ligne.depuis + dt
      if (joue && part >= ligne.pire) {
        ligne.pire = part
        ligne.texte.textContent = ''
        ligne.texte.append(nom, Object.assign(document.createElement('span'), { textContent: mesure }))
      }
      ligne.barre.style.transform = `scaleX(${Math.min(1, joue ? part : 0).toFixed(3)})`
      ligne.boite.style.display = ligne.depuis < RESTE ? '' : 'none'
      ligne.boite.style.opacity = joue ? '1' : '.55'
    }
    temoins.clear()
  }
}
