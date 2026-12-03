export const surfaceVertex = /* glsl */ `
  varying vec3 surfacePosition;
  varying vec3 surfaceNormal;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    surfacePosition = world.xyz;
    surfaceNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const grain = /* glsl */ `
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 offset = fract(p);
    vec2 blend = offset * offset * (3.0 - 2.0 * offset);
    return mix(
      mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x),
      mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), blend.x),
      blend.y
    );
  }
`

export const concreteFragment = /* glsl */ `
  uniform vec2 opening;
  varying vec3 surfacePosition;
  varying vec3 surfaceNormal;
  ${grain}

  void main() {
    vec3 p = surfacePosition;
    float isFront = step(0.5, surfaceNormal.z);
    vec2 texturePosition = mix(p.zy, p.xy, isFront);
    float roughness = noise(texturePosition * 34.0) * 0.24 + noise(texturePosition * 2.3) * 0.24 + 0.72;
    vec3 concrete = vec3(0.006, 0.007, 0.008);
    concrete *= (0.35 + 0.86 * exp(-length(vec2(p.x * 0.18, (p.y - 2.3) * 0.39)))) * roughness;
    float heightFromOpening = max(p.y - opening.y, 0.0);
    float distanceFromOpening = length(vec2(max(abs(p.x) - opening.x, 0.0), heightFromOpening));
    float glowOnWall = exp(-distanceFromOpening * 4.6) * 0.024;
    float glowInRecess = mix(0.015, 0.39, smoothstep(0.02, 0.95, -p.z));
    float seam = 1.0 - smoothstep(0.004, 0.016, abs(mod(p.x + 1.4, 3.15) - 1.575));
    concrete *= 1.0 - isFront * seam * 0.42;
    vec3 reflectedLight = vec3(1.0, 0.63, 0.32) * mix(glowInRecess, glowOnWall, isFront);
    gl_FragColor = vec4(concrete + reflectedLight * roughness, 1.0);
    #include <colorspace_fragment>
  }
`

export const floorFragment = /* glsl */ `
  uniform vec2 opening;
  varying vec3 surfacePosition;
  ${grain}

  void main() {
    vec2 p = surfacePosition.xz;
    float depth = max(p.y, 0.0);
    float beamWidth = opening.x + depth * 0.37;
    float edge = 0.06 + depth * 0.14;
    float inBeam = 1.0 - smoothstep(beamWidth - edge, beamWidth + edge, abs(p.x));
    float material = noise(p * 93.0) * 0.25 + noise(p * 5.0) * 0.35 + 0.55;
    float fineGrain = hash(floor(p * 256.0)) * 0.09;
    float wash = exp(-depth * 0.72) * inBeam;
    float reflection = exp(-abs(p.x) / (opening.x * (1.0 + depth * 0.19)) * 2.15);
    float bounce = exp(-length(vec2(p.x * 1.3, depth * 0.65))) * 0.014;
    vec3 concrete = vec3(0.006, 0.007, 0.009) * (material + fineGrain);
    vec3 scattered = vec3(1.0, 0.61, 0.28) * (wash * 0.16 + bounce);
    vec3 reflected = vec3(1.0, 0.75, 0.45) * reflection * exp(-depth * 0.48) * 0.31;
    gl_FragColor = vec4(concrete + (scattered + reflected) * (material + fineGrain), 1.0);
    #include <colorspace_fragment>
  }
`

export const lightVertex = /* glsl */ `
  varying vec2 lightUv;
  void main() {
    lightUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const sourceFragment = /* glsl */ `
  varying vec2 lightUv;
  void main() {
    float core = 1.0 - smoothstep(0.0, 0.52, abs(lightUv.x - 0.5));
    float vertical = smoothstep(0.0, 0.8, lightUv.y);
    vec3 color = mix(vec3(1.0, 0.57, 0.26), vec3(1.0, 0.95, 0.80), core * 0.75 + vertical * 0.25);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

export const haloFragment = /* glsl */ `
  uniform vec2 opening;
  uniform vec2 size;
  varying vec2 lightUv;
  void main() {
    vec2 p = (lightUv - 0.5) * size;
    vec2 outside = max(abs(p) - vec2(opening.x, opening.y * 0.5), vec2(0.0));
    float distanceFromOpening = length(outside);
    float glow = exp(-distanceFromOpening * 9.0) * 0.18 + exp(-distanceFromOpening * 2.9) * 0.065;
    vec2 fade = 1.0 - smoothstep(vec2(0.33), vec2(0.5), abs(lightUv - 0.5));
    gl_FragColor = vec4(1.0, 0.60, 0.27, glow * fade.x * fade.y);
    #include <colorspace_fragment>
  }
`
