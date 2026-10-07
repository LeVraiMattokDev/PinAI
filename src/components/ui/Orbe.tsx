"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Color, Mesh, Program, RenderTarget, Renderer, Triangle } from "ogl";

/**
 * La boule de verre de la dictée : des brins de lumière ondulent dedans, et
 * s'agitent quand on parle.
 *
 * Adapté de Strands (React Bits) : mêmes shaders, mode verre toujours actif,
 * couleurs de PinAI. Les réglages ne changent pas pendant l'écoute ; seul le
 * niveau de la voix bouge, lu dans une référence à chaque image plutôt que
 * passé en prop, pour ne pas rendre React soixante fois par seconde.
 * Chargé à la demande : WebGL et ogl ne pèsent que sur qui dicte.
 */

const MAX_STRANDS = 12;
const MAX_COLORS = 8;
const COULEURS = ["#E2734F", "#F2A07B", "#ECEBE8", "#C25432"];

const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;

uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uColors[${MAX_COLORS}];
uniform int uColorCount;
uniform int uStrandCount;
uniform float uSpeed;
uniform float uAmplitude;
uniform float uWaviness;
uniform float uThickness;
uniform float uGlow;
uniform float uTaper;
uniform float uSpread;
uniform float uHueShift;
uniform float uIntensity;
uniform float uOpacity;
uniform float uScale;
uniform float uSaturation;

out vec4 fragColor;

const float PI = 3.14159265;

vec3 spectrum(float t) {
  return 0.5 + 0.5 * cos(2.0 * PI * (t + vec3(0.00, 0.33, 0.67)));
}

vec3 samplePalette(float t) {
  t = fract(t);
  float scaled = t * float(uColorCount);
  int idx = int(floor(scaled));
  float blend = fract(scaled);
  int nextIdx = idx + 1;
  if (nextIdx >= uColorCount) nextIdx = 0;
  return mix(uColors[idx], uColors[nextIdx], blend);
}

vec3 strandColor(float t) {
  if (uColorCount > 0) return samplePalette(t);
  return spectrum(t);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  uv /= max(uScale, 0.0001);

  float e = 0.06 + uIntensity * 0.94;
  float env = pow(max(cos(uv.x * PI * 1.3), 0.0), uTaper);

  vec3 col = vec3(0.0);

  for (int i = 0; i < ${MAX_STRANDS}; i++) {
    if (i >= uStrandCount) break;

    float fi = float(i);
    float ph = fi * 1.7 * uSpread;
    float freq = (2.0 + fi * 0.35) * uWaviness;
    float spd = 1.4 + fi * 1.2;

    float tt = uTime * uSpeed;
    float w = sin(uv.x * freq + tt * spd + ph) * 0.60
            + sin(uv.x * freq * 1.1 - tt * spd * 0.7 + ph * 1.7) * 0.40;

    float amp = (0.1 + 0.02 * e) * env * uAmplitude;
    float y = w * amp;

    float d = abs(uv.y - y);
    float thick = (0.001 + 0.05 * e) * (0.35 + env) * uThickness;
    float g = thick / (d + thick * 0.45);
    g = g * g;

    float h = fi / float(uStrandCount) + uv.x * 0.30 + uTime * 0.04 + uHueShift;
    col += strandColor(h) * g * env;
  }

  col *= 0.45 + 0.7 * e;
  col = 1.0 - exp(-col * uGlow);

  float gray = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(gray), col, uSaturation), 0.0);

  float lum = max(max(col.r, col.g), col.b);
  float alpha = clamp(lum, 0.0, 1.0) * uOpacity;

  fragColor = vec4(col * uOpacity, alpha);
}
`;

const GLASS_FRAG = `#version 300 es
precision highp float;

uniform sampler2D uScene;
uniform vec2 uResolution;
uniform float uRadius;
uniform float uRefraction;
uniform float uDispersion;

out vec4 fragColor;

