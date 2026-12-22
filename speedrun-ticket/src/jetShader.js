// Draws the inside of the top window: the jet plate, the moving colour trail, stars, engine heat and vapour.
// P is a position on the 2984 x 4442 plate image, y down.
export default /* glsl */`precision highp float;
out vec4 o;
uniform sampler2D uPlate, uClean, uFilm, uVap;
uniform vec2 uLayer; uniform vec3 uRect; uniform float uT;
uniform vec2 uPoly[64]; uniform int uPolyN; uniform vec2 uN, uN1, uN2, uD, uJ, uCam;
uniform float uTurb, uTurbT, uHaze, uCore, uGlow, uStars, uDepth, uStarZ, uStarK;
uniform vec4 uFilmR;
uniform float uVapor, uWisp, uVapT, uPulse; uniform vec2 uVP, uBody, uNose;
float vap(vec2 P){return texture(uVap,P/vec2(2984.,4442.)).r;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n*19.19));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float sdPoly(vec2 p){float d=1e9,s=1.;for(int i=0;i<64;i++){if(i>=uPolyN)break;int j=i==0?uPolyN-1:i-1;vec2 vi=uPoly[i],vj=uPoly[j];
 vec2 e=vj-vi,w=p-vi,b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));
 bvec3 c=bvec3(p.y>=vi.y,p.y<vj.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s*=-1.;}return s*sqrt(d);}
vec3 plate(sampler2D s,vec2 P){return texture(s,clamp(P/vec2(2984.,4442.),0.,1.)).rgb;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
 vec2 css=vec2(gl_FragCoord.x,uLayer.y-gl_FragCoord.y);
 vec2 P=(css-uRect.xy)/uRect.z; float ppx=1./uRect.z;
 vec2 perp=vec2(uD.y,-uD.x);
 float sd=sdPoly(P); float jet=1.-smoothstep(-.9*ppx,.9*ppx,sd);
 float along0=dot(P-uN,uD); float k=1.-1./(1.+uDepth*max(along0,0.)/1000.);
 vec2 Pb=P+uCam*k; float along=dot(Pb-uN,uD);
 vec2 O=uN-uD*5200.; vec2 rel=Pb-O; float r=length(rel); float ang=atan(rel.y,rel.x)*5200.;
 if(uTurb>0.){float g=smoothstep(0.,1400.,along);vec2 q=vec2(ang*.0045,(r-uTurbT*.7)*.0032);
  vec2 dd=vec2(fbm(q),fbm(q+vec2(5.2,1.3)))-.5;Pb+=(perp*dd.x*1.6+uD*dd.y*.6)*uTurb*g*2.;}
 if(uHaze>0.){float hw=smoothstep(-20.,60.,along)*exp(-max(along,0.)/520.)*exp(-pow(dot(Pb-uN,perp)/150.,2.));
  vec2 hq=vec2(dot(Pb,perp)*.03,along*.012-uT*6.);Pb+=(vec2(vn(hq),vn(hq+3.7))-.5)*7.*uHaze*hw;}
 vec3 col=plate(uClean,Pb);
 {vec2 fu=(Pb-uFilmR.xy)/uFilmR.zw;vec2 fe=min(fu,1.-fu);float fw=smoothstep(0.,.05,min(fe.x,fe.y));
  if(fw>0.)col=mix(col,texture(uFilm,clamp(fu,0.,1.)).rgb,fw);}
 float tw=smoothstep(.05,.35,max(col.r,max(col.g,col.b)))*smoothstep(-40.,220.,along);
 col*=1.+uGlow*tw*exp(-max(along,0.)/900.);
 if(uCore>0.){float cw=0.;for(int i=0;i<2;i++){vec2 q=P-(i==0?uN1:uN2);float a=dot(q,uD),c=dot(q,perp);
  cw+=smoothstep(-8.,16.,a)*exp(-a/240.)*exp(-c*c/(2.*9.*9.))*(.55+.45*cos(a*.075-1.));}
  float fl=vn(vec2(uT*13.,1.))*.7+vn(vec2(uT*31.,4.))*.3;col+=vec3(1.,.93,.86)*cw*uCore*(.1+.32*fl)*(1.-jet);}
 {vec2 Ps=P+uCam;vec2 rl=Ps-uVP;float sv=0.;
  for(int L=0;L<6;L++){float d=fract(float(L)/6.+uStarZ);float zoom=mix(9.,.3,d);float zb=zoom*(1.+uStarK);
   float fade=smoothstep(0.,.35,d)*(1.-smoothstep(.86,1.,d));float cell=260.;vec2 g0=floor(rl*zoom/cell),g1=floor(rl*zb/cell);
   for(int k2=0;k2<2;k2++)for(int yy=-1;yy<=1;yy++)for(int xx=-1;xx<=1;xx++){vec2 id=(k2==0?g0:g1)+vec2(xx,yy);
    if(k2==1&&max(abs(id.x-g0.x),abs(id.y-g0.y))<=1.)continue;if(h21(id*1.37+float(L))>.055)continue;
    vec2 st=(id+h22(id+float(L)*31.7))*cell;vec2 a=uVP+st/zb,b=uVP+st/zoom;vec2 pa=Ps-a,ba=b-a;
    float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-3),0.,1.);float dist=length(pa-ba*h);float rad=mix(.55,1.6,d*d)*ppx;
    float br=(pow(h21(id+7.7),3.)*.8+.1)*fade;sv+=br*exp(-dist*dist/(2.*rad*rad))/(1.+length(ba)/(rad*5.)*.5);}}
  col+=vec3(.86,.9,1.)*sv*uStars*(1.-smoothstep(.05,.28,lum(col)));}
 col=mix(col,plate(uPlate,P),jet);
 if(uVapor>0.){vec2 bd=uBody,bp=vec2(bd.y,-bd.x);vec2 q=P-uNose;float bb=dot(q,bd),cc=dot(q,bp);vec3 vc=vec3(1.,.95,.92);
  float v0=vap(P);float n=fbm(vec2(cc*.012,bb*.008-uVapT*1.4));float n2=vn(vec2(cc*.03,bb*.02-uVapT*3.));
  col+=vc*v0*((n-.42)*1.2+(n2-.5)*.45+uPulse*.6)*uVapor*.55;
  float w=0.;for(int j=0;j<3;j++){float kk=fract(uVapT*.32+float(j)/3.);float off=kk*320.;
   float vv=vap(P-bd*off+bp*(vn(vec2(bb*.01,float(j)*5.+uVapT))-.5)*40.*kk);
   w+=vv*pow(1.-kk,1.6)*smoothstep(0.,.12,kk)*smoothstep(.25,.8,fbm(vec2(cc*.011,(bb-off)*.008+float(j)*7.3)));}
  col+=vc*w*uWisp*uVapor*.55*(1.+uPulse)*(1.-.6*jet);col=max(col,0.);}
 o=vec4(clamp(col,0.,1.),1.);
}
`;
