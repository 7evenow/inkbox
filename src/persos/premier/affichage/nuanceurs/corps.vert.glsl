in vec4 membre;  // sa place au repos, et à quelle distance du poignet, vers le coude : la gauche, puis la droite 10 m plus loin. Une jambe : 20 m, et sa hauteur

uniform vec4 uMasse;  // le cœur de la masse d'encre, et de 0 à 1 à quel point il s'y est fondu
uniform float uPieds;

out vec4 vMembre;
flat out float vLequel;  // 0 : son bras gauche, 1 : le droit, 2 : une jambe, 3 : le reste. Le même pour tout un triangle : à l'épaule, entre deux, rien ne se troue
out vec2 vMeche;  // sur sa crinière : où, le long de la mèche, de 0 à 1, puis en travers. Ailleurs, zéro

void main() {
  vec3 la = suivre();
  if (uMasse.w > 0.) {
    // Il coule dans la masse, les pieds d'abord, la tête en dernier.
    float haut = clamp((la.y - uPieds) / 1.8, 0., 1.);
    la = mix(la, uMasse.xyz, smoothstep(haut * .45, haut * .45 + .5, uMasse.w));
  }
  vMembre = membre;
  vLequel = min(floor((membre.w + 5.) / 10.), 3.);
  vMeche = uv;
  poser(la);
}
