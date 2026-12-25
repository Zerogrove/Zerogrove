import * as THREE from "three";

const NOISE = `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

const ribbonVertex = `
  uniform float uPixel;
  uniform float uGrow;
  uniform float uVista;
  uniform vec3 uTone;
  attribute vec3 aTangent;
  attribute vec3 aTint;
  attribute vec4 aInfo;
  attribute float aLay;
  varying vec3 vTint;
  varying vec3 vWorld;
  varying vec3 vView;
  varying vec3 vAcross;
  varying vec3 vAlong;
  varying float vSide;
  varying float vDist;
  varying float vSeed;
  varying float vThin;
  varying float vLay;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    vec3 t = normalize(normalMatrix * aTangent);
    vec3 side = normalize(cross(t, normalize(mv.xyz)) + vec3(1e-5));
    float thick = aInfo.z * uGrow;
    float w = max(thick, uPixel * -mv.z * min(1.0, uGrow * 4.0));
    vThin = clamp(thick / max(w, 1e-5), 0.0, 1.0);
    vec3 facing = normalize(cross(side, t));
    facing *= -sign(dot(facing, mv.xyz));
    mv.xyz += (side * aInfo.x + facing * sqrt(max(0.0, 1.0 - aInfo.x * aInfo.x))) * w;
    vSide = aInfo.x;
    vDist = aInfo.y;
    vSeed = aInfo.w;
    vLay = aLay;
    vec3 dusk = mix(vec3(0.16, 1.0, 0.36), vec3(0.05, 0.62, 0.62), smoothstep(1.0, 9.0, world.y));
    dusk = mix(dusk, vec3(0.1, 0.24, 0.95), smoothstep(8.0, 22.0, world.y + abs(world.x) * 0.3));
    vTint = mix(aTint + uTone * step(dot(aTint, vec3(1.0)), 0.001), dusk, uVista * 0.58);
    vWorld = world.xyz;
    vView = mv.xyz;
    vAcross = side;
    vAlong = t;
    gl_Position = projectionMatrix * mv;
  }
`;

const ribbonUniforms = `
  uniform vec3 uFog;
  uniform vec3 uLight;
  uniform vec3 uLightColor;
  uniform float uLightOn;
  uniform float uTime;
  uniform float uBeatFront;
  uniform float uBeatOn;
  uniform float uReveal;
  uniform float uFinale;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uBoost;
  uniform float uCore;
  uniform float uVista;
  uniform vec3 uWarm;
  varying vec3 vTint;
  varying vec3 vWorld;
  varying vec3 vView;
  varying vec3 vAcross;
  varying vec3 vAlong;
  varying float vSide;
  varying float vDist;
  varying float vSeed;
  varying float vThin;
  varying float vLay;
