// Le trait du corps commun. La normal map de ses habits y entre : le look calcule ses ombres et ses reflets sur la direction notée ici.
uniform sampler2D uRelief;
uniform vec4 uCartes;

in vec2 vUv;
flat in vec2 vTissu;

void main() {
  float piece = pieceDe(vNumero), famille = familleDe(vNumero);
  tracer(piece, famille);
  vec3 pente = texture(uRelief, vUv).xyz * 2. - 1.;
  vec2 s1 = dFdx(vUv), s2 = dFdy(vUv);
  vec3 p1 = dFdx(vPosition), p2 = dFdy(vPosition);
  if (vTissu.x < .5 || uCartes.x <= 0.) return;
  // Le repère de la surface, tiré de l'écran : il suit les pans qui volent sans rien stocker de plus.
  vec3 n = normalize(vNormale) * (gl_FrontFacing ? 1. : -1.);
  vec3 a = cross(p2, n), b = cross(n, p1);
  vec3 t = a * s1.x + b * s2.x, u = a * s1.y + b * s2.y;
  float taille = max(dot(t, t), dot(u, u));
  if (taille <= 0.) return;
  t *= inversesqrt(taille);
  u *= inversesqrt(taille);
  couleur = marquer(normalize(t * pente.x * uCartes.x + u * pente.y * uCartes.x + n * pente.z), piece, famille);
}
