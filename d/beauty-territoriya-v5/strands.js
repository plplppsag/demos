// strands.js (v4, 30.11.2026) - сцена «Пряди» для салонов: полноэкранный шейдер шелковистых прядей в палитре сайта.
// Без библиотек (WebGL2, один треугольник). Скролл по #scene ведёт 3 главы: прядь ровная -> волна -> локон; курсор чуть отводит пряди.
// Пауза вне экрана и во вкладке в фоне; на телефоне - половинное разрешение. cfg.poster: один кадр для картинки-заглушки.
export async function start(cfg) {
  const sec = document.getElementById('scene'), cv = sec.querySelector('canvas.gl');
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: !!cfg.poster });
  if (!gl) throw new Error('webgl2');
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const c = cfg.col;
  const vs = `#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const fs = `#version 300 es
  precision highp float;out vec4 o;
  uniform vec2 R;uniform float T,P,M;uniform vec3 B,S,K,A;uniform vec2 Q;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}
  void main(){
    vec2 uv=gl_FragCoord.xy/R;vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
    float t=T*.06;
    // главы: 0 - ровная прядь, .5 - волна, 1 - локон
    float wave=mix(.15,.9,smoothstep(.0,.55,P));float curl=smoothstep(.45,1.,P);
    vec2 q=p;q+=(Q-.5)*vec2(.12,-.08)*M;
    float ang=mix(-.35,.25,P);q=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*q;
    float r=length(q-vec2(.35,-.05));float th=atan(q.y+.05,q.x-.35);
    vec2 cq=vec2(th*.45+r*2.2,r);q=mix(q,cq*vec2(1.,.6),curl*.55);
    float warp=fb(q*1.3+vec2(t,-t*.7))*1.6;
    float y=q.y*14.+sin(q.x*2.6+t*2.+warp*1.2)*wave*3.+warp*2.2;
    float f=fract(y),id=floor(y);
    float strand=smoothstep(.5,.0,abs(f-.5))*(.55+.45*h(vec2(id,3.)));
    float fine=.5+.5*sin(y*9.+h(vec2(id,1.))*6.28);
    // свет как на атласе: блик по наклону пряди
    float sl=cos(q.x*2.6+t*2.+warp*1.2);float spec=pow(max(0.,.5+.5*sl),6.)*strand;
    vec3 col=mix(B,S,strand*.9);col=mix(col,K,(1.-fine)*.06*strand);
    col+=spec*mix(vec3(1.),A,.35)*.22;
    col=mix(col,A,smoothstep(.75,1.,strand*fine)*.10);
    float vg=smoothstep(1.25,.35,length(uv-.5)*1.3);col=mix(col*.94,col,vg);
    col+=(h(gl_FragCoord.xy+T)-.5)*.012;
    o=vec4(col,1.);
  }`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const U = (k) => gl.getUniformLocation(pr, k);
  gl.uniform3fv(U('B'), hex(c.stage)); gl.uniform3fv(U('S'), hex(c.bg)); gl.uniform3fv(U('K'), hex(c.ink)); gl.uniform3fv(U('A'), hex(c.accent));
  const scale = cfg.poster ? 1 : (innerWidth < 960 ? 0.5 : Math.min(devicePixelRatio, 1.25));
  const fit = () => { const w = Math.round((cv.clientWidth || cv.width) * scale), hh = Math.round((cv.clientHeight || cv.height) * scale); cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); gl.uniform2f(U('R'), w, hh); };
  fit();
  const draw = (t, p, mx, my, m) => { gl.uniform1f(U('T'), t); gl.uniform1f(U('P'), p); gl.uniform2f(U('Q'), mx, my); gl.uniform1f(U('M'), m); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  if (cfg.poster) { draw(12, cfg.p || 0, 0.5, 0.5, 0); window.__posterReady = true; return; }
  addEventListener('resize', fit);
  const chapters = [...sec.querySelectorAll('[data-ch]')];
  let P = 0, pv = 0, mx = 0.5, my = 0.5, cx = 0.5, cy = 0.5, active = -1, vis = true;
  const prog = () => { const b = sec.getBoundingClientRect(); P = Math.min(1, Math.max(0, -b.top / Math.max(1, b.height - innerHeight))); };
  addEventListener('scroll', prog, { passive: true }); prog();
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; }, { passive: true });
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe(cv);
  const t0 = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (!vis || document.hidden) return;
    pv += (P - pv) * 0.06; cx += (mx - cx) * 0.04; cy += (my - cy) * 0.04;
    const a = Math.min(chapters.length - 1, Math.floor(pv * chapters.length * 0.999 + 0.05));
    if (a !== active && chapters.length) { active = a; chapters.forEach((el, i) => el.classList.toggle('on', i === a)); }
    draw((now - t0) / 1000, pv, cx, cy, 1);
  };
  requestAnimationFrame(loop);
  sec.classList.add('gl-on');
}
