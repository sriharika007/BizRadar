(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,40463,a=>{"use strict";var b=a.i(15850),c=a.i(46229),d=a.i(27),e=a.i(37163);let f={rival:"#c42b6e",demand:"#0077b6",other:"#5f7a79"};var g=a.i(90072),h=a.i(8560),i=a.i(5501),j=a.i(49862),k=a.i(71232);let l=new g.cE(.52,.78,.36).normalize(),m=`
attribute vec3 home;
attribute vec4 look;
attribute float along;
attribute float role;
uniform float grow;
uniform vec2 centre;
varying vec3 vAt;
varying vec4 vLook;
varying vec2 vLocal;
varying vec2 vHome;
varying float vAlong;
varying float vRole;
varying float vTop;
void main() {
  vec2 stands = (modelMatrix * vec4(home.x, 0.0, home.y, 1.0)).xz;
  // The town rises outwards from the shop.
  float t = clamp((grow * 1.6 - distance(stands, centre) / 3000.0) / 0.6, 0.0, 1.0) - 1.0;
  float risen = t <= -1.0 ? 0.0 : 1.0 + 2.2 * t * t * t + 1.2 * t * t;
  vec3 at = position;
  at.y *= risen;
  #ifdef SHADOW
    at.xz -= vec2(${(l.x/l.y).toFixed(3)}, ${(l.z/l.y).toFixed(3)}) * at.y;
    at.y = 0.2;
  #endif
  vec4 world = modelMatrix * vec4(at, 1.0);
  vAt = world.xyz;
  vLook = look;
  vLocal = at.xz;
  vHome = home.xy;
  vAlong = along;
  vRole = role;
  vTop = home.z;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,n=`
uniform sampler2D photo;
uniform float photoOn;
uniform float size;
uniform float satellite;
uniform vec2 centre;
uniform vec3 eye;
uniform float radius;
uniform float sweep;
uniform float beam;
uniform vec3 haze;
varying vec3 vAt;
varying vec4 vLook;
varying vec2 vLocal;
varying vec2 vHome;
varying float vAlong;
varying float vRole;
varying float vTop;
const vec3 marigold = vec3(0.965, 0.682, 0.176);
void main() {
  float far = distance(vAt, eye);
  float fog = smoothstep(2200.0, 5200.0, far);
  #ifdef SHADOW
    gl_FragColor = vec4(vec3(0.02, 0.07, 0.08), 1.0) * (satellite > 0.5 ? 0.42 : 0.2) * (1.0 - fog);
    return;
  #endif
  float light = vLook.x;
  float tint = vLook.y;
  bool roof = vLook.z > 0.5;

  vec3 paper = mix(vec3(0.905, 0.925, 0.9), vec3(0.97, 0.975, 0.955), tint);
  vec3 stone = mix(vec3(0.66, 0.64, 0.6), vec3(0.8, 0.78, 0.73), tint);
  vec3 colour = satellite > 0.5 ? stone : paper;
  if (satellite > 0.5 && photoOn > 0.0) {
    // The real roof from above. Walls take the average colour of their own roof.
    vec3 seen = roof ? texture2D(photo, vLocal / size).rgb : mix(textureLod(photo, vHome / size, 4.0).rgb, vec3(0.78, 0.76, 0.72), 0.35);
    colour = mix(colour, seen * (roof ? 1.12 : 1.05), photoOn);
  }
  if (!roof) {
    float near = 1.0 - smoothstep(350.0, 1100.0, far);
    vec2 pane = vec2(vAlong / 2.7, vAt.y / 3.2);
    vec2 soft = fwidth(pane) * 0.9 + 0.02;
    vec2 cell = fract(pane);
    vec2 edge = smoothstep(vec2(0.24, 0.3) - soft, vec2(0.24, 0.3) + soft, cell) * (1.0 - smoothstep(vec2(0.76, 0.78) - soft, vec2(0.76, 0.78) + soft, cell));
    float glass = edge.x * edge.y * near * step(3.0, vTop);
    colour = mix(colour, satellite > 0.5 ? colour * 0.42 : vec3(0.62, 0.73, 0.71), glass * 0.85);
    colour *= mix(0.66, 1.0, smoothstep(0.0, 7.0, vAt.y));
  }

  vec2 from = vAt.xz - centre;
  float away = length(from);
  float angle = mod(degrees(atan(from.x, -from.y)) + 360.0, 360.0);
  if (vRole > 0.5) {
    vec3 mark = vRole < 1.5 ? vec3(0.769, 0.169, 0.431) : vRole < 2.5 ? vec3(0.0, 0.467, 0.714) : marigold;
    float shown = vRole > 2.5 ? 1.0 : clamp((sweep - angle) / 20.0, 0.0, 1.0);
    colour = mix(colour, mark * (roof ? 1.12 : 1.0), shown * 0.86);
  }
  colour *= light;
  // What lies outside the circle steps back.
  colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.59, 0.11))) * vec3(0.72, 0.8, 0.8), smoothstep(radius, radius + 60.0, away) * 0.6);
  if (beam > 0.0) {
    float behind = mod(sweep - angle, 360.0) / 360.0;
    colour = mix(colour, marigold, pow(1.0 - behind, 7.0) * beam * 0.7 * step(away, radius));
  }
  gl_FragColor = vec4(mix(colour, haze, fog), 1.0);
}`;class o{sharp;repaint;group;ground;reach;parts;buildings;marked;walls;shade;size;stop;blank;loading;satellite;constructor(a,b,c){this.sharp=b,this.repaint=c,this.group=new g.C9,this.parts=[],this.buildings=[],this.marked=[],this.stop=new AbortController,this.blank=new g.U7(new Uint8Array([200,196,186,255]),1,1),this.loading=0,this.satellite=!1,this.ground=new j.f(a),this.reach=a.reach,this.size=1/65536/this.ground.metre,this.blank.needsUpdate=!0;let d={grow:{value:0},centre:{value:new g.wq},eye:{value:new g.cE},radius:{value:2e3},sweep:{value:0},beam:{value:0},satellite:{value:0},haze:{value:new g.Es().setRGB(.9,.925,.9)},size:{value:this.size},photo:{value:this.blank},photoOn:{value:0}};this.walls=new g.Zg({uniforms:d,vertexShader:m,fragmentShader:n}),this.shade=new g.Zg({uniforms:d,vertexShader:m,fragmentShader:n,defines:{SHADOW:""},transparent:!0,premultipliedAlpha:!0,blending:g.UM,blendSrc:g.Vt,blendDst:g.oL,depthWrite:!1,side:g.Vs,stencilWrite:!0,stencilRef:1,stencilFunc:g.nY,stencilZPass:g.zA}),this.build(a)}get look(){return this.walls.uniforms}build({buildings:a,unit:b}){let{ox:c,oy:d,metre:e}=this.ground,f=new Map;for(let g of a){let a=[],[h,i,j,k]=[0,0,0,0];for(let c=1;c<g.length;c+=2)h+=g[c]*b,i+=g[c+1]*b,a.push(h,i),j+=h,k+=i;let l=a.length/2,[m,n]=[j/l,k/l],o=Math.floor((c+m*e)*65536),p=Math.floor((d+n*e)*65536),q=`${o}/${p}`;f.has(q)||f.set(q,{tx:o,ty:p,rows:[]}),f.get(q).rows.push({ring:a,top:g[0]/10,x:m,z:n})}for(let{tx:a,ty:b,rows:h}of f.values()){let f=(a/65536-c)/e,i=(b/65536-d)/e,j=5*h.reduce((a,b)=>a+b.ring.length/2,0),k=new Float32Array(3*j),m=new Float32Array(3*j),n=new Uint8Array(4*j),o=new Float32Array(j),p=new Float32Array(j),q=[],r={x:f,z:i,tx:a,ty:b,body:null,detail:0,busy:!1,photo:null},s=0,t=(a,b,c,d,e,g,h,j)=>(k.set([a-f,b,c-i],3*s),m.set([d.x-f,d.z-i,d.top],3*s),n.set([255*e,g,h,0],4*s),o[s]=j,s++);for(let a of h){let{ring:b,top:c}=a,d=b.length/2,e=s,f=Math.abs(Math.floor(7.3*a.x+13.7*a.z))%256,h=0;for(let e=0;e<d;e++){let g=(e+1)%d,[i,j,k,m]=[b[2*e],b[2*e+1],b[2*g],b[2*g+1]],n=Math.hypot(k-i,m-j)||1,o=((m-j)*l.x-(k-i)*l.z)/n,p=.66+.3*Math.max(0,o)+.06*o,r=t(i,0,j,a,p,f,0,h);t(k,0,m,a,p,f,0,h+n),t(k,c,m,a,p,f,0,h+n),t(i,c,j,a,p,f,0,h),q.push(r+1,r,r+3,r+1,r+3,r+2),h+=n}let i=s,j=[];for(let e=0;e<d;e++)t(b[2*e],c,b[2*e+1],a,1,f,255,0),j.push(new g.wq(b[2*e],b[2*e+1]));for(let[a,b,c]of g.DE.triangulateShape(j,[])){let[d,e,f]=[j[a],j[b],j[c]],g=(e.y-d.y)*(f.x-d.x)-(e.x-d.x)*(f.y-d.y)>0;q.push(i+a,i+(g?b:c),i+(g?c:b))}this.buildings.push({part:r,ring:b,x:a.x,z:a.z,from:e,count:s-e})}let u=new g.ld;u.setAttribute("position",new g.f5(k,3)),u.setAttribute("home",new g.f5(m,3)),u.setAttribute("look",new g.f5(n,4,!0)),u.setAttribute("along",new g.f5(o,1)),u.setAttribute("role",new g.f5(p,1)),u.setIndex(q),u.boundingSphere=new g.L0(new g.cE(this.size/2,5,this.size/2),.76*this.size);let v=r.body=new g.kE(u,this.walls);for(let[a,b]of[new g.kE(u,this.shade),v].entries())b.position.set(f,0,i),b.renderOrder=a,this.group.add(b);v.onBeforeRender=()=>{let a=this.walls.uniforms;a.photo.value=r.photo??this.blank,a.photoOn.value=+!!r.photo,this.walls.uniformsNeedUpdate=!0},this.parts.push(r)}}setBase(a){this.satellite=a,this.walls.uniforms.satellite.value=+!!a;let b=this.walls.uniforms.haze.value;a?b.setRGB(.77,.82,.81):b.setRGB(.9,.925,.9)}mark(a){let b=(a,b)=>{let c=a.part.body.geometry.getAttribute("role");c.array.fill(b,a.from,a.from+a.count),c.addUpdateRange(a.from,a.count),c.needsUpdate=!0};for(let a of this.marked.splice(0))b(a,0);for(let c of a){let a=this.at(this.ground.x(c.lon),this.ground.z(c.lat));a&&(b(a,c.role),this.marked.push(a))}}at(a,b){let c=null,d=22;for(let e of this.buildings){if(Math.abs(e.x-a)>90||Math.abs(e.z-b)>90)continue;let f=function(a,b,c){let d=!1,e=1/0;for(let f=0,g=a.length-2;f<a.length;g=f,f+=2){let[h,i,j,k]=[a[f],a[f+1],a[g],a[g+1]];i>c!=k>c&&b<(j-h)*(c-i)/(k-i)+h&&(d=!d);let[l,m]=[j-h,k-i],n=Math.max(0,Math.min(1,((b-h)*l+(c-i)*m)/(l*l+m*m||1)));e=Math.min(e,Math.hypot(h+n*l-b,i+n*m-c))}return d?0:e}(e.ring,a,b);f<d&&([c,d]=[e,f])}return c}dress(a,b,c){if(!this.satellite||this.loading>=2||c<14.2)return;let d=this.size/2,e=null,f=0,g=this.sharp?1700:1200;for(let h of this.parts){let i=Math.hypot(h.x+d-a,h.z+d-b),j=this.sharp&&i<900&&c>15?2:1;h.busy||h.detail>=j||i>g||([e,f,g]=[h,j,i])}e&&this.photograph(e,f)}async photograph(a,b){a.busy=!0,this.loading++;let c=2**b,d=16+b,e=document.createElement("canvas");e.width=e.height=256*c;let f=e.getContext("2d");try{await Promise.all(Array.from({length:c*c},async(b,e)=>{let[g,h]=[e%c,Math.floor(e/c)],i=await fetch(`${k.f}/${d}/${a.ty*c+h}/${a.tx*c+g}`,{signal:this.stop.signal});if(!i.ok)throw Error("No photo");let j=await createImageBitmap(await i.blob());f.drawImage(j,256*g,256*h),j.close()}));let b=new g.Nk(e);b.flipY=!1,b.anisotropy=4,a.photo?.dispose(),a.photo=b}catch{}a.detail=b,a.busy=!1,this.loading--,this.stop.signal.aborted||this.repaint()}dispose(){for(let a of(this.stop.abort(),this.blank.dispose(),this.walls.dispose(),this.shade.dispose(),this.parts))a.photo?.dispose(),a.body.geometry.dispose();this.group.removeFromParent()}}let p=`
attribute vec3 at;
attribute vec3 hue;
attribute float angle;
uniform vec2 screen;
uniform float tall;
uniform float sweep;
varying vec3 vHue;
void main() {
  float up = clamp((sweep - angle) / 14.0, 0.0, 1.0);
  float low = at.z < 0.5 ? 0.45 : 1.0;
  vec4 foot = projectionMatrix * viewMatrix * vec4(at.x, 0.0, at.y, 1.0);
  vec4 head = projectionMatrix * viewMatrix * vec4(at.x, tall * low * up, at.y, 1.0);
  vec4 end = mix(foot, head, position.y);
  end.x += position.x * 1.6 * step(0.01, up) / screen.x * 2.0 * end.w;
  vHue = hue;
  gl_Position = end;
}`,q=`
varying vec3 vHue;
void main() { gl_FragColor = vec4(vHue, 1.0); }`,r=`
attribute vec3 at;
attribute float cell;
attribute float angle;
attribute float number;
uniform vec2 screen;
uniform float tall;
uniform float sweep;
uniform float middle;
uniform float picked;
uniform float minor;
varying vec2 vUv;
varying float vPicked;
varying vec2 vCorner;
void main() {
  float t = clamp((sweep - angle) / 20.0, 0.0, 1.0) - 1.0;
  float up = t <= -1.0 ? 0.0 : 1.0 + 2.6 * t * t * t + 1.6 * t * t;
  bool small = at.z < 0.5;
  vPicked = abs(number - picked) < 0.5 ? 1.0 : 0.0;
  vec4 clip = projectionMatrix * viewMatrix * vec4(at.x, tall * (small ? 0.45 : 1.0) * up, at.y, 1.0);
  float px = 38.0 * (small ? 0.62 * mix(minor, 1.0, vPicked) : 1.0) * clamp(middle / clip.w, 0.72, 1.4) * up * (1.0 + vPicked * 0.55);
  clip.xy += position.xy * px / screen * clip.w;
  // In front of every building, but still behind the pins that are closer.
  clip.z = (-1.0 + (clip.z / clip.w + 1.0) * 0.004 - vPicked * 0.0) * clip.w;
  vUv = vec2((cell + position.x * 0.5 + 0.5) / ${d._.length.toFixed(1)}, 0.5 - position.y * 0.5);
  vCorner = position.xy;
  gl_Position = clip;
}`,s=`
uniform sampler2D sheet;
varying vec2 vUv;
varying vec2 vCorner;
varying float vPicked;
void main() {
  vec4 c = texture2D(sheet, vUv);
  if (c.a < 0.04) discard;
  gl_FragColor = c;
  if (vPicked > 0.5 && c.r > 0.9 && c.g > 0.9 && length(vCorner) > 0.6) gl_FragColor = vec4(0.965, 0.682, 0.176, 1.0) * c.a;
}`,t=`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,u=[[/^background$/,{"background-color":"#eef1eb"}],[/^natural_earth$/,{"raster-saturation":-.55,"raster-opacity":.35}],[/^park$/,{"fill-color":"#cfe0c9","fill-outline-color":"#cfe0c9"}],[/^park_outline$/,{"line-color":"#b9d0b3"}],[/^landuse_residential$/,{"fill-color":"#e7ece4"}],[/^landcover_wood$/,{"fill-color":"#c5d9c0"}],[/^landcover_grass$/,{"fill-color":"#d3e2cc"}],[/^landcover_sand$/,{"fill-color":"#ece7d6"}],[/^landuse_(pitch|track|cemetery)$/,{"fill-color":"#d5e2cf"}],[/^landuse_hospital$/,{"fill-color":"#ece4e4"}],[/^landuse_school$/,{"fill-color":"#dfe7ea"}],[/^water$/,{"fill-color":"#a5c9d2"}],[/^waterway_(tunnel|river|other)$/,{"line-color":"#a5c9d2"}],[/^aeroway_fill$/,{"fill-color":"#dfe5df"}],[/^aeroway_/,{"line-color":"#d3dbd4"}],[/rail/,{"line-color":"#a9b7b0"}],[/motorway.*casing$/,{"line-color":"#7f988f"}],[/(trunk|primary).*casing$/,{"line-color":"#9db0a7"}],[/casing$/,{"line-color":"#c7d2ca"}],[/^(road|bridge|tunnel)_motorway/,{"line-color":"#d5e2da"}],[/path_pedestrian$/,{"line-color":"#c3cec6"}],[/^(road|bridge|tunnel)_/,{"line-color":"#ffffff"}],[/^building$/,{"fill-color":"#dce4dc","fill-outline-color":"#c6d1c9"}],[/^building-3d$/,{"fill-extrusion-color":"#e2e8e0","fill-extrusion-opacity":.88}],[/^boundary_/,{"line-color":"#5d7f7f"}],[/^water(way)?_.*label$/,{"text-color":"#2d6675","text-halo-color":"rgba(238,241,235,0.8)"}],[/^(label|highway-name|airport)/,{"text-color":"#24494c","text-halo-color":"rgba(246,248,244,0.92)","text-halo-width":1.4}]],v="boundary_3",w={india:[68.1,6.5,97.4,35.7],telangana:[77.2,15.8,81.8,19.95]},x=[0,1.45],y={type:"FeatureCollection",features:[]},z=({lat:a,lon:b},c,d)=>{let e=d*Math.PI/180;return[b+c*Math.sin(e)/(111320*Math.cos(a*Math.PI/180)),a+c*Math.cos(e)/110574]},A=(a,b,c)=>Math.log2(78271.517*Math.cos(a.lat*Math.PI/180)*Math.max(120,Math.min(b,1.45*c))*.88/(2*a.radius));a.s(["createMap",0,async function(a,l,m){let n,B,C=await async function(a){let b=await fetch("https://tiles.openfreemap.org/styles/liberty",{signal:a});if(!b.ok)throw Error("The map did not load.");let c=await b.json();c.projection={type:"globe"},c.light={anchor:"viewport",color:"#ffffff",intensity:.28,position:[1.3,210,35]},c.sky={"sky-color":"#8fb9c6","horizon-color":"#e6ece6","fog-color":"#e6ece6","sky-horizon-blend":.7,"horizon-fog-blend":.6,"fog-ground-blend":.75,"atmosphere-blend":["interpolate",["linear"],["zoom"],0,.9,7,.6,11,0]},c.sources.satellite={type:"raster",tiles:[`${k.f}/{z}/{y}/{x}`],tileSize:256,maxzoom:19,attribution:"Imagery © Esri, Maxar, Earthstar Geographics"};let d=[];for(let a of c.layers){if(/^poi_|^road_one_way/.test(a.id))continue;let b="symbol"===a.type?"text":a.type,c=u.find(([c,d])=>c.test(a.id)&&Object.keys(d)[0].startsWith(`${b}-`))?.[1];c&&!(a.paint&&"fill-pattern"in a.paint)&&(a.paint={...a.paint,...c}),"building"===a.id&&d.push({id:"satellite",type:"raster",source:"satellite",paint:{"raster-fade-duration":200}}),d.push(a)}return{...c,layers:d}}(m.signal);if(m.signal.aborted)throw new DOMException("Closed","AbortError");let D=new b.default.Map({container:a,style:C,center:[m.start.lon,m.start.lat],zoom:A(m.start,a.clientWidth,a.clientHeight)-.7,maxPitch:80,maxZoom:20,attributionControl:{compact:!0,customAttribution:"Buildings © Overture Maps"},canvasContextAttributes:{antialias:m.sharp,powerPreference:"high-performance"},pixelRatio:Math.min(devicePixelRatio,m.sharp?1.75:1.5),fadeDuration:200*!m.still});D.touchZoomRotate.enable();let E=null,F=[],G="street",H=!1,I=a=>H?a:0,J=!1,K={left:0,bottom:0},L=function(a,b){let k,l,m,n,u=new g.P6,v=new g.VT;v.matrixAutoUpdate=!1,u.add(new g.VF("#f4f9ff","#cfdcd8",2.3));let w=new g.ya("#fff6ea",1.7);w.position.set(.5,1,.5),u.add(w);let x=null,y=null,z=null,A=null,B=!0,C=[],D=0,E=0,F=+!!b.still,G=-1,H=0,I=new g.kE(new g.o1(1,1,1,128,1,!0).translate(0,.5,0),(k=`
uniform vec3 hue;
uniform float on;
varying vec2 vUv;
void main() { float a = pow(1.0 - vUv.y, 1.6) * 0.6 * on; gl_FragColor = vec4(hue * a, a); }`,l=i.I,new g.Zg({uniforms:{hue:{value:new g.Es().setStyle(l,g.Rg)},on:{value:1}},vertexShader:t,fragmentShader:k,transparent:!0,depthWrite:!1,side:g.Vs,blending:g.UM,blendSrc:g.Vt,blendDst:g.oL})));I.renderOrder=3,I.visible=!1,u.add(I);let J=new g.Nk(((m=document.createElement("canvas")).width=128*d._.length,m.height=128,n=m.getContext("2d"),d._.forEach((a,b)=>{n.save(),n.translate(128*b,0),function(a,b){let{role:c,icon:g}=d.o[b],h=new Path2D;"demand"===c?h.roundRect(14,14,100,100,24):h.arc(64,64,50,0,2*Math.PI),a.fillStyle=f[c],a.fill(h);let i=a.createLinearGradient(0,14,0,114);i.addColorStop(0,"rgba(255,255,255,0.28)"),i.addColorStop(.45,"rgba(255,255,255,0)"),i.addColorStop(1,"rgba(7,42,46,0.28)"),a.fillStyle=i,a.fill(h),a.strokeStyle="#fbfcfa",a.lineWidth=9,a.stroke(h),a.save(),a.translate(34,34),a.scale(2.5,2.5),a.lineWidth=2.1,a.lineCap=a.lineJoin="round",a.stroke(new Path2D(e.f[g])),a.restore()}(n,a),n.restore()}),m));J.flipY=!1,J.premultiplyAlpha=!0,J.anisotropy=4;let K={screen:{value:new g.wq(1,1)},tall:{value:40},sweep:{value:0},middle:{value:1},picked:{value:-1},minor:{value:1},sheet:{value:J}},L=new g.kE(new g.Kx,new g.Zg({uniforms:K,vertexShader:p,fragmentShader:q,side:g.Vs})),M=new g.kE(new g.Kx,new g.Zg({uniforms:K,vertexShader:r,fragmentShader:s,transparent:!0,depthWrite:!0,blending:g.UM,blendSrc:g.Vt,blendDst:g.oL,side:g.Vs}));for(let a of(L.geometry.setAttribute("position",new g.ki([-1,0,0,1,0,0,1,1,0,-1,1,0],3)),M.geometry.setAttribute("position",new g.ki([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)),[L,M]))a.geometry.setIndex([0,1,2,0,2,3]),a.frustumCulled=!1,a.visible=!1,u.add(a);function N(){let a=C.length;if(L.visible=M.visible=a>0&&null!==z,!z||!A||!a)return;let b=new Float32Array(3*a),e=new Float32Array(3*a),h=new Float32Array(a),i=new Float32Array(a),j=new Float32Array(a),k=new g.Es;for(let l of(C.forEach((a,l)=>{let{role:m}=d.o[a.category];b.set([z.x(a.lon),z.z(a.lat),+("other"!==m)],3*l),k.setStyle(f[m],g.Rg).toArray(e,3*l),h[l]=d._.indexOf(a.category),i[l]=(0,c.L)(A,a),j[l]=l}),[L,M])){let c=l.geometry;c.setAttribute("at",new g.VZ(b,3)),c.setAttribute("angle",new g.VZ(i,1)),c.instanceCount=a}L.geometry.setAttribute("hue",new g.VZ(e,3)),M.geometry.setAttribute("cell",new g.VZ(h,1)),M.geometry.setAttribute("number",new g.VZ(j,1))}function O(){if(!y||!A)return;let a={rival:1,demand:2,other:0};y.mark([...C.flatMap(b=>{let c=a[d.o[b.category].role];return c&&"transport"!==b.category?[{lat:b.lat,lon:b.lon,role:c}]:[]}),{...A,role:3}])}L.renderOrder=5,M.renderOrder=6;let P=new g.nd,Q=new g.nd,R=new g.$h,S={width:1,height:1};function T(a,b,c){return R.set(a,b,c,1).applyMatrix4(P),{x:(R.x/R.w+1)/2*S.width,y:(1-R.y/R.w)/2*S.height,w:R.w}}return{layer:{id:"town",type:"custom",renderingMode:"3d",onAdd(b,c){(x=new h.T({canvas:a.getCanvas(),context:c,antialias:!0,stencil:!0})).autoClear=!1},render(b,c){let d=performance.now(),e=Math.min(.05,(d-H)/1e3);H=d;let f=a.getZoom();if(!x||!z||!A||f<12.8)return;let{ox:h,oy:i,metre:j}=z;Q.set(j,0,0,h,0,0,j,i,0,j,0,0,0,0,0,1),P.fromArray(c.defaultProjectionData.mainMatrix).multiply(Q),v.projectionMatrix.copy(P),v.projectionMatrixInverse.copy(P).invert();let k=a.getCanvas();S={width:k.clientWidth,height:k.clientHeight};let l=a.getCenter(),[m,n]=[z.x(l.lng),z.z(l.lat)],[o,p]=[z.x(A.lon),z.z(A.lat)],q=78271.517*Math.cos(l.lat*Math.PI/180)/2**f,r=Math.max(18,58*q)*g.rA.smoothstep(a.getPitch(),2,34);if(K.screen.value.set(S.width,S.height),K.tall.value=r,K.sweep.value=D,K.picked.value=G,K.minor.value=.4+.6*g.rA.smoothstep(f,15.2,16.2),K.middle.value=T(m,0,n).w,y){F<1&&f>13&&(F=Math.min(1,F+e/2.4),a.triggerRepaint());let{look:b}=y;b.grow.value=F,b.centre.value.set(o,p),b.radius.value=A.radius,b.sweep.value=D,b.beam.value=E;let c=a.transform.getCameraLngLat();b.eye.value.set(z.x(c.lng),a.transform.getCameraAltitude(),z.z(c.lat)),y.dress(m,n,f)}I.visible=!0,I.position.set(o,0,p),I.scale.set(A.radius,Math.max(12,34*q),A.radius),x.resetState(),x.setPixelRatio(1),x.setViewport(0,0,b.drawingBufferWidth,b.drawingBufferHeight),x.clearStencil(),x.render(u,v),x.clearStencil(),x.resetState()},onRemove(){y?.dispose(),u.traverse(a=>{if(a instanceof g.kE)for(let b of(a.geometry.dispose(),[a.material].flat()))b.dispose()}),J.dispose(),x?.dispose(),x=null}},hasTown:()=>null!==y,covers:({lat:a,lon:b,radius:c})=>null!==y&&Math.hypot(y.ground.x(b),y.ground.z(a))+c<=y.reach+250,setTown(c){y?.dispose(),(y=c&&new o(c,b.sharp,()=>a.triggerRepaint()))&&(y.setBase(B),u.add(y.group),z=y.ground,F=+!!b.still),N(),O(),a.triggerRepaint()},setSpot(b){A=b,z??=new j.f(b),!y&&Math.hypot(z.x(b.lon),z.z(b.lat))>4e3&&(z=new j.f(b)),N(),O(),a.triggerRepaint()},setPlaces(b){C=b,G=-1,N(),O(),a.triggerRepaint()},setSweep(b,c){D=b,E=c,a.triggerRepaint()},setBase(b){B=b,y?.setBase(b),a.triggerRepaint()},pick(b){G=C.findIndex(a=>a.key===b),a.triggerRepaint()},hit(b,c,e){if(!z||12.8>a.getZoom())return null;let f=K.tall.value,g=null,h=1/0;for(let a of C){let i="other"===d.o[a.category].role,j=T(z.x(a.lon),f*(i?.45:1),z.z(a.lat));if(j.w<=0||j.w>=h)continue;let k=19*(i?.62*K.minor.value:1)*Math.max(.72,Math.min(1.4,K.middle.value/j.w));Math.hypot(j.x-b,j.y-c)>k+e||([g,h]=[a,j.w])}return g}}}(D,m),M=new b.default.Marker({element:((n=document.createElement("div")).innerHTML=`<svg width="46" height="57" viewBox="0 0 46 57" aria-hidden="true"><path d="M23 55C17 43 3 36 3 22.5a20 20 0 0 1 40 0C43 36 29 43 23 55Z" fill="#f6ae2d" stroke="#0b3b40" stroke-width="2.6"/><g transform="translate(12 11.5) scale(0.917)" fill="none" stroke="#0b3b40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${e.f.store}"/></g></svg>`,n.style.pointerEvents="none",n),anchor:"bottom"}),N=new b.default.Marker({element:((B=document.createElement("div")).innerHTML='<svg width="38" height="48" viewBox="0 0 38 48" aria-hidden="true"><path d="M19 46C14 36 3 30 3 18.5a16 16 0 0 1 32 0C35 30 24 36 19 46Z" fill="#fbfcfa" stroke="#0b3b40" stroke-width="2.6" stroke-dasharray="5 4"/><circle cx="19" cy="18.5" r="5.5" fill="#0b3b40"/></svg>',B.style.pointerEvents="none",B),anchor:"bottom"}),O=0,P=0,Q=()=>{O||(P=performance.now(),O=requestAnimationFrame(R))};function R(a){var b;let c=Math.min(.05,(a-P)/1e3);P=a,O=0,[function(a){if("no"===S)return!1;let b=(a-T)/1500*360,c="last"===S&&b>382;return X(b,+!c),L.setSweep("last"===S?c?1e3:b:b%360,+!c),"last"===S&&W(b),c&&(S="no",ad()),!c}(a),(b=c,!!$&&(D.isMoving()&&D.isEasing()||D.jumpTo({bearing:D.getBearing()+5*b}),!0))].some(Boolean)&&(O=requestAnimationFrame(R))}let S="no",T=0,U=new Map,V=new Map;function W(a){for(let[b,c]of U){let d=Math.max(0,Math.min(1,(a-c)/20));d!==V.get(b)&&(V.set(b,d),D.setFeatureState({source:"places",id:b},{clear:d}))}}function X(a,b){if(!E||!D.getLayer("beam"))return;let c=E.radius*Math.SQRT2,d=[-45,45,135,225].map(b=>z(E,c,a+b));D.getSource("beam")?.setCoordinates(d),D.setPaintProperty("beam","raster-opacity",b)}function Y(a){if(m.still){S="no","last"===a&&(L.setSweep(1e3,0),W(1e3),ad());return}("no"===S||"last"===a)&&(T=performance.now()),S=a,Q()}let Z=!1,$=!1,_=()=>({top:0,right:0,...K});function aa(a){a!==$&&($=a,l.onTurning(a),a&&Q())}function ab(b=1600){if(!E)return;let c=A(E,a.clientWidth-K.left,a.clientHeight-K.bottom),d={center:[E.lon,E.lat],zoom:c,pitch:I(50),bearing:I(-24),padding:_()};m.still||!b?D.jumpTo(d):D.flyTo({...d,duration:b,curve:1.5})}function ac(b=E,c=2600){if(!b)return;let d={center:[b.lon,b.lat],zoom:a.clientWidth<700?16.4:16.8,pitch:I(64),bearing:D.getBearing(),padding:_()};m.still||!c?D.jumpTo(d):D.easeTo({...d,duration:c})}function ad(){!Z||(Z=!1,H&&(ac(),m.still||aa(!0)))}let ae=()=>{Z=!1,aa(!1)};for(let a of["mousedown","touchstart","wheel"])D.getCanvas().addEventListener(a,ae,{passive:!0});function af(){if(J){if(D.removeFeatureState({source:"places"}),U.clear(),V.clear(),E)for(let a of F)U.set(a.key,(0,c.L)(E,a));D.getSource("places")?.setData({type:"FeatureCollection",features:F.map(a=>({type:"Feature",properties:{key:a.key,role:d.o[a.category].role,name:a.name,order:({rival:0,demand:1,other:2})[d.o[a.category].role]},geometry:{type:"Point",coordinates:[a.lon,a.lat]}}))}),L.setPlaces(F)}}let ag=null;function ah(a){D.setLayoutProperty("building-3d","visibility",a?"visible":"none"),D.setLayoutProperty("building","visibility",a&&"street"===G?"visible":"none")}D.on("load",()=>{let b;if(D.addSource("ring",{type:"geojson",data:y}),D.addSource("route",{type:"geojson",data:y}),D.addSource("places",{type:"geojson",data:y,promoteId:"key"}),(b=function(){let a=document.createElement("canvas");a.width=a.height=512;let b=a.getContext("2d");if(!b||!("createConicGradient"in b))return null;let c=b.createConicGradient(-Math.PI/2,256,256);return c.addColorStop(0,"rgba(246,174,45,0)"),c.addColorStop(.72,"rgba(246,174,45,0)"),c.addColorStop(.995,"rgba(246,174,45,0.72)"),c.addColorStop(1,"rgba(246,174,45,0)"),b.fillStyle=c,b.beginPath(),b.arc(256,256,256,0,2*Math.PI),b.fill(),a.toDataURL("image/png")}())&&(D.addSource("beam",{type:"image",url:b,coordinates:[[0,.01],[.01,.01],[.01,0],[0,0]]}),D.addLayer({id:"beam",type:"raster",source:"beam",paint:{"raster-opacity":0,"raster-fade-duration":0,"raster-opacity-transition":{duration:250}}},v)),D.addLayer({id:"ring-line",type:"line",source:"ring",paint:{"line-color":"#f6ae2d","line-width":2.5}},v),D.addLayer({id:"route-edge",type:"line",source:"route",layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":"#fbfcfa","line-width":11}},v),D.addLayer({id:"route-line",type:"line",source:"route",layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":"#0b3b40","line-width":6}},v),D.addLayer(L.layer,"waterway_line_label"),D.addLayer({id:"places",type:"symbol",source:"places",layout:{"symbol-sort-key":["get","order"],"text-field":["step",["zoom"],"",14.4,["case",["==",["get","role"],"other"],"",["get","name"]],17.2,["get","name"]],"text-font":["Noto Sans Regular"],"text-size":13,"text-anchor":"top","text-offset":x,"text-max-width":9},paint:{"text-opacity":["coalesce",["feature-state","clear"],0],"text-color":"#072a2e","text-halo-color":"#fbfcfa","text-halo-width":1.8}}),ah(!0),J=!0,a.clientWidth<700||a.clientHeight<480){let b=a.querySelector(".maplibregl-ctrl-attrib");b?.classList.remove("maplibregl-compact-show"),b?.removeAttribute("open")}l.onReady()});let ai=setTimeout(()=>!J&&l.onFail(),2e4),aj=m.touch?10:2;return D.on("click",a=>{if(!J)return;let b=L.hit(a.point.x,a.point.y,aj);if(b)return l.onPick(b.key);let{lat:c,lng:d}=a.lngLat.wrap();l.onSpot({lat:c,lon:d},D.getZoom()>=13)}),D.on("mousemove",a=>{J&&!D.isMoving()&&(D.getCanvas().style.cursor=L.hit(a.point.x,a.point.y,aj)?"pointer":"")}),{setSpot(a){let b,c=null===E;if(!c&&E.lat===a.lat&&E.lon===a.lon&&E.radius===a.radius)return;let d=c?1/0:Math.hypot(...(b=E,[(a.lon-b.lon)*111320*Math.cos(b.lat*Math.PI/180),(b.lat-a.lat)*110574])),e=!c&&E.radius!==a.radius;E=a,M.setLngLat([a.lon,a.lat]).addTo(D),D.getSource("ring")?.setData({type:"Feature",properties:{},geometry:{type:"Polygon",coordinates:[Array.from({length:97},(b,c)=>z(a,a.radius,c%96*3.75))]}}),L.setSpot(a),async function(a){if(L.covers(a))return;ag?.abort();let b=ag=new AbortController;try{let c=await fetch(`/town?lat=${a.lat.toFixed(4)}&lon=${a.lon.toFixed(4)}`,{signal:b.signal});if(!c.ok)throw Error("No buildings");let d=await c.json();if(b.signal.aborted)return;L.setTown(d),ah(!1)}catch{if(b.signal.aborted)return;L.setTown(null),ah(!0)}}(a),aa(!1),Z=d>600,(d>600||e)&&ab(c?900:1900)},search:()=>{F=[],af(),Y("searching")},show(a){F=a,af(),Y("last")},rest(){S="no",X(0,0),L.setSweep(0,0),F=[],af()},pick(a,b){L.pick(a);let c=a&&F.find(b=>b.key===a);c&&b&&(ae(),D.easeTo({center:[c.lon,c.lat],zoom:Math.max(D.getZoom(),16.6),pitch:H?Math.max(D.getPitch(),58):0,padding:_(),duration:1300*!m.still}))},setCandidate(a,b=!1){a?(N.setLngLat([a.lon,a.lat]).addTo(D),b&&(ae(),D.flyTo({center:[a.lon,a.lat],zoom:16,pitch:I(58),padding:_(),duration:2600*!m.still}))):N.remove()},setBase(a){let b="satellite"===(G=a);D.setLayoutProperty("satellite","visibility",b?"visible":"none"),D.setPaintProperty("ring-line","line-color",b?"#f6ae2d":"#d98a00"),L.setBase(b),ah(!L.hasTown())},setTilt(a){ae(),H=a,D.setLayoutProperty("places","text-offset",a?[0,.3]:x),D.easeTo({pitch:62*!!a,bearing:a?-24:0,duration:800*!m.still})},turn:a=>{Z=!1,aa(a)},route(a){if(D.getSource("route")?.setData(a?{type:"Feature",properties:{},geometry:a}:y),!a)return;ae();let c=a.coordinates.reduce((a,b)=>a.extend(b),new b.default.LngLatBounds);D.fitBounds(c,{padding:{top:110,right:90,bottom:210,left:90},maxZoom:17.2,pitch:I(52),duration:1200*!m.still})},goTo(a){ae();let b=2800*!m.still;return"circle"===a?ab(2200):"street"===a?ac():"world"===a?void D.flyTo({center:[78.5,19],zoom:1.5,pitch:0,bearing:0,padding:_(),duration:b}):void D.fitBounds(w[a],{padding:30,pitch:0,bearing:0,duration:b})},zoom(a){ae(),D.easeTo({zoom:D.getZoom()+a,duration:300*!m.still})},dive(a){E&&(ae(),D.easeTo({center:[E.lon,E.lat],zoom:18.6,pitch:30,padding:{left:0,bottom:0,top:0,right:0},duration:m.still?0:a}))},setInset(b){K=b,a.style.setProperty("--covered",`${b.bottom}px`),D.setPadding(_())},resize:()=>D.resize(),destroy(){clearTimeout(ai),cancelAnimationFrame(O),ag?.abort(),D.remove()}}}],40463)}]);