`;

const ropeFragment = `
  ${ribbonUniforms}
  ${NOISE}
  void main() {
    float x = clamp(vSide, -0.999, 0.999);
    float z = sqrt(1.0 - x * x);
    float theta = asin(x);
    float lay = vDist * vLay * 1.25 + vSeed * 40.0;
    float ply = theta * 3.0 + lay;
    float blur = fwidth(ply);
    float sharp = 1.0 - smoothstep(0.7, 2.6, blur);
    float c = cos(ply);
    float s = sin(ply);
    float groove = pow(0.5 - 0.5 * c, 4.0) * sharp;
    float fine = 1.0 - smoothstep(0.12, 0.6, blur);
    float hair = noise(vec2(ply * 5.0 + theta * 4.0, vDist * vLay * 0.55 + vSeed * 90.0));
    float grain = noise(vec2(ply * 13.0, vDist * vLay * 1.9 + vSeed * 31.0));
    float fibre = mix(0.5, hair * 0.62 + grain * 0.38, fine);

    vec3 toEye = normalize(-vView);
    vec3 front = normalize(cross(vAcross, vAlong));
    front *= sign(dot(front, toEye));
    vec3 around = normalize(vAcross * z - front * x);
    vec3 n = normalize(vAcross * x + front * z + (around * 0.75 + vAlong * 0.3) * s * 0.75 * sharp + around * (fibre - 0.5) * 0.7 * fine);

    float d = abs(vDist);
    vec3 skin = mix(vTint * 0.1, vTint * 0.42 + 0.02, fibre) * mix(1.0, 0.45, groove);
    vec3 keyDir = normalize((viewMatrix * vec4(-0.45, 0.75, 0.55, 0.0)).xyz);
    vec3 col = skin * (0.1 + 0.62 * max(0.0, dot(n, keyDir)));
    float gloss = pow(max(0.0, dot(n, normalize(keyDir + toEye))), 34.0);
    col += (vTint * 0.5 + 0.2) * gloss * 0.32;

    vec3 core = (viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz - vView;
    float coreD = dot(core, core);
    float coreL = max(0.0, 0.3 + 0.7 * dot(n, core / sqrt(coreD + 0.001)));
    col += skin * vec3(1.0, 0.72, 0.38) * coreL * uCore * 13.0 / (1.0 + coreD * 0.55);

    vec3 lamp = (viewMatrix * vec4(uLight, 1.0)).xyz - vView;
    float lampD = dot(lamp, lamp);
    vec3 lampN = lamp / sqrt(lampD + 0.001);
    float lampL = max(0.0, 0.18 + 0.82 * dot(n, lampN));
    float lampG = pow(max(0.0, dot(n, normalize(lampN + toEye))), 26.0);
    col += uLightColor * uLightOn * (skin * lampL * 9.0 + lampG * 0.7) / (1.0 + lampD * 0.36);

    float run = fract(vDist * 0.03 - uTime * (0.07 + 0.08 * vSeed) + vSeed * 17.0);
    float flow = smoothstep(0.62, 0.94, run) * (1.0 - smoothstep(0.94, 1.0, run));
    float wave = (d - uBeatFront) * 0.3;
    float beat = exp(-wave * wave) * uBeatOn * exp(-d * 0.02);
    float vein = mix(0.3, groove, sharp);
    vec3 inner = mix(vTint, uWarm, 0.28 * beat + 0.15 * flow);
    col += inner * vein * (0.34 + 1.9 * flow + 1.5 * beat + 0.8 * uFinale);

    float ember = exp(-coreD * 0.011) * uVista;
    col *= 1.0 - 0.45 * uVista * (1.0 - ember);
    vec3 hot = mix(vec3(0.02, 0.62, 0.24), vec3(0.3, 1.0, 0.34), exp(-coreD * 0.05));
    col += hot * ember * (0.1 + 0.5 * fibre * z + 0.75 * vein) * (1.0 + 0.35 * uBeatOn * beat);

    float rim = pow(1.0 - z, 2.6);
    col += vTint * rim * (0.2 + 0.3 * uFinale);
    col *= mix(0.55, 1.0, z);
    col *= smoothstep(0.0, 7.0, uReveal - d) * uBoost;
    float fog = smoothstep(uFogNear, uFogFar, -vView.z);
    float ground = smoothstep(-34.0, -15.0, vWorld.y);
    gl_FragColor = vec4(mix(uFog, col + uFog * 0.6, (1.0 - fog) * mix(0.25, 1.0, vThin) * mix(0.3, 1.0, ground)), 1.0);
    #include <colorspace_fragment>
  }
`;

const threadFragment = `
  ${ribbonUniforms}
  void main() {
    float d = abs(vDist);
    float soft = exp(-vSide * vSide * 3.2) * (1.0 - vSide * vSide);
    float run = fract(vDist * 0.022 - uTime * (0.09 + 0.1 * vSeed) + vSeed * 17.0);
    float flow = smoothstep(0.5, 0.96, run) * (1.0 - smoothstep(0.96, 1.0, run));
    float wave = (d - uBeatFront) * 0.3;
    float beat = exp(-wave * wave) * uBeatOn * exp(-d * 0.02);
    vec3 col = vTint * (0.14 + 1.0 * flow + 0.6 * beat + 0.3 * uFinale);
    col += vec3(1.0, 0.92, 0.7) * pow(flow, 6.0) * 0.6;
    float fog = smoothstep(uFogNear, uFogFar, -vView.z);
    float close = smoothstep(1.5, 6.0, -vView.z);
    gl_FragColor = vec4(col * soft * vThin * (1.0 - fog) * close * uBoost * smoothstep(0.0, 7.0, uReveal - d) * smoothstep(-31.0, -12.0, vWorld.y), 1.0);
  }
`;

export const BG = new THREE.Color("#010a06");

export const ribbonMaterial = (kind: "rope" | "thread", boost = 1, near = 34, far = 118, fog = BG) =>
  new THREE.ShaderMaterial({
    vertexShader: ribbonVertex,
    fragmentShader: kind === "rope" ? ropeFragment : threadFragment,
    side: THREE.DoubleSide,
    ...(kind === "thread" ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}),
    uniforms: {
      uPixel: { value: 0.001 },
      uFog: { value: fog },
      uLight: { value: new THREE.Vector3() },
      uLightColor: { value: new THREE.Color("#ffd98a") },
      uLightOn: { value: 0 },
      uTime: { value: 0 },
      uBeatFront: { value: 0 },
      uBeatOn: { value: 0 },
      uReveal: { value: 0 },
      uFinale: { value: 0 },
      uFogNear: { value: near },
      uFogFar: { value: far },
      uBoost: { value: boost },
      uCore: { value: 0 },
      uGrow: { value: 1 },
      uVista: { value: 0 },
      uTone: { value: new THREE.Color(0, 0, 0) },
      uWarm: { value: new THREE.Color(1, 0.86, 0.56) },
    },
  });

