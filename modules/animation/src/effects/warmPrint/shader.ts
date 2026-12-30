/**
 * The look of the print: faded warm color, a light leak, dark corners, dirt and
 * grain. From the mockup, with its numbers unchanged.
 */
import { FRAGMENT_HEAD } from '../../gl/program'

export const FILM = `${FRAGMENT_HEAD} uniform sampler2D img,dirt,grain; uniform vec2 weave,size,grainSize,grainAt; uniform float k,s,flick,leakX,leakY;
void main(){
  vec2 u=(uv-.5)/1.024+.5+weave; vec3 a=texture(img,u).rgb; float g=dot(a,vec3(1./3.)); float f=min(1.,.34*k);
  a=mix(a,vec3(g),f*.45); a=a*(1.-vec3(.03,.09,.22)*f*1.4)+vec3(.075,.05,.035)*f;
  float leak=exp(-pow((uv.x-leakX)/.17,2.)-pow((uv.y-leakY)/.5,2.));
  a=1.-(1.-a)*(1.-leak*vec3(.62,.25,.06)*.5*k);
  vec2 c=uv-.5; float d=dot(c,c)*2.; a*=(1.-.42*k*pow(d,1.4))*(1.+flick*k);
  vec4 t=texture(dirt,uv); a=a*(1.-t.r*.75)+(1.-a)*t.g*.7;
  float l=clamp(dot(a,vec3(1./3.)),0.,1.); a+=texture(grain,(uv*size+grainAt)/grainSize).r*.034*k*(.45+2.2*l*(1.-l));
  o=vec4(a,1.);
}`
