/** The fragment shaders of a printed page and its glass. */
import { FRAGMENT_HEAD } from '../gl/program'
import { GRAIN } from '../paper/grain'

/** Bare newsprint: flecked, uneven, and folded once across the middle. */
export const NEWSPRINT = `${FRAGMENT_HEAD} ${GRAIN} uniform sampler2D uneven; uniform vec3 colour; uniform float s,light;
void main(){ vec2 at=uv*size; float y=at.y/s-.489*size.y/s;
float fold=.09*exp(-y*y/25.)-.06*exp(-pow((y+6.)/4.,2.));
float g=2.*grainHere()+.05*texture(uneven,at/s/900.).r;
o=vec4(clamp(colour*(1.+g)*(1.-fold)*light,0.,1.),1.); }`

/** Ink on the page, a little worn. m.a says where. */
export const INK = `${FRAGMENT_HEAD} ${GRAIN} uniform sampler2D img,m; uniform vec3 colour; uniform float amount;
void main(){ float worn=clamp(1.02+6.*grainHere(),.55,1.);
o=vec4(mix(texture(img,uv).rgb,colour,texture(m,uv).a*amount*worn),1.); }`

/** A color over everything, such as the dark of night. It fades out downwards. */
export const VEIL = `${FRAGMENT_HEAD} uniform sampler2D img; uniform vec3 colour; uniform float amount,from,to;
void main(){ float k=amount*(1.-smoothstep(from,to,uv.y)); o=vec4(mix(texture(img,uv).rgb,colour,k),1.); }`

/** Pixels at the edge of a pane. xy leads to the nearest one, z is 1 if known. */
export const EDGES = `${FRAGMENT_HEAD} uniform sampler2D labels;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),last=textureSize(labels,0)-1; float l=texelFetch(labels,p,0).r; bool e=false;
e=e||texelFetch(labels,min(p+ivec2(1,0),last),0).r!=l; e=e||texelFetch(labels,max(p-ivec2(1,0),ivec2(0)),0).r!=l;
e=e||texelFetch(labels,min(p+ivec2(0,1),last),0).r!=l; e=e||texelFetch(labels,max(p-ivec2(0,1),ivec2(0)),0).r!=l;
o=vec4(0,0,e?1:0,1); }`

/** Passes on what the pixels at some distance know of their nearest edge. */
export const SPREAD = `${FRAGMENT_HEAD} uniform sampler2D a; uniform float reach;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(a,0); vec4 best=texelFetch(a,p,0);
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 d=ivec2(x,y)*int(reach),q=p+d;
if(q.x<0||q.y<0||q.x>=size.x||q.y>=size.y)continue; vec4 n=texelFetch(a,q,0); if(n.z<.5)continue;
n.xy+=vec2(d); if(best.z<.5||dot(n.xy,n.xy)<dot(best.xy,best.xy))best=n; } o=best; }`

const IN_BOX = `uniform vec2 space,boxFrom,boxTo;
float inBox(){ vec2 at=uv*space; return step(boxFrom.x,at.x)*step(at.x,boxTo.x)*step(boxFrom.y,at.y)*step(at.y,boxTo.y); }`

/**
 * What a pixel knows: the label here, the one beyond the nearest edge, the way
 * to that edge, and how far it is in units of the space.
 */
const NEAR_EDGE = `uniform sampler2D labels,panes,edges; uniform float s;
struct Place { vec4 here,there; vec2 dir; float d; };
Place place(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 e=texelFetch(edges,p,0); float n=length(e.xy); vec2 dir=n>0.?e.xy/n:vec2(0);
ivec2 q=clamp(p+ivec2(round(e.xy+dir*1.6)),ivec2(0),textureSize(labels,0)-1);
return Place(texelFetch(labels,p,0),texelFetch(labels,q,0),dir,e.z>.5?n/s:99.); }
vec4 paneOf(vec4 label,int row){ return label.r<.5?vec4(0):texelFetch(panes,ivec2(int(label.r)-1,row),0); }`

