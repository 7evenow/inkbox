// Découpe l'image en carreaux, et dit lesquelles des lampes touchent chacun : un bit par lampe. Le look et les formes ne calculent que celles-là.
// Une lampe oubliée ferait un carré noir : en cas de doute, elle compte.

layout(location = 0) out highp uvec2 sortie;
uniform highp sampler2D uProf;
uniform mat4 uInvVP;
uniform vec4 uLampes[LAMPES];
uniform int uProches[LAMPES], uNombre;
uniform float uFlaque;

vec3 mondeDe(vec2 uv, float d) { vec4 w = uInvVP * vec4(uv * 2. - 1., d * 2. - 1., 1.); return w.xyz / w.w; }

void main() {
  ivec2 taille = textureSize(uProf, 0), coin = ivec2(gl_FragCoord.xy) * CARREAU;
  float pres = 1., loin = 0.;
  for (int j = 0; j < CARREAU; j++) for (int i = 0; i < CARREAU; i++) {
    float d = texelFetch(uProf, min(coin + ivec2(i, j), taille - 1), 0).r;
    if (d < 1.) { pres = min(pres, d); loin = max(loin, d); }
  }
  sortie = uvec2(0u);
  if (loin == 0.) return;   // que du ciel
  // La boîte qui contient tout ce que ce carreau montre, dans la ville.
  vec2 a = vec2(coin) / vec2(taille), b = vec2(coin + CARREAU) / vec2(taille);
  vec3 bas = vec3(1e9), haut = vec3(-1e9);
  for (int k = 0; k < 8; k++) {
    vec3 p = mondeDe(vec2((k & 1) == 0 ? a.x : b.x, (k & 2) == 0 ? a.y : b.y), (k & 4) == 0 ? pres : loin);
    bas = min(bas, p); haut = max(haut, p);
  }
  for (int j = 0; j < uNombre; j++) {
    int i = uProches[j];
    vec3 ecart = clamp(uLampes[i].xyz, bas, haut) - uLampes[i].xyz;
    float portee = uLampes[i].w * max(1.02, uFlaque) + .05;
    if (dot(ecart, ecart) >= portee * portee) continue;
    if (i < 32) sortie.x |= 1u << uint(i); else sortie.y |= 1u << uint(i - 32);
  }
}
