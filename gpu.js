'use strict';
// Each cell stores the index of its colour, whether it has been placed,
// and a stable direction for the facets. Draw the whole sheet in one call.
function makeRenderer(){
 const surface=$('surface'),frame=$('frame');
 const gl=surface.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false});
 if(!gl)return null;
 const shared=`#version 300 es
 precision highp float;
 precision highp int;
 uniform vec4 camera;
 uniform vec2 screenSize, dims;
 uniform float motion, selected, texH, density, glintOpacity;
 uniform highp sampler2D grid, sprites;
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
  const names=['camera','screenSize','dims','motion','selected','texH','density','glintOpacity','grid','sprites'];
  return {prog,u:Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(prog,k)]))};
 }
 const sheet=program(`
  out vec2 coords;
  void main(){
   coords=vec2(gl_VertexID%2,gl_VertexID/2)*dims;
   gl_Position=vec4(project(coords),0.,1.);
  }`,`
  in vec2 coords;
  out vec4 pixel;
  void main(){
   vec2 cell=floor(coords);
   vec4 state=texelFetch(grid,ivec2(cell),0);
   float idx=round(state.r*255.);
   bool done=state.g>.5;
   float t=phaseAt(cell,state.b)*16.;
   float tile=done?3.+floor(t):(idx==selected?2.:(camera.z<13.?0.:1.));
   vec2 offset=clamp(fract(coords),.012,.988);
   vec2 span=vec2(19.,texH);
   float level=clamp(log2(80./(camera.z*density)),0.,3.);
   vec4 color=textureLod(sprites,(vec2(tile,idx)+offset)/span,level);
   if(done){
    vec4 next=textureLod(sprites,(vec2(3.+mod(floor(t)+1.,16.),idx)+offset)/span,level);
    color=mix(color,next,fract(t));
    color.rgb=mix(textureLod(sprites,vec2(3.5,idx+.5)/span,0.).rgb*.65,color.rgb,color.a);
   }
   if(!done && idx!=selected)color.rgb=vec3(color.r);
   pixel=vec4(color.rgb,1.);
  }`);
 const stars=program(`
  out float intensity;
  void main(){
   int width=int(dims.x);
   ivec2 ij=ivec2(gl_VertexID%width,gl_VertexID/width);
   vec4 state=texelFetch(grid,ij,0);
   float t=phaseAt(vec2(ij),state.b);
   if(state.g<.5||t>.05||state.b>.55){
    gl_Position=vec4(-3.,-3.,0.,1.);gl_PointSize=1.;intensity=0.;return;
   }
   intensity=pow(max(0.,sin(t*62.83185)),3.);
   gl_Position=vec4(project(vec2(ij)+vec2(.29,.26)),0.,1.);
   gl_PointSize=density*clamp(camera.z*3.,14.,48.)*(.6+.5*intensity);
  }`,`
  in float intensity;
  out vec4 pixel;
  void main(){
   vec2 p=abs(gl_PointCoord-.5)*2.;
   float d=length(p);
   float light=exp(-d*d*5.)*.74+pow(max(0.,1.-min(p.x,p.y)*8.),3.)*(1.-d)*2.;
   pixel=vec4(vec3(1.),glintOpacity*intensity*clamp(light,0.,1.));
  }`);
 function texture(unit,filter){
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,unit?gl.LINEAR:gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 }
 texture(0,gl.NEAREST);texture(1,gl.LINEAR_MIPMAP_LINEAR);
 let bytes=null;
 function load(){
  const {w,h,cells,done}=art;
  if(Math.max(w,h,atlas.width,atlas.height)>gl.getParameter(gl.MAX_TEXTURE_SIZE)){bytes=null;return}
  bytes=new Uint8Array(cells.length*4);
  cells.forEach((v,i)=>{bytes.set([art.ink?art.ink[i]:v,done[i]*255,Math.floor(seeds[i]*256),255],4*i)});
  gl.activeTexture(gl.TEXTURE0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);gl.generateMipmap(gl.TEXTURE_2D);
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
   gl.useProgram(prog);gl.uniform1i(u.grid,0);gl.uniform1i(u.sprites,1);
   gl.uniform4f(u.camera,x,y,s,a);gl.uniform2f(u.screenSize,W,H);gl.uniform2f(u.dims,w,h);
   gl.uniform1f(u.density,d);gl.uniform1f(u.texH,art.palette.length);
   gl.uniform1f(u.motion,prefs.sparkle?x*.004+y*.002+Math.log(s)*1.44+a*1.1:0);
   gl.uniform1f(u.selected,highlightEnabled()?art.selected:-1);
  }
  gl.disable(gl.BLEND);bind(sheet);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  if(glint&&placed){
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   bind(stars);gl.uniform1f(stars.u.glintOpacity,glint);gl.drawArrays(gl.POINTS,0,w*h);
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