/** Alpha says how dark each place is in print, and red where there is a line. */
export const TONES = `${FRAGMENT_HEAD} ${NEAR_EDGE} ${IN_BOX}
void main(){ Place l=place(); vec4 pane=paneOf(l.here,0); float print=(1.-pane.w)*inBox();
float line=max(l.here.b,l.there.b)*clamp((.75-l.d)*1.6+.5,0.,1.);
o=vec4(line*print,0,0,pane.z*print); }`

/** The glass with daylight behind it, and the lead. Alpha says where it is. */
export const GLASS = `${FRAGMENT_HEAD} uniform sampler2D streaks,uneven; uniform vec2 sun; uniform float reach,base,clouds; ${NEAR_EDGE} ${IN_BOX}
void main(){ Place l=place(); float d=l.d; vec4 pane=paneOf(l.here,0); float beside=paneOf(l.there,0).w;
vec2 at=uv*space; vec2 far=(at-sun)*vec2(1.,1.1)/reach;
float day=(base+.95*exp(-dot(far,far)))*(1.04+.16*texture(uneven,(at+vec2(clouds,0.))/1900.).r);
float streak=1.+.07*texture(streaks,at/vec2(620.,150.)).r+.05*texture(streaks,at.yx/340.).r;
vec4 paint=paneOf(l.here,1);
vec3 glass=paint.rgb*paint.a*day*streak*(1.-.38*exp(-d/4.5));
float width=max(l.here.g,l.there.g)>.5?1.15:2.1; float lead=clamp((width+.1-d)*1.6+.5,0.,1.);
float shine=max(0.,dot(l.dir,vec2(-.707)))*smoothstep(.2,1.4,d);
vec3 metal=vec3(.075,.078,.095)+shine*vec3(.16,.165,.19);
float a=max(pane.w,lead*beside)*inBox(); // Too bright glass keeps its color, and only a little of it turns white
float most=max(1.,max(glass.r,max(glass.g,glass.b))); glass=mix(glass/most,vec3(1.),.3*(1.-1./most));
o=vec4(mix(glass,metal,lead)*a,a); }`

/** Only the brightest glass, which shines over its lead. */
export const BRIGHTEST = `${FRAGMENT_HEAD} uniform sampler2D a; void main(){ vec4 t=texture(a,uv); o=vec4(clamp(t.rgb-.55*t.a,0.,1.),1.); }`

/** Puts a picture on the page: dots of ink, then the glass and its light. */
export const PICTURE = `${FRAGMENT_HEAD} uniform sampler2D img,tones,glass,bright,wide,near,uneven; uniform vec2 space; uniform vec3 inkColour; uniform float s,ink,spill,lift;
void main(){ vec3 c=texture(img,uv).rgb; vec2 at=uv*space; const float PITCH=5.2;
float tone=clamp(texture(tones,uv).a*(1.+.07*texture(uneven,at/1300.).r),0.,1.)*ink;
vec2 u=vec2(at.x+at.y,at.y-at.x)*.70711*3.14159/PITCH; float cell=(cos(u.x)*cos(u.y)+1.)*.5;
float dots=clamp((cell-(1.-tone))*PITCH*.62*max(1.,s*.8)+.5,0.,1.)*smoothstep(.01,.05,tone);
c=mix(c,inkColour,max(dots,clamp(texture(tones,uv).r*1.5,0.,1.)*ink)*.96);
c*=1.-min(.5,.34*lift)*texture(near,uv-vec2(5.,7.)*lift*s*px).a;
c+=texture(wide,uv).rgb*spill*(.35+.65*c);
vec4 g=texture(glass,uv); vec3 lit=1.-(1.-clamp(g.rgb,0.,1.))*(1.-.55*g.a*texture(bright,uv).rgb);
o=vec4(clamp(c*(1.-g.a)+lit,0.,1.),1.); }`
