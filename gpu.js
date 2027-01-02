'use strict';
// A cell stores a palette index, placement flag and stable 16-bit seed.
// Shade both cuts in place, followed by one additive pass for moving glints.
function makeRenderer(){
 const surface=$('surface'),frame=$('frame');
 const gl=surface.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false});
 if(!gl)return null;
 const shared=`#version 300 es
 precision highp float;
 precision highp int;
 uniform vec4 camera;
 uniform vec2 screenSize, dims;
 uniform float motion, selected, lightAngle, density, glintOpacity;
 uniform highp sampler2D grid;
 const float circle=6.28318530718;
 float saturate(float x){return clamp(x,0.,1.);}
 float seedOf(vec4 state){return dot(round(state.ba*255.),vec2(256.,1.))/65536.;}
 vec2 project(vec2 p){
  float a=camera.w;
  vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(p-dims*.5)*camera.z+camera.xy;
  return vec2(2.,-2.)*(q/screenSize-.5);
 }
 float phaseAt(vec2 p,float seed){
  return fract(seed+motion*(.8+seed*.5)+.07*sin(p.x*.12+p.y*.16));
 }
 `;
 function program(vertex,frag){
  const prog=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,shared+src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(prog,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  const names=['camera','screenSize','dims','motion','selected','lightAngle','density','glintOpacity','grid','symbols','isSquare','palette[0]'];
  return {prog,u:Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(prog,k)]))};
 }
 const sheet=program(`
  out vec2 coords;
  void main(){
   coords=vec2(gl_VertexID%2,gl_VertexID/2)*dims;
   gl_Position=vec4(project(coords),0.,1.);
  }`,`
  in vec2 coords;
  uniform highp sampler2D symbols;
  uniform bool isSquare;
  uniform vec3 palette[64];
  out vec4 pixel;
  vec3 tint(vec3 base, float weight) {
      return weight < 0.0 ? base*(1.0+weight) : mix(base,vec3(1),weight);
  }
  float inside(float r,float radius,float aa) { return 1.0-smoothstep(radius-aa,radius+aa,r); }
  // Two staggered rings split into alternating triangular faces surround
  // a dodecagonal table. Local flashes move independently of the table.
  vec3 brilliant(vec2 p,vec3 rgb,float phase,float seed,float aa,float glint,float angle) {
      float radius=length(p);
      vec3 seat=rgb*0.65;
      if (radius>1.0+aa) return seat;
      float theta=phase*circle;
      float lamp=3.98+0.94*sin(theta)-angle;
      vec2 l=vec2(cos(lamp),sin(lamp));
      float ndl=dot(p,l)/max(radius,0.001);
      vec3 rim=tint(rgb,clamp(ndl*0.58-0.09+0.24*cos(36.0*radius),-0.60,0.95));
      float rotation=seed*0.52;
      float polar=atan(p.y,p.x+0.000001)-rotation;
      float idx=polar*12.0/circle;
      float k=floor(idx);
      float f=fract(idx);
      float fold=abs(2.0*f-1.0);
      float edge=radius*cos((f-0.5)*circle/12.0);
      bool inner=edge < 0.665;
      bool reverse=inner ? (edge<0.665-fold*0.218) : (edge>0.67+fold*0.236);
      float j=reverse ? k+0.5 : floor(idx+0.5);
      float phi=j*circle/12.0+rotation;
      float slope=cos(phi-lamp);
      float shift=theta+phi*5.0+(inner?1.8:0.0);
      float flash=pow(saturate(cos(shift)),18.0);
      float value=inner ? (reverse?0.10-0.23*slope:0.025+0.18*slope)
                        : (reverse?-0.14+0.35*slope:-0.07+0.31*slope);
      value+=0.19*sin(phi*4.0+(reverse?theta:-theta));
      value+=flash*(reverse?0.31:0.45);
      vec3 facets=tint(rgb,clamp(value,-0.65,0.96));
      vec3 dispersion=0.5+0.5*cos(shift+vec3(0,2.1,4.2)+phi*3.0);
      facets+=dispersion*flash*glint*0.24;
      float cut=dot(p,vec2(0.56,0.83));
      vec3 table=tint(rgb,clamp(0.13-0.39*cut+0.1*cos(theta)-0.115*smoothstep(-0.02,0.01,cut),-0.16,0.65));
      vec3 stone=mix(facets,table,inside(edge,0.447,aa*0.55));
      stone=mix(rim,stone,inside(radius,0.929,aa*0.7));
      vec2 hotspot=p-0.73*l;
      float spec=exp(-19.0*dot(hotspot,hotspot));
      float arc=inside(abs(radius-0.878),0.019,aa)*smoothstep(0.94,0.99,ndl);
      stone=mix(stone,vec3(1),saturate(0.84*spec+0.78*arc));
      // Narrow moving reflection, faded out even if a facet stops at the peak.
      float sweep=dot(p,vec2(0.81,-0.59))-1.5*sin(theta*2.0+seed);
      stone+=vec3(0.64,0.8,1.0)*glint*0.28*exp(-136.0*sweep*sweep)*flash;
      return mix(seat,stone,inside(radius,1.0,aa));
  }
  // Square table and three broad facets on each of four sides.
  vec3 princess(vec2 p,vec3 rgb,float phase,float seed,float aa,float glint,float angle) {
      vec2 q=vec2(max(abs(p.x),abs(p.y)),min(abs(p.x),abs(p.y)));
      // Three broad triangles per side, reaching the four corners of a square table.
      float split=0.53*(0.94-q.x)/(0.94-0.53);
      bool centerFace=q.y<split;
      float facet=centerFace?0.0:1.0;
      float theta=phase*circle;
      float lightAngle=3.98+0.94*sin(theta)-angle;
      vec2 lamp=vec2(cos(lightAngle),sin(lightAngle));
      bool vertical=abs(p.y)>abs(p.x);
      float sx=p.x<0.0?-1.0:1.0, sy=p.y<0.0?-1.0:1.0;
      vec2 normal=vertical?vec2(0,sy):vec2(sx,0);
      vec2 tangent=vertical?vec2(sx,0):vec2(0,sy);
      float orientation=dot(normal,vec2(1.7,3.8))+(centerFace?0.0:dot(tangent,vec2(0.91,2.1)));
      float tilt=0.51*facet;
      vec2 faceDir=normal*cos(tilt)+tangent*sin(tilt);
      float response=dot(faceDir,lamp);
      float shift=theta+facet*2.39+orientation+seed*0.68;
      float flash=pow(saturate(cos(shift)),18.0);
      float bias=0.18*cos(facet*3.13+orientation*1.3);
      float value=-0.08+0.32*response+bias+0.15*sin(shift*2.0)+0.48*flash;
      vec3 stone=tint(rgb,clamp(value,-0.61,0.95));
      vec3 prism=0.5+0.5*cos(shift+vec3(0,2.1,4.2)+facet);
      stone+=prism*flash*glint*0.24;
      float cut=dot(p,vec2(0.56,0.83));
      vec3 table=tint(rgb,clamp(0.14-0.44*cut+0.11*cos(theta)-0.115*smoothstep(-0.02,0.01,cut),-0.17,0.69));
      // A soft travelling reflection lives only on the table and fades with
      // the same 160 ms envelope as the small highlights.
      float band=cut-0.88*sin(theta+seed*3.1);
      float sheen=glint*0.135*exp(-24.0*band*band);
      table=mix(table,vec3(0.94,0.98,1.0),sheen);
      float edge=q.x-0.53;
      stone=mix(stone,table,inside(edge,0.0,aa*0.52));
      float slope=dot(normal,lamp);
      float bevel=-0.10+0.46*slope+0.13*sin(shift+q.y*4.0);
      stone=mix(stone,tint(rgb,bevel),smoothstep(0.94-aa*0.6,0.94+aa*0.6,q.x));
      vec2 hotspot=p-lamp*(0.77/max(abs(lamp.x),abs(lamp.y)));
      float spec=exp(-19.0*dot(hotspot,hotspot));
      float edgeLight=inside(abs(q.x-0.949),0.019,aa)*saturate(slope)*exp(-4.0*dot(hotspot,hotspot));
      stone=mix(stone,vec3(1),saturate(0.84*spec+0.79*edgeLight));
      float sweep=dot(p,vec2(0.81,-0.59))-1.5*sin(theta*2.0+seed);
      return stone+vec3(0.64,0.8,1.0)*glint*0.28*exp(-136.0*sweep*sweep)*flash;
  }

  void main(){
   vec2 cell=floor(coords);
   vec4 state=texelFetch(grid,ivec2(cell),0);
   float idx=round(state.r*255.);
   vec2 uv=fract(coords);
   vec2 p=(uv-.5)*2.;
   float size=camera.z*density;
   float aa=min(.55,1./size);
   if(state.g<.5){
    bool highlight=idx==selected;
    float r=isSquare?max(abs(p.x),abs(p.y)):length(p);
    vec3 line=highlight?vec3(35.,19.,66.)/255.:vec3(.765);
    vec3 paper=mix(vec3(.973),line,inside(r,highlight?1.01:.968,aa));
    paper=mix(paper,vec3(highlight?1.:.933),inside(r,highlight?.862:.908,aa));
    if(highlight)paper=mix(paper,vec3(.60,.333,1.),inside(abs(r-.75),.05,aa));
    if(camera.z>=13.||highlight){
     vec2 tile=vec2(mod(idx,8.),floor(idx/8.));
     vec2 pos=(tile+clamp(uv,.01,.99))/8.;
     vec3 ink=highlight?vec3(45.,19.,82.)/255.:vec3(.349);
     paper=mix(paper,ink,textureLod(symbols,pos,0.).a);
    }
    pixel=vec4(paper,1.);
    return;
   }
   vec3 rgb=palette[int(idx)];
   if(size<=1.7){pixel=vec4(rgb,1.);return;}
   float seed=seedOf(state);
   float phase=phaseAt(cell,seed);
   vec3 stone;
   if(isSquare)stone=princess(p,rgb,phase,seed,aa,glintOpacity,lightAngle);
   else stone=brilliant(p/.946,rgb,phase,seed,aa,glintOpacity,lightAngle);
   pixel=vec4(mix(rgb,stone,smoothstep(1.7,6.,size)),1.);
  }`);
 const stars=program(`
  out float energy,spin;
  void main(){
   int width=int(dims.x);
   ivec2 ij=ivec2(gl_VertexID%width,gl_VertexID/width);
   vec4 state=texelFetch(grid,ij,0);
   float seed=seedOf(state);
   float t=phaseAt(vec2(ij),seed);
   if(state.g<.5||t>.053||seed>.55){
    gl_Position=vec4(-3.,-3.,0.,1.);gl_PointSize=1.;energy=0.;spin=0.;return;
   }
   float power=pow(saturate(sin(t*59.2753)),3.);
   float phi=3.98+.93*sin(seed*19.)-camera.w;
   vec2 center=vec2(ij)+.5+.335*vec2(cos(phi),sin(phi));
   gl_Position=vec4(project(center),0.,1.);
   gl_PointSize=density*clamp(camera.z*2.65,10.,58.)*(.58+.63*power);
   energy=power*glintOpacity*smoothstep(2.,6.,camera.z*density);
   spin=.37*sin(seed*41.)+t*3.4;
  }`,`
  in float energy,spin;
  out vec4 pixel;
  void main(){
   float c=cos(spin),s=sin(spin);
   vec2 p=abs(mat2(c,s,-s,c)*(gl_PointCoord*2.-1.));
   float d=length(p);
   float ray=pow(saturate(1.-min(p.x,p.y)*9.),3.)*saturate(1.-d);
   float diagonal=pow(saturate(1.-abs(p.x-p.y)*14.),3.)*saturate(.57-d);
   vec3 halo=vec3(.66,.81,1.)*exp(-6.*d*d)*.56;
   vec3 shine=halo+vec3(1.,.975,.94)*(2.2*ray+diagonal+1.4*exp(-57.*d*d));
   vec3 light=shine*energy;
   pixel=vec4(light,saturate(max(light.r,max(light.g,light.b))));
  }`);
 function texture(unit,filter){
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,unit?gl.LINEAR:gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 }
 texture(0,gl.NEAREST);texture(1,gl.LINEAR);
 // One shared mask for all 64 symbols. Sampling alpha also covers emoji.
 const mask=canvas(512,512),g=mask.getContext('2d');
 g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';
 g.font='bold 30.4px Arial,"Apple Symbols","DejaVu Sans",sans-serif';
 marks.forEach((mark,i)=>g.fillText(mark,(i%8)*64+32,Math.floor(i/8)*64+33.6,39.2));
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
 let bytes=null;
 function load(){
  const {w,h,cells,done,palette}=art;
  if(Math.max(w,h)>gl.getParameter(gl.MAX_TEXTURE_SIZE)){bytes=null;return}
  bytes=new Uint8Array(cells.length*4);
  const shades=art.ink||cells;
  for(let i=0;i<cells.length;i++){
   const k=i*4,seed=Math.min(65535,Math.floor(seeds[i]*65536));
   bytes[k]=shades[i];bytes[k+1]=done[i]*255;
   bytes[k+2]=seed>>8;bytes[k+3]=seed&255;
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  gl.useProgram(sheet.prog);
  gl.uniform3fv(sheet.u['palette[0]'],new Float32Array(palette.flat().map(n=>n/255)));
 }
 function change(i){
  if(!bytes)return;
  bytes[i*4]=(art.ink||art.cells)[i];
  bytes[i*4+1]=art.done[i]*255;gl.activeTexture(gl.TEXTURE0);
  gl.texSubImage2D(gl.TEXTURE_2D,0,i%art.w,Math.floor(i/art.w),1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes.subarray(i*4,i*4+4));
 }
 function paint(glint){
  if(!bytes||gl.isContextLost())return false;
  const {w,h}=art,{W,H,x,y,a,s,d}=view;
  if(surface.width!==board.width||surface.height!==board.height){
   surface.width=board.width;surface.height=board.height;gl.viewport(0,0,surface.width,surface.height);
  }
  frame.style.width=(w*s+18)+'px';frame.style.height=(h*s+18)+'px';
  frame.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+a+'rad)';
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  function bind({prog,u}){
   gl.useProgram(prog);gl.uniform1i(u.grid,0);gl.uniform1i(u.symbols,1);
   gl.uniform4f(u.camera,x,y,s,a);gl.uniform2f(u.screenSize,W,H);gl.uniform2f(u.dims,w,h);
   gl.uniform1f(u.density,d);gl.uniform1f(u.lightAngle,prefs.sparkle?a:0);
   gl.uniform1i(u.isSquare,+prefs.square);gl.uniform1f(u.glintOpacity,glint);
   gl.uniform1f(u.motion,prefs.sparkle?x*.004+y*.002+Math.log(s)*1.44+a*1.1:0);
   gl.uniform1f(u.selected,highlightEnabled()?art.selected:-1);
  }
  gl.disable(gl.BLEND);bind(sheet);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  if(glint&&placed){
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   bind(stars);gl.drawArrays(gl.POINTS,0,w*h);
  }
  return true;
 }
 return {load,paint,change};
}
let gpu=null;
function setupRenderer(){
 try{gpu=makeRenderer()}catch(e){gpu=null;console.warn('Canvas 2D',e)}
}
$('surface').addEventListener('webglcontextlost',e=>{e.preventDefault();gpu=null;redraw()});
$('surface').addEventListener('webglcontextrestored',()=>{setupRenderer();if(art){gpu?.load();redraw()}});
