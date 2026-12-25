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

export const trailMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uHead: { value: 0 }, uOn: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 aTangent;
      attribute vec2 aInfo;
      uniform float uHead;
      varying float vK;
      varying float vSide;
      varying float vU;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 t = normalize(normalMatrix * aTangent);
        vec3 side = normalize(cross(t, normalize(mv.xyz)) + vec3(1e-5));
        float back = uHead - aInfo.y;
        vK = back < 0.0 ? 0.0 : exp(-back * 7.0);
        mv.xyz += side * aInfo.x * (0.02 + 0.2 * vK);
        vSide = aInfo.x;
        vU = aInfo.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOn;
      uniform float uTime;
      varying float vK;
      varying float vSide;
      varying float vU;
      void main() {
        float soft = pow(clamp(1.0 - abs(vSide), 0.0, 1.0), 1.6);
        float shimmer = 0.75 + 0.25 * sin(vU * 160.0 - uTime * 9.0);
        gl_FragColor = vec4(mix(vec3(0.3, 1.0, 0.6), vec3(1.0, 0.86, 0.55), vK) * soft * shimmer * vK * uOn * 1.5, 1.0);
      }`,
  });

const billboard = `
  uniform float uSize;
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 2.0;
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * uSize;
    gl_Position = projectionMatrix * mv;
  }
`;

export const coreMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: 11 }, uBeat: { value: 0 }, uTime: { value: 0 }, uOn: { value: 1 } },
    vertexShader: billboard,
    fragmentShader: `
      uniform float uBeat;
      uniform float uTime;
      uniform float uOn;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 q = vUv * 5.5;
        float r = length(q);
        vec2 dir = q / max(r, 0.001);
        float swell = 1.0 + 0.16 * uBeat;
        float k = r / swell;
        float licks = noise(dir * 2.6 + vec2(0.0, uTime * 0.25) - r * 0.35) * 0.6 + noise(dir * 7.0 - vec2(uTime * 0.4, 0.0) - r * 0.9) * 0.4;
        float threads = pow(1.0 - abs(2.0 * noise(vec2(atan(q.y, abs(q.x)) * 5.0, k * 1.6 - uTime * 0.7)) - 1.0), 5.0);
        float body = exp(-k * k * 3.4);
        float flame = exp(-k * (2.9 - 1.5 * licks));
        float cells = 0.65 + 0.35 * noise(q * 5.0 + uTime * 0.6);
        vec3 col = vec3(1.0, 0.9, 0.66) * body * cells * (0.95 + 0.5 * uBeat);
        col += vec3(1.0, 0.62, 0.24) * flame * (0.62 + 0.4 * uBeat);
        col += vec3(0.55, 1.0, 0.62) * threads * exp(-k * 1.25) * 0.4;
        col += vec3(1.0, 0.66, 0.3) * exp(-r * 0.95) * (0.1 + 0.14 * uBeat);
        gl_FragColor = vec4(col * smoothstep(5.5, 3.2, r) * uOn, 1.0);
      }`,
  });

export const runeMaterial = (map: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uMap: { value: map }, uTime: { value: 0 }, uOn: { value: 0 }, uBeat: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      varying float vFace;
      void main() {
        vUv = uv;
        vFace = normalize(normalMatrix * normal).z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOn;
      uniform float uBeat;
      varying vec2 vUv;
      varying float vFace;
      void main() {
        vec4 ink = texture2D(uMap, vec2(gl_FrontFacing ? vUv.x : 1.0 - vUv.x, vUv.y));
        float a = ink.a;
        float dear = step(ink.g, 0.5) * step(0.05, a);
        float sweep = pow(0.5 + 0.5 * sin(vUv.x * 18.85 - uTime * 0.9), 6.0);
        vec3 col = mix(vec3(1.0, 0.8, 0.42) * (0.4 + 1.3 * sweep), vec3(1.0, 0.34, 0.5) * (0.7 + 1.1 * uBeat), dear);
        gl_FragColor = vec4(col * a * smoothstep(0.02, 0.45, abs(vFace)) * uOn, 1.0);
      }`,
  });

export const sparkMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: 5 }, uOn: { value: 0 }, uTime: { value: 0 } },
    vertexShader: billboard,
    fragmentShader: `
      uniform float uOn;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float core = smoothstep(0.09, 0.04, r);
        float glow = exp(-r * 7.0) * smoothstep(1.0, 0.5, r);
        float ray = exp(-abs(vUv.x) * 38.0) * exp(-abs(vUv.y) * 5.0) + exp(-abs(vUv.y) * 38.0) * exp(-abs(vUv.x) * 5.0);
        gl_FragColor = vec4((vec3(1.0, 0.95, 0.82) * core * 1.8 + vec3(1.0, 0.78, 0.4) * (glow * 0.75 + ray * 0.3)) * uOn, 1.0);
      }`,
  });