vec2 toUv(vec2 p) {
  return p * (uResolution.y / uResolution) + 0.5;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  float d = length(p);
  float r = uRadius;

  float edge = fwidth(d) * 1.5;
  float mask = 1.0 - smoothstep(r - edge, r + edge, d);
  if (mask <= 0.0) {
    fragColor = vec4(0.0);
    return;
  }

  // sphere height: 0 at the rim, 1 at the center
  float z = sqrt(max(r * r - d * d, 0.0)) / r;
  float nd = d / r; // 0 at the center, 1 at the rim

  // refraction is confined to a narrow band near the rim; the rest stays undistorted
  vec2 dir = d > 0.0 ? p / d : vec2(0.0);
  float lens = smoothstep(0.85, 1.0, nd) * pow(nd, 6.0);
  vec2 offset = -dir * lens * uRefraction * 0.15;
  vec2 disp = -dir * lens * uDispersion * 0.012;

  vec3 light;
  light.r = texture(uScene, toUv(p + offset - disp)).r;
  light.g = texture(uScene, toUv(p + offset)).g;
  light.b = texture(uScene, toUv(p + offset + disp)).b;

  // neutral fresnel rim (no color tint so the glass stays clear)
  float fres = pow(1.0 - z, 3.0);
  vec3 rim = vec3(1.0) * fres * 0.18;

  // specular highlight from the upper-left
  vec2 lightDir = normalize(vec2(-0.55, 0.6));
  float spec = pow(max(dot(p / max(r, 1e-4), lightDir), 0.0), 6.0);
  spec *= smoothstep(r, r * 0.55, d);

  vec3 emissive = light + rim + vec3(spec) * 0.4;
  float emissiveA = clamp(max(max(emissive.r, emissive.g), emissive.b), 0.0, 1.0);

  // almost clear glass body: only a faint neutral darkening, mostly near the rim
  float bodyA = 0.05 + fres * 0.05;

  // composite emissive light over the clear body (premultiplied)
  float outA = emissiveA + bodyA * (1.0 - emissiveA);
  vec3 outRGB = emissive;

  outRGB *= mask;
  outA *= mask;

  fragColor = vec4(outRGB, outA);
}
`;


const palette = (couleurs: string[]): number[][] =>
  Array.from({ length: MAX_COLORS }, (_, i) => {
    const c = new Color(couleurs[i] ?? couleurs[couleurs.length - 1]);
    return [c.r, c.g, c.b];
  });

export function Orbe({ niveau, taille = 132 }: { niveau: RefObject<number>; taille?: number }) {
  const boite = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctn = boite.current;
    if (!ctn) return;
    const renderer = new Renderer({ alpha: true, premultipliedAlpha: true, antialias: true, dpr: Math.min(2, window.devicePixelRatio || 1) });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const geometry = new Triangle(gl);
    if (geometry.attributes.uv) delete geometry.attributes.uv;
    const program = new Program(gl, {
      vertex: VERT,
      fragment: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: [taille, taille] },
        uColors: { value: palette(COULEURS) },
        uColorCount: { value: COULEURS.length },
        uStrandCount: { value: 4 },
        uSpeed: { value: 0.5 },
        uAmplitude: { value: 0.5 },
        uWaviness: { value: 1.1 },
        uThickness: { value: 0.8 },
        uGlow: { value: 2.6 },
        uTaper: { value: 2.4 },
        uSpread: { value: 1 },
        uHueShift: { value: 0 },
        uIntensity: { value: 0.3 },
        uOpacity: { value: 1 },
        uScale: { value: 1.1 },
        uSaturation: { value: 1.2 },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });
    const cible = new RenderTarget(gl, { width: taille, height: taille });
    const verre = new Program(gl, {
      vertex: VERT,
      fragment: GLASS_FRAG,
      uniforms: {
        uScene: { value: cible.texture },
        uResolution: { value: [taille, taille] },
        uRadius: { value: 0.46 },
        uRefraction: { value: 1 },
        uDispersion: { value: 1 },
      },
    });
    const boule = new Mesh(gl, { geometry, program: verre });
    renderer.setSize(taille, taille);
    cible.setSize(taille, taille);
    ctn.appendChild(gl.canvas);

    // Le niveau brut saute d'un instant à l'autre : on le lisse, montée
    // rapide et descente lente, comme un vumètre.
    let lisse = 0;
    let image = 0;
    const tour = (t: number) => {
      image = requestAnimationFrame(tour);
      const brut = Math.min(1, Math.max(0, niveau.current ?? 0));
      lisse += (brut - lisse) * (brut > lisse ? 0.35 : 0.08);
      program.uniforms.uTime.value = t * 0.001;
      program.uniforms.uAmplitude.value = 0.35 + lisse * 2.4;
      program.uniforms.uIntensity.value = 0.25 + lisse * 0.75;
      program.uniforms.uSpeed.value = 0.4 + lisse * 1.4;
      renderer.render({ scene: mesh, target: cible });
      verre.uniforms.uScene.value = cible.texture;
      renderer.render({ scene: boule });
    };
    image = requestAnimationFrame(tour);
    return () => {
      cancelAnimationFrame(image);
      if (gl.canvas.parentNode === ctn) ctn.removeChild(gl.canvas);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [niveau, taille]);

  return <div ref={boite} aria-hidden style={{ width: taille, height: taille }} />;
}
