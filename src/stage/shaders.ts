import * as THREE from "three";

export const RED = new THREE.Color("#ff3b2f");
export const NIGHT = new THREE.Color("#0a0a0b");

const vertex = /* glsl */ `
  varying vec2 vUv; varying vec3 vWorld; varying float vFar;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 view = viewMatrix * world;
    vFar = -view.z;
    gl_Position = projectionMatrix * view;
  }`;

const make = (uniforms: Record<string, THREE.IUniform>, fragment: string, options: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vWorld; varying float vFar;\n${fragment}`,
    toneMapped: false,
    ...options,
  });

/** A still inside a letter. It wipes in with the playhead and fades when it has passed. */
export const letterFace = (map: THREE.Texture, aspect: number, head: THREE.IUniform<number>, mirror = false) =>
  make(
    { map: { value: map }, uAspect: { value: aspect }, uHead: head, uShow: { value: 0 }, uAll: { value: 0 }, uMirror: { value: mirror ? 1 : 0 } },
    /* glsl */ `
    uniform sampler2D map; uniform float uAspect, uHead, uShow, uAll, uMirror;
    void main() {
      // Cover: the middle of the picture, cropped to the letter's shape.
      vec2 uv = vUv - 0.5;
      if (uAspect > 1.0) uv.x /= uAspect; else uv.y *= uAspect;
      vec3 c = texture2D(map, uv * 0.94 + 0.5).rgb;
      c = pow(c, vec3(0.78)) * 1.55 + 0.02;
      float behind = max(smoothstep(uHead + 0.015, uHead - 0.015, vWorld.x), uAll);
      float a = uShow * behind;
      if (uMirror > 0.5) { c *= 0.2; a *= exp(vWorld.y * 1.7) * step(vWorld.y, 0.0); }
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
    { transparent: true, depthWrite: false, side: mirror ? THREE.DoubleSide : THREE.FrontSide },
  );

/**
 * A screen in the room, or its reflection. One film can roll into the next like
 * a strip through a projector, and the picture can fall out of focus.
 * An upright film on the wide main screen stays whole, inside its own soft copy.
 */
export const screenFace = (map: THREE.Texture, { main = false, tall = false, mirror = false, fall = 0.75 }) =>
  make(
    {
      map: { value: map }, next: { value: map }, uRun: { value: 0 }, uLight: { value: 0 }, uBlur: { value: 0 },
      uTall: { value: tall ? 1 : 0 }, uTallNext: { value: 0 },
    },
    /* glsl */ `
    uniform sampler2D map, next; uniform float uRun, uLight, uBlur, uTall, uTallNext;
    vec3 soft(sampler2D m, vec2 uv, float l) {
      vec2 s = exp2(l) * 0.95 / vec2(textureSize(m, 0));
      vec3 c = vec3(0.0);
      for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++)
        c += textureLod(m, clamp(uv + vec2(x, y) * s, 0.0, 1.0), l).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);
      return c / 16.0;
    }
    vec3 film(sampler2D m, vec2 uv, float upright, float l, vec2 dx, vec2 dy) {
      float shade = 1.0;
      if (upright > 0.5) {
        const float K = 256.0 / 81.0;
        float x = (uv.x - 0.5) * K + 0.5;
        if (x < 0.0 || x > 1.0) { uv.y = (uv.y - 0.5) / K + 0.5; l = 5.4; shade = 0.26; }
        else { uv.x = x; dx.x *= K; dy.x *= K; }
      }
      vec3 c = textureGrad(m, uv, dx, dy).rgb;
      if (l > 0.05) c = soft(m, uv, l);
      return c * shade;
    }
    void main() {
      float l = uBlur;
      ${mirror ? "l += min(4.2, 1.2 - vWorld.y * 1.5);" : ""}
      vec2 dx = dFdx(vUv), dy = dFdy(vUv);
      vec3 c = vec3(0.0);
      ${main ? `
      if (uRun <= 0.0) c = film(map, vUv, uTall, l, dx, dy);
      else {
        const float GAP = 0.06;
        float y = vUv.y - uRun * (1.0 + GAP), trail = uRun * (1.0 - uRun) * 0.2;
        for (int i = 0; i < 7; i++) {
          float v = y + (float(i) - 3.0) / 3.0 * trail;
          c += v >= 0.0 ? film(map, vec2(vUv.x, v), uTall, l, dx, dy) : v < -GAP ? film(next, vec2(vUv.x, v + 1.0 + GAP), uTallNext, l, dx, dy) : vec3(0.003);
        }
        c /= 7.0;
      }` : "c = film(map, vUv, 0.0, l, dx, dy);"}
      c *= uLight;
      ${mirror ? `c *= 0.15 * exp(vWorld.y * ${fall.toFixed(2)});` : ""}
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
    mirror ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } : {},
  );

/** The playhead: a sheet of red light, strongest at its front edge and at the floor. */
export const lightSheet = () =>
  make(
    { uPower: { value: 1 }, uTime: { value: 0 } },
    /* glsl */ `
    uniform float uPower, uTime;
    void main() {
      float deep = pow(1.0 - vUv.x, 1.6);
      float rise = 1.0 - smoothstep(0.55, 1.0, vUv.y);
      float haze = 0.82 + 0.18 * sin(vUv.x * 9.0 + vUv.y * 4.0 - uTime * 0.7) * sin(vUv.y * 11.0 + uTime * 0.45);
      float a = (deep * 0.3 + exp(-vUv.y * 7.0) * 0.2) * rise * haze;
      gl_FragColor = vec4(vec3(1.0, 0.045, 0.028) * a * uPower, 1.0);
      #include <colorspace_fragment>
    }`,
    { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending },
  );

/** Light that falls on the floor or on the wall, brightest in the middle. */
export const lightPool = (color: THREE.Color, power: number, sharp = 5) =>
  make(
    { uColor: { value: color.clone() }, uPower: { value: power }, uSharp: { value: sharp } },
    /* glsl */ `
    uniform vec3 uColor; uniform float uPower, uSharp;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float edge = max(0.0, 1.0 - dot(p, p));
      float a = exp(-dot(p, p) * uSharp) * edge;
      // A little noise keeps a dark gradient from showing bands.
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor = vec4(uColor * (a * uPower + (grain - 0.5) * 0.0025 * step(0.002, a)), 1.0);
      #include <colorspace_fragment>
    }`,
    { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
  );

/** Dust, invisible until the playhead lights it. */
export const dust = (head: THREE.IUniform<number>) =>
  new THREE.ShaderMaterial({
    uniforms: { uHead: head, uTime: { value: 0 }, uSize: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uHead, uTime, uSize; varying float vLit;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.16 + position.z * 3.0) * 0.4;
        p.y += sin(uTime * 0.21 + position.x * 2.0) * 0.18;
        vec4 world = modelMatrix * vec4(p, 1.0);
        float d = world.x - uHead;
        vLit = exp(-d * d * 1.5);
        vec4 view = viewMatrix * world;
        gl_Position = projectionMatrix * view;
        gl_PointSize = uSize * (0.6 + fract(position.x * 7.3)) * 26.0 / -view.z;
      }`,
    fragmentShader: /* glsl */ `
      varying float vLit;
      void main() {
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(mix(vec3(0.5), vec3(1.0, 0.3, 0.2), vLit) * a * (0.02 + vLit * 0.6), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });

/** A neon tube: a bright core in the site's red with its glow around it, or its reflection. Sizes are pixels of the window. */
export const neon = (mirror = false) =>
  make(
    { uSize: { value: new THREE.Vector2(1, 1) }, uTube: { value: new THREE.Vector2(1, 1) }, uGrow: { value: 1 }, uPower: { value: 0 } },
    /* glsl */ `
    uniform vec2 uSize, uTube; uniform float uGrow, uPower;
    void main() {
      vec2 p = (vUv - 0.5) * uSize;
      vec2 half_ = uTube * 0.5;
      float r = min(half_.x, half_.y);
      vec2 reach = max((half_ - r) * (half_.x > half_.y ? vec2(uGrow, 1.0) : vec2(1.0, uGrow)), 0.0);
      float d = length(max(abs(p) - reach, 0.0)) - r;
      float core = 1.0 - smoothstep(-0.8, 0.8, d);
      float hot = 1.0 - smoothstep(-r, -r * 0.1, d);
      float out_ = max(d, 0.0);
      float fade = (1.0 - smoothstep(30.0, 88.0, out_));
      float glow = (exp(-out_ * 0.22) * 0.42 + exp(-out_ * 0.06) * 0.16) * fade;
      vec3 red = vec3(1.0, 0.044, 0.028);
      vec3 c = mix(red, vec3(1.0, 0.52, 0.42), hot * 0.75) * core + red * glow * (1.0 - core);
      ${mirror ? "c *= 0.5 * exp(vWorld.y * 0.9) * step(vWorld.y, 0.0);" : ""}
      gl_FragColor = vec4(c * uPower, 1.0);
      #include <colorspace_fragment>
    }`,
    { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: mirror ? THREE.DoubleSide : THREE.FrontSide },
  );
