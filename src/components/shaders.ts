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

