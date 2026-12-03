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
  uniform vec2 aperture;
  uniform float slitBottom;
  uniform float floorHeight;
  varying float surfaceKind;
  varying vec3 scenePosition;
  varying vec3 baseColor;

  void main() {
    vec3 p = scenePosition;
    vec3 color = baseColor;
    float opacity = 1.0;
    vec3 gold = vec3(1.0, 0.64, 0.27);
    float y = clamp((p.y - slitBottom) / aperture.y, 0.0, 1.0);

    if (surfaceKind < 0.5) {
      float center = 1.0 - smoothstep(0.10, 1.0, abs(p.x / aperture.x));
      vec3 light = mix(vec3(0.99, 0.96, 0.84), vec3(0.96, 0.78, 0.46), smoothstep(0.0, 0.32, y));
      light = mix(light, vec3(1.0, 0.96, 0.83), smoothstep(0.19, 0.66, y));
      light = mix(light, vec3(0.94, 0.94, 0.90), smoothstep(0.51, 0.82, y));
      float shade = smoothstep(0.72, 1.0, y);
      light = mix(light, vec3(0.20, 0.22, 0.24), shade * shade);
      color = pow(light * (0.88 + 0.12 * center), vec3(2.2));
    } else if (surfaceKind < 1.5) {
      float edge = exp(-max(abs(p.x) - aperture.x, 0.0) * 1.08);
      float nearFloor = exp(-max(p.y - floorHeight, 0.0) * 0.45);
      color += gold * edge * (0.017 + nearFloor * 0.044);
    } else if (surfaceKind < 2.5) {
      float depth = max(p.z, 0.0);
      float width = aperture.x + depth * 0.23;
      float across = p.x / width;
      float streak = exp(-across * across - depth * 1.08) * (1.0 - smoothstep(0.46, 1.62, depth));
      float bounce = exp(-abs(p.x) * 0.37 - abs(p.z) * 0.84);
      color += gold * (streak * 0.42 + bounce * 0.009) * smoothstep(-1.1, 0.12, p.z);
    } else {
      float aboveFloor = p.y - floorHeight;
      float horizontal = exp(-abs(p.x) * 0.10);
      float midFog = (aboveFloor - 2.6) * 0.38;
      float bands = 0.78 + 0.14 * sin(aboveFloor * 1.68 + p.x * 0.41)
                         + 0.08 * sin(aboveFloor * 3.75 - p.x * 0.82);
      float lowFog = horizontal * exp(-midFog * midFog) * bands;
      float slitEdge = max(abs(p.x) - aperture.x, 0.0);
      float halo = exp(-slitEdge * 1.42) * (0.30 + 0.70 * exp(-midFog * midFog));
      float outsideSlit = smoothstep(aperture.x - 0.013, aperture.x + 0.06, abs(p.x));
      color = gold * 0.38;
      opacity = (lowFog * 0.21 + halo * 0.30) * outsideSlit;
    }

    gl_FragColor = vec4(color, opacity);
    #include <colorspace_fragment>
  }
`
