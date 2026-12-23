out vec2 vEcran;

void main() {
  vEcran = uv;
  gl_Position = vec4(position.xy, 1., 1.);
}
