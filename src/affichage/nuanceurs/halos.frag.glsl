// Le halo des lampes : ce que la brume renvoie d'elles entre l'oeil et ce qu'on voit. Il est flou, donc il se calcule en petit.

in vec2 vEcran;

uniform sampler2D uProfondeur;
uniform vec2 uPlans;
uniform mat4 uVersMonde;
uniform vec3 uOeil;

out vec4 couleur;             // l'alpha : jusqu'où on voit

void main() {
  float profondeur = textureLod(uProfondeur, vEcran, 0.).r;
  vec4 fond = uVersMonde * vec4(vEcran * 2. - 1., 1., 1.);
  vec3 rayon = fond.xyz / fond.w * (uPlans.x / (uPlans.y - profondeur * (uPlans.y - uPlans.x)));
  float loin = length(rayon);
  vec3 vers = rayon / loin;
  float visible = min(loin, 160.);
  vec3 halo = vec3(0.);
  for (int i = 0; i < LAMPES; i++) {
    if (uLampes[i].w <= 0.) continue;
    vec3 versElle = uLampes[i].xyz - uOeil;
    float b = dot(versElle, vers);
    float h = sqrt(max(dot(versElle, versElle) - b * b, .12));
    float voile = smoothstep(3.2, .7, h / uLampes[i].w * 3.);
    if (voile <= 0.) continue;
    float traverse = (atan((visible - b) / h) + atan(b / h)) / h;
    halo += uCouleurs[i] * (i < FIXES ? 1. : .45) * traverse * voile;
  }
  couleur = vec4(halo, visible);
}
