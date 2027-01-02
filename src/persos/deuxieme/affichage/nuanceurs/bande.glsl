// Le dessin de ces bandes, partagé par leurs couleurs et leur trait.

in vec3 vTrait;
in vec4 vTeinte;
in vec3 vVers;

out vec4 couleur;

float tirer(float n) { return fract(sin(n * 91.7 + vTrait.z * 57.3) * 4375.85); }

/** 0 : rien, 1 : sa couleur, 2 : un fin reflet, 3 : sa couleur, plus sombre. */
int bande() {
  float u = vTrait.x, s = vTrait.y, bord = abs(u);
  // Son visage, ses cheveux, son buste : des mèches fines, d'autant plus nombreuses qu'elle va vite, et chacune part d'où elle veut.
  if (vTeinte.a > 1.5) {
    float ou = (u * .5 + .5) * 5., n = floor(ou), travers = abs(fract(ou) - .5) * 2., force = vTeinte.a - 2.;
    if (tirer(n + 11.) > force * 1.15) return 0;
    float debut = .22 * tirer(n + 5.), fin = mix(.65, 1., tirer(n + 3.)), t = (s - debut) / (fin - debut);
    if (t < 0. || t > 1. || travers > min(1.05, 9. * t) * (1.05 - t * t * t)) return 0;
    return tirer(n + 7.) < .3 ? 3 : 1;
  }
  // Un trait de vitesse : effilé aux deux bouts, et cassé par endroits.
  if (vTeinte.a > .5) return bord < sin(3.1416 * s) && abs(s - mix(.3, .7, tirer(1.))) > .035 ? 1 : 0;
  // Ronde devant. Derrière, elle se déchire en mèches, chacune de sa longueur.
  if (s < .08 && bord > sqrt(max(0., 1. - pow(1. - s / .08, 2.)))) return 0;
  float ou = (u * .5 + .5) * 4., n = floor(ou), travers = abs(fract(ou) - .5) * 2.;
  float long_ = mix(.55, 1., tirer(n + 3.)) * (1. - .2 * bord);
  if (s > long_ * (1. - .75 * travers * travers)) return 0;
  return u < -.72 && s > .05 && s < .7 ? 2 : 1;
}
