export const barkVertex = /* glsl */ `
  uniform float uG;
  uniform float uTime;
  attribute vec3 aCenter;
  attribute float aT;
  attribute float aStart;
  attribute float aDur;
  attribute float aDepth;
  attribute float aAng;
  attribute float aSeed;
  varying float vT;
  varying float vDepth;
  varying float vShow;
  varying float vFront;
  varying float vAng;
  varying float vSeed;
  varying vec3 vN;
  varying vec3 vView;
  varying float vY;
  varying vec3 vWP;
  void main() {
    float g = clamp((uG - aStart) / aDur, 0.0, 1.0);
    float k = g <= 0.0 ? 0.0 : clamp((g - aT) / 0.09, 0.0, 1.0);
    vec3 pos = mix(aCenter, position, k);
    vT = aT;
    vDepth = aDepth;
    vShow = k;
    vFront = (g > 0.0 && g < 0.999) ? (1.0 - k) * step(0.001, k) : 0.0;
    vAng = aAng;
    vSeed = aSeed;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vView = -mv.xyz;
    vY = pos.y;
    vWP = pos;
    gl_Position = projectionMatrix * mv;
  }
`;

export const barkFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFog;
  uniform vec3 uPulse;
  uniform float uTravel;
  uniform vec3 uPulseCol;
  varying vec3 vWP;
  varying float vT;
  varying float vDepth;
  varying float vShow;
  varying float vFront;
  varying float vAng;
  varying float vSeed;
  varying vec3 vN;
  varying vec3 vView;
  varying float vY;
  void main() {
    if (vShow <= 0.001) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(vView);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    float rn = vDepth < 0.5 ? 11.0 : 7.0;
    float warp = sin(vT * 17.0 + vSeed * 2.0) * 1.3 + sin(vT * 41.0 + vAng * 9.0) * 0.4;
    float rid = 0.5 + 0.5 * sin(vAng * 6.2831 * rn + warp);
    float crack = smoothstep(0.0, 0.35, rid);
    float fine = 0.5 + 0.5 * sin(vT * 150.0 + vAng * 40.0 + vSeed);
    float tex = (0.6 + 0.4 * crack) * (0.88 + 0.12 * fine);
    vec3 dark = vec3(0.012, 0.022, 0.012);
    vec3 mid = vec3(0.19, 0.22, 0.11);
    vec3 em = vec3(0.22, 1.0, 0.52);
    vec3 gold = vec3(1.0, 0.78, 0.32);
    float diff = max(dot(n, normalize(vec3(-0.35, 0.75, 0.55))), 0.0);
    float fill = 0.5 + 0.5 * dot(n, vec3(0.3, -0.8, 0.2));
    float light = 0.15 + diff * 0.8 + fill * 0.2 + (rid - 0.5) * 0.3;
    vec3 col = mix(dark, mid, clamp(light, 0.0, 1.0)) * tex;
    col += vec3(0.02, 0.11, 0.05) * fill * tex;
    col += vec3(0.35, 0.5, 0.2) * pow(diff, 4.0) * 0.12 * crack;
    col = pow(col, vec3(1.7)) * 1.15;

    float strandCount = vDepth < 0.5 ? 5.0 : 3.0;
    float line = smoothstep(0.86, 1.0, sin(vAng * 6.2831 * strandCount + sin(vT * 9.0 + vSeed) * 1.5));
    float flow = pow(0.5 + 0.5 * sin(vT * 7.0 - uTime * 1.5 + vSeed * 3.0), 5.0);
    float flow2 = pow(0.5 + 0.5 * sin(vY * 0.35 - uTime * 0.9 + vSeed), 8.0);
    vec3 energy = mix(em, gold, clamp(flow2 + vT * 0.35, 0.0, 1.0));
    col += energy * line * (0.1 + 0.85 * flow) * (0.4 + 0.6 * (1.0 - crack));
    col += energy * fres * (0.2 + 0.2 * flow2);
    col += gold * vFront * 2.2;
    float pd = distance(vWP, uPulse);
    float pulseGlow = exp(-pd * pd / 8.0) * uTravel;
    col += uPulseCol * pulseGlow * 0.22;

    float f = smoothstep(70.0, 190.0, length(vView));
    col = mix(col, uFog, f);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const leafVertex = /* glsl */ `
  uniform float uG;
  uniform float uTime;
  uniform float uScale;
  uniform float uCalm;
  attribute float aStart;
  attribute float aSize;
  attribute float aSeed;
  varying float vA;
  varying float vMix;
  varying float vRot;
  varying float vTw;
  void main() {
    float g = smoothstep(aStart, aStart + 0.012, uG);
    vec3 p = position;
    p.y += sin(uTime * 0.5 + aSeed * 1.7) * 0.07;
    p.x += sin(uTime * 0.3 + aSeed) * 0.05;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(aSize * g * uScale / max(0.5, -mv.z) * 230.0, 34.0 * uScale);
    float nearFade = smoothstep(6.0, 20.0, -mv.z);
    vA = nearFade * (1.0 - uCalm * 0.6);
    vMix = fract(aSeed * 0.37);
    vRot = aSeed * 5.1 + sin(uTime * 0.6 + aSeed * 3.0) * 0.25;
    vTw = 0.5 + 0.5 * sin(uTime * 0.9 + aSeed * 3.0);
  }
`;

export const leafFragment = /* glsl */ `
  varying float vA;
  varying float vMix;
  varying float vRot;
  varying float vTw;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    if (hash(gl_FragCoord.xy) > vA) discard;
    vec2 uv = gl_PointCoord - 0.5;
    uv.y = -uv.y;
    float c = cos(vRot);
    float s = sin(vRot);
    uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
    float y = uv.y + 0.5;
    float w = 0.34 * pow(max(sin(3.14159 * y), 0.0), 0.7) * (1.0 - 0.25 * y);
    if (y < 0.02 || y > 0.98 || abs(uv.x) > w) discard;
    float rel = abs(uv.x) / max(w, 0.001);
    vec3 emerald = vec3(0.08, 0.8, 0.36);
    vec3 gold = vec3(1.0, 0.76, 0.28);
    vec3 base = mix(emerald, gold, smoothstep(0.6, 1.0, vMix));
    vec3 col = base * (0.5 + 0.7 * (1.0 - rel)) * (0.75 + 0.5 * vTw);
    float rib = step(abs(uv.x), 0.016) + step(abs(abs(uv.x) - 0.09 * (1.0 - y) - 0.02), 0.008) * 0.0;
    col += base * rib * 0.9;
    col *= 0.6 + 0.6 * y;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const flyVertex = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  uniform float uCalm;
  attribute float aSeed;
  varying float vA;
  varying float vMix;
  void main() {
    vec3 p = position;
    p.y += mod(uTime * (0.35 + fract(aSeed) * 0.5) + aSeed * 9.0, 60.0) - 10.0;
    p.x += sin(uTime * 0.3 + aSeed * 7.0) * 1.4;
    p.z += cos(uTime * 0.27 + aSeed * 5.0) * 1.4;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uScale * (0.6 + fract(aSeed * 3.3) * 1.0) / max(0.5, -mv.z) * 90.0;
    vA = (0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * 1.1 + aSeed * 11.0))) * smoothstep(5.0, 16.0, -mv.z) * (1.0 - uCalm * 0.7);
    vMix = fract(aSeed * 1.7);
  }
`;

export const flyFragment = /* glsl */ `
  varying float vA;
  varying float vMix;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    vec3 c = mix(vec3(0.4, 1.0, 0.65), vec3(1.0, 0.85, 0.45), step(0.6, vMix));
    gl_FragColor = vec4(c, a * a * vA * 0.75);
  }
`;

export const strandVertex = /* glsl */ `
  uniform float uG;
  uniform float uTime;
  uniform float uScale;
  uniform float uCalm;
  attribute float aU;
  attribute float aSeed;
  attribute float aStart;
  varying float vA;
  varying float vMix;
  void main() {
    float g = smoothstep(aStart, aStart + 0.03, uG);
    float pulse = pow(0.5 + 0.5 * sin(aU * 20.0 - uTime * (1.0 + fract(aSeed) * 0.8) + aSeed * 5.0), 7.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = g * (0.8 + pulse * 2.4) * uScale / max(0.5, -mv.z) * 150.0;
    vA = g * (0.1 + 0.9 * pulse) * (1.0 - smoothstep(0.82, 1.0, aU)) * smoothstep(0.0, 0.05, aU) * smoothstep(5.0, 16.0, -mv.z) * (1.0 - uCalm * 0.5);
    vMix = fract(aSeed * 0.73);
  }
`;

export const strandFragment = /* glsl */ `
  varying float vA;
  varying float vMix;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    vec3 c = mix(vec3(0.3, 1.0, 0.6), vec3(1.0, 0.85, 0.4), smoothstep(0.35, 0.8, vMix));
    gl_FragColor = vec4(c, a * a * vA);
  }
`;

export const nebulaVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const nebulaFragment = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z
    );
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.03 + 11.7;
      a *= 0.5;
    }
    return v;
  }
  void main() {
    vec3 d = normalize(vDir);
    float t = uTime * 0.015;
    float n1 = fbm(d * 2.2 + vec3(t, 0.0, -t));
    float n2 = fbm(d * 4.5 - vec3(0.0, t * 1.5, t));
    float cloud = smoothstep(0.42, 0.85, n1) * (0.5 + 0.5 * n2);
    float horizon = 1.0 - abs(d.y);
    vec3 base = vec3(0.004, 0.02, 0.014);
    vec3 green = vec3(0.02, 0.22, 0.11);
    vec3 gold = vec3(0.3, 0.2, 0.04);
    vec3 col = base + green * cloud * (0.5 + 0.8 * horizon) + gold * smoothstep(0.6, 0.95, n2) * cloud * 0.5;
    col += vec3(0.02, 0.14, 0.07) * pow(max(d.y, 0.0), 3.0) * 0.6;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const rayVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vAng;
  void main() {
    vUv = uv;
    vAng = atan(position.z, position.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const rayFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vAng;
  void main() {
    float stripes = 0.5 + 0.5 * sin(vAng * 9.0 + uTime * 0.12);
    stripes *= 0.5 + 0.5 * sin(vAng * 17.0 - uTime * 0.09 + 1.3);
    float fade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
    float a = pow(stripes, 1.5) * fade * uOpacity;
    gl_FragColor = vec4(vec3(0.5, 1.0, 0.65) * 0.9 + vec3(0.4, 0.25, 0.0) * (1.0 - vUv.y), a);
  }
`;
