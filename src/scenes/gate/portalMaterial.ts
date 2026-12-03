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

  float stripe(float distanceFromCenter, float radius) {
    return 1.0 - smoothstep(radius, radius + max(fwidth(distanceFromCenter), 0.001), distanceFromCenter);
  }

  void main() {
    vec3 p = scenePosition;
    vec3 color = baseColor;
    float opacity = 1.0;
    vec3 cyan = vec3(0.14, 0.78, 1.0);
    vec3 indigo = vec3(0.22, 0.34, 1.0);
    vec2 beyondOpening = max(abs(vec2(p.x, p.y - opening.y * 0.5)) - vec2(opening.x, opening.y * 0.5), 0.0);
    float distanceFromOpening = length(beyondOpening);

    if (surfaceKind < 0.5) {
      color += indigo * exp(-distanceFromOpening * 0.7) * 0.025;
    } else if (surfaceKind < 1.5) {
      float inset = opening.x + 0.47 + 0.24 * smoothstep(2.65, 2.96, p.y);
      float circuit = stripe(abs(abs(p.x) - inset), 0.004);
      float heightMask = smoothstep(0.12, 0.45, p.y) * (1.0 - smoothstep(opening.y - 0.54, opening.y - 0.28, p.y));
      float junction = stripe(abs(p.y - 1.1), 0.025) + stripe(abs(p.y - 3.38), 0.025);
      float terminals = stripe(abs(abs(p.x) - inset - 0.04), 0.035) * junction;
      color += vec3(0.007, 0.012, 0.018) * grid(p.xy);
      color += cyan * (circuit * 0.055 + terminals * 0.15) * heightMask;
      color += cyan * exp(-distanceFromOpening * 3.6) * 0.039;
      opacity = 0.86;
    } else if (surfaceKind < 2.5) {
      float depth = max(p.z, 0.0);
      float width = opening.x + depth * 0.43;
      float spill = exp(-abs(p.x / width) * 2.1 - depth * 0.59);
      float laneDistance = abs(abs(p.x) - (opening.x + 0.27 + depth * 0.085));
      float lane = stripe(laneDistance, 0.008);
      float signal = 1.0 - smoothstep(0.14, 0.24, abs(fract(depth * 1.3) - 0.5));
      color += vec3(0.009, 0.016, 0.026) * grid(p.xz);
      color += cyan * (spill * 0.125 + lane * (0.035 + signal * 0.19) * exp(-depth * 0.22));
    } else if (surfaceKind < 3.5) {
      color += cyan * smoothstep(0.0, 0.55, -p.z) * 0.08;
    } else if (surfaceKind < 4.5) {
      color = mix(cyan, indigo, smoothstep(0.7, 1.9, abs(p.x))) * 0.25;
      opacity = 0.17 * exp(-distanceFromOpening * 2.45) * smoothstep(0.0, 0.35, p.y);
    } else if (surfaceKind < 5.5) {
      float bevel = 1.0 - smoothstep(0.03, 0.15, distanceFromOpening);
      float rail = stripe(abs(distanceFromOpening - 0.041), 0.005);
      float segment = smoothstep(0.025, 0.07, abs(fract(p.y * 1.45) - 0.5));
      color *= 0.65 + bevel * 1.2;
      color += cyan * (bevel * 0.024 + rail * segment * 0.55);
    } else {
      float x = p.x / opening.x;
      float height = clamp(p.y / opening.y, 0.0, 1.0);
      float center = 1.0 - smoothstep(0.05, 0.95, abs(x));
      float ribbonA = stripe(abs(x - sin(height * 7.0 + 0.3) * 0.23 - 0.31), 0.012);
      float ribbonB = stripe(abs(x + sin(height * 5.7) * 0.18 + 0.31), 0.012);
      float scan = stripe(abs(fract(height * 35.0) - 0.5), 0.022);
      vec3 deepBlue = mix(vec3(0.075, 0.20, 0.49), vec3(0.12, 0.53, 0.76), height);
      color = mix(deepBlue, vec3(0.46, 0.92, 1.0), center * 0.80);
      color += vec3(0.35, 0.95, 1.0) * ((ribbonA + ribbonB) * 0.20 + scan * 0.034);
    }

    gl_FragColor = vec4(color, opacity);
    #include <colorspace_fragment>
  }
`