export const orbMaterial = (accent: THREE.Color, seed: number) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uSize: { value: 5.4 }, uWake: { value: 0.15 }, uTime: { value: 0 }, uSeed: { value: seed }, uAccent: { value: accent }, uOn: { value: 1 } },
    vertexShader: billboard,
    fragmentShader: `
      uniform float uWake;
      uniform float uTime;
      uniform float uSeed;
      uniform float uOn;
      uniform vec3 uAccent;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 q = vUv * 2.7;
        float r = length(q);
        float edge = fwidth(r) * 1.5;
        float disc = 1.0 - smoothstep(1.0 - edge, 1.0, r);
        float z = sqrt(max(0.0, 1.0 - r * r));
        vec3 col = vec3(0.0);
        for (int i = 0; i < 3; i++) {
          float f = float(i);
          vec2 p = q * (1.15 + f * 0.75) / (0.75 + z * (0.5 + f * 0.28));
          float a = uTime * (0.05 + 0.03 * f) + uSeed * 20.0 + f * 2.1;
          p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
          float warp = noise(p * 1.7 + f * 7.0 + uTime * 0.06);
          float n = noise(p * 2.4 + warp * 2.6 + uSeed * 50.0);
          float vein = pow(1.0 - abs(2.0 * n - 1.0), 7.0);
          col += mix(uAccent, vec3(1.0, 0.95, 0.85), 0.12 + 0.2 * f) * (vein * 0.55 + n * n * 0.14) * (1.0 - f * 0.22);
          col += uAccent * pow(noise(p * 6.0 + f * 31.0 - uTime * 0.05), 3.0) * 0.4;
        }
        col *= disc * (0.25 + 0.95 * uWake) * (0.35 + 0.65 * z);
        float fres = pow(1.0 - z, 3.4) * disc;
        col += mix(uAccent, vec3(1.0), 0.35) * fres * (0.28 + 0.7 * uWake);
        vec3 n3 = vec3(q, z);
        float shine = pow(max(0.0, dot(n3, normalize(vec3(-0.5, 0.65, 0.75)))), 60.0) * disc;
        col += vec3(0.9, 1.0, 0.95) * shine * 0.55;
        col += uAccent * exp(-r * 3.4) * disc * uWake * 0.7;
        col += uAccent * exp(-max(0.0, r - 1.0) * 2.8) * (1.0 - disc) * smoothstep(2.7, 1.5, r) * (0.07 + 0.3 * uWake);
        gl_FragColor = vec4(col * uOn, disc * 0.9 * uOn);
      }`,
  });

export const glowMaterial = (accent: THREE.Color) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: 9 }, uAccent: { value: accent }, uOn: { value: 0 } },
    vertexShader: billboard,
    fragmentShader: `
      uniform vec3 uAccent;
      uniform float uOn;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float a = (exp(-r * r * 38.0) * 0.9 + exp(-r * 5.0) * 0.55) * smoothstep(1.0, 0.45, r);
        gl_FragColor = vec4(mix(uAccent, vec3(1.0), exp(-r * r * 90.0) * 0.45) * a * uOn, 1.0);
      }`,
  });

export const skyMaterial = () =>
  new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    side: THREE.BackSide,
    uniforms: { uA: { value: BG }, uB: { value: new THREE.Color("#06351f") }, uC: { value: new THREE.Color("#3a2408") }, uGlow: { value: 1 } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      uniform vec3 uA;
      uniform vec3 uB;
      uniform vec3 uC;
      uniform float uGlow;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float band = exp(-pow(d.y * 2.3 - 0.25 + 0.2 * sin(d.x * 3.0 + 1.0), 2.0));
        float cloud = 0.5 + 0.5 * sin(d.x * 4.0 + 2.0 * sin(d.y * 5.0 + d.z * 3.0));
        vec3 col = uA + uB * band * (0.4 + 0.6 * cloud) * uGlow;
        col += uC * exp(-pow((d.y + 0.18) * 5.0, 2.0)) * 0.55 * uGlow;
        col += (hash(gl_FragCoord.xy) - 0.5) / 180.0;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });

export const dustMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 500 }, uOn: { value: 1 }, uAlt: { value: new THREE.Color(1, 0.8, 0.4) } },
    vertexShader: `
      uniform float uTime;
      uniform float uScale;
      uniform vec3 uAlt;
      attribute vec4 aSeed;
      varying vec3 vCol;
      void main() {
        vec3 p = position;
        p.y += mod(uTime * (0.15 + aSeed.x * 0.4) + aSeed.y * 40.0, 40.0) - 20.0;
        p.x += sin(uTime * 0.3 + aSeed.z * 20.0) * 0.8;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float edge = smoothstep(20.0, 14.0, abs(p.y - position.y));
        float near = smoothstep(1.0, 5.0, -mv.z);
        vCol = mix(vec3(0.3, 1.0, 0.6), uAlt, step(0.6, aSeed.w)) * edge * near * (0.4 + 0.6 * sin(uTime * 1.5 + aSeed.z * 30.0));
        gl_PointSize = clamp((0.05 + aSeed.x * 0.09) * uScale / -mv.z, 1.0, 14.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOn;
      varying vec3 vCol;
      void main() {
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(max(vCol, 0.0) * a * a * uOn, 1.0);
      }`,
  });
