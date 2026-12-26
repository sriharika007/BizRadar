(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,76366,a=>{"use strict";let b=`#version 300 es
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); }`,c=`#version 300 es
precision highp float;
uniform sampler2D map; uniform float seed; out vec4 colour;
void main() {
  vec2 at = gl_FragCoord.xy / 240.0 + seed;
  vec4 c = vec4(at, seed, 1.0);
  for (int i = 0; i < 24; i++) {
    vec4 t = texture(map, at + c.xy * 0.02);
    vec3 n = normalize(t.xyz + c.yzx * 0.1);
    c = vec4(n * (0.4 + pow(abs(n.x) + 0.01, 1.7)) + sin(c.xyz) * 0.3, max(dot(n, t.xyz), 0.0));
    at += 0.171;
  }
  colour = c;
}`,d=null;try{d=function(a){let d=a.getContext("webgl2",{powerPreference:"high-performance",antialias:!1,depth:!1,alpha:!1});if(!d)return null;let e=d.createProgram();for(let[a,f]of[[d.VERTEX_SHADER,b],[d.FRAGMENT_SHADER,c]]){let b=d.createShader(a);d.shaderSource(b,f),d.compileShader(b),d.attachShader(e,b)}if(d.linkProgram(e),!d.getProgramParameter(e,d.LINK_STATUS))return null;d.useProgram(e);let f=new Uint8Array(262144);for(let a=0,b=7;a<f.length;a++)f[a]=(b=16807*b%0x7fffffff)>>8;d.bindTexture(d.TEXTURE_2D,d.createTexture()),d.texImage2D(d.TEXTURE_2D,0,d.RGBA,256,256,0,d.RGBA,d.UNSIGNED_BYTE,f),d.generateMipmap(d.TEXTURE_2D);let g=d.getUniformLocation(e,"seed"),h=new Uint8Array(4),i=a=>{let b=performance.now();for(let b=0;b<a;b++)d.uniform1f(g,.13*b),d.drawArrays(d.TRIANGLES,0,3);return d.readPixels(0,0,1,1,d.RGBA,d.UNSIGNED_BYTE,h),performance.now()-b};i(1);let j=performance.now(),k=1,l=0;for(;;){let a=i(k),b=performance.now()-j;if((b>90||a>90)&&(l=Math.max(l,k/Math.max(a,.05))),b>170)break;a<8&&(k*=2)}return d.getExtension("WEBGL_lose_context")?.loseContext(),l}(new OffscreenCanvas(1024,1024))}catch{}postMessage(d),a.s([],76366)}]);