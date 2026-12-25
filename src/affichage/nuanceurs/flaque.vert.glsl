in float bord;  // 0 au milieu, 1 au bord

out vec3 vPosition;
out float vBord;

void main() {
  vPosition = position;
  vBord = bord;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
