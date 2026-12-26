(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,22924,a=>{"use strict";var b=a.i(90072),c=a.i(8560),d=a.i(45840),e=a.i(5501),f=a.i(71232);let g=`
uniform sampler2D farMap;
uniform vec4 farBox;
uniform sampler2D nearMap;
uniform vec4 nearBox;
vec3 aerial(vec2 at, float blur) {
  vec2 a = (at - farBox.xy) * farBox.z;
  vec3 seen = texture2D(farMap, a, blur).rgb;
  // Past the edge of the photo the land goes on in its average colour.
  vec2 o = abs(a - 0.5);
  seen = mix(seen, texture2D(farMap, vec2(0.5) + (a - 0.5) * 0.12, 7.0).rgb, smoothstep(0.46, 0.5, max(o.x, o.y)));
  vec2 b = (at - nearBox.xy) * nearBox.z;
  vec2 e = abs(b - 0.5);
  float inside = nearBox.w * (1.0 - smoothstep(0.42, 0.49, max(e.x, e.y)));
  return mix(seen, texture2D(nearMap, b, blur).rgb, inside);
}`;class h{renderer;ground;sheet;map;target;box;constructor(a,c,d,e){this.renderer=a,this.ground=c,this.sheet=d,this.box=new b.$h(-3e3,-3e3,1/6e3,0);let f=256*d.side;this.target=new b.qL(f,f,{colorSpace:b.nj,magFilter:b.VV,minFilter:b.Q4,generateMipmaps:!0,anisotropy:e,depthBuffer:!1}),this.map=this.target.texture}async take(a,c,d,e){let{ground:g,sheet:h,renderer:i,map:j}=this,{zoom:k,side:l}=h,m=2**k,[n,o]=[Math.round((g.ox+a*g.metre)*m-l/2),Math.round((g.oy+c*g.metre)*m-l/2)],p=await Promise.all(Array.from({length:l*l},async(a,b)=>{let[c,e]=[b%l,Math.floor(b/l)];try{let a=await fetch(`${f.f}/${k}/${o+e}/${n+c}`,{signal:d});if(!a.ok)return null;return{cx:c,cy:e,picture:await createImageBitmap(await a.blob())}}catch{return null}})),q=p.filter(a=>null!==a);if(d.aborted||q.length<.6*p.length)return!1;let r=new b.wq;for(let[a,{cx:c,cy:f,picture:g}]of(j.generateMipmaps=!0,i.initRenderTarget(this.target),q.entries())){let h=new b.Sj(g);if(h.colorSpace=b.nj,j.generateMipmaps=a===q.length-1,i.copyTextureToTexture(h,j,null,r.set(256*c,256*f)),e?.(g,c,f),h.dispose(),g.close(),a%4==3&&await new Promise(a=>requestAnimationFrame(a)),d.aborted)return!1}return this.box.set((n/m-g.ox)/g.metre,(o/m-g.oy)/g.metre,m*g.metre/l,1),!0}dispose(){this.target.dispose()}}class i{wide;uniforms;pixels;centre;busy;far;near;stop;blank;constructor(a,c,d,e,f){let g;this.wide=d,this.pixels=null,this.centre=null,this.busy=!1,this.stop=new AbortController,this.blank=((g=new b.U7(new Uint8Array([148,138,118,255]),1,1)).colorSpace=b.nj,g.needsUpdate=!0,g),this.far=new h(a,c,d,f),this.near=e?[new h(a,c,e,f),new h(a,c,e,f)]:[],this.uniforms={farMap:{value:this.blank},farBox:{value:this.far.box},nearMap:{value:this.blank},nearBox:{value:new b.$h(-3e3,-3e3,1/6e3,0)}}}async open(){let a=document.createElement("canvas");a.width=a.height=1536;let b=a.getContext("2d",{willReadFrequently:!0}),c=1536/this.wide.side;return!!await this.far.take(0,0,this.stop.signal,(a,d,e)=>b.drawImage(a,d*c,e*c,c+1,c+1))&&(this.uniforms.farMap.value=this.far.map,this.pixels=b.getImageData(0,0,1536,1536).data,!0)}follow(a,b){let c=this.near[0];!c||this.busy||this.centre&&230>Math.hypot(this.centre.x-a,this.centre.z-b)||(this.busy=!0,this.centre={x:a,z:b},c.take(a,b,this.stop.signal).then(a=>{this.busy=!1,a&&(this.uniforms.nearMap.value=c.map,this.uniforms.nearBox.value=c.box,this.near.reverse())}))}greenAt(a,b){if(!this.pixels)return null;let{x:c,y:d,z:e}=this.far.box,[f,g]=[Math.floor((a-c)*e*1536),Math.floor((b-d)*e*1536)];if(f<0||g<0||f>=1536||g>=1536)return 0;let h=(1536*g+f)*4,[i,j,k]=[this.pixels[h],this.pixels[h+1],this.pixels[h+2]];return Math.max(0,Math.min(1,(j-i)/14+(j-k)/40))*Math.max(0,Math.min(1,(135-(i+j+k)/3)/45))}dispose(){this.stop.abort(),this.blank.dispose(),this.far.dispose(),this.near.forEach(a=>a.dispose())}}let j={KeyW:"ahead",ArrowUp:"ahead",KeyS:"back",ArrowDown:"back",KeyA:"left",ArrowLeft:"left",KeyD:"right",ArrowRight:"right",ShiftLeft:"fast",ShiftRight:"fast",Space:"up",KeyC:"down"};class k{canvas;walker;stick;onKey;onTap;onHold;freedAt;paused;held;pointers;spread;tap;glide;off;constructor(a,b){this.canvas=a,this.walker=b,this.stick={x:0,y:0,lift:0},this.onKey=null,this.onTap=null,this.onHold=null,this.freedAt=-1/0,this.paused=!1,this.held=new Set,this.pointers=new Map,this.spread=0,this.tap={x:0,y:0,at:0},this.glide={x:0,y:0},this.off=new AbortController;let{signal:c}=this.off;addEventListener("keydown",a=>this.press(a),{signal:c}),addEventListener("keyup",a=>this.held.delete(j[a.code]??""),{signal:c}),addEventListener("blur",()=>this.held.clear(),{signal:c}),a.style.touchAction="none",a.addEventListener("pointerdown",a=>this.down(a),{signal:c}),a.addEventListener("pointermove",a=>this.move(a),{signal:c}),a.addEventListener("pointerup",a=>this.up(a),{signal:c}),a.addEventListener("pointercancel",a=>this.pointers.delete(a.pointerId),{signal:c}),a.addEventListener("wheel",a=>this.wheel(a),{signal:c,passive:!1}),document.addEventListener("mousemove",a=>this.steer(a),{signal:c}),document.addEventListener("pointerlockchange",()=>{b.steady=this.holding,this.holding||(this.freedAt=performance.now()),this.onHold?.(this.holding)},{signal:c}),a.style.cursor="grab",a.addEventListener("contextmenu",a=>a.preventDefault(),{signal:c})}push(a,b){this.stick.x=a,this.stick.y=b}lift(a){this.stick.lift=a}pause(a){this.paused=a,a&&(this.held.clear(),this.hold(!1))}get holding(){return document.pointerLockElement===this.canvas}hold(a){if(a!==this.holding){if(!a)return document.exitPointerLock();Promise.resolve(this.canvas.requestPointerLock?.()).catch(()=>{})}}steer(a){!this.holding||Math.abs(a.movementX)+Math.abs(a.movementY)>500||this.walker.look(.0024*a.movementX,-(.0024*a.movementY))}press(a){if(this.paused||a.ctrlKey||a.metaKey||a.altKey)return;let b=a.target;if(b.closest?.("input, select, textarea, [data-own-keys]"))return;let c=j[a.code];if(c&&!("Space"===a.code&&b.closest?.("button, a"))){a.preventDefault(),this.held.add(c);return}a.repeat||this.onKey?.(a.code)}down(a){this.holding||(this.canvas.style.cursor="grabbing",this.pointers.set(a.pointerId,{x:a.clientX,y:a.clientY}),this.canvas.setPointerCapture(a.pointerId),this.tap={x:a.clientX,y:a.clientY,at:a.timeStamp},this.glide.x=this.glide.y=0,this.spread=0,document.activeElement?.blur?.())}up(a){let b=this.canvas.getBoundingClientRect();if(this.holding){0===a.button&&this.onTap?.(b.width/2,b.height/2)&&this.hold(!1);return}this.canvas.style.cursor="grab";let c=1===this.pointers.size;this.pointers.delete(a.pointerId),!c||0!==a.button||a.timeStamp-this.tap.at>350||Math.hypot(a.clientX-this.tap.x,a.clientY-this.tap.y)>8||this.onTap?.(a.clientX-b.left,a.clientY-b.top)||"mouse"!==a.pointerType||this.hold(!0)}move(a){let b=this.pointers.get(a.pointerId);if(!b)return;let[c,d]=[a.clientX-b.x,a.clientY-b.y];if(b.x=a.clientX,b.y=a.clientY,2===this.pointers.size){let[a,b]=[...this.pointers.values()],c=Math.hypot(a.x-b.x,a.y-b.y);this.spread&&this.zoom((this.spread-c)*.025),this.spread=c;return}let e=("mouse"===a.pointerType?.0042:.0062)*Math.min(1.4,900/Math.max(500,this.canvas.clientWidth));this.walker.look(-c*e,d*e),this.glide.x=-c*e,this.glide.y=d*e}wheel(a){a.preventDefault(),this.zoom((a.deltaMode?16*a.deltaY:a.deltaY)*.006)}zoom(a){let{walker:b}=this;if(b.back<.6)b.back=2.6*(a>0);else{let c=b.back+a;b.back=c<2.1?0:Math.min(13,Math.max(2.6,c))}}pad(){let a=navigator.getGamepads?.().find(a=>a?.mapping==="standard");if(!a)return null;let b=(a=0)=>.14>Math.abs(a)?0:a,c=b=>a.buttons[b]?.value??0;return{x:b(a.axes[0]),y:-b(a.axes[1]),lx:b(a.axes[2]),ly:b(a.axes[3]),lift:c(7)-c(6),fast:c(0)>.5||c(10)>.5}}update(a){let{held:b,stick:c,walker:d,glide:e}=this,{input:f}=d,g=a=>+!!b.has(a),h=this.pad();if(f.x=Math.max(-1,Math.min(1,g("right")-g("left")+c.x+(h?.x??0))),f.y=Math.max(-1,Math.min(1,g("ahead")-g("back")+c.y+(h?.y??0))),f.fast=b.has("fast")||(h?.fast??!1)||Math.hypot(c.x,c.y)>.96,f.lift=Math.max(-1,Math.min(1,g("up")-g("down")+c.lift+(h?.lift??0))),h&&(h.lx||h.ly)&&d.look(h.lx*a*2.4,-h.ly*a*1.6),!this.pointers.size&&Math.abs(e.x)+Math.abs(e.y)>2e-4){let b=Math.exp(-7*a);d.look(e.x*a*60,e.y*a*60),e.x*=b,e.y*=b}f.lift>0&&!d.flying&&d.fly(!0)}dispose(){this.off.abort(),this.hold(!1)}}let l=`
uniform vec3 hazeTint;
uniform float hazeDense;
uniform vec3 sunWay;
uniform vec3 sunGlow;
float hazeAt(vec3 at) {
  vec3 way = at - cameraPosition;
  float far = length(way);
  const float fall = 0.011;
  float slope = way.y / max(far, 0.001) * fall;
  float thick = exp(-max(cameraPosition.y, 0.0) * fall) * (abs(slope) > 0.00001 ? (1.0 - exp(-far * slope)) / slope : far);
  return 1.0 - exp(-thick * hazeDense);
}
vec3 inHaze(vec3 colour, vec3 at) {
  vec3 glow = sunGlow * pow(max(dot(normalize(at - cameraPosition), sunWay), 0.0), 6.0);
  return mix(colour, hazeTint + glow, clamp(hazeAt(at), 0.0, 1.0));
}`,m="float falls(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }",n=`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
float softShade(sampler2DShadow map, vec2 size, vec3 at) {
  vec2 uv = at.xy * size;
  vec2 base = floor(uv + 0.5);
  vec2 s = uv + 0.5 - base;
  base = (base - 0.5) / size;
  vec3 wx = vec3(4.0 - 3.0 * s.x, 7.0, 1.0 + 3.0 * s.x);
  vec3 wy = vec3(4.0 - 3.0 * s.y, 7.0, 1.0 + 3.0 * s.y);
  vec3 x = vec3((3.0 - 2.0 * s.x) / wx.x - 2.0, (3.0 + s.x) / 7.0, s.x / wx.z + 2.0) / size.x + base.x;
  vec3 y = vec3((3.0 - 2.0 * s.y) / wy.x - 2.0, (3.0 + s.y) / 7.0, s.y / wy.z + 2.0) / size.y + base.y;
  vec3 a = vec3(textureLod(map, vec3(x.x, y.x, at.z), 0.0), textureLod(map, vec3(x.y, y.x, at.z), 0.0), textureLod(map, vec3(x.z, y.x, at.z), 0.0));
  vec3 b = vec3(textureLod(map, vec3(x.x, y.y, at.z), 0.0), textureLod(map, vec3(x.y, y.y, at.z), 0.0), textureLod(map, vec3(x.z, y.y, at.z), 0.0));
  vec3 c = vec3(textureLod(map, vec3(x.x, y.z, at.z), 0.0), textureLod(map, vec3(x.y, y.z, at.z), 0.0), textureLod(map, vec3(x.z, y.z, at.z), 0.0));
  return dot(vec3(dot(a, wx), dot(b, wx), dot(c, wx)), wy) / 144.0;
}
float quickShade(sampler2DShadow map, vec2 size, vec3 at) {
  vec2 uv = at.xy * size;
  vec2 base = floor(uv + 0.5);
  vec2 s = uv + 0.5 - base;
  base = (base - 0.5) / size;
  vec2 wx = vec2(3.0 - 2.0 * s.x, 1.0 + 2.0 * s.x);
  vec2 wy = vec2(3.0 - 2.0 * s.y, 1.0 + 2.0 * s.y);
  vec2 x = vec2((2.0 - s.x) / wx.x - 1.0, s.x / wx.y + 1.0) / size.x + base.x;
  vec2 y = vec2((2.0 - s.y) / wy.x - 1.0, s.y / wy.y + 1.0) / size.y + base.y;
  vec4 q = vec4(textureLod(map, vec3(x.x, y.x, at.z), 0.0), textureLod(map, vec3(x.y, y.x, at.z), 0.0), textureLod(map, vec3(x.x, y.y, at.z), 0.0), textureLod(map, vec3(x.y, y.y, at.z), 0.0));
  return dot(q, vec4(wx.x * wy.x, wx.y * wy.x, wx.x * wy.y, wx.y * wy.y)) / 16.0;
}
/** Fades out towards the rim of the picture, so no shadow ends in a line or pops up. */
float rimOf(vec2 at) {
  vec2 e = abs(at - 0.5);
  return 1.0 - smoothstep(0.4, 0.49, max(e.x, e.y));
}
float sunShade() {
  vec3 at = vDirectionalShadowCoord[0].xyz;
  at.z += directionalLightShadows[0].shadowBias;
  float rim = rimOf(at.xy);
  float lit = 1.0;
  if (rim > 0.0) lit = mix(1.0, softShade(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, at), rim);
  at = vDirectionalShadowCoord[1].xyz;
  at.z += directionalLightShadows[1].shadowBias;
  rim = rimOf(at.xy);
  if (rim > 0.0) lit = min(lit, mix(1.0, quickShade(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, at), rim));
  return lit;
}
#endif`,o=c.Y.lights_fragment_begin.replace(/#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/,`
#if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
  DirectionalLight directionalLight = directionalLights[0];
  getDirectionalLightInfo(directionalLight, directLight);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
  if (receiveShadow) directLight.color *= sunShade();
  #endif
  RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
#endif`);function p(a,b,c={}){a.onBeforeCompile=a=>{Object.assign(a.uniforms,b,c.uniforms);let d=(a,b,c="")=>a.replace(`#include <${b}>`,`#include <${b}>
${c}`),e=a.vertexShader;e=d(e,"common",`varying vec3 vWorld;
uniform float time;
${c.vertexPars??""}`),e=d(e,"beginnormal_vertex",c.vertexNormal),e=d(e,"begin_vertex",c.vertex),a.vertexShader=e=d(e,"project_vertex","vWorld = cameraPosition + (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;");let f=a.fragmentShader;f=d(f,"common",`varying vec3 vWorld;
uniform sampler2D noiseMap;
uniform float time;
uniform float night;
${m}
${l}
${c.pars??""}`),f=d(f,"shadowmap_pars_fragment",n).replace("#include <lights_fragment_begin>",o),f=d(f,"color_fragment",c.colour),f=d(f,"roughnessmap_fragment",c.rough),f=d(f,"normal_fragment_maps",c.normal),f=d(f,"emissivemap_fragment",c.glow),f=d(f,"lights_fragment_end","reflectedLight.directSpecular = min(reflectedLight.directSpecular, 0.025 + diffuseColor.rgb * 0.22);"),a.fragmentShader=f=d(f,"opaque_fragment","gl_FragColor.rgb = inHaze(gl_FragColor.rgb, vWorld);")};let d=Object.values(c).filter(a=>"string"==typeof a).join();return a.customProgramCacheKey=()=>d,a}let q=`
vec3 bumped(vec3 facing, vec2 at, float strength, vec3 axisA, vec3 axisB) {
  vec2 slope = texture2D(noiseMap, at).ba * 2.0 - 1.0;
  vec3 way = axisA * slope.x + axisB * slope.y;
  return normalize(facing + (viewMatrix * vec4(way * strength, 0.0)).xyz);
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`;var r=a.i(11791);let s={transparent:!1,blending:b.UM,blendSrc:b.tx,blendDst:b.oL,blendSrcAlpha:b.DB,blendDstAlpha:b.Vt,depthTest:!0,depthWrite:!1};function t(a){let c=[],d=[],e=[],f=[],g=(a,b,f,g,h,i,j,k,l)=>(c.push(a,0,b),d.push(f,g,l),e.push(h,i,j,k),c.length/3-1);for(let{line:b,half:c,kind:d,seed:e}of a){let a=[0,b.length-2];for(let c=2;c<b.length-2;c+=2).75>Math.cos(Math.atan2(b[c+1]-b[c-1],b[c]-b[c-2])-Math.atan2(b[c+3]-b[c+1],b[c+2]-b[c]))&&a.push(c);for(let h of a){let[a,i]=[b[h],b[h+1]],j=g(a,i,0,0,-1,c,d,e,0);for(let b=0;b<8;b++){let h=b/8*Math.PI*2;g(a,i,1.03*Math.cos(h),1.03*Math.sin(h),-1,c,d,e,1),f.push(j,j+1+(b+1)%8,j+1+b)}}}for(let{line:b,half:c,kind:d,seed:e}of a){let a=40*e,h=-1,i=b.length/2,j=a=>{let[c,d]=[b[2*a+2]-b[2*a],b[2*a+3]-b[2*a+1]],e=Math.hypot(c,d)||1;return[c/e,d/e]};for(let k=0;k<i;k++){let[l,m]=[b[2*k],b[2*k+1]],[n,o]=j(Math.max(0,k-1)),[p,q]=j(Math.min(i-2,k));k&&(a+=Math.hypot(l-b[2*k-2],m-b[2*k-1]));let r=n*p+o*q,s=(b,f,h)=>{let i=g(l,m,f*h,-b*h,a,c,d,e,-1);return g(l,m,-f*h,b*h,a,c,d,e,1),i},t=(a,b)=>f.push(a,a+1,b,a+1,b+1,b);if(r>=.75){let a=Math.hypot(n+p,o+q),b=s((n+p)/a,(o+q)/a,1/Math.sqrt((1+r)/2));h>=0&&t(h,b),h=b}else{let a=s(n,o,1);h>=0&&t(h,a),h=s(p,q,1)}}}let h=new b.ld;return h.setAttribute("position",new b.ki(c,3)),h.setAttribute("side",new b.ki(d,3)),h.setAttribute("info",new b.ki(e,4)),h.setIndex(f),h}function u(a){let c=[],d=[],e=[];for(let f of a){let a=c.length/3,g=[];for(let a=0;a<f.ring.length;a+=2)c.push(f.ring[a],0,f.ring[a+1]),d.push(f.kind),g.push(new b.wq(f.ring[a],f.ring[a+1]));for(let[c,d,f]of b.DE.triangulateShape(g,[])){let[b,h,i]=[g[c],g[d],g[f]],j=(h.y-b.y)*(i.x-b.x)-(h.x-b.x)*(i.y-b.y)>0;e.push(a+c,a+(j?d:f),a+(j?f:d))}}let f=new b.ld;return f.setAttribute("position",new b.ki(c,3)),f.setAttribute("kind",new b.ki(d,1)),f.setIndex(e),f}let v={vertexPars:"",vertexNormal:"objectNormal = vec3(0.0, 1.0, 0.0);"},w="float photoShare(float far) { return smoothstep(40.0, 170.0, far + max(cameraPosition.y - 6.0, 0.0) * 4.0) * farBox.w; }",x=`
vec3 soil(vec2 at, float green, out float rough) {
  // Each look at the noise is turned another way, so its repeats never line up.
  vec2 turned = vec2(at.x * 0.8 - at.y * 0.6, at.x * 0.6 + at.y * 0.8);
  float broad = texture2D(noiseMap, at * 0.0113).r * 0.6 + texture2D(noiseMap, turned * 0.031).r * 0.4;
  float mid = texture2D(noiseMap, turned * 0.047 + 0.37).r * 0.55 + texture2D(noiseMap, at * 0.171).r * 0.45;
  float fine = texture2D(noiseMap, turned * 0.73).g;
  float grit = texture2D(noiseMap, at * 3.1).g;
  vec3 earth = mix(vec3(0.33, 0.225, 0.14), vec3(0.52, 0.4, 0.27), broad * 0.7 + fine * 0.45);
  earth *= 0.72 + 0.5 * grit;
  // Pebbles.
  earth = mix(earth, vec3(0.5, 0.46, 0.4), smoothstep(0.72, 0.8, grit) * 0.6);
  vec3 grass = mix(vec3(0.1, 0.17, 0.045), vec3(0.27, 0.33, 0.1), fine * 0.6 + mid * 0.5) * (0.6 + 0.8 * grit);
  float cover = smoothstep(0.42, 0.66, green * 0.9 + (mid - 0.5) * 0.8 + (broad - 0.5) * 0.5 + (fine - 0.5) * 0.5);
  rough = mix(0.96, 0.88, cover);
  return mix(earth, grass, cover);
}`;class y{group=new b.C9;water;constructor(a,c,d,e){let{uniforms:f}=c,h=(a,c,d)=>{let e=new b.kE((a=>{let c=a.attributes.position.count,d=new Int8Array(3*c);for(let a=0;a<c;a++)d[3*a+1]=127;return a.setAttribute("normal",new b.f5(d,3,!0)),a})(a),c);return e.renderOrder=d,e.receiveShadow=!0,e.frustumCulled=!1,e.matrixAutoUpdate=!1,this.group.add(e),e},i=p(e({roughness:.95,depthWrite:!1}),d,{uniforms:f,pars:`${g}${w}${x}${q}
float floorRough;`,colour:`
        float far = distance(vWorld, cameraPosition);
        vec3 seen = aerial(vWorld.xz, 0.0);
        vec3 about = aerial(vWorld.xz, 3.5);
        // The photo tells grass from earth, and close by both are drawn anew.
        float lush = clamp((about.g - about.r) * 26.0 + (about.g - about.b) * 7.0, 0.0, 1.0);
        vec3 close = soil(vWorld.xz, lush, floorRough);
        close = mix(close, close * (about / max(dot(about, vec3(0.333)), 0.02)), 0.35);
        float broad = texture2D(noiseMap, vWorld.xz * 0.012).r;
        float grain = texture2D(noiseMap, vWorld.xz * 0.35).g;
        seen *= (0.82 + 0.36 * grain) * 1.05;
        // From above, the photo. From the ground, the earth.
        float away = photoShare(far);
        diffuseColor.rgb = mix(close, seen, max(away, 0.12));`,normal:"normal = bumped(normal, vWorld.xz * 0.55, 0.75 * (1.0 - smoothstep(12.0, 60.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));"});h(new b.CQ(16e3,16e3,24,24).rotateX(-Math.PI/2),i,100);let j=a.lands.filter(a=>a.kind!==r.U);if(j.length){let a=p(e({...s,roughness:.95}),d,{...v,uniforms:f,vertexPars:"attribute float kind;\nvarying float vKind;",vertex:"vKind = kind;",pars:`${g}${w}${x}${q}
varying float vKind;
float floorRough;`,colour:`
          float far = distance(vWorld, cameraPosition);
          int k = int(vKind + 0.5);
          float green = k == 0 ? 0.95 : k == 1 ? 0.66 : k == 2 ? 0.05 : k == 3 ? 0.8 : k == 4 ? 0.35 : 0.5;
          vec3 close = soil(vWorld.xz, green, floorRough);
          // Fields are ploughed in rows.
          if (k == 1) close *= 0.84 + 0.22 * sin(vWorld.x * 4.4 + vWorld.z * 1.3 + texture2D(noiseMap, vWorld.xz * 0.05).r * 3.0) * (1.0 - smoothstep(20.0, 80.0, far));
          diffuseColor.rgb = close;
          diffuseColor.a = 0.85 * (1.0 - photoShare(far));`,normal:"normal = bumped(normal, vWorld.xz * 0.6, 0.7 * (1.0 - smoothstep(12.0, 60.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));"});h(u(j),a,110)}let k=u(a.lands.filter(a=>a.kind===r.U)),l=p(e({...s,color:"#1d3a36",roughness:.07,metalness:0,envMapIntensity:1.25}),d,{...v,pars:q,colour:`
        float far = distance(vWorld, cameraPosition);
        float silt = texture2D(noiseMap, vWorld.xz * 0.008).r;
        diffuseColor.rgb = mix(vec3(0.028, 0.075, 0.062), vec3(0.075, 0.1, 0.055), silt);`,normal:`
        // Two sets of ripples that drift across each other.
        float calm = 0.34 * (1.0 - smoothstep(60.0, 900.0, far) * 0.75);
        vec2 a = texture2D(noiseMap, vWorld.xz * 0.075 + vec2(time * 0.012, time * 0.007)).ba * 2.0 - 1.0;
        vec2 b = texture2D(noiseMap, vWorld.xz * 0.19 - vec2(time * 0.017, -time * 0.011)).ba * 2.0 - 1.0;
        vec2 tip = (a + b * 0.6) * calm;
        normal = normalize(normal + (viewMatrix * vec4(tip.x, 0.0, tip.y, 0.0)).xyz);`});this.water=h(k,l,120),a.streams.length&&h(t(a.streams.map((a,b)=>({line:a,half:2.2,kind:0,seed:(0,r.o)(b)}))),p(e({...s,roughness:.12}),d,{...v,vertexPars:"attribute vec3 side;\nattribute vec4 info;\nvarying float vAcross;",vertex:"vAcross = side.z; transformed.xz += side.xy * info.y;",pars:`${q}
varying float vAcross;`,colour:`
          float bank = 1.0 - abs(vAcross) + (texture2D(noiseMap, vWorld.xz * 0.12).r - 0.5) * 0.7;
          diffuseColor.rgb = mix(vec3(0.16, 0.12, 0.075), vec3(0.05, 0.085, 0.07), smoothstep(0.2, 0.4, bank));
          diffuseColor.a = smoothstep(0.0, 0.25, bank);`,normal:"normal = bumped(normal, vWorld.xz * 0.15 + time * 0.02, 0.35, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));"}),121);let m=t(a.roads.map((a,b)=>({line:a.line,half:r.h[a.kind].half,kind:a.kind,seed:(0,r.o)(b,3)})).sort((a,b)=>(b.kind===r.r?-1:b.kind)-(a.kind===r.r?-1:a.kind))),n={vertexPars:"attribute vec3 side;\nattribute vec4 info;\nvarying vec2 vRoad;\nflat varying vec3 vInfo;",pars:`${q}
varying vec2 vRoad;
flat varying vec3 vInfo;`};h(m,p(e({...s,roughness:.96}),d,{...v,...n,vertex:"float wide = info.y + (info.z < 5.5 ? 2.2 : 0.9); vRoad = vec2(info.x, side.z * wide); vInfo = info.yzw; transformed.xz += side.xy * wide;",colour:`
        float wide = vInfo.x + (vInfo.y < 5.5 ? 2.2 : 0.9);
        float left = wide - abs(vRoad.y);
        // The road covers the middle, so nothing is painted there twice.
        if (vInfo.y < ${(r.d-.5).toFixed(1)} && left > 3.3) discard;
        float far = distance(vWorld, cameraPosition);
        float broad = texture2D(noiseMap, vWorld.xz * 0.05).r;
        float fine = texture2D(noiseMap, vWorld.xz * 0.9).g;
        diffuseColor.rgb = mix(vec3(0.36, 0.27, 0.19), vec3(0.5, 0.42, 0.33), broad * 0.6 + fine * 0.4) * (0.75 + 0.45 * texture2D(noiseMap, vWorld.xz * 3.1).g);
        diffuseColor.a = smoothstep(0.0, 1.7, left + (broad - 0.5) * 2.4 + (fine - 0.5) * 0.8) * (0.9 - 0.35 * smoothstep(150.0, 600.0, far));`,normal:"normal = bumped(normal, vWorld.xz * 0.7, 0.6 * (1.0 - smoothstep(12.0, 50.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));"}),130),h(m,p(e({...s,roughness:.85}),d,{...v,...n,vertex:"vRoad = vec2(info.x, side.z * info.y); vInfo = info.yzw; transformed.xz += side.xy * info.y;",pars:`${n.pars}
float tarRough;
float tarBump;`,colour:`
        float far = distance(vWorld, cameraPosition);
        float hal = vInfo.x;
        float kind = vInfo.y;
        float seed = vInfo.z;
        float off = abs(vRoad.y);
        float along = vRoad.x;
        float broad = texture2D(noiseMap, vWorld.xz * 0.043).r;
        float mid = texture2D(noiseMap, vWorld.xz * 0.27).r;
        float fine = texture2D(noiseMap, vWorld.xz * 1.9).g;
        float grit = texture2D(noiseMap, vWorld.xz * 7.0).g;
        bool dirt = kind > ${(r.d-.5).toFixed(1)} && kind < ${(r.K+.5).toFixed(1)};
        bool rail = kind > ${(r.r-.5).toFixed(1)};
        // Lanes between houses are mostly cast in concrete. The rest is tar.
        bool slab = kind > 3.5 && seed > (kind > 4.5 ? 0.3 : 0.52);
        vec3 c;
        tarRough = 0.86;
        tarBump = 0.55;
        if (dirt) {
          c = mix(vec3(0.34, 0.24, 0.155), vec3(0.5, 0.385, 0.27), broad * 0.6 + fine * 0.4) * (0.75 + 0.45 * grit);
          // Two worn wheel tracks.
          c *= 1.0 + 0.2 * falls(0.0, 0.35, abs(off - 0.62));
          tarRough = 0.96;
        } else if (rail) {
          c = mix(vec3(0.2, 0.18, 0.16), vec3(0.4, 0.37, 0.33), fine) * (0.5 + 0.8 * grit);
          float sleeper = step(fract(along / 0.65), 0.36) * step(off, 1.05);
          c = mix(c, vec3(0.42, 0.4, 0.37), sleeper * 0.8);
          float track = falls(0.03, 0.05, abs(off - 0.72));
          c = mix(c, vec3(0.5, 0.45, 0.42), track);
          tarRough = mix(0.95, 0.3, track);
        } else if (slab) {
          c = mix(vec3(0.42, 0.405, 0.375), vec3(0.56, 0.545, 0.505), broad * 0.5 + mid * 0.5) * (0.86 + 0.26 * grit);
          // Joints between the slabs, and hairline cracks.
          float joint = 2.25 - abs(fract(along / 4.5) - 0.5) * 4.5;
          c *= 1.0 - 0.45 * falls(0.012, 0.035 + far * 0.002, joint) * falls(20.0, 60.0, far);
          tarRough = 0.8;
          tarBump = 0.3;
        } else {
          c = mix(vec3(0.085, 0.085, 0.09), vec3(0.165, 0.16, 0.155), broad * 0.55 + mid * 0.45) * (0.72 + 0.6 * grit);
          // Mended patches are darker and smoother.
          float mend = smoothstep(0.7, 0.73, texture2D(noiseMap, vWorld.xz * 0.018 + seed).r);
          c *= 1.0 - 0.35 * mend;
          tarRough = mix(0.84, 0.62, mend);
          // Wheels polish the tar.
          float worn = falls(0.0, 0.9, abs(off - hal * 0.5));
          c *= 1.0 + 0.16 * worn;
          tarRough -= 0.14 * worn;
        }
        // Cracks.
        float crack = abs(texture2D(noiseMap, vWorld.xz * 0.115 + seed * 3.0).r - 0.5);
        c *= 1.0 - (dirt || rail ? 0.0 : 0.5) * falls(0.0, 0.012, crack) * step(0.42, broad) * (1.0 - smoothstep(20.0, 70.0, far));
        // Painted lines, worn thin in places.
        float soft = fwidth(off) + 0.012;
        if (along >= 0.0 && kind < 3.5) {
          float dash = step(fract(along / 9.0), 0.36);
          float line = (1.0 - smoothstep(0.065, 0.065 + soft, off)) * (kind < 2.5 ? dash : dash * 0.6);
          float rim = kind < 1.5 ? 1.0 - smoothstep(0.06, 0.06 + soft, abs(off - hal + 0.42)) : 0.0;
          float paint = max(line, rim * 0.9) * smoothstep(0.24, 0.5, mid * 0.6 + fine * 0.5);
          c = mix(c, vec3(0.78, 0.77, 0.72), paint * 0.88);
          tarRough = mix(tarRough, 0.55, paint);
        }
        // Dust blows in from the sides.
        float left = hal - off;
        float dust = falls(0.0, 1.3, left + (mid - 0.5) * 1.6);
        c = mix(c, vec3(0.45, 0.35, 0.25) * (0.75 + 0.45 * grit), dust * 0.72);
        c = mix(c, vec3(0.42, 0.34, 0.26), smoothstep(0.55, 0.85, broad) * 0.22);
        tarRough = mix(tarRough, 0.95, dust);
        diffuseColor.rgb = c;
        float ragged = (mid - 0.5) * 0.55 + (fine - 0.5) * 0.3;
        diffuseColor.a = smoothstep(-0.02, 0.22, left + ragged * (dirt ? 1.5 : 0.8)) * (dirt ? 0.8 : 1.0);`,normal:"normal = bumped(normal, vWorld.xz * 1.7, tarBump * (1.0 - smoothstep(8.0, 40.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));"}),140);let o=new b.kE(new b.CQ(16e3,16e3).rotateX(-Math.PI/2),new b.p$({colorWrite:!1}));o.renderOrder=180,o.frustumCulled=o.matrixAutoUpdate=!1,this.group.add(o)}dispose(){for(let a of this.group.children)a.geometry.dispose(),a.material.dispose()}}let z=a=>b=>(b.traverse(b=>b.layers.enable(a)),b),A=z(1),B=z(2);class C{sun;reach;follow;centre;way;at;turn;stale;wait;constructor(a,c,d,e){this.sun=c,this.reach=e,this.follow=new b.ya("#ffffff",0),this.centre=new b.cE(1/0,0,0),this.way=new b.cE,this.at=new b.cE,this.turn=new b.as,this.stale=!0,this.wait=0;let{follow:f}=this;for(let[a,b,g,h]of[[c,e,d,1],[f,46,Math.min(1536,d/2),2]]){let{shadow:c}=a;a.castShadow=!0,c.mapSize.setScalar(g),c.camera.layers.set(h),Object.assign(c.camera,{left:-b,right:b,top:b,bottom:-b,near:1,far:420}),c.bias=-3e-4,c.normalBias=.05}c.shadow.autoUpdate=!1,a.add(f,f.target)}changed(){this.stale=!0}covers(a,b,c){return Math.hypot(a-this.centre.x,b-this.centre.z)<1.5*this.reach+c}update(a,b,c){this.place(this.follow,b,c),this.wait-=a;let d=this.way.distanceToSquared(c)>1e-8;(!(Math.hypot(b.x-this.centre.x,b.z-this.centre.z)<.2*this.reach)||this.wait<=0&&(this.stale||d))&&(this.stale=!1,this.wait=d?.04:.12,this.way.copy(c),this.centre.copy(b),this.place(this.sun,b,c),this.sun.shadow.needsUpdate=!0)}place(a,b,c){let{at:d,turn:e}=this,{camera:f,mapSize:g}=a.shadow,h=(f.right-f.left)/g.x;f.position.copy(c),f.lookAt(0,0,0),e.copy(f.quaternion).invert(),d.set(b.x,0,b.z).applyQuaternion(e),d.set(Math.round(d.x/h)*h,Math.round(d.y/h)*h,d.z).applyQuaternion(e.invert()),a.target.position.copy(d),a.position.copy(d).addScaledVector(c,210)}dispose(){this.follow.dispose()}}let D=["#efe4cc","#e9e7df","#e8cf8b","#e6b795","#d9a3a0","#b9d2b4","#a8c6d4","#d8a550","#c9825f","#b8b0a4","#8fb8ad","#f1ead9","#e3d3b4","#cdd9dd","#e0c0a8","#a79f94"].map(a=>new b.Es(a)),E=a=>Math.max(1,Math.floor(a/3.05+.35)),F=a=>D[Math.floor((0,r.o)(a.x,a.z)*D.length)],G=`
varying float vAlong;
/*
 * The same at every point of a wall, so handed over as they are. Blended between
 * the corners, some graphics chips get them wrong by a hair from one point to the
 * next. Whatever is rounded from them then differs too, and every window turns
 * into flickering noise.
 */
flat varying vec3 vWall;
flat varying vec4 vOwn;
flat varying vec3 vOut;
float wallRough;
vec3 wallGlow;
vec3 wallTilt;
float wallFar;
/** What a wall looks like when a window is smaller than a point of the screen, and how much of that to show. */
vec3 wallPlain;
float wallVague;

/* A room behind an open shutter, worked out from where the look goes in. */
vec3 room(vec2 at, vec2 slant, float ww, float head, vec2 id) {
  // Looking straight in, the side walls are never reached. The sign has to stay right even then,
  // or the point lies far behind the visitor and comes out as a blinding dot.
  vec2 way = mix(vec2(-1.0), vec2(1.0), step(0.0, slant));
  vec3 dir = vec3(way * max(abs(slant), 0.0001), 1.0);
  vec3 reach = vec3((way.x * ww - at.x) / dir.x, ((way.y > 0.0 ? head : 0.0) - at.y) / dir.y, 2.6);
  float t = max(0.0, min(reach.x, min(reach.y, reach.z)));
  vec3 hit = vec3(at, 0.0) + dir * t;
  vec3 c;
  if (t == reach.z || t == reach.x) {
    // Shelves full of goods.
    float w = t == reach.z ? hit.x : hit.z;
    float shelf = hit.y / 0.42;
    vec2 cell = vec2(floor(w / 0.17), floor(shelf));
    float n = hash(cell + id * 7.0);
    vec3 goods = n < 0.2 ? vec3(0.72, 0.14, 0.08) : n < 0.4 ? vec3(0.85, 0.62, 0.12) : n < 0.55 ? vec3(0.12, 0.35, 0.5) : n < 0.7 ? vec3(0.8, 0.78, 0.7) : n < 0.85 ? vec3(0.14, 0.42, 0.2) : vec3(0.45, 0.2, 0.3);
    float full = step(fract(shelf), 0.45 + 0.35 * fract(n * 17.0)) * step(0.1, fract(w / 0.17));
    c = mix(vec3(0.34, 0.27, 0.19), goods, full * step(0.4, hit.y) * step(hit.y, head - 0.35));
    if (hit.y < 0.85 && t == reach.z) c = vec3(0.3, 0.22, 0.15);
  } else c = dir.y > 0.0 ? vec3(0.85, 0.82, 0.74) : vec3(0.34, 0.31, 0.28) * (0.8 + 0.2 * step(0.5, fract(hit.x) ) );
  return c * (1.05 - hit.z * 0.26);
}

void paintWall(inout vec3 c) {
  vec3 way = vWorld - cameraPosition;
  wallFar = length(way);
  way /= wallFar;
  wallGlow = vec3(0.0);
  wallTilt = vec3(0.0);
  wallRough = 0.88;
  wallPlain = c;
  wallVague = 0.0;
  if (vOwn.z > 0.5) {
    vec3 seen = aerial(vWorld.xz, 0.0);
    float stain = texture2D(noiseMap, vWorld.xz * 0.11 + vOwn.xy).r;
    float grit = texture2D(noiseMap, vWorld.xz * 0.9).g;
    c = mix(mix(c, vec3(0.5, 0.48, 0.45), 0.72), seen * 1.1, farBox.w * 0.8) * (0.62 + 0.42 * stain + 0.32 * grit);
    return;
  }
  float u = vAlong;
  float y = vWorld.y;
  float top = vWall.y;
  float front = vWall.z;
  float over = y - top;
  // Metres that one point of the screen covers. Asked for up here, where every point of the wall passes by.
  float point = max(fwidth(u), fwidth(y));
  float broad = texture2D(noiseMap, vec2(u, y) * 0.047 + vOwn.xy * 5.0).r;
  float fine = texture2D(noiseMap, vec2(u, y) * 0.62).g;
  float drip = texture2D(noiseMap, vec2(u * 0.23 + vOwn.x * 7.0, y * 0.019 + vOwn.y * 3.0)).r;
  c *= 0.8 + 0.26 * broad + 0.14 * fine;
  // Far away, windows would sparkle as one walks. They melt into the wall instead.
  wallPlain = c * 0.84;
  wallVague = smoothstep(0.22, 0.8, point);
  if (wallVague >= 1.0) return;
  if (!gl_FrontFacing) {
    // The inside of the wall around the roof.
    c = mix(c, vec3(0.42, 0.4, 0.37), 0.45 + 0.3 * drip);
    return;
  }
  // Rain runs down from the roof and leaves dark streaks. Earth splashes up from below.
  c = mix(c, c * vec3(0.5, 0.48, 0.45), smoothstep(0.5, 0.78, drip) * falls(-0.3, 3.4, -over) * 0.8);
  c = mix(c, vec3(0.36, 0.27, 0.19), falls(0.0, 1.0, y + (broad - 0.5) * 1.1) * 0.6);

  float storeys = max(1.0, floor(top / 3.05 + 0.35));
  float fh = top / storeys;
  float level = min(floor(y / fh), storeys);
  float v = y - level * fh;
  float bays = max(1.0, floor(vWall.x / 3.1));
  float bw = vWall.x / bays;
  float bay = clamp(floor(u / bw), 0.0, bays - 1.0);
  float h = u - (bay + 0.5) * bw;
  vec2 id = vec2(bay + floor(vOwn.x * 255.0 + 0.5) * 3.0, level * 7.0 + floor(vOwn.y * 255.0 + 0.5));
  float r = hash(id);

  // A band marks each floor, with a soft shade under it.
  float band = level > 0.5 ? falls(0.13, 0.15 + wallFar * 0.0015, v) : 0.0;
  c = mix(c, min(c * 1.18 + 0.03, vec3(0.92)), band * 0.75);
  if (over < 0.0) c *= 1.0 - 0.34 * smoothstep(fh - 0.5, fh, v);
  // The rim of the roof.
  c = mix(c, vec3(0.6, 0.58, 0.54), smoothstep(0.83, 0.85, over) * 0.8);
  if (over > 0.0 || top < 2.4) return;

  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), vOut));
  float into = max(-dot(way, vOut), 0.07);
  vec2 slant = vec2(dot(way, right), way.y) / into;
  bool shop = front > 0.5 && level < 0.5 && vOwn.w > 0.5;
  bool door = !shop && level < 0.5 && front > 0.5 && abs(bay - min(floor(vOwn.x * bays), bays - 1.0)) < 0.5;
  if (!shop && !door && r > (front > 0.5 ? 0.95 : 0.55)) return;
  float ww = shop ? bw * 0.5 - 0.17 : door ? 0.5 : min(0.42 + 0.3 * vOwn.y, bw * 0.5 - 0.4);
  float head = min(shop ? 2.55 : 2.2, fh - 0.32);
  float sill = shop ? 0.12 : door ? 0.1 : head - 1.25;
  if (ww < 0.25) return;
  float soft = point * 0.75 + 0.004;
  vec2 e = vec2(ww - abs(h), min(v - sill, head - v));
  float hole = smoothstep(-soft, soft, min(e.x, e.y));

  // A plaster frame, and the ledge that keeps the sun and rain off, with its shadow.
  if (!shop) {
    float rim = smoothstep(-soft, soft, min(ww + 0.09 - abs(h), min(v - sill + 0.09, head + 0.09 - v)));
    c = mix(c, min(c * 1.25 + 0.04, vec3(0.93)), rim * 0.7);
    float ledge = smoothstep(-soft, soft, ww + 0.24 - abs(h)) * smoothstep(-soft, soft, 0.055 - abs(v - head - 0.2));
    float shade = smoothstep(-0.06, 0.06, ww + 0.24 - abs(h)) * step(v, head + 0.14) * falls(0.0, 0.75, head + 0.14 - v);
    c *= 1.0 - 0.5 * shade;
    c = mix(c, min(c * 1.3 + 0.05, vec3(0.9)), ledge);
  }
  if (hole <= 0.0) return;

  float near = falls(55.0, 130.0, wallFar);
  float deep = shop ? 0.3 : 0.17;
  vec2 back = vec2(h, v) + slant * deep * near;
  vec2 eb = vec2(ww - abs(back.x), min(back.y - sill, head - back.y));
  float inside = smoothstep(-soft, soft, min(eb.x, eb.y));
  float lamp = step(shop ? 0.18 : 0.52, fract(r * 91.7));
  vec3 warm = mix(vec3(1.0, 0.62, 0.27), vec3(0.8, 0.9, 1.0), step(0.72, fract(r * 47.3)));
  vec3 in_;
  float rough = 0.85;
  vec3 light = vec3(0.0);
  if (shop) {
    float pull = fract(r * 13.7 + vOwn.y);
    if (pull < 0.36) {
      // Rolled down for the day.
      vec3 steel = pull < 0.12 ? vec3(0.09, 0.2, 0.33) : pull < 0.24 ? vec3(0.13, 0.29, 0.23) : vec3(0.42, 0.43, 0.43);
      float ribs = back.y / 0.085;
      in_ = steel * (0.78 + 0.3 * fine) * (1.0 - 0.3 * falls(60.0, 90.0, wallFar) * smoothstep(0.6, 1.0, fract(ribs)));
      in_ = mix(in_, vec3(0.3, 0.2, 0.13), falls(0.0, 0.7, back.y) * 0.45 + 0.35 * smoothstep(0.62, 0.8, drip));
      wallTilt = vec3(0.0, sin(ribs * 6.2832) * 0.5 * falls(14.0, 40.0, wallFar), 0.0);
      rough = 0.5;
    } else {
      in_ = room(back, slant, ww, head, id);
      light = in_ * warm * mix(0.3, 1.05 * lamp, night);
      in_ *= 0.4;
    }
  } else if (door) {
    vec3 wood = fract(r * 5.1) < 0.4 ? vec3(0.24, 0.11, 0.055) : fract(r * 5.1) < 0.7 ? vec3(0.1, 0.24, 0.27) : vec3(0.3, 0.19, 0.1);
    vec2 panel = abs(fract(vec2(back.x / ww * 0.99 + 0.5, back.y / 0.62)) - 0.5);
    in_ = wood * (0.72 + 0.4 * step(max(panel.x, panel.y), 0.4)) * (0.8 + 0.3 * fine);
    rough = 0.6;
  } else {
    // Glass with a curtain behind it, two panes and an iron grille.
    float cloth = fract(r * 29.3);
    vec3 behind = cloth < 0.4 ? vec3(0.02, 0.026, 0.03) : cloth < 0.6 ? vec3(0.32, 0.2, 0.12) : cloth < 0.8 ? vec3(0.13, 0.2, 0.24) : vec3(0.4, 0.37, 0.3);
    behind *= 0.7 + 0.3 * sin(back.x * 38.0);
    in_ = mix(vec3(0.02, 0.028, 0.034), behind, 0.65);
    float bar = max(falls(0.022, 0.026 + soft, abs(back.x)), falls(0.03, 0.034 + soft, min(eb.x, eb.y)));
    in_ = mix(in_, vec3(0.4, 0.37, 0.32), bar);
    rough = mix(0.24, 0.6, bar);
    light = warm * night * lamp * (0.35 + 0.65 * cloth) * 0.7 * (1.0 - bar);
    float grille = smoothstep(0.4, 0.44, abs(fract(v / 0.155) - 0.5)) * falls(20.0, 45.0, wallFar);
    in_ = mix(in_, vec3(0.62, 0.6, 0.55) * step(0.5, vOwn.x) + 0.06, grille * 0.85);
    rough = mix(rough, 0.6, grille);
    light *= 1.0 - grille * 0.8;
  }
  // The sides of the opening lie in shade.
  vec3 reveal = c * (0.42 + 0.2 * step(0.0, slant.y));
  in_ = mix(reveal, in_, inside);
  // And the wall above throws a shadow on what is set back.
  in_ *= 1.0 - 0.45 * falls(0.0, 0.55, head - v);
  c = mix(c, in_, hole);
  // Panes far away do not flash in the sun.
  rough = mix(0.8, rough, falls(35.0, 120.0, wallFar));
  wallRough = mix(wallRough, mix(0.9, rough, inside), hole);
  wallGlow = light * hole * inside;
  wallTilt *= hole * inside;
}`;class H{town;air;group;material;outline;shops;constructor(a,c,d,e){this.town=a,this.air=c,this.group=new b.C9,this.outline=new b.p$({colorWrite:!1,side:b.Vs,polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:2}),this.shops=new Set,this.material=p(e({vertexColors:!0,roughness:.69,side:b.Vs}),c,{uniforms:d.uniforms,vertexPars:"attribute vec4 wall;\nattribute vec4 own;\nvarying float vAlong;\nflat varying vec3 vWall;\nflat varying vec4 vOwn;\nflat varying vec3 vOut;",vertex:"vAlong = wall.x; vWall = wall.yzw; vOwn = own; vOut = normal;",pars:`${g}${q}${G}`,colour:`
        paintWall(diffuseColor.rgb);
        diffuseColor.rgb = mix(diffuseColor.rgb, wallPlain, wallVague);
        wallGlow = mix(wallGlow, vec3(1.0, 0.72, 0.42) * night * 0.05, wallVague);`,rough:"roughnessFactor = wallRough;",normal:`
        if (vOwn.z < 0.5) {
          float close = 0.3 * falls(8.0, 45.0, wallFar) * step(0.8, wallRough);
          vec3 right = cross(vec3(0.0, 1.0, 0.0), vOut);
          normal = bumped(normal, vec2(vAlong, vWorld.y) * 0.9, close, right, vec3(0.0, 1.0, 0.0));
          normal = normalize(normal + (viewMatrix * vec4(right * wallTilt.x + vec3(0.0, wallTilt.y, 0.0), 0.0)).xyz);
        }`,glow:"totalEmissiveRadiance += wallGlow;"})}setShops(a){for(let b of a)this.shops.add(b)}isShop(a){if(this.shops.has(a))return!0;let b=this.town.frontOf(a);return!!b&&!(b.long<3)&&!(a.size<18)&&!!this.town.nearestRoad(a.x,a.z,26,a=>a.kind<=3)&&.7>(0,r.o)(3*a.x,a.z)}*build(){let a=new Map;for(let b of this.town.buildings){let c=`${Math.floor(b.x/384)}/${Math.floor(b.z/384)}`,d=a.get(c);d?d.push(b):a.set(c,[b])}let c=0;for(let d of a.values()){let e=this.piece(d),f=new b.kE(e.geometry,this.outline);e.renderOrder=-10,f.renderOrder=-20,e.matrixAutoUpdate=f.matrixAutoUpdate=!1,this.group.add(f,A(e)),yield++c/a.size}}piece(a){let c=a.reduce((a,b)=>a+b.ring.length/2,0),d=5*c,e=new Float32Array(3*d),f=new Int8Array(4*d),g=new Float32Array(4*d),h=new Uint8Array(4*d),i=new Uint8Array(4*d),j=new Uint32Array(6*c+3*Math.max(0,c-2*a.length)),[k,l,m]=[0,0,0];for(let c of a){let{ring:a}=c,d=a.length/2,n=F(c),o=[Math.floor(255*(0,r.o)(c.x,c.z+1)),Math.floor(255*(0,r.o)(c.x+1,c.z))],p=this.town.frontOf(c),q=255*!!this.isShop(c),s=c.size>26&&c.top>2.6?.95:.12;m=Math.max(m,c.top+s);let t=(a,b,d,j,l,m,p,r,s,t)=>(e.set([a,b,d],3*k),f.set([127*j,127*l,127*m,0],4*k),g.set([p,r,c.top,s],4*k),h.set([o[0],o[1],t,q],4*k),i.set([255*n.r,255*n.g,255*n.b,255],4*k),k++),u=.012+.024*(0,r.o)(c.z,c.x),v=.03*(0,r.o)(c.x,c.z+2),w=Array.from({length:d},(a,b)=>(0,r.W)(c,2*b)),x=w.map((b,c)=>{let e=w[(c+d-1)%d],f=u/Math.max(.35,1+b.nx*e.nx+b.nz*e.nz);return[a[2*c]-(b.nx+e.nx)*f,a[2*c+1]-(b.nz+e.nz)*f]});for(let[a,b]of w.entries()){let e=+(p?.i===2*a),[[f,g],[h,i]]=[x[a],x[(a+1)%d]],k=c.top+s,m=t(h,0,i,b.nx,0,b.nz,0,b.long,e,0);t(f,0,g,b.nx,0,b.nz,b.long,b.long,e,0),t(f,k,g,b.nx,0,b.nz,b.long,b.long,e,0),t(h,k,i,b.nx,0,b.nz,0,b.long,e,0),j.set([m,m+1,m+2,m,m+2,m+3],l),l+=6}let y=k,z=[];for(let d=0;d<a.length;d+=2)t(a[d],c.top+v,a[d+1],0,1,0,0,0,0,255),z.push(new b.wq(a[d],a[d+1]));for(let[a,c,e]of b.DE.triangulateShape(z,[])){if(l+3>j.length||a>=d||c>=d||e>=d)continue;let[b,f,g]=[z[a],z[c],z[e]],h=(f.y-b.y)*(g.x-b.x)-(f.x-b.x)*(g.y-b.y)>0;j.set([y+a,y+(h?c:e),y+(h?e:c)],l),l+=3}}let n=new b.ld;n.setAttribute("position",new b.f5(e,3)),n.setAttribute("normal",new b.f5(f,4,!0)),n.setAttribute("wall",new b.f5(g,4)),n.setAttribute("own",new b.f5(h,4,!0)),n.setAttribute("color",new b.f5(i,4,!0)),n.setIndex(new b.f5(l<j.length?j.slice(0,l):j,1)),n.computeBoundingSphere();let o=new b.kE(n,this.material);return o.castShadow=o.receiveShadow=!0,o}dispose(){for(let a of this.group.children)a.geometry.dispose();this.material.dispose(),this.outline.dispose()}}var I=a.i(34297);let J=[-.19,.19];var K=a.i(57848),L=b;let M=new L.Sc(-1,1,1,-1,0,1);class N extends L.ld{constructor(){super(),this.setAttribute("position",new L.ki([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new L.ki([0,2,0,0,2,0],2))}}let O=new N;class P{constructor(a){this._mesh=new L.kE(O,a)}dispose(){this._mesh.geometry.dispose()}render(a){a.render(this._mesh,M)}get material(){return this._mesh.material}set material(a){this._mesh.material=a}}let Q=a=>[...a].sort((a,b)=>a-b)[a.length>>1];class R{gl;apply;tired;scale;lean;frames;skip;before;hold;patience;stalled;growth;calm;timer;asked;counting;turn;busy;constructor(a,b,c){this.gl=a,this.apply=b,this.tired=c,this.scale=1,this.lean=!1,this.frames=[],this.skip=30,this.before=null,this.hold=0,this.patience=2e4,this.stalled=-1/0,this.growth=3,this.calm=0,this.asked=null,this.counting=!1,this.turn=0,this.busy=[],this.timer=a.getExtension("EXT_disjoint_timer_query_webgl2")}begin(){let{gl:a,timer:b,asked:c}=this;if(b){if(c){if(!a.getQueryParameter(c,a.QUERY_RESULT_AVAILABLE))return;a.getParameter(b.GPU_DISJOINT_EXT)||(this.busy=[...this.busy.slice(-8),a.getQueryParameter(c,a.QUERY_RESULT)/1e6]),a.deleteQuery(c),this.asked=null}this.turn++%12||(this.asked=a.createQuery(),this.asked&&(a.beginQuery(b.TIME_ELAPSED_EXT,this.asked),this.counting=!0))}}end(){this.counting&&(this.counting=!1,this.gl.endQuery(this.timer.TIME_ELAPSED_EXT))}told(a,b){if(a>400){let a=b-this.stalled<15e3;this.stalled=b,this.frames=[],this.skip=5,a&&this.scale>.55&&this.set(Math.max(.55,.7*this.scale));return}if(this.skip-- >0||(this.frames.push(a),this.frames.length<20&&700>this.frames.reduce((a,b)=>a+b,0)))return;let c=this.busy.length>2?Q(this.busy):0,d=Math.max(Q(this.frames),c>16.4?1.25*c:0);if(this.frames=[],this.before&&d>.94*this.before.ms&&d>20.5){let{scale:a}=this.before;return this.before=null,this.hold=b+this.patience,this.patience*=4,this.growth=0,d>27&&this.tired(),this.set(a)}if(d>20.5){if(this.calm=0,b<this.hold||c>0&&c<10){d>27&&this.tired();return}if(this.scale<=.55){d>27&&(this.lean=!0,this.skip=8,this.tired());return}return this.before={ms:d,scale:this.scale},this.growth=Math.max(0,this.growth-1),this.set(Math.max(.55,this.scale*Math.min(.92,Math.max(.62,Math.sqrt(16/d)))))}this.before=null,this.scale>=1||!this.growth||d>17.8||(this.busy.length?9>Q(this.busy):++this.calm>14)&&(this.calm=0,this.busy=[],this.set(Math.min(1,1.15*this.scale)))}set(a){.01>Math.abs(a-this.scale)||(this.scale=a,this.busy=[],this.skip=8,this.apply())}dispose(){this.asked&&this.gl.deleteQuery(this.asked)}}class S{material;quad;constructor(a,c,d={}){this.material=new b.Zg({uniforms:a,vertexShader:"varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",fragmentShader:`varying vec2 vUv;
${c}`,depthTest:!1,depthWrite:!1,toneMapped:!1,...d}),this.quad=new P(this.material)}draw(a,b){a.setRenderTarget(b),this.quad.render(a)}dispose(){this.material.dispose(),this.quad.dispose()}}let T=(a=null)=>({value:a});class U{steps=Array.from({length:5},()=>new b.qL(4,4,{type:b.HN,depthBuffer:!1}));beams=new b.qL(4,4,{type:b.HN,depthBuffer:!1});bright=new S({from:T(),texel:{value:new b.wq},least:{value:1}},`
uniform sampler2D from; uniform vec2 texel; uniform float least;
vec4 part(vec2 off) {
  vec3 c = clamp(texture2D(from, vUv + off * texel).rgb, 0.0, 4.0);
  float light = dot(c, vec3(0.3, 0.6, 0.1));
  // A single bright point counts for less than a bright patch, so it cannot sparkle.
  return vec4(c * smoothstep(least, least + 0.55, light), 1.0) / (1.0 + light);
}
void main() {
  vec4 sum = part(vec2(-1.0)) + part(vec2(1.0, -1.0)) + part(vec2(-1.0, 1.0)) + part(vec2(1.0));
  gl_FragColor = vec4(sum.rgb / sum.a, 1.0);
}`);down=new S({from:T(),texel:{value:new b.wq}},`
uniform sampler2D from; uniform vec2 texel;
void main() {
  vec3 c = texture2D(from, vUv).rgb * 4.0;
  c += texture2D(from, vUv + texel).rgb + texture2D(from, vUv - texel).rgb;
  c += texture2D(from, vUv + vec2(texel.x, -texel.y)).rgb + texture2D(from, vUv + vec2(-texel.x, texel.y)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`);up=new S({from:T(),texel:{value:new b.wq},share:{value:1}},`
uniform sampler2D from; uniform vec2 texel; uniform float share;
void main() {
  vec3 c = texture2D(from, vUv + vec2(texel.x * 2.0, 0.0)).rgb + texture2D(from, vUv - vec2(texel.x * 2.0, 0.0)).rgb;
  c += texture2D(from, vUv + vec2(0.0, texel.y * 2.0)).rgb + texture2D(from, vUv - vec2(0.0, texel.y * 2.0)).rgb;
  c += 2.0 * (texture2D(from, vUv + texel).rgb + texture2D(from, vUv - texel).rgb);
  c += 2.0 * (texture2D(from, vUv + vec2(texel.x, -texel.y)).rgb + texture2D(from, vUv + vec2(-texel.x, texel.y)).rgb);
  gl_FragColor = vec4(c / 12.0 * share, 1.0);
}`,{blending:b.tq,transparent:!0});rays=new S({from:T(),sun:{value:new b.cE},ratio:{value:1}},`
uniform sampler2D from; uniform vec3 sun; uniform float ratio;
void main() {
  // Light that passes between the houses and leaves, gathered on the way to the sun.
  vec2 way = (sun.xy - vUv) / 26.0;
  vec2 at = vUv + way * 0.5;
  float light = 0.0;
  float fade = 1.0;
  for (int i = 0; i < 24; i++) {
    light += min(dot(texture2D(from, clamp(at, 0.002, 0.998)).rgb, vec3(0.3, 0.6, 0.1)), 1.6) * fade;
    fade *= 0.95;
    at += way;
  }
  vec2 off = (vUv - sun.xy) * vec2(ratio, 1.0);
  gl_FragColor = vec4(vec3(light * 0.015 * sun.z * exp(-dot(off, off) * 1.4)), 1.0);
}`);get light(){return this.steps[0].texture}get beam(){return this.beams.texture}size(a,b){this.steps.forEach((c,d)=>c.setSize(Math.max(2,Math.ceil(a/4/2**d)),Math.max(2,Math.ceil(b/4/2**d)))),this.beams.setSize(this.steps[1].width,this.steps[1].height)}draw(a,b,c,d){let{steps:e,bright:f,down:g,up:h,rays:i}=this,j=(a,b)=>{a.material.uniforms.from.value=b.texture,a.material.uniforms.texel?.value.set(1/b.width,1/b.height)};j(f,b),f.material.uniforms.least.value=c,f.draw(a,e[0]),d.z>.001&&(j(i,e[0]),i.material.uniforms.sun.value.copy(d),i.material.uniforms.ratio.value=b.width/b.height,i.draw(a,this.beams));for(let b=1;b<5;b++)j(g,e[b-1]),g.draw(a,e[b]);let k=a.autoClear;a.autoClear=!1;for(let b=4;b>0;b--)j(h,e[b]),h.material.uniforms.share.value=.85,h.draw(a,e[b-1]);a.autoClear=k}dispose(){for(let a of[...this.steps,this.beams])a.dispose();for(let a of[this.bright,this.down,this.up,this.rays])a.dispose()}}class V{renderer;scene;camera;dpr;target;glow;finish;at;sun;width;height;governor;constructor(a,c,d,e,f,g,h){if(this.renderer=a,this.scene=c,this.camera=d,this.dpr=e,this.target=null,this.glow=null,this.finish=null,this.at=new b.cE,this.sun=new b.cE,this.width=1,this.height=1,a.toneMapping=b.c2,this.governor=new R(a.getContext(),()=>this.size(this.width,this.height),h),!f)return;this.target=new b.qL(4,4,{type:b.HN,samples:g,resolveDepthBuffer:!1}),this.glow=new U,this.finish=new S({from:T(this.target.texture),glow:T(this.glow.light),beam:T(this.glow.beam),tint:{value:new b.Es},strength:{value:0},rays:{value:0}},`
uniform sampler2D from; uniform sampler2D glow; uniform sampler2D beam; uniform vec3 tint; uniform float strength; uniform float rays;
void main() {
  vec3 c = clamp(texture2D(from, vUv).rgb, 0.0, 64.0) + texture2D(glow, vUv).rgb * strength;
  if (rays > 0.0) c += tint * texture2D(beam, vUv).r;
  vec2 edge = vUv - 0.5;
  c *= 1.0 - dot(edge, edge) * 0.34;
  // Always solid. Where a picture lets the page through, screens differ in what they show.
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Too little to see, and enough to keep the sky free of bands.
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`,{toneMapped:!0})}size(a,b){[this.width,this.height]=[a,b];let{renderer:c,camera:d,target:e}=this,f=Math.max(.5,Math.min(devicePixelRatio,this.dpr)*this.governor.scale);c.setPixelRatio(f),c.setSize(a,b,!1);let{width:g,height:h}=c.domElement;e?.setSize(g,h),this.glow?.size(g,h),d.aspect=a/b,d.updateProjectionMatrix()}draw(a,b,c,d){let{renderer:e,scene:f,camera:g,target:h,glow:i,finish:j,governor:k}=this;if(e.toneMappingExposure=a,k.begin(),h&&i&&j){let{at:a,sun:l}=this;e.setRenderTarget(h),e.render(f,g),a.copy(c).multiplyScalar(1e3).add(g.position).project(g);let m=a.z<1?Math.max(0,1-Math.max(0,Math.hypot(a.x,a.y)-.9)/.8):0;l.set(a.x/2+.5,a.y/2+.5,m*(1-b)),k.lean||i.draw(e,h,1.05-.45*b,l);let n=j.material.uniforms;n.strength.value=k.lean?0:.03+.09*b,n.rays.value=k.lean?0:l.z,n.tint.value.copy(d),j.draw(e,null)}else{e.setRenderTarget(null),e.render(f,g);let a=e.getContext();a.colorMask(!1,!1,!1,!0),a.clear(a.COLOR_BUFFER_BIT),a.colorMask(!0,!0,!0,!0)}k.end()}dispose(){this.governor.dispose(),this.target?.dispose(),this.glow?.dispose(),this.finish?.dispose()}}var W=a.i(40683);let X={rival:{board:"#b8245f",words:"#ffffff",line:"#ffd9e6"},demand:{board:"#0a5f92",words:"#ffffff",line:"#cfe8f7"},other:[{board:"#f3ecd9",words:"#1f3a3d",line:"#8a6a35"},{board:"#2c4a3b",words:"#f7f1de",line:"#d6c58f"},{board:"#5a3527",words:"#f9edd6",line:"#e3bf7c"},{board:"#e9e7e0",words:"#7a2f1d",line:"#4c5b5c"}]};class Y{air;surface;reach;group;onHung;boards;free;shown;shape;font;places;queue;at;constructor(a,c,d){this.air=a,this.surface=c,this.reach=d,this.group=new b.C9,this.onHung=()=>{},this.boards=[],this.free=[],this.shown=new Map,this.shape=new b.kG(1,1,.1),this.places=[],this.queue=[],this.at={x:1/0,z:1/0},this.font=getComputedStyle(document.body).fontFamily||"sans-serif"}set(a){for(let[b,c]of(this.places=a,this.shown))a.some(a=>a.key===b)||this.take(b,c);this.at={x:1/0,z:1/0}}take(a,b){b.mesh.visible=!1,b.of=null,this.shown.delete(a),this.free.push(b)}make(){let a=document.createElement("canvas");a.width=512,a.height=144;let c=new b.Nk(a);c.colorSpace=b.nj,c.anisotropy=8;let d=p(this.surface({map:c,roughness:.55}),this.air,{colour:"diffuseColor.rgb *= 0.86 + 0.22 * texture2D(noiseMap, vWorld.xz * 0.4 + vWorld.y * 0.5).r;",glow:"totalEmissiveRadiance += diffuseColor.rgb * night * mix(0.7, 0.1, dot(diffuseColor.rgb, vec3(0.33)));"}),e=new b.kE(this.shape,d);e.castShadow=!0,e.visible=!1,this.group.add(A(e));let f={mesh:e,map:c,pen:a.getContext("2d"),of:null};return this.boards.push(f),f}hit(a){let[b]=a.intersectObjects(this.boards.filter(a=>a.mesh.visible).map(a=>a.mesh),!1),c=b&&this.boards.find(a=>a.mesh===b.object);return c?.of?{key:c.of,away:b.distance}:null}update(a,b){if(Math.hypot(a-this.at.x,b-this.at.z)>9){this.at={x:a,z:b};let c=this.places.map(c=>({p:c,d:Math.hypot(c.dx-a,c.dz-b)})).filter(({d:a})=>a<this.reach).sort((a,b)=>a.d-b.d).slice(0,72),d=new Set(c.map(({p:a})=>a.key));for(let[a,b]of this.shown)d.has(a)||this.take(a,b);this.queue=c.map(({p:a})=>a).filter(a=>!this.shown.has(a.key))}let c=this.queue.shift();if(!c||this.shown.has(c.key))return;let d=this.free.pop()??this.make();d.of=c.key,this.shown.set(c.key,d),this.hang(d,c),this.onHung(d.mesh.position.x,d.mesh.position.z)}hang({mesh:a,pen:b,map:c},d){let e="other"===d.role?X.other[Math.floor((0,r.o)(d.x,d.z)*X.other.length)]:X[d.role];$(b,this.font,d.name||Z(d.kind),d.name?d.kind:"",e),c.needsUpdate=!0,a.visible=!0;let{wall:f,building:g}=d;if(!f||!g){a.scale.set(2.6,.73,.6),a.position.set(d.x,1.9,d.z),a.rotation.set(0,6.28*(0,r.o)(d.x,d.z),0);return}let h=this.places.filter(a=>a.building===g),i=h.indexOf(d),j=Math.min(4.6,Math.max(1.6,Math.min(f.long-.3,4.6))),k=Math.max(1,Math.floor((f.long-.2)/(j+.15))),[l,m]=[i%k,Math.floor(i/k)],n=1===h.length?(d.dx-f.x)*f.rx+(d.dz-f.z)*f.rz:(l+.5)/Math.min(k,h.length)*f.long,o=Math.max(j/2+.1,Math.min(f.long-j/2-.1,n)),p=.28125*j,q=g.top/E(g.top),s=Math.min(g.top+.55,Math.min(q-.05,2.95)+p/2+.1+m*(p+.12)),t=0===m&&g.top>3.4?1.12:.12;a.scale.set(j,p,1),a.position.set(f.x+f.rx*o+f.nx*t,s,f.z+f.rz*o+f.nz*t),a.rotation.set(0,Math.atan2(f.nx,f.nz),0)}sample(){let a=this.make();return this.free.push(a),$(a.pen,this.font,"Scout","",X.other[0]),a.mesh.visible=!0,a.mesh}dispose(){for(let a of(this.shape.dispose(),this.boards))a.map.dispose(),a.mesh.material.dispose()}}let Z=a=>a.charAt(0).toUpperCase()+a.slice(1);function $(a,b,c,d,e){a.fillStyle=e.board,a.fillRect(0,0,512,144),a.strokeStyle=e.line,a.lineWidth=4,a.strokeRect(7,7,498,130),a.textAlign="center",a.textBaseline="middle";let f=62,g=c=>(a.font=`700 ${f}px ${b}`,a.measureText(c).width<=468);for(;f>30&&!g(c);)f-=4;let h=c;for(;!g(h)&&h.length>4;)h=`${h.slice(0,-2).trimEnd()}…`;a.fillStyle=e.words,a.fillText(h,256,d?60:76),d&&(a.font=`500 27px ${b}`,a.fillStyle=e.line,a.fillText(d,256,113,468))}class _{group=new b.C9;pins=null;pinCoat;quad=new b.CQ(1,1);shown={value:1};shop=new b.C9;trail=null;trailCoat;lit;hut;awning;board;boardMap;wide={value:1};built="";own;constructor(a,c){this.pinCoat=new b.Zg({uniforms:{time:a.time,shown:this.shown,screen:{value:900}},transparent:!0,depthWrite:!1,vertexShader:`
uniform float time; uniform float screen; attribute vec4 mark; varying vec2 vAt; varying float vKind; varying float vPart; varying float vFar;
void main() {
  // One picture is the head, the other is the stem below it.
  vec4 mv = viewMatrix * vec4(mark.xyz + vec3(0.0, sin(time * 1.6 + mark.x) * 0.12, 0.0), 1.0);
  float far = -mv.z;
  vFar = far;
  float size = clamp(1.15, far * 24.0 / screen, far * 46.0 / screen);
  mv.xy += position.xy * size;
  vAt = position.xy * 2.0; vKind = mark.w;
  gl_Position = projectionMatrix * mv;
}`,fragmentShader:`
uniform float shown; varying vec2 vAt; varying float vKind; varying float vFar;
void main() {
  bool round_ = vKind < 0.5;
  vec2 q = abs(vAt) - vec2(0.56);
  float d = round_ ? length(vAt) - 0.8 : length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.18;
  float soft = fwidth(d);
  float a = 1.0 - smoothstep(-soft, soft, d);
  if (a < 0.02) discard;
  float inner = 1.0 - smoothstep(-soft, soft, d + 0.2);
  float dot_ = 1.0 - smoothstep(-soft, soft, (round_ ? length(vAt) : max(abs(vAt.x), abs(vAt.y))) - 0.2);
  vec3 body = vKind < -0.5 ? vec3(${aa(e.I)}) : round_ ? vec3(${aa(e.u)}) : vec3(${aa(e.Q)});
  vec3 c = mix(vec3(1.0), body, inner);
  c = mix(c, vec3(1.0), dot_);
  gl_FragColor = vec4(c, a * shown * smoothstep(5.0, 16.0, vFar));
  #include <colorspace_fragment>
}`});let d=document.createElement("canvas");d.width=512,d.height=144,this.boardMap=new b.Nk(d),this.boardMap.colorSpace=b.nj,this.boardMap.anisotropy=8,this.board=new b.kE(new b.kG(1,.28125,.12),p(c({map:this.boardMap,roughness:.5}),a,{glow:"totalEmissiveRadiance += diffuseColor.rgb * mix(0.04, 0.5, night);"})),this.board.castShadow=!0,this.awning=new b.kE(new b.ld,p(c({vertexColors:!0,roughness:.8,side:b.Vs}),a)),this.awning.castShadow=!0,this.awning.position.set(0,2.55,.1),this.lit=new b.kE(new b.CQ(1,2.35).translate(0,1.2,0),p(c({roughness:.6}),a,{uniforms:{wide:this.wide},vertexPars:"uniform float wide;\nvarying vec2 vDoor;",vertex:"vDoor = vec2(position.x * wide, position.y);",pars:"varying vec2 vDoor;",colour:`
        // A counter with shelves behind it, freshly painted.
        vec2 at = vDoor;
        vec3 c = mix(vec3(0.62, 0.4, 0.16), vec3(0.95, 0.72, 0.36), smoothstep(0.4, 2.3, at.y));
        float shelf = fract(at.y / 0.42);
        float jar = fract(at.x / 0.21 + floor(at.y / 0.42) * 0.37);
        float n = fract(sin(floor(at.x / 0.21 + floor(at.y / 0.42) * 0.37) * 12.9 + floor(at.y / 0.42) * 78.2) * 43758.5);
        vec3 goods = n < 0.35 ? vec3(0.9, 0.9, 0.85) : n < 0.6 ? vec3(0.05, 0.2, 0.21) : vec3(0.85, 0.25, 0.08);
        c = mix(c, goods, step(shelf, 0.35 + n * 0.3) * step(0.14, jar) * step(0.95, at.y) * step(at.y, 2.1));
        c = mix(c, vec3(0.04, 0.16, 0.18), step(at.y, 0.9));
        c = mix(c, vec3(0.93), step(0.84, at.y) * step(at.y, 0.93));
        diffuseColor.rgb = c;`,glow:"totalEmissiveRadiance += diffuseColor.rgb * mix(0.3, 0.75, night);"})),this.lit.position.z=.07,this.hut=new b.kE(new b.ld,p(c({vertexColors:!0,roughness:.85}),a)),this.hut.castShadow=this.hut.receiveShadow=!0,this.shop.add(this.board,this.awning,this.lit,this.hut);let f=this.quad.clone();f.setAttribute("mark",new b.VZ(new Float32Array(4),4)),this.own=new b.YJ(f,this.pinCoat,1),this.own.frustumCulled=!1,this.own.renderOrder=61,this.shop.visible=this.own.visible=!1,this.trailCoat=new b.Zg({uniforms:{...a,tint:{value:new b.Es(e.I)}},...s,vertexShader:"attribute float along; attribute float across; varying float vAlong; varying float vAcross; varying vec3 vWorld; void main() { vAlong = along; vAcross = across; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",fragmentShader:`uniform float time; uniform float night; uniform vec3 tint; varying float vAlong; varying float vAcross; varying vec3 vWorld;
${l}
void main() {
  // Arrows that run along the way.
  float edge = 1.0 - smoothstep(0.72, 1.0, abs(vAcross));
  float beat = fract((vAlong - abs(vAcross) * 0.9 - time * 5.0) / 4.5);
  float arrow = smoothstep(0.0, 0.08, beat) * (1.0 - smoothstep(0.34, 0.42, beat));
  gl_FragColor = vec4(inHaze(tint * mix(0.95, 1.5, arrow), vWorld), edge * mix(0.34, 0.95, arrow));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}),this.group.add(A(this.shop),this.own)}build(a,c,d){let f=[a.size,a.colour,a.sign,c,d].join();if(f===this.built)return;this.built=f;let{paint:g,words:h}=W.Q[a.colour];$(this.boardMap.image.getContext("2d"),getComputedStyle(document.body).fontFamily,a.sign.trim()||"Your shop","",{board:g,words:h,line:e.p}),this.boardMap.needsUpdate=!0;let i=Math.min(5.4,c+.2),j=.28125*i;if(this.board.scale.set(i,i,1),this.board.position.set(0,2.65+j/2+.35*!d,d?.12:1.24),this.awning.geometry.dispose(),this.awning.geometry=function(a,c){let d=Math.max(5,2*Math.round(a/.9)+1),[f,g]=[1.25,.5],h=[],i=[],[j,k]=[new b.Es(c),new b.Es(e.p)],l=(a,b)=>{h.push(...a),b.toArray(i,i.length)};for(let b=0;b<d;b++){let[c,e]=[(b/d-.5)*a,((b+1)/d-.5)*a],h=b%2?k:j;for(let a of[[c,0,0],[c,-g,f],[e,-g,f],[c,0,0],[e,-g,f],[e,0,0]])l(a,h);for(let a=0;a<5;a++){let[b,d]=[a/5,(a+1)/5],i=a=>-g-.1-.12*Math.sin(a*Math.PI),j=a=>c+(e-c)*a;for(let a of[[j(b),-g,f],[j(b),i(b),f],[j(d),i(d),f],[j(b),-g,f],[j(d),i(d),f],[j(d),-g,f]])l(a,h)}}let m=new b.ld;return m.setAttribute("position",new b.ki(h,3)),m.setAttribute("color",new b.ki(i,3)),m.computeVertexNormals(),m}(c+.2,g),this.wide.value=c-.5,this.lit.scale.x=c-.5,this.hut.visible=d,!d)return;let{deep:k}=W.H[a.size],l=2.55+j+.25;this.hut.geometry.dispose(),this.hut.geometry=(0,e.D)([(0,e.e)(c,l,k,0,0,-k/2,"#e6dcc4"),(0,e.e)(c+.3,.14,k+.3,0,l,-k/2,"#a9a296"),(0,e.e)(c+.1,.1,.5,0,0,.25,"#a9a296")])}set(a){this.pins&&(this.pins.removeFromParent(),this.pins.geometry.dispose(),this.pins.dispose(),this.pins=null);let c=a.filter(a=>"other"!==a.role);if(!c.length)return;let d=this.quad.clone();d.setAttribute("mark",new b.VZ(new Float32Array(c.flatMap(a=>[a.dx,(a.building?.top??2.5)+3.4,a.dz,+("rival"!==a.role)])),4)),this.pins=new b.YJ(d,this.pinCoat,c.length),this.pins.frustumCulled=!1,this.pins.renderOrder=60,this.group.add(this.pins)}open(a,c){let{wall:d}=a,e=W.H[c.size],f=d?Math.max(2,Math.min(e.wide,d.long-.3)):e.wide;if(this.build(c,f,!d),this.shop.visible=this.own.visible=!0,d){let b=Math.min(f/2+.1,d.long/2),c=Math.max(b,Math.min(d.long-b,a.along));this.shop.position.set(d.x+d.rx*c+.1*d.nx,0,d.z+d.rz*c+.1*d.nz),this.shop.rotation.y=Math.atan2(d.nx,d.nz)}else this.shop.position.set(a.x,0,a.z),this.shop.rotation.y=Math.PI-b.rA.degToRad(a.turn??0);let g=this.own.geometry.getAttribute("mark");g.setXYZW(0,this.shop.position.x,Math.max(5.2,a.top)+3.4,this.shop.position.z,-1),g.needsUpdate=!0}hit(a){return this.shop.visible?a.intersectObjects([this.board,this.awning,this.lit,this.hut].filter(a=>a.visible),!1)[0]?.distance??null:null}close(){this.shop.visible=this.own.visible=!1}guide(a){if(this.trail&&(this.trail.removeFromParent(),this.trail.geometry.dispose(),this.trail=null),!a||a.length<4)return;let[c,d,e,f]=[[],[],[],[]],g=0,h=a.length/2;for(let b=0;b<h;b++){let[i,j]=[Math.max(0,b-1),Math.min(h-1,b+1)],[k,l]=[a[2*b],a[2*b+1]],[m,n]=[a[2*j]-a[2*i],a[2*j+1]-a[2*i+1]],o=Math.hypot(m,n)||1;for(let f of(b&&(g+=Math.hypot(k-a[2*b-2],l-a[2*b-1])),[-1,1]))c.push(k-n/o*.5*f,.02,l+m/o*.5*f),d.push(g),e.push(f);b&&f.push(2*b-2,2*b,2*b-1,2*b-1,2*b,2*b+1)}let i=new b.ld;i.setAttribute("position",new b.ki(c,3)),i.setAttribute("along",new b.ki(d,1)),i.setAttribute("across",new b.ki(e,1)),i.setIndex(f),this.trail=new b.kE(i,this.trailCoat),this.trailCoat.side=b.Vs,this.trail.renderOrder=170,this.trail.frustumCulled=!1,this.group.add(this.trail)}resize(a){this.pinCoat.uniforms.screen.value=a}dispose(){for(let a of(this.pins?.geometry.dispose(),this.quad.dispose(),this.own.geometry.dispose(),this.own.dispose(),this.boardMap.dispose(),this.trail?.geometry.dispose(),[this.pinCoat,this.trailCoat]))a.dispose()}}let aa=a=>new b.Es(a).toArray().map(a=>a.toFixed(4)).join(", ");class ab{x=[];z=[];next=[];cells=new Map;constructor(a){let b=[];for(let{node:c,road:d}of(a.roads.forEach((a,c)=>{if(a.kind===r.r)return;let d=-1;for(let e=0;e<a.line.length;e+=2){let f=this.node(a.line[e],a.line[e+1]);d>=0&&d!==f&&this.join(d,f,a.kind),(0===e||e===a.line.length-2)&&b.push({node:f,road:c}),d=f}}),b)){if(this.next[c].length>1)continue;let b=a.roads[d],e=a.nearestRoad(this.x[c],this.z[c],6,a=>a!==b&&a.kind!==r.r);if(!e)continue;let{line:f}=e.road,[g,h]=[-1,1/0];for(let a=0;a<f.length;a+=2){let b=Math.hypot(f[a]-e.x,f[a+1]-e.z);b<h&&([g,h]=[a,b])}this.join(c,this.node(f[g],f[g+1]),e.road.kind)}}node(a,b){let[c,d]=[Math.floor(a/1.6),Math.floor(b/1.6)];for(let e=c-1;e<=c+1;e++)for(let c=d-1;c<=d+1;c++)for(let d of this.cells.get(`${e}/${c}`)??[])if(1.6>Math.hypot(this.x[d]-a,this.z[d]-b))return d;let e=this.x.length;this.x.push(a),this.z.push(b),this.next.push([]);let f=`${c}/${d}`,g=this.cells.get(f);return g?g.push(e):this.cells.set(f,[e]),e}join(a,b,c){if(a===b||this.next[a].some(a=>a.to===b))return;let d=Math.hypot(this.x[a]-this.x[b],this.z[a]-this.z[b]);this.next[a].push({to:b,long:d,kind:c}),this.next[b].push({to:a,long:d,kind:c})}nearest(a,b,c=()=>!0){let[d,e]=[-1,1/0];for(let f=0;f<this.x.length;f++){let g=(this.x[f]-a)**2+(this.z[f]-b)**2;g<e&&this.next[f].length&&c(f)&&([d,e]=[f,g])}return d}find(a,b,c,d){let[e,f]=[this.nearest(a,b),this.nearest(c,d)],g=new Float64Array(this.x.length).fill(1/0),h=new Int32Array(this.x.length).fill(-1),i=a=>Math.hypot(this.x[a]-this.x[f],this.z[a]-this.z[f]),j=[[0,e]];g[e]=0;let k=a=>{let b=j.push(a)-1;for(;b>0;){let a=b-1>>1;if(j[a][0]<=j[b][0])break;[j[a],j[b]]=[j[b],j[a]],b=a}},l=()=>{let a=j[0],b=j.pop();if(!j.length)return a;j[0]=b;for(let a=0;;){let b=a;for(let c of[2*a+1,2*a+2])c<j.length&&j[c][0]<j[b][0]&&(b=c);if(b===a)break;[j[b],j[a]]=[j[a],j[b]],a=b}return a};for(;j.length;){let[,a]=l();if(a===f)break;for(let{to:b,long:c}of this.next[a]){let d=g[a]+c;d>=g[b]||(g[b]=d,h[b]=a,k([d+i(b),b]))}}let m=[c,d];if(Number.isFinite(g[f]))for(let a=f;a>=0;a=h[a])m.unshift(this.x[a],this.z[a]);return m.unshift(a,b),function(a){let b=0;if(a.length>=6){let[c,d,e,f,g,h]=a;(e-c)*(g-e)+(f-d)*(h-f)<0&&(b=2)}let c=b?new Float32Array([a[0],a[1],...a.slice(b+2)]):a,d=0;for(let a=2;a<c.length;a+=2)d+=Math.hypot(c[a]-c[a-2],c[a+1]-c[a-1]);return{line:c,metres:d}}(new Float32Array(m))}onward(a,b,c,d){let e=this.next[b].filter(b=>b.to!==a&&b.kind<=d);return e.length?e[Math.floor(c*e.length)].to:a}}function ac(a,b){return b.map(b=>{let c=a.buildingAt(b.x,b.z)??a.nearestBuilding(b.x,b.z,28),d=c&&a.frontOf(c);if(!d)return{...b,building:c,wall:null,dx:b.x,dz:b.z};let e=Math.max(.6,Math.min(d.long-.6,(b.x-d.x)*d.rx+(b.z-d.z)*d.rz));return{...b,building:c,wall:d,dx:d.x+d.rx*e+1.4*d.nx,dz:d.z+d.rz*e+1.4*d.nz}})}let ad={day:{round:232,up:41,colour:"#fff0d8",power:4.3,top:"#0d58b8",low:"#b4d2ea",earth:"#94866f",glow:"#5a4a30",dense:42e-5,night:0,fill:.95,exposure:.86,cloud:"#ffffff"},evening:{round:274,up:12,colour:"#ffae70",power:3.2,top:"#35507f",low:"#eab48c",earth:"#6b5a4c",glow:"#ff8a3c",dense:9e-4,night:.32,fill:.82,exposure:.92,cloud:"#ffc9a0"},night:{round:150,up:48,colour:"#8fb0e6",power:.72,top:"#060d1f",low:"#1c2a44",earth:"#10151d",glow:"#0c1424",dense:8e-4,night:1,fill:.9,exposure:1.15,cloud:"#33425e"}},ae={vertex:`
varying vec3 vWay;
void main() {
  vWay = position;
  vec4 at = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 100.0, 1.0);
  gl_Position = at.xyww;
}`,fragment:`
uniform vec3 top;
uniform vec3 low;
uniform vec3 earth;
uniform vec3 cloud;
uniform vec3 sunWay;
uniform vec3 sunLight;
uniform float night;
uniform float time;
uniform sampler2D noiseMap;
varying vec3 vWay;
${m}
float puffs(vec2 at) {
  float n = texture2D(noiseMap, at * 0.031).r * 0.62;
  n += texture2D(noiseMap, at * 0.093 + 0.3).r * 0.27;
  #ifdef FINE
    n += texture2D(noiseMap, at * 0.21 + 0.7).g * 0.1 + texture2D(noiseMap, at * 0.55).g * 0.05;
  #else
    n += 0.07;
  #endif
  return n;
}
float speck(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  vec3 way = normalize(vWay);
  float up = way.y;
  float near = max(dot(way, sunWay), 0.0);
  vec3 sky = mix(low, top, pow(clamp(up, 0.0, 1.0), 0.52));
  // The air is brighter around the sun, most of all near the ground.
  sky += sunLight * (pow(near, 6.0) * 0.032 * (1.0 - up * 0.7) + pow(near, 90.0) * 0.07) * (1.0 - night * 0.7);
  float disc = smoothstep(0.99965, 0.99985, near);
  if (night > 0.5) {
    disc = smoothstep(0.99985, 0.9999, near) * 0.05;
    vec2 cell = vec2(atan(way.x, way.z) * 110.0, up * 150.0);
    float star = speck(floor(cell));
    vec2 in_ = fract(cell) - 0.5;
    sky += step(0.986, star) * falls(0.0, 0.32, length(in_)) * smoothstep(0.05, 0.4, up) * (0.35 + 0.65 * fract(star * 311.0)) * (0.7 + 0.3 * sin(time * 2.0 + star * 900.0));
  }
  #ifdef PLAIN
    // Light that comes back from dust and pale walls takes the blue out of the shade.
    sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.0, 0.94), 0.62 * (1.0 - night));
  #else
  if (up > 0.015) {
    // Clouds on a sheet far overhead. A second look towards the sun tells how thick they are there, which shades them.
    vec2 at = way.xz / (up + 0.13) * 3.9 + time * 0.01;
    float body = puffs(at);
    float cover = smoothstep(0.5, 0.63, body);
    float deep = puffs(at + sunWay.xz * 1.1);
    float lit = clamp(1.05 - (deep - 0.45) * 2.3, 0.15, 1.0);
    float rim = pow(near, 9.0) * (1.0 - cover) * 1.6;
    vec3 puff = cloud * mix(top * 0.45 + low * 0.35, vec3(1.0), lit) * mix(1.12, 0.2, night) + sunLight * rim * 0.1;
    sky = mix(sky, puff, cover * smoothstep(0.02, 0.13, up) * 0.94);
    disc *= 1.0 - cover;
  }
  sky += sunLight * disc * 4.0;
  #endif
  sky = mix(sky, earth, falls(-0.06, 0.0, up));
  gl_FragColor = vec4(sky, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`};class af{scene;air;renderer;dome;sun;fill;exposure;now;hour;tints;pmrem;plain;taken;moving;since;constructor(a,d,e,f){this.scene=a,this.air=d,this.renderer=e,this.sun=new b.ya("#ffffff",3),this.fill=new b.VF("#ffffff","#8d8474",1),this.exposure=1,this.now={...ad.day},this.hour="day",this.plain=new b.P6,this.taken=[],this.moving=0,this.since=0;let g=ad.day;this.tints={colour:new b.Es(g.colour),top:new b.Es(g.top),low:new b.Es(g.low),earth:new b.Es(g.earth),glow:new b.Es(g.glow),cloud:new b.Es(g.cloud)};let h={top:{value:this.tints.top},low:{value:this.tints.low},earth:{value:this.tints.earth},cloud:{value:this.tints.cloud},sunLight:{value:this.tints.colour},sunWay:d.sunWay,night:d.night,time:d.time,noiseMap:d.noiseMap},i=a=>new b.Zg({uniforms:h,vertexShader:ae.vertex,fragmentShader:ae.fragment,side:b.tw,depthWrite:!1,defines:a});this.dome=new b.kE(new b.Pg(1,4),i(f?{FINE:""}:{})),this.dome.frustumCulled=!1,this.dome.renderOrder=190,a.add(this.dome,this.sun,this.sun.target),a.add(this.fill);let j=new b.kE(this.dome.geometry,i({PLAIN:""}));j.frustumCulled=!1,this.plain.add(j),this.pmrem=new c.c(e),d.sunGlow.value=this.tints.glow,d.hazeTint.value=new b.Es,this.apply(),this.mirror()}set(a,b=!1){this.hour=a,this.moving=+!b,b&&(this.step(1),this.mirror())}step(a){let c=ad[this.hour];for(let b of Object.keys(c)){let[d,e]=[this.now[b],c[b]];"number"==typeof d&&"number"==typeof e&&(this.now[b]=d+(e-d)*a)}for(let[d,e]of Object.entries(this.tints))e.lerp(new b.Es(c[d]),a);this.apply()}apply(){let{now:a,tints:c,air:d,sun:e,fill:f}=this;((a,c,d)=>{let[e,f]=[b.rA.degToRad(a),b.rA.degToRad(c)];return d.set(Math.sin(e)*Math.cos(f),Math.sin(f),-Math.cos(e)*Math.cos(f))})(a.round,a.up,d.sunWay.value),d.night.value=a.night,d.hazeDense.value=a.dense,d.hazeTint.value.copy(c.low).lerp(c.top,.12),e.color.copy(c.colour),e.intensity=a.power,f.color.copy(c.low).lerp(c.colour,.6),f.groundColor.copy(c.earth),f.intensity=.55*a.fill,this.scene.environmentIntensity=.82*a.fill,this.exposure=a.exposure}mirror(){let a=this.pmrem.fromScene(this.plain,0,.1,100,{size:128});this.scene.environment=a.texture,this.taken.push(a)}update(a){!(this.moving<=0)&&(this.moving=(0,e.Y)(this.moving,0,1.6,a),this.step(1-Math.exp(-2.2*a)),this.since+=a,this.moving<.02?(this.moving=0,this.step(1),this.mirror()):this.since>.7&&(this.since=0,this.mirror()))}dispose(){this.taken.forEach(a=>a.dispose()),this.pmrem.dispose(),this.dome.geometry.dispose(),this.dome.material.dispose(),this.sun.dispose()}}class ag{position=[];normal=[];colour=[];index=[];get empty(){return 0===this.index.length}face(a,b,c){let d=this.position.length/3;for(let d of a)this.position.push(d[0],d[1],d[2]),this.normal.push(127*b[0],127*b[1],127*b[2],0),this.colour.push(255*c.r,255*c.g,255*c.b,255);this.index.push(d,d+1,d+2,d,d+2,d+3)}box(a,b,c,d,e,f,g,h,i,j=1){let[k,l]=[d/2,f/2],[m,n]=[-h,g],o=(d,f,i)=>{let o=i?j:1;return[a+g*d*k*o+m*f*l*o,b+i*e,c+h*d*k*o+n*f*l*o]};this.face([o(-1,1,0),o(-1,1,1),o(1,1,1),o(1,1,0)].reverse(),[m,0,n],i),this.face([o(1,-1,0),o(1,-1,1),o(-1,-1,1),o(-1,-1,0)].reverse(),[-m,0,-n],i),this.face([o(1,1,0),o(1,1,1),o(1,-1,1),o(1,-1,0)].reverse(),[g,0,h],i),this.face([o(-1,-1,0),o(-1,-1,1),o(-1,1,1),o(-1,1,0)].reverse(),[-g,0,-h],i),this.face([o(-1,1,1),o(-1,-1,1),o(1,-1,1),o(1,1,1)].reverse(),[0,1,0],i),b>.4&&this.face([o(-1,-1,0),o(-1,1,0),o(1,1,0),o(1,-1,0)].reverse(),[0,-1,0],i)}build(a){let c=new b.ld;c.setAttribute("position",new b.ki(this.position,3)),c.setAttribute("normal",new b.f5(new Int8Array(this.normal),4,!0)),c.setAttribute("color",new b.f5(new Uint8Array(this.colour),4,!0)),c.setIndex(this.index);let d=new b.kE(c,a);return d.castShadow=d.receiveShadow=!0,d.matrixAutoUpdate=!1,d}}class ah{position=[];normal=[];uv=[];index=[];get empty(){return 0===this.index.length}add(a,b,c,d){let e=this.position.length/3;a.forEach((a,e)=>{this.position.push(...a),this.normal.push(...b),this.uv.push(1===e||2===e?c:0,e>1?d:0)}),this.index.push(e,e+1,e+2,e,e+2,e+3)}build(a){let c=new b.ld;c.setAttribute("position",new b.ki(this.position,3)),c.setAttribute("normal",new b.ki(this.normal,3)),c.setAttribute("uv",new b.ki(this.uv,2)),c.setIndex(this.index);let d=new b.kE(c,a);return d.matrixAutoUpdate=!1,d}}var ai=a.i(52260);let[aj,ak,al,am,an]=[0,1,2,3,4];function ao(a,c,d=0){let e=a.index?a.toNonIndexed():a,f=e.attributes.position.count;return e.setAttribute("made",new b.f5(new Float32Array(2*f).map((a,b)=>b%2?d:c),2)),e.deleteAttribute("uv"),e}let ap=(a,c,d,e,f)=>new b.o1(a,c,d,8).translate(e,f-d/2,0),aq=`
attribute vec2 made;
attribute vec4 from;
attribute vec4 gait;
attribute vec3 upper;
attribute vec3 lower;
vec3 stroll(vec3 p, out vec2 way) {
  // There and back again along the side of the road, for ever.
  vec2 span = from.zw - from.xy;
  float reach = max(length(span), 0.01);
  float gone = time * gait.x + gait.y * reach * 2.0;
  float lap = mod(gone, reach * 2.0);
  float back = step(reach, lap);
  way = span / reach * (1.0 - 2.0 * back);
  vec2 at = from.xy + span / reach * (back > 0.5 ? reach * 2.0 - lap : lap);
  float beat = gone * 4.4 + gait.y * 9.0;
  float swing = 0.0;
  float hinge = 0.88;
  if (made.y > 2.5) { swing = sin(beat) * (made.y > 3.5 ? 0.5 : -0.5); hinge = 1.38; }
  else if (made.y > 0.5) swing = sin(beat) * (made.y > 1.5 ? -0.55 : 0.55);
  if (swing != 0.0) {
    vec2 r = vec2(p.y - hinge, p.z);
    p.y = hinge + r.x * cos(swing) - r.y * sin(swing);
    p.z = r.x * sin(swing) + r.y * cos(swing);
  }
  p.y += abs(cos(beat)) * 0.025;
  p *= gait.z;
  // Forward is +z.
  p.xz = vec2(p.z * way.x + p.x * -way.y, p.z * way.y + p.x * way.x);
  p.xz += at;
  return p;
}`,ar=["#e8e6df","#3f6f9c","#b2372f","#2f6d59","#d7b04a","#54596b","#9a4f7c","#c96f3b","#7da6c4"].map(a=>new b.Es(a)),as=["#2b2f3a","#4a4640","#6a5b48","#23303f","#3b3b3b"].map(a=>new b.Es(a)),at=["#c2255c","#e0632b","#1f7a6d","#7a2f8f","#d9a520","#2f62b5","#a8322a","#3f8f3a"].map(a=>new b.Es(a));class au{shapes=[(0,ai.f)([ao(new b.Gu(.105,12,10).scale(.92,1.15,1).translate(0,1.6,.01),aj),ao(new b.Gu(.112,12,8,0,2*Math.PI,0,.52*Math.PI).scale(.95,1.12,1.04).translate(0,1.625,-.012),am),ao(new b.o1(.045,.055,.12,8).translate(0,1.45,0),aj),ao(new b.aQ(.165,.3,5,12).scale(1.12,1,.68).translate(0,1.18,0),ak),ao(new b.o1(.165,.15,.2,12).scale(1.05,1,.72).translate(0,.92,0),al),ao(ap(.085,.06,.86,-.085,.9),al,1),ao(ap(.085,.06,.86,.085,.9),al,2),ao(new b.kG(.09,.06,.23).translate(-.085,.04,.04),an,1),ao(new b.kG(.09,.06,.23).translate(.085,.04,.04),an,2),ao(ap(.055,.05,.3,-.225,1.4),ak,3),ao(ap(.055,.05,.3,.225,1.4),ak,4),ao(ap(.04,.034,.34,-.23,1.13),aj,3),ao(ap(.04,.034,.34,.23,1.13),aj,4)]),function(){let a=new b.rj([[.3,.03],[.27,.2],[.21,.6],[.19,.88],[.15,1.04]].map(([a,c])=>new b.wq(a,c)),14).scale(1,1,.82),c=new b.CQ(.2,.72,1,4).rotateX(.1).translate(.09,1.08,-.15);return(0,ai.f)([ao(new b.Gu(.1,12,10).scale(.92,1.15,1).translate(0,1.5,.01),aj),ao(new b.Gu(.108,12,8,0,2*Math.PI,0,.55*Math.PI).scale(.97,1.12,1.05).translate(0,1.522,-.014),am),ao(new b.aQ(.036,.26,4,8).translate(0,1.32,-.115),am),ao(new b.o1(.04,.05,.12,8).translate(0,1.36,0),aj),ao(new b.aQ(.14,.24,5,12).scale(1.1,1,.72).translate(0,1.13,0),ak),ao(a,al),ao(c,al),ao(new b.fa(.17,.045,6,14,Math.PI).rotateZ(.9).rotateY(.2).scale(1,1.4,.8).translate(0,1.1,.05),al),ao(new b.kG(.08,.05,.2).translate(-.07,.03,.06),an,1),ao(new b.kG(.08,.05,.2).translate(.07,.03,.06),an,2),ao(ap(.045,.04,.24,-.2,1.31),ak,3),ao(ap(.045,.04,.24,.2,1.31),ak,4),ao(ap(.034,.03,.34,-.205,1.09),aj,3),ao(ap(.034,.03,.34,.205,1.09),aj,4)])}()];material;depth;constructor(a,c){this.material=p(c({roughness:.8,envMapIntensity:.8}),a,{vertexPars:`${aq}
varying vec3 vCloth;`,vertexNormal:`
        vec2 facing;
        vec3 walked = stroll(position, facing);
        objectNormal.xz = vec2(objectNormal.z * facing.x - objectNormal.x * facing.y, objectNormal.z * facing.y + objectNormal.x * facing.x);
        vec3 skin = mix(vec3(0.22, 0.09, 0.042), vec3(0.46, 0.21, 0.105), gait.w);
        vCloth = made.x < 0.5 ? skin : made.x < 1.5 ? upper : made.x < 2.5 ? lower : made.x < 3.5 ? vec3(0.012, 0.01, 0.01) : vec3(0.05, 0.035, 0.025);`,vertex:"transformed = walked;",pars:"varying vec3 vCloth;",colour:"diffuseColor.rgb = vCloth;"}),this.depth=p(new b.QQ({depthPacking:b.Wq}),a,{vertexPars:aq,vertex:"vec2 facing;\ntransformed = stroll(position, facing);"})}crowd(a,c,d,e){return this.shapes.flatMap((f,g)=>{let h=a.filter(a=>10*a.who%1<.42==(1===g));if(!h.length)return[];let i=new b.Kx;for(let a of["position","normal","made"])i.setAttribute(a,f.getAttribute(a));let j=(a,c,d)=>i.setAttribute(a,new b.VZ(new Float32Array(h.flatMap(d)),c)),k=(a,b)=>a[Math.floor(b*a.length)%a.length].toArray();j("from",4,a=>[...a.from,...a.to]),j("gait",4,a=>[.85+37*a.who%1*.5,71*a.who%1,.92+13*a.who%1*.14,7*a.who%1]),j("upper",3,a=>k(g?at:ar,29*a.who%1)),j("lower",3,a=>k(g?at:as,53*a.who%1)),i.instanceCount=h.length,i.boundingSphere=new b.L0(new b.cE(c,1,d),e);let l=new b.kE(i,this.material);return l.customDepthMaterial=this.depth,l.castShadow=!0,l.matrixAutoUpdate=!1,[l]})}dispose(){this.shapes.forEach(a=>a.dispose()),this.material.dispose(),this.depth.dispose()}}let av=new b.cE;function aw(a,c,d,e,f,g){let h=new b.CQ(a,a).applyMatrix4(new b.nd().makeRotationFromEuler(d)).translate(c.x,c.y,c.z),{position:i,normal:j,uv:k}=h.attributes,l=new Float32Array(3*i.count);for(let a=0;a<i.count;a++){av.fromBufferAttribute(i,a).sub(f);let b=Math.min(1,av.length()/g),c=(.38+.62*b*b)*(.72+.28*Math.max(-1,Math.min(1,av.y/g)));l.fill(c,3*a,3*a+3),av.y+=.25*g,av.normalize(),j.setXYZ(a,av.x,av.y,av.z),k.setX(a,(k.getX(a)+e)/4)}return h.setAttribute("color",new b.f5(l,3)),h}function ax(a,c,d,f){let g=new b.$7(a.map(a=>new b.cE(...a))),h=new b.Dn(g,2*a.length,1,f),i=h.attributes.position,j=h.attributes.uv,k=new b.cE;for(let a=0;a<i.count;a++){let b=j.getX(a);g.getPoint(Math.min(1,b),k),av.fromBufferAttribute(i,a).sub(k).multiplyScalar(c+(d-c)*b).add(k),i.setXYZ(a,av.x,av.y,av.z),j.setXY(a,-1,av.y)}return(0,e.h)(h,"#7b6a55")}let ay={pars:"",colour:`
    if (vMapUv.x < -0.5) {
      float bark = texture2D(noiseMap, vWorld.xz * 2.0 + vec2(vWorld.y * 0.35, vWorld.y * 0.1)).g;
      diffuseColor = vec4(vec3(0.2, 0.15, 0.105) * (0.55 + 0.9 * bark), 1.0);
    }`};class az{shapes;material;farShape;farMaterial;leaves=(function(){let a=document.createElement("canvas");a.width=1024,a.height=256;let c=a.getContext("2d"),d=(0,e.w)(5),f=(a,b,d,e,f,g)=>{c.save(),c.translate(a,b),c.rotate(e),c.fillStyle=`hsl(${88-26*g} ${44+12*g}% ${f}%)`,c.beginPath(),c.moveTo(0,0),c.quadraticCurveTo(.5*d,-(.26*d),d,0),c.quadraticCurveTo(.5*d,.26*d,0,0),c.fill(),c.strokeStyle=`hsl(80 40% ${f+9}%)`,c.lineWidth=.8,c.beginPath(),c.moveTo(0,0),c.lineTo(.92*d,0),c.stroke(),c.restore()};for(let a=0;a<300;a++){let b=d()*Math.PI*2,c=96*Math.sqrt(d());f(128+Math.cos(b)*c,128+Math.sin(b)*c,18+16*d(),b+(d()-.5)*2.2,17+a/300*20+6*d(),d()*d())}for(let a=0;a<135;a++){let b=d()*Math.PI*2,c=100*Math.sqrt(d());f(384+Math.cos(b)*c,128+Math.sin(b)*c,17+15*d(),b+(d()-.5)*1.6,20+a/135*20+6*d(),d())}c.strokeStyle="#8a8a46",c.lineWidth=5,c.beginPath(),c.moveTo(640,256),c.lineTo(640,8),c.stroke();for(let a=0;a<46;a++){let b=242-5.1*a,e=118*Math.sin(Math.min(1,(a+6)/40)*Math.PI*.86);for(let a of[-1,1])c.strokeStyle=`hsl(${82+12*d()} 42% ${24+14*d()}%)`,c.lineWidth=3.4,c.beginPath(),c.moveTo(640,b),c.quadraticCurveTo(640+a*e*.6,b-16,640+a*e,b-22+8*d()),c.stroke()}for(let a=0;a<46;a++){let a=860+72*d(),b=60+180*d(),e=(a-768-128)*1.5+(d()-.5)*90;c.strokeStyle=`hsl(${64+28*d()} 42% ${26+20*d()}%)`,c.lineWidth=2.4+2.4*d(),c.beginPath(),c.moveTo(a,256),c.quadraticCurveTo(a+.2*e,256-.6*b,a+e,256-b),c.stroke()}let{data:g}=c.getImageData(0,0,a.width,a.height);for(let a=0;a<g.length;a+=4)g[a+3]>8||(g[a]=74,g[a+1]=96,g[a+2]=42);let h=new b.U7(g,a.width,a.height,b.W1);return Object.assign(h,{colorSpace:b.nj,magFilter:b.VV,minFilter:b.Q4,generateMipmaps:!0,anisotropy:4}),h.needsUpdate=!0,h})();picture;constructor(a,c,d,f){this.shapes=function(a){let c=(0,e.w)(31),d=()=>new b.FS(c()*Math.PI,c()*Math.PI,c()*Math.PI),f=new b.cE(0,4.1,0),g=[ax([[0,-.1,0],[.05,1.1,.03],[-.04,2.2,0],[.06,3.4,.05]],.21,.09,7),ax([[-.02,1.9,0],[.5,2.7,.25],[1.15,3.5,.5]],.09,.03,5),ax([[0,2.1,0],[-.55,2.9,.2],[-1.2,3.7,.3]],.09,.03,5),ax([[0,2.2,0],[.1,3,-.6],[.2,3.8,-1.2]],.08,.03,5)],h=a?15:8;for(let e=0;e<h;e++){let i=2.4*e,j=1-e/(h-1)*1.75,k=Math.sqrt(Math.max(.05,1-j*j*.8)),l=new b.cE(Math.cos(i)*k*1.45,f.y+1.2*j,Math.sin(i)*k*1.45);for(let e=0;e<2;e++)g.push(aw((a?2:2.7)+.5*c(),l.clone().add(new b.cE(c()-.5,(c()-.5)*.7,c()-.5).multiplyScalar(.5)),d(),e%2,f,2.35))}let i=new b.cE(.75,7.3,.2),j=[ax([[0,-.1,0],[.12,2,.02],[.35,4.6,.1],[.75,7.3,.2]],.17,.1,7)],k=a?13:8;for(let a=0;a<k;a++){let d=a/k*Math.PI*2+.3*c(),e=.75-a%3*.42,f=new b.CQ(1.25,3.1,1,4).translate(0,1.55,0),g=f.attributes.position,h=f.attributes.uv,l=f.attributes.normal,m=new Float32Array(3*g.count);for(let a=0;a<g.count;a++){let[b,c]=[g.getX(a),g.getY(a)],f=Math.cos(.6*(e-.42*c))*c;g.setXYZ(a,i.x+Math.sin(d)*f+Math.cos(d)*b,i.y+e*c*.75-c*c*.21,i.z+Math.cos(d)*f-Math.sin(d)*b),l.setXYZ(a,.4*Math.sin(d),.85,.4*Math.cos(d)),h.setX(a,(h.getX(a)+2)/4),m.fill(.62+.38*Math.min(1,c/2),3*a,3*a+3)}f.setAttribute("color",new b.f5(m,3)),j.push(f)}let l=new b.cE(0,.35,0),m=Array.from({length:a?7:4},(a,c)=>aw(1.35,new b.cE(.4*Math.cos(2.2*c),.5+c%3*.16,.4*Math.sin(2.2*c)),d(),c%2,l,1.1)),n=[0,1,2].map(a=>aw(.5,new b.cE(0,.23,0),new b.FS(0,a/3*Math.PI,0),3,new b.cE(0,-.5,0),.9));return{tree:(0,e.D)(g),palm:(0,e.D)(j),bush:(0,e.D)(m),tuft:(0,e.D)(n)}}(f);let g=`
      #ifdef USE_INSTANCING
        float high = max(transformed.y - 0.15, 0.0);
        float gust = sin(time * 1.3 + instanceMatrix[3].x * 0.09 + instanceMatrix[3].z * 0.06);
        float flutter = sin(time * 3.7 + transformed.x * 3.0 + transformed.z * 2.0 + instanceMatrix[3].x);
        transformed.xz += (gust * 0.012 * high + flutter * 0.006 * high) * vec2(1.0, 0.6);
      #endif`;this.material=p(d({map:this.leaves,vertexColors:!0,alphaTest:.42,alphaToCoverage:!0,side:b.Vs,roughness:.75,envMapIntensity:.55}),c,{vertex:g,colour:ay.colour,normal:"normal = normalize(vNormal);",glow:`
        if (vMapUv.x > -0.5) {
          // Light that shines through the leaves when one looks towards the sun.
          float through = pow(max(dot(normalize(vWorld - cameraPosition), sunWay), 0.0), 3.0);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.1, 0.4) * (through * 0.9 + 0.08) * (1.0 - night * 0.9);
        }`}),this.picture=new b.qL(768,256,{generateMipmaps:!0,minFilter:b.Q4,colorSpace:b.Ik});let h=new b.P6,i=new b.Zg({uniforms:{leaves:{value:this.leaves}},side:b.Vs,vertexShader:"attribute vec3 color; varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:"uniform sampler2D leaves; varying vec2 vUv; varying vec3 vC; void main() { vec4 c = texture2D(leaves, vUv) * vec4(vC, 1.0); if (vUv.x < -0.5) c = vec4(0.2, 0.15, 0.105, 1.0); if (c.a < 0.4) discard; gl_FragColor = vec4(sqrt(c.rgb), 1.0); }"}),j=new b.kE(this.shapes.tree,i);h.add(j);let k=new b.Sc(-1,1,1,-1,.1,50),l={target:a.getRenderTarget(),alpha:a.getClearAlpha(),auto:a.autoClear};a.setClearAlpha(0),a.autoClear=!1,a.setRenderTarget(this.picture),a.clear(),[["tree",2.9,6.6],["palm",3.9,9.4],["bush",1.2,1.6]].forEach(([b,c,d],e)=>{j.geometry=this.shapes[b],Object.assign(k,{left:-c,right:c,top:d,bottom:0}),k.position.set(0,0,20),k.updateProjectionMatrix(),this.picture.viewport.set(256*e,0,256,256),a.setRenderTarget(this.picture),a.render(h,k)}),this.picture.viewport.set(0,0,768,256),a.setRenderTarget(l.target),a.setClearAlpha(l.alpha),a.autoClear=l.auto,i.dispose();let m=[],n=[],o=[];for(let[a,b]of[0,Math.PI/2].entries())for(let[c,d]of[[-1,0],[1,0],[1,1],[-1,1]])m.push(Math.cos(b)*c,d,Math.sin(b)*c),n.push(.5*c+.5,d),-1===c&&0===d&&o.push(4*a,4*a+1,4*a+2,4*a,4*a+2,4*a+3);this.farShape=new b.ld,this.farShape.setAttribute("position",new b.ki(m,3)),this.farShape.setAttribute("normal",new b.ki(m.map((a,b)=>b%3==1?.5+.5*a:.7*a),3)),this.farShape.setAttribute("uv",new b.ki(n,2)),this.farShape.setIndex(o),this.farMaterial=p(d({alphaTest:.3,alphaToCoverage:!0,side:b.Vs,roughness:.85,envMapIntensity:.55}),c,{uniforms:{crowns:{value:this.picture.texture}},vertexPars:"varying vec2 vCrown;\nattribute float kind;",vertex:`
        vec2 room = kind < 0.5 ? vec2(2.9, 6.6) : kind < 1.5 ? vec2(3.9, 9.4) : vec2(1.2, 1.6);
        transformed *= vec3(room.x, room.y, room.x);
        vCrown = vec2((uv.x + kind) / 3.0, uv.y);`,pars:"uniform sampler2D crowns;\nvarying vec2 vCrown;",colour:"vec4 crown = texture2D(crowns, vCrown); diffuseColor.rgb *= crown.rgb * crown.rgb / max(crown.a * crown.a, 0.05) * 0.58; diffuseColor.a = crown.a;",normal:"normal = normalize(vNormal);",glow:"totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.1, 0.4) * (pow(max(dot(normalize(vWorld - cameraPosition), sunWay), 0.0), 3.0) * 0.5 + 0.07) * max(0.0, 1.0 - night * 1.9);"})}dispose(){this.leaves.dispose(),this.picture.dispose(),Object.values(this.shapes).forEach(a=>a.dispose()),this.farShape.dispose(),this.material.dispose(),this.farMaterial.dispose()}}let aA="#26343a",aB="#a9b0b2",aC=(a,c,d,f)=>[(0,e.h)(new b.o1(d,d,f,18).rotateX(Math.PI/2).translate(a,d,c),"#17191a"),(0,e.h)(new b.o1(.52*d,.52*d,f+.02,12).rotateX(Math.PI/2).translate(a,d,c),aB)],aD=(a,b,c,d,f,g,h,i=.08)=>(0,e.h)(new I.f(a,b,c,3,Math.min(i,a/2.01,b/2.01,c/2.01)).translate(d,f+b/2,g),h);function aE(a,c,d,f=.05){let g=new b.Ow(a.map(([a,c])=>new b.wq(a,c))),h=new b.Jy(g,{depth:c-2*f,bevelEnabled:!0,bevelSize:f,bevelThickness:f,bevelSegments:2,steps:1});return(0,e.h)(h.translate(0,0,-c/2+f),d)}let aF={auto:2.7,bike:1.9,car:3.9,van:4,bus:9.8},aG=(a,b)=>(a+512)*1024+(b+512),aH=new b.Es("#a9a69e"),aI=new b.Es("#8d8a83"),aJ=new b.Es("#5c6468"),aK=new b.Es("#9b968c"),aL=[new b.Es("#17191b"),new b.Es("#17191b"),new b.Es("#2d5f8c"),new b.Es("#d9d6cc")];class aM{town;aerial;facades;air;level;group;onBuilt;people;plants;vehicles;enamel;cells;seen;houses;poles;walks;work;stone;grille;soot;wire;pool;bulb;tank;tankCoat;constructor(a,c,d,f,g,h,i){let j,k,l,m,n,o;this.town=c,this.aerial=d,this.facades=f,this.air=g,this.level=i,this.group=new b.C9,this.onBuilt=()=>{};for(let d of(this.vehicles=(j=(0,e.D)([aE([[-1.25,.32],[-1.3,.85],[-1.22,1.05],[-.35,1.05],[-.3,.42],[.55,.42],[.72,1],[.98,1],[1.28,.6],[1.25,.34]],1.26,"#f2b417"),aE([[-1.28,1],[-1.24,1.66],[-1,1.8],[.66,1.8],[.86,1.7],[.8,1.64],[-.35,1.64],[-.42,1]],1.3,"#141a1a",.04),(0,e.h)(new b.kG(.03,.68,1.12).rotateZ(.14).translate(.8,1.33,0),aA),...[-.58,.58].map(a=>(0,e.h)(new b.o1(.022,.022,.72,8).rotateZ(.14).translate(.8,1.35,a),"#101414")),aD(.5,.16,1.05,-.72,.62,0,"#5c1f1a"),aD(.16,.5,1.05,-1.02,.74,0,"#5c1f1a"),aD(.26,.5,.42,.12,.72,0,"#a28a5a",.12),(0,e.h)(new b.Gu(.11,12,10).translate(.14,1.36,0),"#6f4730"),(0,e.h)(new b.Gu(.115,12,8,0,2*Math.PI,0,.5*Math.PI).translate(.125,1.38,0),"#0d0c0c"),(0,e.h)(new b.o1(.09,.09,.06,16).rotateZ(Math.PI/2).translate(1.24,.78,0),"#fff6dc"),aD(.02,.1,.34,-1.3,.62,0,"#f4f4ee"),...aC(-.86,.56,.24,.12),...aC(-.86,-.56,.24,.12),...aC(.98,0,.24,.12)]),k=(0,e.D)([...aC(-.62,0,.3,.1),...aC(.64,0,.3,.1),aE([[-.75,.68],[-.1,.6],[.05,.42],[.3,.45],[.42,.75],[.38,.9],[.1,.92],[-.1,.78],[-.8,.82]],.26,"#8f1d1d",.04),aD(.7,.1,.26,-.42,.78,0,"#15171a"),aD(.34,.26,.22,.05,.3,0,"#6d7274"),(0,e.h)(new b.o1(.03,.03,.72,8).rotateZ(.42).translate(.52,.62,0),aB),(0,e.h)(new b.o1(.018,.018,.62,8).rotateX(Math.PI/2).translate(.36,1,0),"#1c1e20"),(0,e.h)(new b.Gu(.085,12,10).translate(.52,.88,0),"#fff6dc"),(0,e.h)(new b.o1(.04,.05,.6,10).rotateZ(Math.PI/2+.08).translate(-.45,.32,.15),aB),(0,e.h)(new b.aQ(.17,.32,5,12).scale(.8,1,1.15).rotateZ(-.16).translate(-.22,1.18,0),"#3f6f9c"),(0,e.h)(new b.Gu(.14,14,12).translate(-.12,1.58,0),"#1b1d20"),(0,e.h)(new b.Gu(.1,12,10).scale(.6,.7,.9).translate(-.02,1.56,0),"#6f4730"),...[-1,1].flatMap(a=>[(0,e.h)(new b.aQ(.075,.42,4,8).rotateZ(1.25).translate(-.02,.86,.17*a),"#2b2f3a"),(0,e.h)(new b.aQ(.06,.36,4,8).rotateZ(-.12).translate(.18,.6,.2*a),"#2b2f3a"),(0,e.h)(new b.aQ(.045,.42,4,8).rotateZ(1.05).translate(.1,1.17,.26*a),"#3f6f9c")])]),l=(0,e.D)([aE([[.62,.4],[.62,1.86],[1.35,1.86],[1.72,1.12],[1.86,1],[1.86,.4]],1.5,"#f0f0ea",.05),aE([[1,1.16],[1,1.7],[1.38,1.72],[1.68,1.16]],1.54,aA,.03),(0,e.e)(2.6,.12,1.6,-.72,.62,0,"#46505a"),...[-.78,.78].map(a=>(0,e.e)(2.6,.5,.05,-.72,.74,a,"#2f6d8c")),(0,e.e)(.05,.5,1.6,-2,.74,0,"#2f6d8c"),aD(.8,.62,.62,-1.4,.74,.34,"#c9b48a"),aD(.8,.8,.62,-1.42,.74,-.36,"#b89a68"),aD(.7,.55,1.2,-.4,.74,0,"#8aa06a"),...[-.55,.55].map(a=>aD(.05,.15,.24,1.86,.66,a,"#fff6dc",.02)),...[-1.35,1.2].flatMap(a=>[...aC(a,.68,.33,.2),...aC(a,-.68,.33,.2)])]),m=(0,e.D)([aD(9.6,1.1,2.4,0,.45,0,"#b8231f",.12),aD(9.6,1.35,2.38,0,1.45,0,"#efe9da",.14),aD(9.3,.12,2.2,0,2.78,0,"#d9d3c4",.05),aD(.08,1.1,2.1,4.77,1.5,0,aA,.03),...[-1,1].flatMap(a=>Array.from({length:7},(b,c)=>aD(1.05,.72,.05,-4+1.18*c,1.72,1.18*a,aA,.02))),(0,e.e)(9.6,.08,2.42,0,1.4,0,"#e3b23c"),...[-.85,.85].map(a=>aD(.06,.22,.34,4.79,.8,a,"#fff6dc",.02)),aD(.06,.3,1.5,4.8,2.5,0,"#1d2224",.02),...[-3,3.1].flatMap(a=>[...aC(a,1.06,.48,.28),...aC(a,-1.06,.48,.28)])]),{auto:j,bike:k,car:(n="#d8dbdc",(0,e.D)([aE([[-1.85,.32],[-1.9,.72],[-1.75,.9],[1.05,.88],[1.75,.74],[1.88,.6],[1.86,.32]],1.66,n,.07),aE([[-1.72,.86],[-1.5,1.4],[-1.2,1.5],[.25,1.5],[.55,1.42],[1.08,.86]],1.48,aA,.07),aE([[-1.46,1.44],[-1.2,1.57],[.25,1.57],[.46,1.44]],1.44,n,.04),...[-.72,0].map(a=>(0,e.e)(.07,.6,1.63,a,.9,0,n)),aD(.08,.12,1.5,1.86,.34,0,"#1c1f21"),aD(.08,.12,1.5,-1.88,.34,0,"#1c1f21"),...[-.6,.6].flatMap(a=>[aD(.06,.13,.32,1.83,.58,a,"#fff6dc",.03),aD(.05,.16,.24,-1.89,.66,a,"#a3201b",.02)]),...[-1.15,1.2].flatMap(a=>[...aC(a,.76,.31,.2),...aC(a,-.76,.31,.2)])])),van:l,bus:m}),this.cells=new Map,this.seen={x:1/0,z:1/0},this.houses=new Map,this.poles=new Map,this.walks=new Map,this.work=null,this.people=new au(g,h),this.plants=new az(a,g,h,"high"===i.name),this.enamel=p(h({vertexColors:!0,roughness:.42,metalness:.05,envMapIntensity:.9}),g,{colour:"diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.28, 0.2), falls(0.1, 0.7, vWorld.y) * 0.4);",rough:"roughnessFactor = max(mix(roughnessFactor, 0.9, falls(0.1, 0.7, vWorld.y) * 0.7), 0.8 * smoothstep(18.0, 70.0, distance(vWorld, cameraPosition)));",glow:"totalEmissiveRadiance += step(0.9, diffuseColor.r) * step(0.8, diffuseColor.g) * step(0.45, diffuseColor.b) * step(diffuseColor.b, 0.85) * vec3(1.4, 1.15, 0.75) * night;"}),this.stone=p(h({vertexColors:!0,roughness:.86}),g,{pars:q,colour:`
        float far = distance(vWorld, cameraPosition);
        float broad = texture2D(noiseMap, vWorld.xz * 0.19 + vWorld.y * 0.13).r;
        float fine = texture2D(noiseMap, vWorld.xy * 0.7 + vWorld.z * 0.6).g;
        diffuseColor.rgb *= 0.72 + 0.32 * broad + 0.24 * fine;`}),this.grille=p(h({map:((o=aO(128,a=>{a.strokeStyle="#3a4347",a.lineWidth=5;for(let b=8;b<128;b+=16)a.beginPath(),a.moveTo(b,0),a.lineTo(b,128),a.stroke();for(let b of(a.lineWidth=6,[4,34,108]))a.beginPath(),a.moveTo(0,b),a.lineTo(128,b),a.stroke();for(let b of(a.lineWidth=4,[32,96]))a.beginPath(),a.arc(b,71,21,0,2*Math.PI),a.stroke()})).colorSpace=b.nj,o),transparent:!0,depthWrite:!1,alphaTest:.06,side:b.Vs,roughness:.7,metalness:.1}),g),this.soot=new b.p$({map:aO(64,a=>{let b=a.createLinearGradient(0,64,0,0);b.addColorStop(0,"#5f5b57"),b.addColorStop(.25,"#8f8b87"),b.addColorStop(.6,"#d3d1cf"),b.addColorStop(1,"#ffffff"),a.fillStyle=b,a.fillRect(0,0,64,64)}),transparent:!1,blending:b.UM,blendSrc:b.DB,blendDst:b.Ch,blendSrcAlpha:b.DB,blendDstAlpha:b.Vt,depthWrite:!1,toneMapped:!1}),this.wire=new b.Zg({transparent:!0,depthWrite:!1,vertexShader:"varying float vFar; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vFar = -mv.z; gl_Position = projectionMatrix * mv; }",fragmentShader:"varying float vFar; void main() { gl_FragColor = vec4(vec3(0.045), clamp(15.0 / vFar, 0.0, 0.85)); }"}),this.pool=new b.Zg({uniforms:{night:g.night},blending:b.tq,depthWrite:!1,transparent:!1,vertexShader:"varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:"uniform float night; varying vec2 at; void main() { float r = 1.0 - min(1.0, length(at)); gl_FragColor = vec4(vec3(1.0, 0.68, 0.34) * r * r * 0.28 * smoothstep(0.25, 0.9, night), 1.0); }"}),this.bulb=new b.Zg({uniforms:{night:g.night},blending:b.tq,depthWrite:!1,transparent:!0,vertexShader:`
uniform float night; varying float vOn;
void main() { vOn = smoothstep(0.25, 0.9, night); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = vOn * clamp(1500.0 / -mv.z, 4.0, 90.0); }`,fragmentShader:`
varying float vOn;
void main() { float r = 1.0 - min(1.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(mix(vec3(1.0, 0.6, 0.24), vec3(1.0, 0.93, 0.8), pow(r, 5.0)) * (pow(r, 3.2) * 0.55 + pow(r, 16.0) * 1.2) * vOn, 1.0); 
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}),this.tank=new b.rj([[0,1.28],[.2,1.27],[.22,1.18],[.52,1.02],[.56,.95],[.54,.8],[.56,.65],[.54,.5],[.56,.35],[.54,.2],[.56,.05],[.54,0]].map(([a,c])=>new b.wq(a,c)),"high"===i.name?16:9),this.tankCoat=p(h({roughness:.55}),g),c.buildings))this.into(this.houses,d.x,d.z,d);this.setPoles(),this.setWalks()}into(a,b,c,d){let e=aG(Math.floor(b/128),Math.floor(c/128)),f=a.get(e);f?f.push(d):a.set(e,[d])}setPoles(){let a=new Set;this.town.roads.forEach((b,c)=>{if(b.kind>4||b.kind===r.r)return;let d=r.h[b.kind].half,e=b.kind<4?30:36,f=6+(0,r.o)(c,5)*e,g=null,h=0;for(let i=0;i<b.line.length-2;i+=2){let[j,k,l,m]=[b.line[i],b.line[i+1],b.line[i+2],b.line[i+3]],n=Math.hypot(l-j,m-k),[o,p]=[(l-j)/(n||1),(m-k)/(n||1)];for(;f<n;f+=e){let e=.5>(0,r.o)(c,9)?1:-1,i=d+1.25,[l,m]=[j+o*f-p*i*e,k+p*f+o*i*e],n=`${Math.round(l/9)}/${Math.round(m/9)}`,q=this.town.nearestRoad(l,m,12,a=>a.kind<r.d);if(a.has(n)||this.town.nearestBuilding(l,m,.4)||q&&q.away<r.h[q.road.kind].half+.4){g=null;continue}a.add(n);let s={x:l,z:m,dx:o,dz:p,side:-e,next:null,lamp:b.kind<4?h%2==0:h%3==0};h++,g&&(g.next=s),g=s,this.into(this.poles,l,m,s)}f-=n}})}setWalks(){let{crowd:a}=this.level;this.town.roads.forEach((b,c)=>{if(b.kind>=r.d)return;let d=b.kind<4?.055:.017;for(let e=0;e<b.line.length-2;e+=2){let[f,g,h,i]=[b.line[e],b.line[e+1],b.line[e+2],b.line[e+3]],j=Math.hypot(h-f,i-g);if(j<14)continue;let[k,l]=[(h-f)/j,(i-g)/j],m=[(f+h)/2,(g+i)/2],n=j*d*Math.min(1,this.town.buildingsNear(m[0],m[1],24).size/7)*a;for(let a=0;a<Math.floor(n+(0,r.o)(c,e));a++){let d=(0,r.o)(3*c+a,e+1),h=(r.h[b.kind].half+.55+.7*d)*(.5>(0,r.o)(a,c)?1:-1),i=Math.min(j,60),m=(0,r.o)(e,a+c)*(j-i),n=a=>[f+k*a-l*h,g+l*a+k*h],[o,p]=[n(m+1),n(m+i-1)],q=!0;for(let a=0;a<=i&&q;a+=2.5)q=!this.town.buildingAt(...n(m+a));q&&this.into(this.walks,(o[0]+p[0])/2,(o[1]+p[1])/2,{from:o,to:p,who:d})}}})}hideAndSeek(a,b){let{near:c,far:d}=this.level,e=0;for(let f of this.cells.values()){let g=this.away(f,a,b);if(f.near){for(let a of(e++,f.near.visible=g<c+40,f.crowd))a.visible=f.near.visible;f.flat&&(f.flat.visible=!f.near.visible)}f.far&&(f.far.visible=g<d+60)}if(!(e<=140))for(let c of[...this.cells.values()].filter(a=>a.near&&!a.near.visible).sort((c,d)=>this.away(d,a,b)-this.away(c,a,b)).slice(0,140/3))this.drop(c.near),c.crowd.forEach(a=>this.drop(a)),c.near=null,c.crowd=[]}away({cx:a,cz:b},c,d){return Math.hypot(Math.max(Math.abs((a+.5)*128-c)-64,0),Math.max(Math.abs((b+.5)*128-d)-64,0))}again(){this.seen={x:1/0,z:1/0}}update(a,b,c){Math.hypot(a-this.seen.x,b-this.seen.z)>12&&(this.seen={x:a,z:b},this.hideAndSeek(a,b));let d=performance.now()+c;do{if(!this.work&&!this.pickWork(a,b))return!0;let{work:c}=this;c&&c.run.next().done&&(this.work=null)}while(performance.now()<d)return!1}pickWork(a,b){let{near:c,far:d}=this.level,e=null,f=1/0,[g,h]=[Math.floor(a/128),Math.floor(b/128)],i=Math.ceil(d/128);for(let j=g-i;j<=g+i;j++)for(let g=h-i;g<=h+i;g++){let h=this.away({cx:j,cz:g},a,b);if(h>d)continue;let i=aG(j,g),k=this.cells.get(i);k||this.cells.set(i,k={cx:j,cz:g,near:null,far:null,flat:null,crowd:[]});let l=!k.near&&h<c?"near":k.far?null:"far",m="near"===l?h:h+c;l&&m<f&&([e,f]=[{cell:k,part:l},m])}if(!e)return!1;let{cell:j,part:k}=e;return this.work={cell:j,part:k,run:"near"===k?this.furnish(j):this.sketch(j)},!0}drop(a){a.traverse(a=>{a instanceof b.YJ&&a.dispose(),(a instanceof b.kE||a instanceof b.DL||a instanceof b.sy)&&!a.userData.shared&&a.geometry.dispose()}),a.removeFromParent()}garden(a,b){let c=[],{town:d,aerial:e}=this,[f,g]=[128*a,128*b];for(let[a,b]of d.trees)a>=f&&a<f+128&&b>=g&&b<g+128&&c.push({kind:"tree",x:a,z:b,size:1.1,tint:(0,r.o)(a,b)});let h=.55+.45*this.level.crowd;for(let i=0;i<128/7.2;i++)for(let j=0;j<128/7.2;j++){let[k,l]=[211*a+i,197*b+j],m=f+(i+.1+.8*(0,r.o)(k,l))*7.2,n=g+(j+.1+.8*(0,r.o)(l,k+1))*7.2,o=e.greenAt(m,n)??.24;if((0,r.o)(k+5,l+9)>.78*o*h)continue;let p=(0,r.o)(k+2,l+4),q=o>.75?p<.7?"tree":p<.79?"palm":"bush":p<.42?"tree":p<.5?"palm":"bush";d.isFree(m,n,"bush"===q?.9:1.5)&&c.push({kind:q,x:m,z:n,size:.62+.72*(0,r.o)(l+3,k),tint:(0,r.o)(k,l+7)})}return c}*sketch(a){let c=new b.C9,{cx:d,cz:e}=a,[f,g]=[(d+.5)*128,(e+.5)*128],h=[],i=new ag;for(let a of this.houses.get(aG(d,e))??[]){if(a.size<34||a.top<2.8)continue;let b=(0,r.o)(a.x+3,a.z),c=this.town.frontOf(a),[d,e]=c?[c.rx,c.rz]:[1,0];if(a.size>70&&E(a.top)>1&&b<.75){let[c,f]=[a.x-1.1*d,a.z-1.1*e];if([[-1.7,-1.7],[1.7,-1.7],[1.7,1.7],[-1.7,1.7]].every(([b,d])=>0===(0,r.x)(a.ring,c+b,f+d))){i.box(c,a.top,f,2.7,2.25,2.7,d,e,F(a)),i.box(c,a.top+2.25,f,3.05,.12,3.05,d,e,aH),h.push({b:a,x:c,z:f,paint:aL[Math.floor(97*b)%4],size:.95});continue}}let[f,g]=[a.x+d*(b-.5)*3,a.z+e*(b-.5)*3];0===(0,r.x)(a.ring,f,g)&&b<.86&&h.push({b:a,x:f,z:g,paint:aL[Math.floor(97*b)%4],size:.85+.3*b})}if(h.length){let a=new b.YJ(this.tank,this.tankCoat,h.length);a.userData.shared=!0;let d=new b.nd;h.forEach(({b,x:c,z:e,paint:f,size:g},h)=>{let i=b.top+(.95===g?2.37:.25);a.setMatrixAt(h,d.makeScale(g,g,g).setPosition(c,i,e)),a.setColorAt(h,f)}),a.castShadow=a.receiveShadow=!0,a.boundingSphere=new b.L0(new b.cE(f,8,g),102.4),c.add(a)}i.empty||c.add(i.build(this.stone)),yield;let j=this.garden(d,e);if(j.length){let d=this.plants.farShape.clone();d.setAttribute("kind",new b.VZ(new Float32Array(j.map(a=>"tree"===a.kind?0:"palm"===a.kind?1:2)),1));let e=new b.YJ(d,this.plants.farMaterial,j.length);this.plantInto(e,j),e.boundingSphere=new b.L0(new b.cE(f,5,g),102.4),e.visible=!a.near,a.flat=e,c.add(e)}a.far=c,this.group.add(A(c)),this.onBuilt(f,g)}plantInto(a,c){let d=new b.nd,e=new b.as,f=new b.cE,g=new b.cE,h=new b.Es;c.forEach((c,i)=>{e.setFromAxisAngle(b.t.DEFAULT_UP,37*c.tint),a.setMatrixAt(i,d.compose(f.set(c.x,0,c.z),e,g.set(c.size,c.size*(.9+.25*c.tint),c.size)));let j=.85+.5*c.tint;a.setColorAt(i,h.setRGB(j*(.92+7*c.tint%1*.34),j,.85*j))})}*furnish(a){let c=new b.C9,{cx:d,cz:e}=a,{town:f,level:g}=this,[h,i]=[128*d,128*e],j=new b.L0(new b.cE(h+64,5,i+64),108.8),k=new ag,l=new ah,m=new ah,n=0;for(let a of this.houses.get(aG(d,e))??[])this.dress(a,k,l,m),++n%6==0&&(yield);yield;let o=[],p=(a,b,c,d,e,f,g)=>{for(let h=0;h<7;h++)for(let i of[h/7,(h+1)/7])o.push(a+(d-a)*i,b+(e-b)*i-4*g*i*(1-i),c+(f-c)*i)},q=[],s=new ah;for(let a of this.poles.get(aG(d,e))??[]){let[c,d]=[-a.dz*a.side,a.dx*a.side];for(let e of(k.box(a.x,0,a.z,.3,8.3,.26,a.dx,a.dz,aH,.6),k.box(a.x,7.75,a.z,1.5,.09,.09,c,d,aJ),k.box(a.x+.12*c,5.1,a.z+.12*d,.34,.5,.24,a.dx,a.dz,aI),[-.65,0,.65]))k.box(a.x+c*e,7.84,a.z+d*e,.07,.17,.07,a.dx,a.dz,new b.Es("#5b2f22"));if(a.next){for(let b of[-.65,0,.65])p(a.x+c*b,8,a.z+d*b,a.next.x+c*b,8,a.next.z+d*b,.55);for(let b of[6.2,6.05,5.8])p(a.x,b,a.z,a.next.x,b-.1,a.next.z,.7+(6.3-b))}let e=f.nearestBuilding(a.x,a.z,15),g=e&&f.frontOf(e);if(e&&g&&e.top>2.8&&p(a.x,6.1,a.z,g.x+g.rx*g.long*.4,Math.min(e.top-.2,5.2),g.z+g.rz*g.long*.4,.5),a.lamp){k.box(a.x+.75*c,6.75,a.z+.75*d,1.5,.06,.06,c,d,aJ),k.box(a.x+1.6*c,6.68,a.z+1.6*d,.6,.1,.24,c,d,new b.Es("#d7d9d6"));let[e,f]=[a.x+1.6*c,a.z+1.6*d];q.push(e,6.62,f),s.add([[e-9,.02,f+9],[e+9,.02,f+9],[e+9,.02,f-9],[e-9,.02,f-9]],[0,1,0],1,1)}}if(yield,k.empty||c.add(k.build(this.stone)),!l.empty){let a=l.build(this.grille);a.castShadow="low"!==g.name,c.add(a)}if(!m.empty){let a=m.build(this.soot);a.renderOrder=150,c.add(a)}if(o.length){let a=new b.ld;a.setAttribute("position",new b.ki(o,3)),c.add(new b.a1(a,this.wire))}if(q.length){let a=new b.ld;a.setAttribute("position",new b.ki(q,3)),c.add(new b.sy(a,this.bulb));let d=s.build(this.pool);d.renderOrder=160,c.add(d)}yield;let t=this.garden(d,e);yield;let u=[];if("low"!==g.name)for(let a=0;a<1100*g.crowd;a++){let[b,c]=[h+128*(0,r.o)(91*d+a,e),i+128*(0,r.o)(77*e+a,d+3)];!((this.aerial.greenAt(b,c)??0)<.3)&&f.isFree(b,c,.4)&&(u.push({kind:"tuft",x:b,z:c,size:.7+.9*(0,r.o)(a,d),tint:(0,r.o)(a,e)}),a%90==0&&(yield))}for(let a of["tree","palm","bush","tuft"]){let d="tuft"===a?u:t.filter(b=>b.kind===a);if(!d.length)continue;let e=new b.YJ(this.plants.shapes[a],this.plants.material,d.length);e.userData.shared=!0,this.plantInto(e,d),e.castShadow="tuft"!==a,e.receiveShadow=!0,e.boundingSphere=j,c.add(e),yield}let v=[];for(let a of this.houses.get(aG(d,e))??[]){let c=f.frontOf(a),d=(0,r.o)(2*a.x,3*a.z);if(!c||c.long<4.5||d>(this.facades.isShop(a)?.62:.24)*(.4+.6*g.crowd))continue;let e=100*d-Math.floor(100*d)<.66?"bike":10*d-Math.floor(10*d)<.6?"auto":"car",[h,i]=[.2+.6*(0,r.o)(a.z,a.x),"bike"===e?1.6:1.9],[j,k]=[c.x+c.rx*c.long*h+c.nx*i,c.z+c.rz*c.long*h+c.nz*i],l=f.nearestRoad(j,k,12,a=>a.kind<r.d);if(f.nearestBuilding(j,k,"bike"===e?.6:.95)||l&&l.away<.75*r.h[l.road.kind].half)continue;let m=Math.atan2(-c.rz,c.rx)+("bike"===e?Math.PI/2+(d-.3)*.5:d<.3?Math.PI:0);v.push({kind:e,m:new b.nd().makeRotationY(m).setPosition(j,0,k)})}for(let a of["auto","bike","car"]){let d=v.filter(b=>b.kind===a);if(!d.length)continue;let e=new b.YJ(this.vehicles[a],this.enamel,d.length);e.userData.shared=!0,d.forEach((a,b)=>e.setMatrixAt(b,a.m)),e.castShadow=e.receiveShadow=!0,e.boundingSphere=j,c.add(e)}let w=this.walks.get(aG(d,e));w&&(a.crowd=this.people.crowd(w,j.center.x,j.center.z,153.6)),a.crowd.forEach(B),a.near=c,a.flat&&(a.flat.visible=!1),this.group.add(A(c),...a.crowd),this.onBuilt(j.center.x,j.center.z)}dress(a,c,d,e){let{ring:f}=a;for(let b=0,c=f.length-2;b<f.length;c=b,b+=2){let[d,g,h,i]=[f[c],f[c+1],f[b],f[b+1]],j=Math.hypot(h-d,i-g);if(j<.5)continue;let[k,l]=[(h-d)/j,(i-g)/j],m=Math.min(1.7,.5+.16*a.top),[n,o]=[l*m,-k*m],p=.45*m;e.add([[d,0,g],[h,0,i],[h+n+k*p,0,i+o+l*p],[d+n-k*p,0,g+o-l*p]],[0,1,0],1,1)}let g=this.town.frontOf(a);if(!g||a.top<2.5||g.long<2.4)return;let{x:h,z:i,rx:j,rz:k,nx:l,nz:m,long:n}=g,o=E(a.top),p=a.top/o,q=F(a),s=(0,r.o)(a.x+7,a.z+2),t=(a,b)=>[h+j*a+l*b,i+k*a+m*b],u=this.facades.isShop(a),v=this.town.nearestRoad(...t(n/2,1),5,a=>a.kind<r.d);(v?v.away-r.h[v.road.kind].half:3)>-.4&&c.box(...aN(t(n/2,.22),0),n,.13,.54,j,k,aK);let w=u?1.15:.55;(u||s<.6)&&c.box(...aN(t(n/2,w/2-.03),Math.min(p-.2,u?2.72:2.5)),Math.max(1,n-.1),.1,w+.06,j,k,aH);for(let a=1;a<o;a++){let b=a*p,e=s<.35?n-.2:Math.min(n-.3,Math.max(2.6,.55*n)),f=s<.35?n/2:s<.68?e/2+.15:n-e/2-.15;if(!(s>.86)&&!(e<1.8)){if(c.box(...aN(t(f,.52),b-.12),e,.14,1.1+.06,j,k,aH),53*s%1<.42)for(let a of(c.box(...aN(t(f,1.04),b+.02),e,.86,.11,j,k,q),c.box(...aN(t(f,1.04),b+.88),e+.06,.07,.2,j,k,aH),[-1,1]))c.box(...aN(t(f+a*(e-.11)/2,.55),b+.02),.11,.86,1,j,k,q);else{let a=(a,c,e)=>{let f=Math.hypot(c[0]-a[0],c[1]-a[1]);d.add([[a[0],b+.02,a[1]],[c[0],b+.02,c[1]],[c[0],b+.98,c[1]],[a[0],b+.98,a[1]]],[e[0],0,e[1]],f/.96,1)},[g,h]=[f-e/2+.05,f+e/2-.05];a(t(g,1.05),t(h,1.05),[l,m]),a(t(g,0),t(g,1.05),[-j,-k]),a(t(h,1.05),t(h,0),[j,k]),c.box(...aN(t(f,1.05),b+.97),e,.05,.06,j,k,aJ)}if(31*s%1<.5)for(let d of[.08,n-.08])1===a&&e>n-.4&&c.box(...aN(t(d,1.1-.12),0),.24,b-.1,.24,j,k,q)}}s>.3&&c.box(...aN(t(.12,.06),.1),.09,a.top,.09,j,k,new b.Es("#c8c6bd"))}samples(){let a=new b.C9,c=[{x:0,z:0,size:1,tint:.5}],d=(d,e,f)=>{let g=new b.YJ(d,e,1);f?this.plantInto(g,c):g.setMatrixAt(0,new b.nd),g.castShadow=g.receiveShadow=!0,a.add(g)};d(this.plants.shapes.tree,this.plants.material,!0);let e=this.plants.farShape.clone();e.setAttribute("kind",new b.VZ(new Float32Array(1),1)),d(e,this.plants.farMaterial,!0),d(this.tank,this.tankCoat,!0),d(this.vehicles.bike,this.enamel,!1);let f=new b.kE(this.vehicles.bike,this.enamel);f.castShadow=f.receiveShadow=!0;let g=new ag;g.box(0,0,0,1,1,1,1,0,aH);let h=()=>{let a=new ah;return a.add([[0,0,0],[1,0,0],[1,1,0],[0,1,0]],[0,0,1],1,1),a},i=h().build(this.grille);i.castShadow=!0;let j=new b.ld().setAttribute("position",new b.ki([0,0,0,1,1,1],3));return a.add(f,g.build(this.stone),i,h().build(this.soot),h().build(this.pool),new b.a1(j,this.wire),new b.sy(j,this.bulb),...this.people.crowd([{from:[0,0],to:[4,0],who:.1},{from:[0,0],to:[4,0],who:.05}],0,0,50)),a.traverse(a=>a.frustumCulled=!1),a}dispose(){for(let a of this.cells.values())a.near&&this.drop(a.near),a.crowd.forEach(a=>this.drop(a)),a.far&&this.drop(a.far);for(let a of(this.people.dispose(),this.plants.dispose(),this.tank.dispose(),Object.values(this.vehicles).forEach(a=>a.dispose()),[this.enamel,this.stone,this.grille,this.soot,this.wire,this.pool,this.bulb,this.tankCoat]))a.map?.dispose(),a.dispose()}}let aN=([a,b],c)=>[a,c,b];function aO(a,c){let d=document.createElement("canvas");d.width=d.height=a,c(d.getContext("2d"));let e=new b.Nk(d);return e.wrapS=b.FP,e.anisotropy=4,e}let aP={auto:8.5,bike:10.5,car:11,van:9,bus:8},aQ=["auto","bike","car","auto","bike","bike","van","auto","car","bus","bike","auto"];class aR{paths;reach;group;cars;starts;seed;constructor(a,c,d,e,f){if(this.paths=a,this.reach=f,this.group=new b.C9,this.cars=[],this.starts=[],this.seed=3,a.next.forEach((a,b)=>{a.some(a=>a.kind<=3&&a.long>6)&&this.starts.push(b)}),!this.starts.length)return;for(let a=0;a<e;a++){let e=aQ[a%aQ.length],f=new b.kE(c[e],d);f.castShadow=f.receiveShadow=!0,f.visible=!1,this.group.add(f),this.cars.push({mesh:f,kind:e,from:-1,to:-1,gone:0,long:1,road:3,top:aP[e],speed:0,turn:0,off:0,roll:a})}}roll(){return this.seed=16807*this.seed%0x7fffffff,this.seed/0x7fffffff}enter(a,b,c){let d=this.paths.next[b].find(a=>a.to===c);return!!d&&(Object.assign(a,{from:b,to:c,gone:0,long:d.long,road:d.kind}),!0)}spawn(a,b,c){for(let d=0;d<14;d++){let d=this.starts[Math.floor(this.roll()*this.starts.length)],e=Math.hypot(this.paths.x[d]-b,this.paths.z[d]-c);if(e>this.reach||e<45)continue;let f=this.paths.next[d].filter(a=>a.kind<=3),g=f[Math.floor(this.roll()*f.length)];if(!g||"bus"===a.kind&&g.kind>2||!this.enter(a,d,g.to))continue;a.speed=.7*a.top,a.top=aP[a.kind]*(.8+.45*this.roll());let[h,i]=this.way(a);a.turn=Math.atan2(-i,h),a.mesh.visible=!0;return}a.mesh.visible=!1}way(a){let{x:b,z:c}=this.paths,d=a.long||1;return[(b[a.to]-b[a.from])/d,(c[a.to]-c[a.from])/d]}update(a,b){let{x:c,z:d}=this.paths,f=0;for(let g of this.cars){let h=g.mesh.position;if((g.from<0||!g.mesh.visible||Math.hypot(h.x-b.x,h.z-b.z)>this.reach+40)&&(f++<1&&this.spawn(g,b.x,b.z),!g.mesh.visible))continue;let[i,j]=this.way(g),k=60,l=(a,b,c)=>{let[d,e]=[a-h.x,b-h.z],f=d*i+e*j;f>0&&Math.abs(d*j-e*i)<c&&(k=Math.min(k,f))};for(let a of(b.y<2.4&&l(b.x,b.z,1.7),this.cars))a!==g&&a.mesh.visible&&l(a.mesh.position.x,a.mesh.position.z,1.3);let m=k-aF[g.kind]/2-2.6,n=Math.abs(Math.atan2(Math.sin(g.turn+Math.atan2(j,i)),Math.cos(g.turn+Math.atan2(j,i)))),o=m<0?0:Math.min(g.top*(g.road>2?.75:1),1.3*m)*(1-Math.min(.6,n));if(g.speed=(0,e.Y)(g.speed,o,o<g.speed?5:1.4,a),g.gone+=g.speed*a,g.gone>=g.long){let a=g.gone-g.long,{from:b,to:c}=g,d=this.paths.onward(b,c,this.roll(),3);if(!this.enter(g,c,d)){g.mesh.visible=!1;continue}g.gone=Math.min(a,g.long)}let[p,q]=this.way(g),s=r.h[g.road].half;g.off=(0,e.Y)(g.off,Math.max(.6,.46*s)+.5*("bike"===g.kind),2,a);let t=g.gone,u=c[g.from]+p*t+q*g.off,v=d[g.from]+q*t-p*g.off,w=Math.hypot(u-h.x,v-h.z)>12?1:1-Math.exp(-7*a);h.x+=(u-h.x)*w,h.z+=(v-h.z)*w,h.y=0;let x=Math.atan2(-q,p),y=Math.atan2(Math.sin(x-g.turn),Math.cos(x-g.turn));g.turn+=y*(1-Math.exp(-5*a)),g.mesh.rotation.set("bike"===g.kind?.35*y:0,g.turn,.004*Math.sin(1.7*g.gone+g.roll))}}}let aS=2*Math.PI,aT=(a,b)=>((b-a)%aS+aS+Math.PI)%aS-Math.PI;class aU{town;edge;hasPorch;at;speed;heading;yaw;pitch;back;flying;aloft;atEdge;input;way;target;gaze;arrived;steady;shop;now;idle;aim;spot;constructor(a,c,d){this.town=a,this.edge=c,this.hasPorch=d,this.at=new b.cE,this.speed=new b.cE,this.heading=0,this.yaw=0,this.pitch=-.16,this.back=6.4,this.flying=!1,this.aloft=!1,this.atEdge=!1,this.input={x:0,y:0,fast:!1,lift:0},this.way=null,this.target=null,this.gaze=null,this.arrived=!1,this.steady=!1,this.shop=null,this.now=6.4,this.idle=0,this.aim=new b.cE,this.spot=new b.cE}put(a,b,c){this.target=this.gaze=null,this.at.set(a,0,b),this.push(this.at),this.heading=this.yaw=c,this.pitch=-.1,this.speed.set(0,0,0),this.at.y=this.flying?this.at.y:0,this.aim.copy(this.at),this.now=this.back,this.way=null}swapEyes(){this.back=6.4*(this.back<.6)}lookAt(a,b){this.gaze={x:a,z:b}}look(a,b){this.gaze=null,this.yaw+=a,this.pitch=Math.max(-1.4,Math.min(1.15,this.pitch+b)),this.idle=-2.5}follow(a){this.way=a&&{line:a.line,next:2},this.arrived=!1,this.target=null}flyTo(a,b){this.way=null,this.arrived=!1,this.target={x:a,z:b,far:Math.hypot(a-this.at.x,b-this.at.z)},this.flying||this.fly(!0)}get left(){if(this.target)return Math.hypot(this.target.x-this.at.x,this.target.z-this.at.z);if(!this.way)return null;let{line:a,next:b}=this.way,c=Math.hypot(a[b]-this.at.x,a[b+1]-this.at.z);for(let d=b+2;d<a.length;d+=2)c+=Math.hypot(a[d]-a[d-2],a[d+1]-a[d-1]);return c}get following(){return null!==this.way||null!==this.target}fly(a){this.flying=a,a?this.speed.y=9:this.target=null}push(a){if(this.shop&&!this.following&&a.y<3.6){let{x:b,z:c,turn:d,wide:e,deep:f}=this.shop,[g,h]=[Math.sin(d),Math.cos(d)],[i,j]=[a.x-b,a.z-c],[k,l]=[i*h+j*g,i*g-j*h],m=[e/2+.62-k,e/2+.62+k,.2+.62-l,f+.62+l],n=Math.min(...m);if(n>0){let b=m.indexOf(n),[c,d]=[0===b?n:1===b?-n:0,2===b?n:3===b?-n:0];a.x+=c*h+d*g,a.z+=c*g-d*h}}for(let b=0;b<2;b++)for(let b of this.town.buildingsNear(a.x,a.z,.62)){if(a.y>b.top-.4)continue;let{ring:c}=b,d=(0,r.x)(c,a.x,a.z);if(d>=.62)continue;let[e,f,g,h,i]=[1/0,0,0,0,0];for(let b=0;b<c.length;b+=2){let d=(b+2)%c.length,[j,k]=[c[b],c[b+1]],[l,m]=[c[d]-j,c[d+1]-k],n=Math.hypot(l,m)||1,o=Math.max(0,Math.min(1,((a.x-j)*l+(a.z-k)*m)/(n*n))),[p,q]=[j+l*o,k+m*o],r=Math.hypot(a.x-p,a.z-q);r<e&&([e,f,g,h,i]=[r,p,q,m/n,-l/n])}d>0&&e>.001&&([h,i]=[(a.x-f)/e,(a.z-g)/e]),a.x=f+.625*h,a.z=g+.625*i}}floor(a){let b=0;for(let c of this.town.buildingsNear(a.x,a.z,0))a.y>c.top-.4&&c.top>b&&0===(0,r.x)(c.ring,a.x,a.z)&&(b=c.top);return b}steer(){let{input:a}=this,b=Math.hypot(a.x,a.y);if(b>.12||this.target&&a.lift){if(this.way=this.target=null,b<=.12)return{x:0,z:0,pace:0};let[c,d]=[Math.sin(this.yaw),Math.cos(this.yaw)],e=Math.min(1,b)/b;return{x:(d*a.x+c*a.y)*e,z:(c*a.x-d*a.y)*e,pace:1}}let{way:c,target:d}=this;if(d){let[a,b]=[d.x-this.at.x,d.z-this.at.z],c=Math.hypot(a,b)||.001;if(this.at.y<.05&&c<6&&this.speed.y<=.1)return this.target=null,this.flying=!1,this.arrived=!0,{x:0,z:0,pace:0};let e=Math.min(1,c/55)*Math.min(1,.12+this.at.y/16)*(58/24)*.9;return{x:a/c,z:b/c,pace:c<1?0:Math.max(.12,e)}}if(!c)return{x:0,z:0,pace:0};for(;c.next<c.line.length-2&&3.2>Math.hypot(c.line[c.next]-this.at.x,c.line[c.next+1]-this.at.z);)c.next+=2;let[e,f]=[c.line[c.next]-this.at.x,c.line[c.next+1]-this.at.z],g=Math.hypot(e,f);return g<1.8&&c.next>=c.line.length-2?(this.way=null,this.arrived=!0,{x:0,z:0,pace:0}):{x:e/g,z:f/g,pace:(this.left??0)>60?1.9:1.15}}update(a){let{at:b,speed:c,input:d}=this,f=Math.max(1,Math.ceil(a/.02)),g=this.steer(),h=this.flying?d.fast?58:24:d.fast?14:6.4,i=this.flying?2.4:7;c.x=(0,e.Y)(c.x,g.x*h*g.pace,i,a),c.z=(0,e.Y)(c.z,g.z*h*g.pace,i,a);for(let g=0;g<f;g++){let g=a/f,[h,i]=[b.x,b.z];b.x+=c.x*g,b.z+=c.z*g;let j=this.floor(b);if(this.flying){let{target:a}=this,f=a&&Math.min(85,18+.12*a.far),h=a?Math.hypot(a.x-b.x,a.z-b.z):0,i=a&&(h<60?Math.max(0,Math.min(f,(h-4)*.75)):f),k=null===i?d.lift*(d.fast?26:13):Math.max(-20,Math.min(22,(i-b.y)*1.4-2*(0===i))),l=b.y<3&&d.lift>=0&&c.y>.5?c.y:k;c.y=(0,e.Y)(c.y,l,3,g),!a&&b.y<14&&!d.lift&&c.y>.4&&(c.y=Math.max(c.y,Math.min(9,(14.6-b.y)*1.6))),b.y=Math.min(420,b.y+c.y*g),b.y<=j+.02&&(b.y=j,d.lift<0&&!a&&(this.flying=!1))}else b.y>j+.02?(c.y-=17*g,b.y=Math.max(j,b.y+c.y*g)):(b.y=j,c.y=0);this.push(b),Number.isFinite(b.x+b.z)||([b.x,b.z]=[h,i])}let j=Math.hypot(b.x,b.z);this.atEdge=j>this.edge-6,j>this.edge&&(b.x*=this.edge/j,b.z*=this.edge/j),this.aloft=b.y>.3;let k=Math.hypot(c.x,c.z),{gaze:l}=this;if(l){k>2.5&&(this.gaze=null);let c=Math.atan2(l.x-b.x,b.z-l.z),d=aT(this.yaw,c);this.yaw+=d*(1-Math.exp(-3.2*a)),this.heading+=aT(this.heading,c)*(1-Math.exp(-6*a)),this.pitch=(0,e.Y)(this.pitch,.02,2,a),.01>Math.abs(d)&&(this.gaze=null)}if(k>.5&&!l){let b=Math.atan2(c.x,-c.z);this.heading+=aT(this.heading,b)*(1-Math.exp(-9*a)),this.idle+=a;let d=aT(this.yaw,b);!this.steady&&this.idle>(this.following?.35:.9)&&2.6>Math.abs(d)&&(this.yaw+=d*(1-Math.exp(-(this.following?2.2:1.1)*a)))}}frame(a,b){let{aim:c,spot:d,at:f}=this,g=this.back<.6,h=g?40:this.flying?9:14;c.x=(0,e.Y)(c.x,f.x,h,b),c.y=(0,e.Y)(c.y,f.y+(g?1.42:2.05),h,b),c.z=(0,e.Y)(c.z,f.z,h,b);let[i,j,k]=[Math.sin(this.yaw),Math.cos(this.yaw),Math.cos(this.pitch)],[l,m,n]=[i*k,Math.sin(this.pitch),-j*k],o=Math.hypot(this.speed.x,this.speed.z),p=g?0:this.back*(this.flying?1.55:1)+.035*Math.min(o,60),q=p;for(let a=.5;a<=p;a+=.5){d.set(c.x-l*a,c.y-m*a,c.z-n*a);let b=d.y<.3;if(!b)for(let a of this.town.buildingsNear(d.x,d.z,1.7)){if(d.y>a.top+.2)continue;let c=d.y<3.6&&this.hasPorch(a)?1.7:.35;(0,r.x)(a.ring,d.x,d.z)<Math.min(c,Math.max(.35,(0,r.x)(a.ring,f.x,f.z)-.2))&&(b=!0)}if(b){q=Math.max(.9,a-.5);break}}this.now=g?(0,e.Y)(this.now,0,8,b):(0,e.Y)(this.now,q,q<this.now?18:3,b),q<this.now-1.2&&(this.now=q+1.2),a.position.set(c.x-l*this.now,Math.max(.35,c.y-m*this.now),c.z-n*this.now),a.up.set(0,1,0),a.lookAt(a.position.x+l,a.position.y+m,a.position.z+n);let s=58+14*Math.min(1,Math.max(0,o-8)/50);return Math.abs(a.fov-s)>.05&&(a.fov=(0,e.Y)(a.fov,s,4,b),a.updateProjectionMatrix()),this.now}}let aV=()=>new Promise(a=>setTimeout(a,0));a.s(["createWorld",0,async function(a,f,g,h,j){let l={...await (0,K.h)(g.level),...g.tune};if(j.aborted)return;let m=new c.T({antialias:!l.effects,powerPreference:"high-performance",stencil:!1});m.shadowMap.enabled=!0,m.shadowMap.type=b.i8,m.info.autoReset=!1;let n=m.domElement;n.className="block size-full",n.setAttribute("aria-hidden","true");let o=new b.P6,q=new b.zm(58,1,.2,9e3),s={noiseMap:{value:function(){let a=(a,b)=>{let c=new Float32Array(a*a),d=b;for(let a=0;a<c.length;a++)d=(1664525*d+0x3c6ef35f)%0x100000000,c[a]=d/0x100000000;return(b,d)=>{let[e,f]=[b/256*a,d/256*a],[g,h]=[Math.floor(e),Math.floor(f)],[i,j]=[e-g,f-h],[k,l]=[i*i*(3-2*i),j*j*(3-2*j)],m=(b,d)=>c[d%a*a+b%a],n=m(g,h)+(m(g+1,h)-m(g,h))*k;return n+(m(g,h+1)+(m(g+1,h+1)-m(g,h+1))*k-n)*l}},c=[4,8,16,32].map((b,c)=>({at:a(b,11+c),weight:.5**c})),d=[32,64,128].map((b,c)=>({at:a(b,71+c),weight:.6**c})),e=(a,b,c)=>a.reduce((a,d)=>a+d.at(b,c)*d.weight,0)/a.reduce((a,b)=>a+b.weight,0),f=new Float32Array(65536),g=new Uint8Array(262144);for(let a=0;a<256;a++)for(let b=0;b<256;b++){let h=256*a+b,[i,j]=[e(c,b,a),e(d,b,a)];f[h]=.4*i+.6*j,g[4*h]=Math.max(0,Math.min(255,(i-.5)*2.1*128+128)),g[4*h+1]=Math.max(0,Math.min(255,(j-.5)*2.1*128+128))}for(let a=0;a<256;a++)for(let b=0;b<256;b++){let c=(c,d)=>f[(a+d+256)%256*256+(b+c+256)%256],d=(256*a+b)*4;g[d+2]=Math.max(0,Math.min(255,128+(c(-1,0)-c(1,0))*700)),g[d+3]=Math.max(0,Math.min(255,128+(c(0,-1)-c(0,1))*700))}let h=new b.U7(g,256,256,b.W1);return h.wrapS=h.wrapT=b.FP,h.magFilter=b.VV,h.minFilter=b.Q4,h.generateMipmaps=!0,h.anisotropy=4,h.needsUpdate=!0,h}()},time:{value:0},night:{value:0},sunWay:{value:new b.cE(0,1,0)},sunGlow:{value:new b.Es},hazeTint:{value:new b.Es},hazeDense:{value:6e-4}},t=({roughness:a=1,metalness:c=0,envMapIntensity:d=1,...e})=>a>=.7?new b.ht({envMapIntensity:d,...e}):new b.aV({roughness:a,metalness:c,envMapIntensity:d,...e}),u=0,v=new V(m,o,q,l.dpr,l.effects,l.smooth,()=>{u++>2||(g.level||(0,K.f)(l),l.near=Math.max(80,.75*l.near),l.far=Math.max(280,.75*l.far),P.again())}),w=new af(o,s,m,"low"!==l.name);w.set(g.hour,!0);let x=new C(o,w.sun,l.shadow,l.reach),z=new i(m,f.ground,l.wide,l.close,m.capabilities.getMaxAnisotropy()>=8?8:4),A=new y(f,z,s,t),D=new H(f,s,z,t),E=ac(f,g.spots);D.setShops(E.flatMap(a=>a.building?[a.building]:[])),o.add(A.group,D.group);let F=()=>{},G=()=>{z.dispose(),A.dispose(),D.dispose(),F(),x.dispose(),w.dispose(),v.dispose(),(0,e.z)(o),s.noiseMap.value.dispose(),m.dispose(),m.forceContextLoss(),n.remove()},L=z.open(),M=0,N=performance.now();for(let a of D.build())if(M=a,!(performance.now()-N<24)){if(h.onProgress(.1+.4*M),await aV(),j.aborted)return G();N=performance.now()}let O=new ab(f),P=new aM(m,f,z,D,s,t,l),Q=new Y(s,t,"low"===l.name?110:190),R=new _(s,t),S=new aR(O,P.vehicles,P.enamel,Math.round(24*l.crowd),Math.min(260,.6*l.far));o.add(P.group,Q.group,R.group,B(S.group)),P.onBuilt=Q.onHung=(a,b)=>{x.covers(a,b,30)&&x.changed()},F=()=>{P.dispose(),Q.dispose(),R.dispose()};let T=null,U=a=>{T=a,R.guide(a)},X=a=>{E=ac(f,a),Q.set(E),R.set(E)};X(g.spots);let Z=(a,b,c,d)=>{let e=Math.max(1,Math.min(b.long-1,(c-b.x)*b.rx+(d-b.z)*b.rz));return{x:b.x+b.rx*e+.5*b.nx,z:b.z+b.rz*e+.5*b.nz,wall:b,along:e,top:a.top,turn:null}},$=(a,b,c)=>{let d=null,e=1/0;for(let f=0;f<a.ring.length;f+=2){let g=(0,r.W)(a,f);if(g.long<2)continue;let h=Math.max(0,Math.min(g.long,(b-g.x)*g.rx+(c-g.z)*g.rz)),i=Math.hypot(g.x+g.rx*h-b,g.z+g.rz*h-c);i<e&&([d,e]=[g,i])}return d},aa=(a,c,d)=>{if(null===d){let e=f.nearestRoad(a,c,60,a=>a.kind<r.K);d=e&&e.away>.5?Math.round(b.rA.radToDeg(Math.atan2(e.x-a,c-e.z))):0}return{x:a,z:c,wall:null,along:0,top:3.9,turn:d}};function ad(a,b,c){if(null!==c)return aa(a,b,c);let d=f.buildingAt(a,b)??f.nearestBuilding(a,b,14),e=d&&(f.buildingAt(a,b)===d?f.frontOf(d):$(d,a,b));return d&&e?Z(d,e,a,b):aa(a,b,null)}function ae(a,c,d){let e=Math.round(b.rA.radToDeg(Math.atan2(-c.x,c.z))),g=null!==f.buildingAt(a.x,a.z);for(let b=0;b<d;b+=.35){let[d,h,i]=[a.x+c.x*b,a.y+c.y*b,a.z+c.z*b],j=f.buildingAt(d,i);if(j&&h<j.top+.6){if(g)continue;let a=$(j,d,i);if(a)return Z(j,a,d,i)}else g=!1;if(h<=0)return aa(d,i,e)}return null}let ag=new aU(f,f.reach-420,a=>D.isShop(a)),ah=null,ai=(a,c)=>{ah=a&&{x:a.x,z:a.z},a?R.open(a,c):R.close(),x.changed();let d=W.H[c.size];ag.shop=a&&!a.wall?{x:a.x,z:a.z,turn:b.rA.degToRad(a.turn??0),wide:d.wide,deep:d.deep}:null};g.shop&&ai(ad(g.shop.x,g.shop.z,g.shop.look.turn),g.shop.look);let aj=p(t({vertexColors:!0,roughness:.44,metalness:.05}),s,{uniforms:{rim:s.hazeTint},pars:"uniform vec3 rim;",glow:"totalEmissiveRadiance += rim * pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.0) * 0.2;"}),ak=(0,d.f)(aj),al=function(a,c,d){let f=new b.C9,g=p(d({color:"#b9bec0",roughness:.4,metalness:.95}),a),h=(a,c)=>{let d=new b.kE(a,c);return d.castShadow=!0,f.add(d),d},i=[],j=[];for(let a of J){let c=Math.sign(a);i.push((0,e.h)(new b.aQ(.125,.36,10,28).translate(a,.62,-.47),e.I),(0,e.h)(new b.o1(.1285,.1285,.035,28).translate(a,.75,-.47),e.T),(0,e.h)(new b.o1(.1285,.1285,.035,28).translate(a,.49,-.47),e.T),(0,e.h)((function(){let a=new b.Ow([[0,.16],[.17,.03],[.17,-.05],[0,-.03]].map(([a,c])=>new b.wq(a,c)));return new b.Jy(a,{depth:.012,bevelEnabled:!0,bevelSize:.005,bevelThickness:.005,bevelSegments:2}).translate(0,0,-.006)})().rotateY(c>0?0:Math.PI).translate(a+.11*c,.4,-.47),e.p),(0,e.h)(new I.f(.03,.05,.1,2,.01).translate(a+.285*c,.395,-.49),e.I)),j.push(new b.o1(.03,.04,.05,16).translate(a,.945,-.47),new b.fa(.035,.008,8,20).rotateX(Math.PI/2).translate(a,.985,-.47),new b.o1(.075,.05,.07,20).translate(a,.335,-.47),new b.rj([[.05,.31],[.062,.29],[.085,.25],[.105,.2],[.098,.2],[.078,.25],[.05,.29]].map(([a,c])=>new b.wq(a,c)),24).translate(a,0,-.47),new b.fa(.102,.007,8,28).rotateX(Math.PI/2).translate(a,.2,-.47));for(let c=0;c<6;c++){let d=c/6*Math.PI*2;j.push(new b.o1(.008,.008,.012,8).translate(a+.062*Math.cos(d),.373,-.47+.062*Math.sin(d)))}let d=new b.$7([new b.cE(a,.94,-.5),new b.cE(.75*a,.93,-.6),new b.cE(.35*a,.8,-.6),new b.cE(.25*a,.68,-.47-.08)]);j.push(new b.Dn(d,20,.013,8))}i.push((0,e.h)(new I.f(.2,.42,.18,4,.04).translate(0,.6,-.47+.02),e.T),(0,e.h)(new I.f(.44,.1,.12,3,.03).translate(0,.55,-.47+.08),e.T),(0,e.h)(new b.o1(.05,.05,.02,24).rotateX(Math.PI/2).translate(0,.72,-.47-.075),e.p),(0,e.h)(new b.kG(.008,.038,.004).translate(0,.014,0).rotateZ(-.7).translate(0,.72,-.47-.088),"#c42b2b"));for(let a=0;a<5;a++)j.push(new b.kG(.14,.011,.01).translate(0,.46+.032*a,-.47-.074));for(let a of(j.push(new b.fa(.052,.006,8,28).translate(0,.72,-.47-.082)),[-.24,.24]))i.push((0,e.h)(new b.fa(.31,.02,8,28,.92*Math.PI).rotateY(Math.PI/2).rotateX(-.2).scale(1,.72,1.02).translate(a,.72,0),e.T));h((0,e.D)(i),c),h((0,e.D)(j.map(a=>(0,e.h)(a,"#ffffff"))),g);let k=new b.p$({color:"#58ffb0"}),l=h(new b.Gu(.013,10,8),k);l.position.set(.06,.785,-.47-.072),l.castShadow=!1;let m={value:0},n={value:new b.cE},o=new b.Zg({transparent:!0,depthWrite:!1,blending:b.tq,side:b.Vs,uniforms:{time:a.time,noiseMap:a.noiseMap,heat:m,drift:n},vertexShader:`
uniform float heat; uniform vec3 drift; uniform float time; attribute float phase; varying vec2 vAt; varying vec3 vN; varying vec3 vV;
void main() {
  vAt = vec2(uv.x, 1.0 - uv.y);
  vec3 p = position;
  float down = vAt.y;
  float flick = 0.86 + 0.14 * sin(time * 47.0 + phase * 9.0) * sin(time * 31.0);
  p.y = 0.20 - (0.20 - p.y) * (0.25 + heat) * flick;
  p.xz -= drift.xz * down * down * 0.018;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`,fragmentShader:`
uniform float heat; uniform float time; uniform sampler2D noiseMap; varying vec2 vAt; varying vec3 vN; varying vec3 vV;
void main() {
  float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float n = texture2D(noiseMap, vec2(vAt.x * 0.5, vAt.y * 0.3 - time * 1.1)).g;
  float body = core * (1.0 - vAt.y) * (0.55 + n);
  vec3 c = mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.72, 0.28), smoothstep(0.15, 0.7, body));
  c = mix(c, vec3(0.75, 0.88, 1.0), smoothstep(0.75, 1.25, body + (0.28 - vAt.y)));
  gl_FragColor = vec4(c * body * 2.6 * min(1.0, heat * 3.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}),q=J.map((a,c)=>{let d=new b.o1(.088,.012,1.15,20,10,!0).translate(a,.2-.575,-.47);return d.setAttribute("phase",new b.f5(new Float32Array(d.attributes.position.count).fill(c),1)),d}),r=h((0,e.D)(q),o);r.castShadow=!1,r.frustumCulled=!1;let s=(0,e.w)(9),t=new b.ld;t.setAttribute("position",new b.f5(Float32Array.from({length:276},(a,b)=>b%3==0?J[Math.floor(b/3)%2]:b%3==1?.2:-.47),3)),t.setAttribute("way",new b.f5(Float32Array.from({length:368},(a,b)=>b%4==3?s():(s()-.5)*2),4));let u=new b.sy(t,new b.Zg({transparent:!0,depthWrite:!1,blending:b.tq,uniforms:{time:a.time,heat:m,drift:n,size:{value:1}},vertexShader:`
uniform float time; uniform float heat; uniform vec3 drift; attribute vec4 way; varying float vLife;
void main() {
  float life = fract(time * (1.1 + way.w * 0.8) + way.w * 7.0);
  vLife = life;
  vec3 p = position + vec3(way.x * 0.35 * life, -1.9 * life * (0.6 + heat) + way.y * 0.12, way.z * 0.35 * life) - drift * life * 0.05;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.0 - life) * (20.0 + way.w * 26.0) / -mv.z;
}`,fragmentShader:`
uniform float heat; varying float vLife;
void main() {
  float r = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(mix(vec3(1.0, 0.74, 0.32), vec3(0.9, 0.2, 0.05), vLife) * (1.0 - smoothstep(0.1, 0.5, r)) * (1.0 - vLife) * 1.8 * min(1.0, heat * 2.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}));u.frustumCulled=!1,f.add(u);let v=0;return{group:f,update(a,b,c){m.value=v=(0,e.Y)(v,b,b>v?9:4,a),n.value.copy(c),r.visible=u.visible=v>.02,k.color.set(v>.05?"#ffb347":"#58ffb0")}}}(s,aj,t);ak.body.add(al.group),o.add(B(ak.group));let am=(a,c,d)=>{let e=ad(a,c,d),g=e.wall?{x:e.wall.nx,z:e.wall.nz}:{x:Math.sin(b.rA.degToRad(e.turn)),z:-Math.cos(b.rA.degToRad(e.turn))},h=f.nearestRoad(e.x,e.z,160,a=>a.kind<r.K)??f.nearestRoad(e.x,e.z,160);if(!h)return ag.put(a,c,0);let i={x:h.x,z:h.z,rank:-1/0};for(let a of[6,-6,10,-10,0,15,-15]){let[b,c]=[h.x+h.dx*a,h.z+h.dz*a];if(f.buildingAt(b,c))continue;let d=Math.hypot(e.x-b,e.z-c)||1,[j,k]=[(e.x-b)/d,(e.z-c)/d],l=-(j*g.x+k*g.z),m=0;for(;m<8&&!f.nearestBuilding(b-j*(m+1),c-k*(m+1),1.4);)m++;let n=6*!!f.isOpen(b,c,e.x,e.z)+5*Math.min(l,.85)+.7*m-.25*Math.abs(d-11);n>i.rank&&(i={x:b,z:c,rank:n})}ag.put(i.x,i.z,Math.atan2(e.x-i.x,i.z-e.z))};am(g.x,g.z,g.shop?.look.turn??null);let an=()=>{v.size(Math.max(1,a.clientWidth),Math.max(1,a.clientHeight)),R.resize(Math.max(1,a.clientHeight)),ao&&aB()},ao=!1;an();let ap=new b.cE,aq=new b.cE,ar=0,as=0,at=0,au=!1,av=+!g.descend,[aw,ax]=[new b.cE,new b.as],ay=new b.t;function az(a){ar+=a,s.time.value=ar,aC.update(a),ag.update(a);let{at:c,speed:d}=ag;au&&!ag.following&&(au=!1,ag.arrived&&(U(null),h.onArrive()));let e=ag.frame(q,a);if(av<1){ao&&(av=Math.min(1,av+a/3.4));let d=av*av*av*(av*(6*av-15)+10),[e,f]=[Math.sin(ag.yaw),Math.cos(ag.yaw)],g=150*(1-d);aw.copy(q.position).add(ay.position.set(-e*g,260*(1-d)**1.6,f*g)),ax.copy(q.quaternion),ay.position.copy(aw),ay.up.set(0,1,0);let h=new b.nd().lookAt(aw,c,ay.up);ay.quaternion.setFromRotationMatrix(h),q.position.copy(aw),q.quaternion.copy(ay.quaternion).slerp(ax,Math.max(0,1.6*d-.6))}w.update(a),ao&&(P.update(c.x,c.z,2.5),Q.update(c.x,c.z)),S.update(a,c),z.follow(c.x,c.z);let f=Math.hypot(d.x,d.z),g=Math.PI-ag.heading;ak.group.visible=e>.75,ak.group.position.copy(c),ak.group.rotation.y=g;let i=ag.heading-at;at+=(i=Math.atan2(Math.sin(i),Math.cos(i)))*Math.min(1,6*a),i=Math.max(-.7,Math.min(.7,i));let j=Math.atan2(Math.sin(ag.yaw-ag.heading),Math.cos(ag.yaw-ag.heading));ak.update(ar,a,{x:Math.max(-1,Math.min(1,-(.8*j))),y:Math.max(-1,Math.min(1,.8*ag.pitch))});let k=ag.flying?Math.min(.95,.02*f):Math.min(.24,.017*f);ak.body.rotation.x+=k,ak.body.rotation.z+=.35*i,ag.flying||(ak.ball.rotation.x+=f*a/.2),ap.set(d.x,d.y,d.z).applyAxisAngle(b.t.DEFAULT_UP,-g),al.update(a,ag.flying?.55+Math.min(.45,.012*f+.04*Math.max(0,d.y)):0,ap);let l=Math.min(34,14+.2*c.y);aq.set(c.x+Math.sin(ag.yaw)*l,0,c.z-Math.cos(ag.yaw)*l),x.update(a,aq,s.sunWay.value);let m=.2+Math.min(1,Math.max(0,q.position.y-12)/30)*(e>.75?Math.min(4,.45*e):4);Math.abs(m-q.near)>.02&&(q.near=m,q.updateProjectionMatrix())}function aA(){let{at:a,speed:b}=ag,c=f.nearestRoad(a.x,a.z,24,a=>null!==a.name);h.onNow({x:a.x,y:a.y,z:a.z,heading:ag.heading,yaw:ag.yaw,pace:Math.hypot(b.x,b.z),flying:ag.flying,aloft:ag.aloft,following:ag.following,edge:ag.atEdge,road:c?.road.name??null,eyes:ag.back<.6,left:ag.left})}let aB=()=>{m.info.reset(),v.draw(w.exposure,s.night.value,s.sunWay.value,w.sun.color)};if(await Promise.race([L,new Promise(a=>setTimeout(a,6e3))]),j.aborted)return G();h.onProgress(.6);let aC=new k(n,ag),aD=new b.zx,aE=!1;aC.onTap=(c,d)=>{let[e,f]=[a.clientWidth,a.clientHeight];if(aD.setFromCamera(new b.wq(c/e*2-1,1-d/f*2),q),aE){let a=ae(aD.ray.origin,aD.ray.direction,160);return a&&h.onStand(a),!0}let g=Q.hit(aD),i=30;for(let a of E){if("other"===a.role)continue;let b=aq.set(a.dx,(a.building?.top??2.5)+3.4,a.dz),h=b.distanceTo(q.position);if(b.project(q),b.z>1||h<6)continue;let j=Math.hypot((b.x+1)/2*e-c,(1-b.y)/2*f-d);j<i&&([g,i]=[{key:a.key,away:h},j])}let j=R.hit(aD);return null!==j&&j<(g?.away??1/0)?(h.onOwn(),!0):(h.onPick(g?.key??null),null!==g)},az(.001);for(let a=0;a<60&&!P.update(ag.at.x,ag.at.z,30);a++)if(a%4==3&&h.onProgress(.6+.004*a),await aV(),j.aborted)return G();for(let a=0;a<40;a++)Q.update(ag.at.x,ag.at.z);let aF=P.samples();if(aF.position.copy(ag.at),o.add(aF),await m.compileAsync(o,q),j.aborted||(h.onProgress(.9),aB(),aF.removeFromParent(),await aV(),j.aborted))return G();a.append(n);let aG=0,aH=0,aI=!1,aJ=a=>{let b=a-aH;aH=a,v.governor.told(b,a);let c=Math.min(.1,b/1e3);az(c),aB(),(as+=c)>.15&&(as=0,aA()),aG=requestAnimationFrame(aJ)},aK=()=>{let a=document.hidden||aI;a||aG?a&&(cancelAnimationFrame(aG),aG=0):(aH=performance.now(),aG=requestAnimationFrame(aJ))},aL=new ResizeObserver(an);aL.observe(a),document.addEventListener("visibilitychange",aK);let aN=a=>{a.preventDefault(),j.aborted||h.onFail()};return n.addEventListener("webglcontextlost",aN),j.addEventListener("abort",()=>{cancelAnimationFrame(aG),aL.disconnect(),aC.dispose(),document.removeEventListener("visibilitychange",aK),n.removeEventListener("webglcontextlost",aN),G()},{once:!0}),ao=!0,h.onProgress(1),aA(),aK(),{canvas:n,walker:ag,level:l,controls:aC,setHour:a=>w.set(a),setPlaces:X,setShop:ai,standAt:ad,standOn:(a,b)=>f.buildingAt(a,b)?ad(a,b,null):aa(a,b,null),ahead(){let{at:a,yaw:c}=ag,d=new b.cE(Math.sin(c),0,-Math.cos(c)),e=ae(new b.cE(a.x,1,a.z),d,8);if(e)return e;let[g,h]=[a.x+7.5*d.x,a.z+7.5*d.z];return ad(g,h,f.buildingAt(g,h)?null:Math.round(b.rA.radToDeg(c+Math.PI))%360)},setPlacing(a){aE=a},rest(a){aI=a,aK()},visit(a,b,c=null){U(null),au=!1,ag.follow(null),ag.flying&&ag.fly(!1),am(a,b,c)},guide(a,b){if(!a)return U(null),ag.follow(null),au=!1,0;if("fly"===b){let b=f.nearestRoad(a.x,a.z,40,a=>a.kind<r.K)??a,[c,d]=[b.x-a.x,b.z-a.z],e=Math.hypot(c,d)||1,g=Math.min(e,4);return U(null),ag.flyTo(a.x+c/e*g,a.z+d/e*g),au=!0,Math.hypot(a.x-ag.at.x,a.z-ag.at.z)}let c=O.find(ag.at.x,ag.at.z,a.x,a.z);return U(c.line),"walk"===b&&(ag.follow(c),au=!0),c.metres},get places(){return E},get way(){return T},get shop(){return ah},stats:()=>({calls:m.info.render.calls,triangles:m.info.render.triangles,shrunk:v.governor.scale,level:l.name})}}],22924)}]);