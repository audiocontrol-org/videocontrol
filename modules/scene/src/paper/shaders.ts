/** The fragment shaders of paper. Their numbers make the approved look. */
import { FRAGMENT_HEAD } from '../gl/program'

/** What the background and the sheets share: the paper's grain, and the lamp's light. */
const LIT_PAPER = `uniform sampler2D grain; uniform vec2 grainAt,grainSize,size,lamp; uniform float s,reach,power;
float grainHere(){ return texture(grain,(uv*size+grainAt)/grainSize).r; }
float nearLamp(){ vec2 d=(uv*size/s-lamp)*vec2(1.,1.12); return exp(-pow(length(d)/reach,1.3)); }`

/** The background: paper of one color, lit around the lamp. */
export const BACKGROUND = `${FRAGMENT_HEAD} uniform vec3 colour,tint; ${LIT_PAPER}
void main(){ float g=nearLamp()*power;
vec3 c=clamp(colour*(1.+grainHere()),0.,1.); o=vec4(clamp(c*(.34+1.5*g)+pow(g,1.6)*tint,0.,1.),1.); }`

/** One sheet: its shadow on what is below, then the paper, then light through it. */
export const SHEET = `${FRAGMENT_HEAD}
uniform sampler2D img, m, far, near, soft, wide; uniform vec3 colour; uniform float lift, glow; ${LIT_PAPER}
void main(){
  vec3 c = texture(img,uv).rgb; float k = texture(m,uv).a;
  float f = texture(far, uv-vec2(7.,9.)*lift*s*px).a, n = texture(near, uv-vec2(2.5,3.)*s*px).a;
  c *= 1.-min(f*.34+n*.26,.6);
  vec2 q = max(1.,floor(1.2*s+.5))*px;
  float edge = texture(soft,uv+q).a - texture(soft,uv-q).a;
  vec3 paper = clamp(colour*(1.+grainHere()-edge*.42),0.,1.);
  float near2 = nearLamp();
  float rim = clamp(1.15-1.3*clamp(texture(wide,uv).a*2.-1.,0.,1.),0.,1.);
  paper = clamp(paper*(1.+glow*power*(.9*near2+.75*rim*pow(near2,.6))),0.,1.);
  o = vec4(mix(c,paper,k),1.);
}`

/** Light added on top. m.r holds how bright, for letters; otherwise alpha. */
export const ADD_LIGHT = `${FRAGMENT_HEAD} uniform sampler2D img,m; uniform vec3 colour; uniform float k,red;
void main(){ vec3 c=texture(img,uv).rgb; vec4 t=texture(m,uv); float a=clamp(mix(t.a,t.r,red)*k,0.,1.); o=vec4(1.-(1.-clamp(c,0.,1.))*(1.-a*colour),1.); }`

/** The shape of a without the shape of b: a sheet with holes. */
export const WITHOUT = `${FRAGMENT_HEAD} uniform sampler2D a,b; void main(){ o=vec4(texture(a,uv).a*(1.-texture(b,uv).a)); }`

/** What shows through the holes of letters: dim paper, or light. */
export const LIT_HOLES = `${FRAGMENT_HEAD} uniform sampler2D img,sheet,cut; uniform vec3 colour,light;
void main(){ vec4 t=texture(cut,uv); float k=t.a*texture(sheet,uv).a; float on=t.a>0.?t.r/t.a:0.;
o=vec4(mix(texture(img,uv).rgb, mix(colour*.55,light,on), k),1.); }`
