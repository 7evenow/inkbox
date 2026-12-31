// Ce que tout corps a en commun pour son trait : de quelle pièce est ce point, et quel trait la borde.

in vec3 vPosition;
in vec3 vNormale;
flat in float vNumero;
flat in int vMatiere;
in vec3 vAuRepos;

uniform vec2 uReglage[MATIERES];  // où commence l'ombre, et la famille

out vec4 couleur;

float pieceDe(float numero) { return mod(numero, 256.); }

/** Famille 200 : au trait noir. 201 : les cheveux, au trait brun et plus fin. 202 : au trait noir même sur un tissu sombre. Voir `TRAITS` dans `moule.ts`. */
float familleDe(float numero) { return 200. + floor(numero / 256.); }

void tracer(float piece, float famille) {
  // Le point au repos : le grain de la matière y reste accroché. Et de quoi est faite cette pièce.
  forme = vec4(vAuRepos, uReglage[vMatiere].y);
  couleur = marquer(normalize(vNormale) * (gl_FrontFacing ? 1. : -1.), piece, famille);
}
