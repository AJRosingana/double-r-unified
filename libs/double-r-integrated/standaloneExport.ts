// Generates a completely self-contained, zero-dependency, single-file HTML5/Canvas
// prototype of the integrated Double R Visuals + Acoustics Engine (<16 KB).
// Runs offline on severely limited compute hardware with zero external libraries.

export function generateStandaloneHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Double R Integrated · Visuals + Acoustics Single-File Prototype</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:100%;height:100%;overflow:hidden;background:#07090e;color:#e2e8f0;font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
  canvas{display:block;width:100%;height:100%;cursor:crosshair}
  .hud{position:fixed;left:16px;right:16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;pointer-events:none;z-index:2}
  .top{top:14px}
  .bot{bottom:14px}
  .box{pointer-events:auto;background:rgba(14,19,29,.86);border:1px solid #1e293b;padding:8px 12px;border-radius:4px}
  .title{font-weight:700;font-size:14px;letter-spacing:.03em;color:#f8fafc}
  .sub{font-size:11px;color:#94a3b8;margin-top:2px}
  .btns{display:flex;flex-wrap:wrap;gap:6px;pointer-events:auto}
  button{background:#0e131d;color:#e2e8f0;border:1px solid #334155;padding:6px 10px;border-radius:4px;font:600 12px/1 ui-monospace,monospace;cursor:pointer;white-space:nowrap}
  button:hover{border-color:#06b6d4;color:#cffafe}
  button.on{background:#083344;border-color:#06b6d4;color:#67e8f9}
  button.red.on{background:#4c0519;border-color:#f43f5e;color:#fda4af}
  .meta{font-size:11px;color:#94a3b8;display:flex;flex-wrap:wrap;gap:12px}
  .meta b{color:#e2e8f0;font-weight:600}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud top">
  <div class="box">
    <div class="title">Double R Integrated · Bifocal Refractal + Acoustics</div>
    <div class="sub">Drag to orbit · Cursor = Franklin bifocal · Click sphere nodes (T01–T12) to bridge</div>
  </div>
  <div class="btns">
    <button id="bU">Twist U</button>
    <button id="bR">Twist R</button>
    <button id="bF">Twist F</button>
    <button id="bS">Scramble</button>
    <button id="bO" class="on">Occlusion</button>
    <button id="bV" class="on">Slack Expand</button>
    <button id="bT" class="on">Tesla Sphere</button>
    <button id="bA">Mixer Audio</button>
    <button id="bJ">Joker Ping</button>
    <button id="bP">Blue-Ray Pulse</button>
    <button id="bH" class="red">Shatter Hz</button>
    <button id="bD">Bayer Dither</button>
  </div>
</div>
<div class="hud bot">
  <div class="box meta">
    <span>PUCK: <b id="stBr">T01 → PUCK → T10</b></span>
    <span>WM-STATE: <b id="stWm">0x000080</b></span>
    <span>OCCLUDED: <b id="stOc">0%</b></span>
    <span>TIER: <b id="stTr">TIER 2</b></span>
    <span>FRAME: <b id="stMs">0.0 ms</b></span>
  </div>
</div>
<script>
(()=>{
const cv=document.getElementById('c'),ctx=cv.getContext('2d',{alpha:false});
const dc=document.createElement('canvas'),dctx=dc.getContext('2d',{willReadFrequently:true});
const stOc=document.getElementById('stOc'),stTr=document.getElementById('stTr'),stMs=document.getElementById('stMs'),stBr=document.getElementById('stBr'),stWm=document.getElementById('stWm');
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16-.5);
const NORM=[[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
const UV=[[[1,0,0],[0,0,-1]],[[1,0,0],[0,0,1]],[[0,0,-1],[0,1,0]],[[0,0,1],[0,1,0]],[[1,0,0],[0,1,0]],[[-1,0,0],[0,1,0]]];
const OPT=[{c:[34,211,238],s:-.35},{c:[37,99,235],s:-1},{c:[244,63,94],s:1},{c:[249,115,22],s:.72},{c:[59,130,246],s:-.88},{c:[239,68,68],s:.92}];
const Q=Math.SQRT1_2,SR=2.42,OCC_W=16,OCC_H=12,occ=new Uint8Array(OCC_W*OCC_H),visMask=new Uint8Array(26).fill(1);
const TERMS=[[Q,Q,0],[-Q,Q,0],[0,Q,Q],[0,Q,-Q],[Q,0,Q],[-Q,0,Q],[Q,0,-Q],[-Q,0,-Q],[Q,-Q,0],[-Q,-Q,0],[0,-Q,Q],[0,-Q,-Q]].map((u,i)=>({id:i,l:'T'+String(i+1).padStart(2,'0'),ux:u[0],uy:u[1],uz:u[2],on:i===0,ind:0}));
const mul=(a,b)=>[a[0]*b[0]+a[1]*b[3]+a[2]*b[6],a[0]*b[1]+a[1]*b[4]+a[2]*b[7],a[0]*b[2]+a[1]*b[5]+a[2]*b[8],a[3]*b[0]+a[4]*b[3]+a[5]*b[6],a[3]*b[1]+a[4]*b[4]+a[5]*b[7],a[3]*b[2]+a[4]*b[5]+a[5]*b[8],a[6]*b[0]+a[7]*b[3]+a[8]*b[6],a[6]*b[1]+a[7]*b[4]+a[8]*b[7],a[6]*b[2]+a[7]*b[5]+a[8]*b[8]];
const rot=(ax,a)=>{const c=Math.cos(a),s=Math.sin(a);return ax==='x'?[1,0,0,0,c,-s,0,s,c]:ax==='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1]};
const tr=(m,x,y,z)=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];
const cubies=[];
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
  if(!x&&!y&&!z)continue;const l=Math.hypot(x,y,z)||1;
  cubies.push({gx:x,gy:y,gz:z,r:[1,0,0,0,1,0,0,0,1],out:[y===1,y===-1,x===1,x===-1,z===1,z===-1],sd:[x/l,y/l,z/l],ph:cubies.length*.5,g:new Float32Array(256)});
}
let yaw=.68,pitch=.42,cxN=0,cyN=0,drag=false,mvPx=0,lx=0,ly=0,t=0,fi=0,mvCnt=0,pulse=0,shatter=false,shAmt=0,dither=false,tesla=true,useOcc=true,useSlack=true,audioOn=false;
let active=null,queue=[],bridges=[],hits=[],actx=null;
function ping(f0,f1,dur){
  if(!audioOn)return;if(!actx)actx=new(window.AudioContext||window.webkitAudioContext)();
  if(actx.state==='suspended')actx.resume();
  const o=actx.createOscillator(),g=actx.createGain(),n=actx.currentTime;
  o.type='triangle';o.frequency.setValueAtTime(f0,n);o.frequency.exponentialRampToValueAtTime(f1,n+dur);
  g.gain.setValueAtTime(.07,n);g.gain.exponentialRampToValueAtTime(.0008,n+dur);
  o.connect(g);g.connect(actx.destination);o.start(n);o.stop(n+dur+.01);
}
const inMove=(c,ax)=>ax==='U'?c.gy===1:ax==='R'?c.gx===1:c.gz===1;
const mParam=ax=>ax==='U'?['y',-1]:ax==='R'?['x',-1]:['z',-1];
const pushM=ax=>{if(queue.length<20)queue.push(ax);ping(320,480,.08)};
function solveBridges(){
  bridges=[];let mask=0;for(const tm of TERMS){tm.ind=tm.on?1:0;if(tm.on)mask|=(1<<tm.id)}
  let hx=0,hy=0,hz=0;
  for(const c of cubies){const a=c.r[0]+c.r[4]*2+c.r[8]*3;hx+=c.gx*a;hy+=c.gy*a;hz+=c.gz*a}
  const ons=TERMS.filter(tm=>tm.on),ex=[];
  for(const src of ons){
    bridges.push([src.id,-1,1]);let b1=-1,s1=-99;
    for(const dst of TERMS){
      if(dst.id===src.id)continue;
      const sc=-(src.ux*dst.ux+src.uy*dst.uy+src.uz*dst.uz)*.65+Math.cos((dst.ux*hx+dst.uy*hy+dst.uz*hz)*.09+(dst.id+src.id)*.95)*.5;
      if(sc>s1){s1=sc;b1=dst.id}
    }
    if(b1>=0){bridges.push([b1,-1,1]);bridges.push([src.id,b1,0]);TERMS[b1].ind=1;ex.push(TERMS[b1].l)}
  }
  const st24=(((mask&4095)<<7)|((mvCnt&15)<<3))<<5;
  stWm.textContent='0x'+(st24>>>0).toString(16).toUpperCase().padStart(6,'0');
  stBr.textContent=ons.length?ons.map(o=>o.l).join('+')+' → PUCK → '+[...new Set(ex)].join(','):'CLICK NODE TO BRIDGE';
}
solveBridges();
document.getElementById('bU').onclick=()=>pushM('U');
document.getElementById('bR').onclick=()=>pushM('R');
document.getElementById('bF').onclick=()=>pushM('F');
document.getElementById('bS').onclick=()=>{const a=['U','R','F'];for(let i=0;i<8;i++)pushM(a[(Math.random()*3)|0])};
document.getElementById('bO').onclick=e=>{useOcc=!useOcc;e.target.classList.toggle('on',useOcc)};
document.getElementById('bV').onclick=e=>{useSlack=!useSlack;e.target.classList.toggle('on',useSlack)};
document.getElementById('bT').onclick=e=>{tesla=!tesla;e.target.classList.toggle('on',tesla)};
document.getElementById('bA').onclick=e=>{audioOn=!audioOn;e.target.classList.toggle('on',audioOn);if(audioOn)ping(440,660,.12)};
document.getElementById('bJ').onclick=()=>{pulse=.55;for(let i=0;i<5;i++)setTimeout(()=>ping(1200+i*240,2200+i*180,.05),i*45)};
document.getElementById('bP').onclick=()=>{pulse=1;shatter=false;document.getElementById('bH').classList.remove('on');ping(880,140,.35)};
document.getElementById('bH').onclick=e=>{shatter=!shatter;e.target.classList.toggle('on',shatter)};
document.getElementById('bD').onclick=e=>{dither=!dither;e.target.classList.toggle('on',dither)};
cv.addEventListener('pointerdown',e=>{drag=true;mvPx=0;lx=e.clientX;ly=e.clientY;cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{
  cxN=(e.clientX/window.innerWidth)*2-1;cyN=(e.clientY/window.innerHeight)*2-1;
  if(!drag)return;const dx=e.clientX-lx,dy=e.clientY-ly;mvPx+=Math.hypot(dx,dy);
  yaw+=dx*.008;pitch=Math.max(-1.3,Math.min(1.3,pitch+dy*.008));lx=e.clientX;ly=e.clientY;
});
cv.addEventListener('pointerup',e=>{
  const click=drag&&mvPx<6;drag=false;
  if(click&&tesla){
    let best=-1,bd=676;for(const h of hits){const d=(h[1]-e.clientX)**2+(h[2]-e.clientY)**2;if(d<bd){bd=d;best=h[0]}}
    if(best>=0){TERMS[best].on=!TERMS[best].on;solveBridges();ping(420+best*35,640+best*35,.12)}
  }
});
let W=0,H=0;const resize=()=>{W=cv.width=window.innerWidth;H=cv.height=window.innerHeight};
window.addEventListener('resize',resize);resize();
function drawArc(a,b,cx,cy,f,dist,seed,arch){
  ctx.beginPath();
  for(let s=0;s<=8;s++){
    const k=s/8;let x=a[0]+(b[0]-a[0])*k,y=a[1]+(b[1]-a[1])*k,z=a[2]+(b[2]-a[2])*k;
    if(arch&&s>0&&s<8){const l=Math.hypot(x,y,z)||1;x=x/l*SR;y=y/l*SR;z=z/l*SR}
    if(s>0&&s<8){const ev=Math.sin(k*Math.PI)*.1;x+=Math.sin(s*3+t*14+seed)*ev;y+=Math.cos(s*2.7-t*13+seed)*ev}
    const sc=f/Math.max(1.2,dist-z);if(s===0)ctx.moveTo(cx+x*sc,cy-y*sc);else ctx.lineTo(cx+x*sc,cy-y*sc);
  }
  ctx.strokeStyle=shAmt>.3?'rgba(254,205,211,.9)':'rgba(224,242,254,.9)';ctx.lineWidth=1.3;ctx.stroke();
}
function drawPass(near,y0,y1,updVis){
  const cx=W*.5+cxN*(near?20:-9),cy=H*.5+cyN*(near?12:-7);
  const f=Math.min(W,H)*(near?.56:.46),dist=near?6.25:6.85;
  const vm=mul(rot('x',pitch+cyN*(near?-.18:-.08)),rot('y',yaw+cxN*(near?.22:.09)));
  let mm=null;if(active){const [ax,sg]=mParam(active.ax);const p=1-Math.pow(1-active.p,3);mm=rot(ax,Math.PI*.5*sg*p)}
  const tw=[];
  if(tesla){
    ctx.strokeStyle='rgba(56,189,248,.2)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,(f/dist)*SR,0,Math.PI*2);ctx.stroke();
    for(const tm of TERMS){
      const v=tr(vm,tm.ux*SR,tm.uy*SR,tm.uz*SR),sc=f/Math.max(1.2,dist-v[2]),px=cx+v[0]*sc,py=cy-v[1]*sc;
      tw.push(v);if(py>=y0&&py<=y1)hits.push([tm.id,px,py]);
    }
  }
  const faces=[],sp=1.08+shAmt*.5,hs=.455-shAmt*.03;
  for(let i=0;i<cubies.length;i++){
    const c=cubies[i];let bx=c.gx*sp,by=c.gy*sp,bz=c.gz*sp,cr=c.r;
    if(shAmt>.01){const v=(.36+Math.sin(t*14+c.ph)*.12)*shAmt;bx+=c.sd[0]*v;by+=c.sd[1]*v;bz+=c.sd[2]*v}
    if(mm&&inMove(c,active.ax)){[bx,by,bz]=tr(mm,bx,by,bz);cr=mul(mm,cr)}
    const trm=mul(vm,cr),[vx,vy,vz]=tr(vm,bx,by,bz);
    for(let k=0;k<6;k++){
      const out=c.out[k];if(!out&&shAmt<.1)continue;
      const n=tr(trm,NORM[k][0],NORM[k][1],NORM[k][2]);if(n[2]<-.25)continue;
      const u=tr(trm,UV[k][0][0]*hs,UV[k][0][1]*hs,UV[k][0][2]*hs),v=tr(trm,UV[k][1][0]*hs,UV[k][1][1]*hs,UV[k][1][2]*hs);
      const fx=vx+n[0]*hs,fy=vy+n[1]*hs,fz=vz+n[2]*hs,op=OPT[k],st=op.s*(near?7:4)*(n[2]>=0?1:-.4);
      const P=(x,y,z)=>{const d=Math.max(1.2,dist-z),s=f/d;return[cx+x*s+st,cy-y*s,d]};
      const p0=P(fx-u[0]-v[0],fy-u[1]-v[1],fz-u[2]-v[2]),p1=P(fx+u[0]-v[0],fy+u[1]-v[1],fz+u[2]-v[2]),p2=P(fx+u[0]+v[0],fy+u[1]+v[1],fz+u[2]+v[2]),p3=P(fx-u[0]+v[0],fy-u[1]+v[1],fz-u[2]+v[2]);
      if(Math.max(p0[1],p1[1],p2[1],p3[1])<y0||Math.min(p0[1],p1[1],p2[1],p3[1])>y1)continue;
      faces.push({i,out,d:dist-fz,p0,p1,p2,p3,nz:n[2],c:op.c,occ:false,rd:n[2]<.28});
    }
  }
  let ocCnt=0;if(updVis)visMask.fill(0);
  if(useOcc){
    occ.fill(0);faces.sort((a,b)=>a.d-b.d);
    for(const fc of faces){
      const x0=Math.max(0,Math.min(OCC_W-1,(Math.min(fc.p0[0],fc.p1[0],fc.p2[0],fc.p3[0])/W*OCC_W)|0));
      const x1=Math.max(0,Math.min(OCC_W-1,(Math.max(fc.p0[0],fc.p1[0],fc.p2[0],fc.p3[0])/W*OCC_W)|0));
      const yA=Math.max(0,Math.min(OCC_H-1,(Math.min(fc.p0[1],fc.p1[1],fc.p2[1],fc.p3[1])/H*OCC_H)|0));
      const yB=Math.max(0,Math.min(OCC_H-1,(Math.max(fc.p0[1],fc.p1[1],fc.p2[1],fc.p3[1])/H*OCC_H)|0));
      let open=false;for(let ty=yA;ty<=yB;ty++)for(let tx=x0;tx<=x1;tx++)if(occ[ty*OCC_W+tx]<2)open=true;
      if(!open){fc.occ=true;ocCnt++}else{
        if(fc.out&&fc.nz>.05)for(let ty=yA;ty<=yB;ty++)for(let tx=x0;tx<=x1;tx++)occ[ty*OCC_W+tx]++;
        if(updVis)visMask[fc.i]=1;
      }
    }
    faces.reverse();
  }else{faces.sort((a,b)=>b.d-a.d);if(updVis)visMask.fill(1)}
  const step=near?2:4;let puckDone=false;
  for(const fc of faces){
    if(fc.occ)continue;
    if(tesla&&!puckDone&&fc.d<dist){
      ctx.strokeStyle='rgba(103,232,249,.8)';ctx.fillStyle='rgba(14,116,144,.35)';ctx.beginPath();
      for(let a=0;a<=16;a++){const ang=a/16*Math.PI*2+t;const v=tr(vm,Math.cos(ang)*.42,0,Math.sin(ang)*.42),sc=f/Math.max(1.2,dist-v[2]);if(!a)ctx.moveTo(cx+v[0]*sc,cy-v[1]*sc);else ctx.lineTo(cx+v[0]*sc,cy-v[1]*sc)}
      ctx.closePath();ctx.fill();ctx.stroke();puckDone=true;
    }
    const r=(fc.c[0]*(1-pulse*.7)+56*pulse*.7)|0,g=(fc.c[1]*(1-pulse*.2)+189*pulse*.2)|0,b=(fc.c[2]*(1-pulse*.1)+248*pulse*.1)|0;
    ctx.beginPath();ctx.moveTo(fc.p0[0],fc.p0[1]);ctx.lineTo(fc.p1[0],fc.p1[1]);ctx.lineTo(fc.p2[0],fc.p2[1]);ctx.lineTo(fc.p3[0],fc.p3[1]);ctx.closePath();
    ctx.fillStyle=\`rgba(\${r},\${g},\${b},\${fc.nz>0?.09:.03})\`;ctx.fill();
    ctx.strokeStyle=\`rgba(\${r},\${g},\${b},\${fc.nz>0?.78:.2})\`;ctx.lineWidth=near?1.2:.9;ctx.stroke();
    if(fc.out&&fc.nz>.2&&!fc.rd){
      const gr=cubies[fc.i].g;
      for(let gy=0;gy<16;gy+=step){
        const vf=(gy+.5)/16,lx1=fc.p0[0]+(fc.p3[0]-fc.p0[0])*vf,ly1=fc.p0[1]+(fc.p3[1]-fc.p0[1])*vf,rx1=fc.p1[0]+(fc.p2[0]-fc.p1[0])*vf,ry1=fc.p1[1]+(fc.p2[1]-fc.p1[1])*vf;
        for(let gx=0;gx<16;gx+=step){const val=gr[gy*16+gx];if(val<.52)continue;const uf=(gx+.5)/16;ctx.fillStyle=val>.85?'rgba(236,254,255,.9)':\`rgba(\${r},\${g},\${b},\${val.toFixed(2)})\`;ctx.fillRect(lx1+(rx1-lx1)*uf-1,ly1+(ry1-ly1)*uf-1,near?2.2:1.6,near?2.2:1.6)}
      }
    }
  }
  if(tesla){
    for(const br of bridges)drawArc(tw[br[0]],br[1]>=0?tw[br[1]]:[0,0,0],cx,cy,f,dist,br[0]*17+br[1]*7,!br[2]);
    for(let i=0;i<TERMS.length;i++){
      const tm=TERMS[i],v=tw[i],sc=f/Math.max(1.2,dist-v[2]),px=cx+v[0]*sc,py=cy-v[1]*sc;
      ctx.beginPath();ctx.arc(px,py,tm.on?5.5:tm.ind?4.2:3,0,Math.PI*2);
      ctx.fillStyle=tm.on?'#e0f2fe':tm.ind?'#fb7185':'rgba(148,163,184,.6)';ctx.fill();
      if(tm.on||tm.ind){ctx.fillStyle=tm.on?'#cffafe':'#fda4af';ctx.fillText(tm.l,px+8,py+3)}
    }
  }
  return {oc:ocCnt,tot:faces.length,vm,cx,cy,f,dist};
}
let prev=performance.now();
function loop(now){
  const dt=Math.min(.05,(now-prev)/1000);prev=now;t+=dt;fi++;hits=[];
  if(!drag)yaw+=dt*.14;
  if(!active&&queue.length)active={ax:queue.shift(),p:0};
  if(active){active.p+=dt/.24;if(active.p>=1){
    const [ax,sg]=mParam(active.ax),rm=rot(ax,Math.PI*.5*sg).map(Math.round);
    for(const c of cubies)if(inMove(c,active.ax)){const [nx,ny,nz]=tr(rm,c.gx,c.gy,c.gz);c.gx=Math.round(nx);c.gy=Math.round(ny);c.gz=Math.round(nz);c.r=mul(rm,c.r)}
    mvCnt++;active=null;solveBridges();
  }}
  pulse=Math.max(0,pulse-dt*.9);shAmt+=((shatter?1:0)-shAmt)*Math.min(1,dt*6);
  for(let i=0;i<cubies.length;i++){
    if(useOcc&&!visMask[i]&&((i+fi)&3)!==0)continue;
    const c=cubies[i],g=c.g,pb=c.gx+c.gy*1.3+c.gz*.9;
    for(let y=0;y<16;y++)for(let x=0;x<16;x++)g[y*16+x]=.5+.5*Math.sin(Math.hypot((x-7.5)*.14,(y-7.5)*.14)*7-t*3.2+pb)*Math.cos(((x-y)*.14)*4+t*1.7);
  }
  const t0=performance.now(),deadline=t0+10;
  ctx.fillStyle='#07090e';ctx.fillRect(0,0,W,H);
  const split=(H*(.58+cyN*.14))|0;
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,split);ctx.clip();const m1=drawPass(false,0,split,true);ctx.restore();
  ctx.save();ctx.beginPath();ctx.rect(0,split,W,H-split);ctx.clip();const m2=drawPass(true,split,H,false);ctx.restore();
  ctx.strokeStyle='rgba(6,182,212,.38)';ctx.beginPath();ctx.moveTo(0,split);ctx.lineTo(W,split);ctx.stroke();
  let tier='TIER 1';
  if(useSlack&&performance.now()<deadline-1.2){
    ctx.strokeStyle='rgba(56,189,248,.2)';ctx.lineWidth=.8;
    for(let l=0;l<6;l++){
      const phi=l/6*Math.PI*2+t*.3;ctx.beginPath();
      for(let s=1;s<20;s++){const th=s/20*Math.PI,sn=Math.sin(th),r=SR*.85*sn*sn;const v=tr(m1.vm,r*sn*Math.cos(phi),r*Math.cos(th),r*sn*Math.sin(phi)),sc=m1.f/Math.max(1.2,m1.dist-v[2]);if(s===1)ctx.moveTo(m1.cx+v[0]*sc,m1.cy-v[1]*sc);else ctx.lineTo(m1.cx+v[0]*sc,m1.cy-v[1]*sc)}
      ctx.stroke();
    }
    tier='TIER 2 · DIPOLE';
  }
  if(dither){
    const dw=Math.max(64,(W/3)|0),dh=Math.max(64,(H/3)|0);if(dc.width!==dw||dc.height!==dh){dc.width=dw;dc.height=dh}
    dctx.drawImage(cv,0,0,W,H,0,0,dw,dh);const im=dctx.getImageData(0,0,dw,dh),d=im.data;
    for(let y=0;y<dh;y++){const br=(y&3)*4;for(let x=0;x<dw;x++){const idx=(y*dw+x)*4,th=BAYER[br+(x&3)]*90;d[idx]=d[idx]+th<96?7:248;d[idx+1]=d[idx+1]+th<96?9:248;d[idx+2]=d[idx+2]+th<96?14:255}}
    dctx.putImageData(im,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(dc,0,0,dw,dh,0,0,W,H);
  }
  const tot=m1.tot+m2.tot;stOc.textContent=tot?(((m1.oc+m2.oc)/tot*100)|0)+'%':'0%';
  stTr.textContent=tier;stMs.textContent=(performance.now()-t0).toFixed(1)+' ms';
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}

export function downloadStandaloneHtml(): void {
  const html = generateStandaloneHtml();
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'double-r-integrated-refractal-engine.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
