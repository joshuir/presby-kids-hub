import type * as T3 from "three";

/**
 * How the mascots are painted: one small shader for skin (soft studio light, cool shadows, a warm bounce, a fuzzy rim
 * and the faintest fur / felt grain) and one for eyes. Faces — mouth, brows and blush — are drawn straight onto the
 * sculpted skin, so they follow every curve and can change shape smoothly instead of swapping stuck-on pieces.
 */

export type Face = {
  /** mouth: half-width, -1 frown … 1 smile, 0 closed … 1 wide open */
  mw: number; curve: number; open: number;
  browL: number; browR: number; browY: number;
  /** 0 open … 1 shut; joy bends the closed line up into a happy "^" */
  lid: number; joy: number; droop: number;
  /** shuts one eye only */
  wink: number;
  blush: number;
  lookX: number; lookY: number;
};
export const CALM: Face = { mw: 1, curve: 1, open: 0, browL: 0, browR: 0, browY: 0, lid: 0, joy: 0, droop: 0, wink: 0, blush: 0.6, lookX: 0, lookY: 0 };

export type FaceSpot = { mx: [number, number, number]; brow: [number, number, number] | null; cheek: [number, number, number] | null; cat: number; ink: number };

const VERT = /* glsl */ `
attribute vec4 ink;
varying vec4 vInk; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vON;
void main(){
  vInk = ink; vP = position; vON = normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const LIGHT = /* glsl */ `
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  #define H(q) fract(sin(dot(q, vec3(127.1,311.7,74.7)))*43758.5453)
  return mix(mix(mix(H(i),H(i+vec3(1,0,0)),f.x),mix(H(i+vec3(0,1,0)),H(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(H(i+vec3(0,0,1)),H(i+vec3(1,0,1)),f.x),mix(H(i+vec3(0,1,1)),H(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 lit(vec3 c, vec3 N, vec3 V, float ao, float gloss, float fuzz){
  vec3 L = normalize(vec3(.42,.78,.62));
  float d = smoothstep(-.55, .85, dot(N, L));
  float lum = dot(c, vec3(.3,.6,.1));
  // shadows lean cool and stay colourful, never grey
  vec3 sh = c * mix(vec3(.50,.44,.60), vec3(.66,.67,.86), smoothstep(.35,.95,lum));
  vec3 o = mix(sh, c * 1.06, d);
  o += c * vec3(.16,.12,.10) * max(0., -N.y) * .8;
  o *= mix(vec3(.50,.44,.56), vec3(1.), smoothstep(-.1, .85, ao));
  float f = 1. - max(0., dot(N, V));
  o += mix(c, vec3(1.), .55) * pow(f, 2.6) * fuzz * smoothstep(-.6,.5,N.y+N.x*.4);
  vec3 h = normalize(L + V);
  o += vec3(1.) * pow(max(0., dot(N,h)), mix(10., 90., gloss)) * mix(.05, .75, gloss) * d;
  return o;
}`;

const FRAG = /* glsl */ `
uniform vec3 cBase, cAcc, cDark, cThird; uniform float uGloss, uFuzz, uGrain, uSoft; uniform vec3 uGrainDir; uniform vec2 uPat;
varying vec4 vInk; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vON;
${LIGHT}
float cut(float v){ float w = max(fwidth(v), uSoft); return smoothstep(w*.75, -w*.75, v); }
#ifdef FACE
uniform vec3 uMouth, uBrow, uCheek; uniform vec4 uM; uniform vec4 uB; uniform float uCat, uInkK; uniform vec3 cLine;
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, r=b-a; return length(q-r*clamp(dot(q,r)/dot(r,r),0.,1.)); }
#endif
void main(){
  vec3 c = cBase;
  c = mix(c, cAcc, cut(vInk.x)); c = mix(c, cThird, cut(vInk.z)); c = mix(c, cDark, cut(vInk.y));
  // fine line work on the tummy, drawn here so it stays crisp: 1 ribs, 2 pleats, 3 little feathers, 4 plates; 5 a lip line along the edge of the marking
  if (uPat.x > .5 && vON.z > 0.) {
    float s = uPat.y, d = 9.;
    if (uPat.x < 1.5) d = abs(mod(vP.y + 5., s) - s*.5) - .007;
    else if (uPat.x < 2.5) d = max(abs(mod(vP.x + 5. + s*.5, s) - s*.5) - .008, vP.y + .2);
    else if (uPat.x < 3.5) { float row = floor(vP.y/s + 40.); float u = vP.x + mod(row, 2.)*s*.5; vec2 q = vec2(mod(u + 5.*s, s) - s*.5, fract(vP.y/s + 40.)*s - s*.62);
      d = max(abs(length(q) - s*.27) - .009, q.y); }
    else if (uPat.x > 4.5) d = 9.;
    else d = min(min(abs(abs(vP.y - .25) - s) - .008, abs(vP.y - .25) - .008), abs(vP.x) - .007);
    c = mix(c, c*vec3(.80,.70,.60), cut(d) * smoothstep(0., -.03, vInk.x));
  }
  if (uPat.x > 4.5) c = mix(c, c*vec3(.34,.30,.30), cut(abs(vInk.x) - .011) * smoothstep(-.02, .1, vP.z));
  // grain: short strokes for fur, finer for skin; fades out when the picture is small
  float px = length(fwidth(vP));
  float g = n3(vP*uGrainDir) - .5;
  float g2 = n3(vP*uGrainDir*.27 + 7.) - .5;
  c *= 1. + (g * uGrain * smoothstep(.03,.008,px) + g2 * uGrain * .45);
#ifdef FACE
  if (vP.z > 0. && vON.z > .02) {
    float aa = max(fwidth(vP.x)+fwidth(vP.y), .004) * .7;
    if (uCheek.z > 0.) { vec2 k = (vec2(abs(vP.x), vP.y) - uCheek.xy) / vec2(uCheek.z*1.25, uCheek.z);
      c = mix(c, mix(c, vec3(.96,.30,.36), .62), smoothstep(1.,.25,length(k)) * uM.w); }
    if (uBrow.z > 0.) { float s = vP.x < 0. ? uB.x : uB.y; vec2 k = vec2(abs(vP.x), vP.y - uB.z) - uBrow.xy;
      float ca=cos(s), sa=sin(s); k = vec2(ca*k.x+sa*k.y, -sa*k.x+ca*k.y); k.y += k.x*k.x*2.2;
      float d = seg(k, vec2(-uBrow.z,0.), vec2(uBrow.z,0.)) - uBrow.z*.30;
      c = mix(c, cLine, smoothstep(aa,-aa,d)*.92); }
    if (uMouth.z > 0.) {
      vec2 q = vec2(vP.x, vP.y - uMouth.y); float w = uMouth.z * uM.x; float th = uMouth.z * .115;
      float t = clamp(abs(q.x)/w, 0., 1.); float op = uM.z, cv = uM.y;
      float amp = uMouth.z * .52 * cv * min(1., uM.x);
      // a cat-like "w" when closed, melting into one curve as it opens
      float one = amp * (t*t - .62);
      float tw = amp * (1.35*pow(abs(t-.5)*2., 2.) - .75) ;
      float top = mix(one, tw, uCat * (1.-smoothstep(0.,.35,op)) * step(0., cv));
      top = mix(top, amp*.30*(t*t) + uMouth.z*.10*(1.-abs(cv))*(1.-t*t), smoothstep(0.,.5,op));
      float dep = op * uMouth.z * 1.25 * sqrt(max(0., 1.-t*t));
      float edge = max(abs(q.x)-w, 0.);
      float dLine = length(vec2(edge, q.y - top)) ;
      // slope-corrected thickness keeps the line even all along
      float sl = fwidth(top) / max(fwidth(q.x)+fwidth(q.y), 1e-5);
      float line = dLine / sqrt(1. + min(sl*sl, 4.)) - th;
      float dIn = max(max(q.y - top, (top - dep) - q.y), abs(q.x) - w);
      float hole = smoothstep(aa, -aa, dIn) * step(.02, op);
      vec3 inner = vec3(.23,.025,.04);
      float tg = length((q - vec2(0., top - dep*1.02)) / vec2(w*.66, max(dep*.52, .001)));
      inner = mix(inner, vec3(.93,.26,.30), smoothstep(1.06,.94,tg));
      c = mix(c, cLine, smoothstep(aa,-aa, min(line, op > .02 ? abs(dIn) - th*.75 : 9.)));
      c = mix(c, inner, hole);
      if (uCat > 0. && uInkK > 0.) { float ph = seg(vec2(vP.x,vP.y), vec2(0., uMouth.y + top), vec2(0., uInkK)) - th*.8; c = mix(c, cLine, smoothstep(aa,-aa,ph)); }
    }
  }
#endif
  gl_FragColor = vec4(lit(c, normalize(vN), normalize(vV), vInk.w, uGloss, uFuzz), 1.);
  #include <colorspace_fragment>
}`;

const EYE_VERT = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const EYE_FRAG = /* glsl */ `
uniform vec3 cSkin, cIris, cLine; uniform vec4 uE; uniform vec2 uLook; uniform float uSide, uBig, uWhite;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
${LIGHT}
void main(){
  vec2 p = vP.xy; float a = max(fwidth(p.x)+fwidth(p.y), .01)*.7; float e = length(p);
  vec3 c = mix(vec3(1.), vec3(.80,.86,.97), smoothstep(.2,1.,p.y)*.6);
  vec2 ic = uLook * .24 + vec2(-uSide*.05, 0.); vec2 q = p - ic; float r = length(q);
  vec3 ir = mix(cIris*.30, cIris*1.35 + .05, smoothstep(uBig*.55, -uBig*.95, q.y));
  ir = mix(ir, cIris*.16, smoothstep(uBig*.80, uBig*.97, r));
  ir = mix(ir, vec3(.012,.014,.035), smoothstep(uBig*.60+a, uBig*.60-a, r));
  c = mix(c, ir, smoothstep(uBig+a, uBig-a, r));
  c = mix(c, vec3(1.), smoothstep(a,-a, length(q-vec2(.27,.31)*uBig/.76) - .20*uBig/.76));
  c = mix(c, vec3(1.), smoothstep(a,-a, length(q-vec2(-.27,-.30)*uBig/.76) - .085*uBig/.76)*.9);
  // a soft upper lash line instead of an outline all the way round
  c = mix(c, cSkin*.55, smoothstep(.93-a, .97+a, e) * uWhite * .55);
  c = mix(c, cLine, smoothstep(-a,a, p.y - (.84 - .50*p.x*p.x)) * uWhite);
  float gloss = .75;
  // lids: x = shut, y = joy, z = droop on the outer side
  float shut = uE.x; float open = mix(1.25, -.42, shut);
  float up = open - uE.z * (.15 + .55*(p.x*uSide*.5+.5)) + mix(-.22, .34, shut)*p.x*p.x*(1.-uE.y) - uE.y*(.75*p.x*p.x - .55);
  float k = smoothstep(-a, a, p.y - up);
  float low = smoothstep(a, -a, p.y - (up)) * smoothstep(.72,.95,shut);
  float lash = smoothstep(a, -a, abs(p.y - up) - mix(.055,.125,shut)) * smoothstep(.02,.12,max(shut,uE.z)) * smoothstep(.98,.90,abs(p.x));
  c = mix(c, cSkin, max(k, low)); gloss = mix(gloss, 0., max(k,low));
  c = mix(c, cLine, lash);
  gl_FragColor = vec4(lit(c, normalize(vN), normalize(vV), 1., gloss, .0), 1.);
  #include <colorspace_fragment>
}`;

export type SkinOpts = { base: number; acc?: number; dark?: number; third?: number; gloss?: number; fuzz?: number; grain?: number; grainDir?: [number, number, number]; soft?: number; pat?: [number, number]; face?: FaceSpot };

export function skinMaterial(THREE: typeof T3, o: SkinOpts) {
  const col = (c: number | undefined, d: number) => ({ value: new THREE.Color(c ?? d) });
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines: o.face ? { FACE: 1 } : {},
    side: THREE.DoubleSide,
    uniforms: {
      cBase: col(o.base, 0), cAcc: col(o.acc, o.base), cDark: col(o.dark, o.base), cThird: col(o.third, o.base),
      uGloss: { value: o.gloss ?? 0.12 }, uFuzz: { value: o.fuzz ?? 0.4 }, uGrain: { value: o.grain ?? 0.16 },
      uGrainDir: { value: new THREE.Vector3(...(o.grainDir ?? [70, 22, 70])) }, uSoft: { value: o.soft ?? 0.006 }, uPat: { value: new THREE.Vector2(...(o.pat ?? [0, 0.1])) },
      ...(o.face
        ? {
            uMouth: { value: new THREE.Vector3(...o.face.mx) }, uBrow: { value: new THREE.Vector3(...(o.face.brow ?? [0, 0, 0])) }, uCheek: { value: new THREE.Vector3(...(o.face.cheek ?? [0, 0, 0])) },
            uM: { value: new THREE.Vector4(1, 1, 0, 0.6) }, uB: { value: new THREE.Vector4() }, uCat: { value: o.face.cat }, uInkK: { value: o.face.ink },
            cLine: col(0x3a1e1a, 0),
          }
        : {}),
    },
  });
  return m;
}

export function eyeMaterial(THREE: typeof T3, o: { skin: number; iris: number; side: number; big?: number; line?: number; rim?: number }) {
  return new THREE.ShaderMaterial({
    vertexShader: EYE_VERT,
    fragmentShader: EYE_FRAG,
    uniforms: {
      cSkin: { value: new THREE.Color(o.skin) }, cIris: { value: new THREE.Color(o.iris) }, cLine: { value: new THREE.Color(o.line ?? 0x2a1a22) },
      uE: { value: new THREE.Vector4() }, uLook: { value: new THREE.Vector2() }, uSide: { value: o.side }, uBig: { value: o.big ?? 0.76 }, uWhite: { value: o.rim ?? 0.85 },
    },
  });
}
