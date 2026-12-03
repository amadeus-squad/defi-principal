export const portalVertex = /* glsl */ `
  attribute float surface;
  varying float surfaceKind;
  varying vec3 scenePosition;
  varying vec3 baseColor;

  void main() {
    surfaceKind = surface;
    scenePosition = position;
    baseColor = color;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const portalFragment = /* glsl */ `
  uniform vec2 opening;
  varying float surfaceKind;
  varying vec3 scenePosition;
  varying vec3 baseColor;

  float grid(vec2 position) {
    vec2 cells = position / 0.72;
    vec2 pixel = max(fwidth(cells), vec2(0.001));
    vec2 distanceToLine = abs(fract(cells + 0.5) - 0.5);
    vec2 lines = 1.0 - smoothstep(vec2(0.007), vec2(0.007) + pixel, distanceToLine);
    vec2 visibility = 1.0 - smoothstep(vec2(0.12), vec2(0.38), pixel);
    return max(lines.x * visibility.x, lines.y * visibility.y);
  }

  void main() {
    vec3 p = scenePosition;
    vec3 color = baseColor;
    float opacity = 1.0;
    vec3 warmLight = vec3(1.0, 0.68, 0.35);
    vec2 beyondOpening = max(abs(vec2(p.x, p.y - opening.y * 0.5)) - vec2(opening.x, opening.y * 0.5), 0.0);
    float distanceFromOpening = length(beyondOpening);

    if (surfaceKind < 0.5) {
      color += vec3(0.017, 0.021, 0.027) * exp(-distanceFromOpening * 0.8);
    } else if (surfaceKind < 1.5) {
      color += vec3(0.016, 0.021, 0.025) * grid(p.xy);
      color += warmLight * exp(-distanceFromOpening * 5.0) * 0.032;
      opacity = 0.86;
    } else if (surfaceKind < 2.5) {
      float depth = max(p.z, 0.0);
      float width = opening.x + depth * 0.43;
      float spill = exp(-abs(p.x / width) * 2.1 - depth * 0.59);
      color += vec3(0.02, 0.024, 0.028) * grid(p.xz);
      color += warmLight * spill * 0.16;
    } else if (surfaceKind > 3.5) {
      color = warmLight * 0.39;
      opacity = 0.14 * exp(-distanceFromOpening * 2.5) * smoothstep(0.0, 0.4, p.y);
    }

    gl_FragColor = vec4(color, opacity);
    #include <colorspace_fragment>
  }
`
