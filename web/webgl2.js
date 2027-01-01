// Device-owned resources. Rebuild on restoration, never reuse objects from a lost context.
const meshVS = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in uint rgba;
layout(std140) uniform Camera { mat4 vp; };
out vec4 color;
out vec3 edge;
void main(){
  gl_Position=vp*vec4(position,1);
  color=vec4(uvec4(rgba>>24,rgba>>16,rgba>>8,rgba)&255u)/255.;
  edge=vec3(0); edge[gl_VertexID%3]=1.;
}`;
const meshFS = `#version 300 es
precision highp float;
in vec4 color;
in vec3 edge;
uniform bool fog, wire;
out vec4 pixel;
void main(){
  pixel=color;
  if(fog) pixel.rgb=mix(pixel.rgb,vec3(10,18,15)/255.,clamp((1./gl_FragCoord.w-14.)/30.,0.,.86));
  vec3 aa=smoothstep(vec3(0),fwidth(edge),edge);
  if(wire) pixel.rgb*=.55+.45*min(aa.x,min(aa.y,aa.z));
}`;
const spriteVS = `#version 300 es
layout(location=0) in vec4 rect;
layout(location=1) in vec4 region;
uniform vec2 size;
out vec2 uv;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  uv=region.xy+q*region.zw;
  gl_Position=vec4((rect.xy+q*rect.zw)/size*vec2(2,-2)+vec2(-1,1),0,1);
}`;
const spriteFS = `#version 300 es
precision highp float;
uniform sampler2D atlas;
in vec2 uv;
out vec4 pixel;
void main(){pixel=texture(atlas,uv);}`;

export class RenderDevice {
  constructor(canvas = document.createElement("canvas")) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", {antialias:false});
    if (!this.gl) throw Error("WebGL2 unavailable");
    this.loss = e => { e.preventDefault(); this.ready = false; };
    this.restore = () => this.init();
    this.init();
    canvas.addEventListener("webglcontextlost", this.loss);
    canvas.addEventListener("webglcontextrestored", this.restore);
  }

  init() {
    const g = this.gl;
    this.resources = new Map();
    this.key = null;
    const program = (vs, fs) => {
      const p = this.create("Program");
      for (const [type, source] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]) {
        const shader = g.createShader(type);
        g.shaderSource(shader,source);
        g.compileShader(shader);
        g.attachShader(p,shader);
        g.deleteShader(shader);
        if (!g.getShaderParameter(shader,g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(shader));
      }
      g.linkProgram(p);
      if (!g.getProgramParameter(p,g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p));
      return p;
    };
    try {
      this.mesh = program(meshVS,meshFS);
      this.sprite = program(spriteVS,spriteFS);
      this.layers = new WeakMap();
      this.spriteArray = program(spriteVS, spriteFS
        .replace("sampler2D atlas;", "highp sampler2DArray atlas; uniform float layer;")
        .replace("texture(atlas,uv)", "texture(atlas,vec3(uv,layer))"));
      this.camera = this.create("Buffer");
      g.uniformBlockBinding(this.mesh,g.getUniformBlockIndex(this.mesh,"Camera"),0);
      g.bindBuffer(g.UNIFORM_BUFFER,this.camera);
      g.bufferData(g.UNIFORM_BUFFER,64,g.DYNAMIC_DRAW);
      g.bindBufferBase(g.UNIFORM_BUFFER,0,this.camera);
      this.vertices = this.create("Buffer");
      this.instances = this.create("Buffer");
      this.indices = this.create("Buffer");
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.indices);
      g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,2,1,3]),g.STATIC_DRAW);
      this.ready = true;
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  create(type) {
    const object = this.gl["create"+type]();
    if (!object) throw Error("WebGL allocation failed");
    this.resources.set(object,type);
    return object;
  }

  release(object) {
    const type = this.resources.get(object);
    if (type) this.gl["delete"+type](object);
    this.resources.delete(object);
  }

  dispose() {
    this.ready = false;
    this.canvas.removeEventListener("webglcontextlost",this.loss);
    this.canvas.removeEventListener("webglcontextrestored",this.restore);
    for (const object of this.resources.keys()) this.release(object);
  }

  texture(width,height,bytes=null) {
    const g = this.gl;
    const tex = this.create("Texture");
    g.bindTexture(g.TEXTURE_2D,tex);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,width,height,0,g.RGBA,g.UNSIGNED_BYTE,bytes);
    for (const p of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D,p,g.NEAREST);
    return tex;
  }

  textureArray(width,height,layers,bytes) {
    const g=this.gl;
    if (![width,height,layers].every(n=>Number.isSafeInteger(n) && n>0) ||
        layers>g.getParameter(g.MAX_ARRAY_TEXTURE_LAYERS) ||
        Math.max(width,height)>g.getParameter(g.MAX_TEXTURE_SIZE) ||
        !(bytes instanceof Uint8Array) || bytes.length!==width*height*layers*4)
      throw RangeError("Invalid RGBA8 layers");
    const tex=this.create("Texture");
    g.bindTexture(g.TEXTURE_2D_ARRAY,tex);
    g.texImage3D(g.TEXTURE_2D_ARRAY,0,g.RGBA8,width,height,layers,0,g.RGBA,g.UNSIGNED_BYTE,bytes);
    for (const p of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D_ARRAY,p,g.NEAREST);
    this.layers.set(tex,layers);
    return tex;
  }

  target(width,height) {
    const g = this.gl;
    const texture = this.texture(width,height);
    const fb = this.create("Framebuffer"), depth = this.create("Renderbuffer");
    const dispose = () => [fb,depth,texture].forEach(o=>this.release(o));
    g.bindFramebuffer(g.FRAMEBUFFER,fb);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texture,0);
    g.bindRenderbuffer(g.RENDERBUFFER,depth);
    g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,width,height);
    g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth);
    const ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    if (!ok) { dispose(); throw Error("Incomplete render target"); }
    return {fb,texture,width,height,dispose};
  }

  begin(width,height,dpi=1,target=null) {
    const g = this.gl;
    if (!this.ready || g.isContextLost()) return false;
    if (target && !this.resources.has(target.fb)) throw Error("Stale target");
    const w = target?.width ?? Math.max(1,Math.round(width*dpi));
    const h = target?.height ?? Math.max(1,Math.round(height*dpi));
    if (!target && (this.canvas.width!==w || this.canvas.height!==h)) {
      this.canvas.width=w;
      this.canvas.height=h;
    }
    this.size=[width,height];
    this.attachment=target?.texture;
    g.bindFramebuffer(g.FRAMEBUFFER,target?.fb ?? null);
    g.viewport(0,0,w,h);
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    this.stats={drawCalls:0,triangles:0,textureBindings:0};
    return true;
  }

  upload(words,key) {
    if (!(words instanceof Uint32Array) || words[0]!==0x47334431 || words[1]!==1 ||
        words.length!==3+12*words[2]) throw Error("Malformed G3D1");
    const g=this.gl;
    g.bindBuffer(g.ARRAY_BUFFER,this.vertices);
    g.bufferData(g.ARRAY_BUFFER,words.subarray(3),g.STATIC_DRAW);
    this.count=words[2];
    this.key=key;
  }

  draw(vp,fog=false,wire=false) {
    const g=this.gl;
    g.useProgram(this.mesh);
    g.enable(g.DEPTH_TEST);
    g.enable(g.CULL_FACE);
    g.disable(g.BLEND);
    g.bindBuffer(g.ARRAY_BUFFER,this.vertices);
    g.enableVertexAttribArray(0);
    g.enableVertexAttribArray(1);
    g.vertexAttribDivisor(0,0);
    g.vertexAttribDivisor(1,0);
    g.vertexAttribPointer(0,3,g.FLOAT,false,16,0);
    g.vertexAttribIPointer(1,1,g.UNSIGNED_INT,16,12);
    g.bufferSubData(g.UNIFORM_BUFFER,0,vp);
    g.uniform1i(g.getUniformLocation(this.mesh,"fog"),fog);
    g.uniform1i(g.getUniformLocation(this.mesh,"wire"),wire);
    g.drawArrays(g.TRIANGLES,0,this.count*3);
    this.stats.drawCalls++;
    this.stats.triangles+=this.count;
  }

  sprites(texture,batch,layer=0) {
    if (!(batch instanceof Float32Array) || batch.length%8 || texture===this.attachment ||
        this.resources.get(texture)!=="Texture") throw Error("Invalid sprite batch");
    if (!batch.length) return;
    const g=this.gl;
    const layers=this.layers.get(texture);
    if (!Number.isInteger(layer) || layer<0 || layer>=(layers ?? 1)) throw RangeError("Texture layer");
    const pipeline=layers ? this.spriteArray : this.sprite;
    g.useProgram(pipeline);
    if (layers) g.uniform1f(g.getUniformLocation(pipeline,"layer"),layer);
    g.disable(g.DEPTH_TEST);
    g.disable(g.CULL_FACE);
    g.enable(g.BLEND);
    g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
    g.uniform2fv(g.getUniformLocation(pipeline,"size"),this.size);
    g.bindTexture(layers ? g.TEXTURE_2D_ARRAY : g.TEXTURE_2D,texture);
    g.bindBuffer(g.ARRAY_BUFFER,this.instances);
    g.bufferData(g.ARRAY_BUFFER,batch,g.STREAM_DRAW);
    for (let i=0;i<2;i++) {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i,4,g.FLOAT,false,32,i*16);
      g.vertexAttribDivisor(i,1);
    }
    g.drawElementsInstanced(g.TRIANGLES,6,g.UNSIGNED_SHORT,0,batch.length/8);
    this.stats.drawCalls++;
    this.stats.textureBindings++;
    this.stats.triangles+=batch.length/4;
  }
}
