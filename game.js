'use strict';
const $=s=>document.querySelector(s),c=$('canvas'),g=c.getContext('2d'),ink='#27384c',W=new Float32Array(Uint8Array.from(atob(weights),b=>b.charCodeAt(0)).buffer);
const A=new Float32Array(128),B=new Float32Array(128),Q=new Float32Array(2);
function layer(x,y,p,relu=true){
 let b=p+x.length*y.length;
 for(let j=0;j<y.length;j++){
  let v=W[b+j];for(let k=0;k<x.length;k++)v+=x[k]*W[p++];
  y[j]=relu?Math.max(v,0):v;
 }
}
function decideState(y,vy,pipes){
 const p=pipes.find(o=>o.x+52>=60);
 if(!p)return false;
 layer([y/512,vy/10,(p.x-70)/288,p.mid/512],A,0);layer(A,B,640);layer(B,Q,17152,false);
 return Q[1]>Q[0];
}

const WORLD_H=512,LANE_H=68,TAIKO=1,AI_MODE=2;
const NOTE_SPEED=2.2,PLAN_H=94,HOLD_MIN=2,LEAD_IN=38,BIRD_X=70;
const RUNS_KEY='sky-runs-taiko';
const bestKey=()=>mode===TAIKO?'sky-best-taiko':mode===AI_MODE?'sky-best-2':'sky-best-0';
let mode=0,state,y,vy,pipes,score,flap,frame,signal,best=0,elapsed=0,last=0,deadAt;
let held=false,tapQueued=false,holdingBar=false,leadInLeft=0,planActs=[];
let pulseAt=0,judgeText='',judgeColor='#FFE39A',judgeAt=0;
let midPool=[],midUsed=0,audioCtx=null,sky=null;
let planY=0,planVy=0,planPipes=[],planNextIdx=0,planDead=false;
let runReq=0,runHits=0,runWrong=0,runReplans=0;

function loadRuns(){
 try{const a=JSON.parse(localStorage.getItem(RUNS_KEY)||'[]');return Array.isArray(a)?a:[]}catch{return[]}
}
function saveRun(){
 if(mode!==TAIKO)return;
 const rec={score,frames:frame,sec:+(frame/60).toFixed(2),req:runReq,hits:runHits,wrong:runWrong,replans:runReplans,ts:Date.now()};
 const arr=loadRuns().slice(-9);arr.push(rec);
 try{localStorage.setItem(RUNS_KEY,JSON.stringify(arr))}catch{}
 renderRuns();
}
function renderRuns(){
 const el=$('#runs');if(!el)return;
 const arr=loadRuns().slice(-3).reverse();
 if(!arr.length){el.textContent='最近三局：暂无记录（每完成一局自动记下）';return}
 const lines=arr.map((r,i)=>{
  const frames=Number(r.frames)||0,req=Number(r.req)||0;
  const acc=req?' · 命中 '+Math.round((Number(r.hits)||0)/req*100)+'%':'';
  return (i+1)+'. 存活 '+(frames/60).toFixed(2)+' 秒 · '+(Number(r.score)||0)+' 根'+acc;
 });
 el.textContent='最近三局（新→旧）\n'+lines.join('\n');
}

function ensureMids(n){while(midPool.length<n)midPool.push(95+Math.random()*282)}
function allocMid(){ensureMids(midUsed+1);return midPool[midUsed++]}
function pipe(x,mid){return {x,mid:mid===undefined?allocMid():mid,passed:false}}
function clonePipes(list){return list.map(o=>({x:o.x,mid:o.mid,passed:o.passed}))}

// Advance a simulated Flappy frame. Returns false once the bird would die.
function shadowStep(sh,a){
 if(a)sh.vy=-6.5;
 sh.vy=Math.min(10,sh.vy+.4);sh.y+=sh.vy;
 if(sh.y<10){sh.y=10;sh.vy=0}
 const pp=sh.pipes;
 for(const o of pp)o.x-=2.2;
 if(pp[pp.length-1].x<=118){
  ensureMids(sh.nextIdx+1);
  pp.push({x:pp[pp.length-1].x+170,mid:midPool[sh.nextIdx++],passed:false});
 }
 let cut=0;while(cut<pp.length&&pp[cut].x+52<=0)cut++;
 if(cut)pp.splice(0,cut);
 return !(sh.y>=462||pp.some(o=>o.x<80&&o.x+52>60&&Math.abs(sh.y-o.mid)>45));
}

// Build a fresh PLAN_H-frame chart from the current state, keeping the shadow
// state at the far end so it can be rolled forward one frame at a time.
function fullPlan(){
 const sh={y,vy,pipes:clonePipes(pipes),nextIdx:midUsed};
 planActs=[];planDead=false;
 for(let k=0;k<PLAN_H;k++){
  if(planDead){planActs.push(0);continue}
  const a=decideState(sh.y,sh.vy,sh.pipes)?1:0;
  planActs.push(a);
  if(!shadowStep(sh,a))planDead=true;
 }
 planY=sh.y;planVy=sh.vy;planPipes=sh.pipes;planNextIdx=sh.nextIdx;
}

// When the player follows the chart, drop the consumed note and decide one new
// tail frame from the frozen far-end shadow. Keeps the preview stable at 60fps.
function advancePlan(){
 if(planDead){planActs.shift();planActs.push(0);return}
 const sh={y:planY,vy:planVy,pipes:planPipes,nextIdx:planNextIdx};
 const a=decideState(sh.y,sh.vy,sh.pipes)?1:0;
 planActs.shift();planActs.push(a);
 if(!shadowStep(sh,a))planDead=true;
 planY=sh.y;planVy=sh.vy;planPipes=sh.pipes;planNextIdx=sh.nextIdx;
}

function runsFrom(acts){
 const runs=[];let i=0;
 while(i<acts.length){
  if(!acts[i]){i++;continue}
  let j=i+1;while(j<acts.length&&acts[j])j++;
  runs.push({s:i,e:j-1,hold:(j-i)>=HOLD_MIN});
  i=j;
 }
 return runs;
}

function resizeCanvas(){
 c.width=864;
 c.height=(mode===TAIKO?WORLD_H+LANE_H:WORLD_H)*3;
 g.setTransform(3,0,0,3,0,0);
 sky=g.createLinearGradient(0,0,0,470);sky.addColorStop(0,'#86cff9');sky.addColorStop(1,'#ffefd4');
 c.setAttribute('aria-label',mode===TAIKO?'Flappy 游戏画面与太鼓节奏轨道':'点击画面或按空格拍翅');
}
function reset(){
 y=256;vy=score=frame=signal=elapsed=0;state='ready';
 midPool=[];midUsed=0;pipes=[pipe(288)];
 flap=held=tapQueued=holdingBar=false;leadInLeft=0;planActs=[];
 pulseAt=judgeAt=0;judgeText='';
 runReq=runHits=runWrong=runReplans=0;
 try{best=Number(localStorage.getItem(bestKey()))||0}catch{best=0}
 $('#best').textContent='最高 '+best+' 根';$('#pause').textContent='暂停';
 $('#hint').textContent=['轻触画面或按空格','红点拍 · 黄条按住','模型自动控制'][mode];
 document.body.classList.toggle('taiko',mode===TAIKO);
 renderRuns();
}

function drum(){
 try{
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  if(!audioCtx)audioCtx=new AC();
  if(audioCtx.state==='suspended')audioCtx.resume();
  const t=audioCtx.currentTime,o=audioCtx.createOscillator(),gn=audioCtx.createGain();
  o.type='sine';o.frequency.setValueAtTime(165,t);o.frequency.exponentialRampToValueAtTime(78,t+.09);
  gn.gain.setValueAtTime(.18,t);gn.gain.exponentialRampToValueAtTime(.001,t+.11);
  o.connect(gn).connect(audioCtx.destination);o.start(t);o.stop(t+.12);
 }catch{}
}
function tap(){
 if(state==='dead'&&performance.now()-deadAt<420)return;
 if(state==='paused')return pause();
 const was=state;
 if(state==='dead')reset();
 if(state==='ready'){
  state='play';
  if(mode===TAIKO){leadInLeft=LEAD_IN;held=tapQueued=holdingBar=false;fullPlan()}
 }
 if(mode===TAIKO){
  if(was==='play'&&leadInLeft<=0){held=true;tapQueued=true;drum()}
 }else if(mode===0)flap=true;
}
function pause(){
 if(state==='play')state='paused';
 else if(state==='paused')state='play';
 else return;
 held=tapQueued=holdingBar=false;
 $('#pause').textContent=state==='paused'?'继续':'暂停';
}
function step(){
 if(mode===TAIKO&&leadInLeft>0){leadInLeft--;return}
 let act=false,planned=false;
 if(mode===TAIKO){
  if(!planActs||!planActs.length)fullPlan();
  planned=planActs[0]===1;
  let runLen=0;if(planned){while(runLen<planActs.length&&planActs[runLen])runLen++}
  const holdNow=planned&&runLen>=HOLD_MIN;
  const queued=tapQueued;tapQueued=false;
  if(queued){
   act=true;
   if(planned){judgeText='好!';judgeColor='#FFE39A';judgeAt=performance.now();pulseAt=performance.now()}
   else{runWrong++;judgeText='空拍';judgeColor='#FFB3A6';judgeAt=performance.now()}
  }
  if(held&&holdNow){
   if(!holdingBar){act=true;if(!queued){judgeText='按住';judgeColor='#FFD36B';judgeAt=performance.now();pulseAt=performance.now()}}
   holdingBar=true;
  }
  if(holdingBar&&held&&planned)act=true;
  if(!held||!planned)holdingBar=false;
  if(planned){runReq++;if(act)runHits++}
 }else{
  const ai=mode===AI_MODE&&decideState(y,vy,pipes);
  act=mode===AI_MODE?ai:flap;
 }
 flap=false;
 if(act)vy=-6.5;
 vy=Math.min(10,vy+.4);y+=vy;frame++;
 if(y<10){y=10;vy=0}
 for(const p of pipes)p.x-=2.2;
 if(pipes[pipes.length-1].x<=118)pipes.push(pipe(pipes[pipes.length-1].x+170));
 pipes=pipes.filter(p=>p.x+52>0);
 for(const p of pipes)if(!p.passed&&p.x+52<70){score++;p.passed=true}
 if(y>=462||pipes.some(p=>p.x<80&&p.x+52>60&&Math.abs(y-p.mid)>45)){
  state='dead';deadAt=performance.now();held=tapQueued=holdingBar=false;
  if(mode===TAIKO)planActs=[];
  if(score>best){best=score;$('#best').textContent='最高 '+best+' 根';try{localStorage.setItem(bestKey(),best)}catch{}}
  saveRun();
 }else if(mode===TAIKO){
  if((act?1:0)===planActs[0])advancePlan();else{runReplans++;fullPlan()}
 }
}

function box(x,y,w,h,r,f,s='',l=1.7){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=f;g.fill();if(s){g.lineWidth=l;g.strokeStyle=s;g.stroke()}}
function dot(x,y,r,f){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill()}
function text(t,x,y,n,f=ink){g.font='bold '+n+'px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=f;g.fillText(t,x,y)}

function drawKey(cy,active){
 box(8,cy-11,36,22,7,active?'#3b5b78':'#1f3d58',active?'#FFC247':'#FFF7E6',1.4);
 text('空格',26,cy,10,active?'#FFE39A':'#FFF7E6');
}
function drawLane(t){
 const LY=512,CY=548;
 const bg=g.createLinearGradient(0,LY,0,LY+LANE_H);bg.addColorStop(0,'#172f46');bg.addColorStop(1,'#0b1a2b');
 g.fillStyle=bg;g.fillRect(0,LY,288,LANE_H);
 g.fillStyle='rgba(255,247,230,.22)';g.fillRect(0,LY,288,1);
 g.strokeStyle='rgba(255,247,230,.14)';g.lineWidth=1;g.beginPath();g.moveTo(94,CY);g.lineTo(284,CY);g.stroke();
 const fade=g.createLinearGradient(256,0,288,0);fade.addColorStop(0,'rgba(12,27,44,0)');fade.addColorStop(1,'rgba(12,27,44,.96)');
 g.fillStyle=fade;g.fillRect(256,LY,32,LANE_H);
 g.beginPath();g.arc(BIRD_X,CY,17.5,0,Math.PI*2);g.fillStyle='#1b3850';g.fill();
 if(state==='ready'){
  g.beginPath();g.arc(BIRD_X,CY,17.5,0,7);g.lineWidth=2.2;g.strokeStyle='#FFF7E6';g.stroke();
  g.beginPath();g.arc(BIRD_X,CY,12.5,0,7);g.lineWidth=1.3;g.strokeStyle='#7FD3C2';g.stroke();
  drawKey(CY,false);
  text('点一下起拍',184,CY,11,'rgba(255,247,230,.82)');
  return;
 }
 const runs=runsFrom(planActs);
 g.save();g.beginPath();g.rect(0,LY,288,LANE_H);g.clip();
 for(let i=runs.length-1;i>=0;i--){
  const r=runs[i],xs=BIRD_X+(r.s+leadInLeft)*NOTE_SPEED;
  if(xs>296)continue;
  if(r.hold){
   const xe=BIRD_X+(r.e+leadInLeft)*NOTE_SPEED;
   g.lineCap='round';
   g.strokeStyle='#0c1b2c';g.lineWidth=19;g.beginPath();g.moveTo(xe,CY);g.lineTo(xs,CY);g.stroke();
   g.strokeStyle='#FFC247';g.lineWidth=14;g.beginPath();g.moveTo(xe,CY);g.lineTo(xs,CY);g.stroke();
   g.strokeStyle='#FFE39A';g.lineWidth=4;g.beginPath();g.moveTo(xe,CY);g.lineTo(xs,CY);g.stroke();
   g.beginPath();g.arc(xs,CY,10,0,7);g.fillStyle='#FFB52E';g.fill();g.lineWidth=2;g.strokeStyle='#FFF7E6';g.stroke();
   if(xs<282)text('按',xs,CY,10,'#3a2a12');
  }else{
   g.beginPath();g.arc(xs,CY,9.5,0,7);g.fillStyle='#E4472F';g.fill();g.lineWidth=2;g.strokeStyle='#FFF7E6';g.stroke();
   if(xs<282)text('拍',xs,CY,10,'white');
  }
 }
 g.restore();
 const pulse=Math.max(0,1-(t-pulseAt)/190);
 if(pulse>0){g.beginPath();g.arc(BIRD_X,CY,17.5+(1-pulse)*7,0,7);g.lineWidth=2;g.strokeStyle='rgba(255,210,100,'+pulse.toFixed(3)+')';g.stroke()}
 const active=holdingBar&&held;
 g.beginPath();g.arc(BIRD_X,CY,17.5,0,7);g.lineWidth=2.4;g.strokeStyle='#FFF7E6';g.stroke();
 g.beginPath();g.arc(BIRD_X,CY,12.5,0,7);g.lineWidth=1.4;g.strokeStyle=active||pulse>0?'#FFC247':'#7FD3C2';g.stroke();
 drawKey(CY,active);
 if(state==='paused'){text('暂停',188,CY,11,'rgba(255,247,230,.7)')}
 else if(leadInLeft>0){text('准备…',188,CY,11,'rgba(255,247,230,.82)')}
 else if(judgeText&&t-judgeAt<460){
  const a=Math.max(0,1-(t-judgeAt)/460);g.globalAlpha=a;text(judgeText,BIRD_X,522-(1-a)*4,10.5,judgeColor);g.globalAlpha=1;
 }
}
function draw(t){
 g.fillStyle=sky;g.fillRect(0,0,288,512);
 dot(226,80,32,'#ffeca4');dot(226,80,26,'#ffda74');
 for(let i=0;i<7;i++){
  const x=340-((i*173+frame*.22)%420),h=42+i*55;
  box(x-29,h,68,13,7,'#fffdfa');dot(x,h,17,'#fffdfa');dot(x+18,h,11,'#fffdfa');
 }
 for(let i=-1;i<8;i++){dot(i*54-frame*.35%54,466,57+i%3*8,'#80cfbb');dot(i*54-frame*.45%54,493,49+i%2*15,'#41a897')}
 for(const p of pipes)for(const [a,b,lip] of [[-6,p.mid-55,p.mid-72],[p.mid+55,480,p.mid+55]]){
  const x=p.x;box(x+3,a,46,b-a,3,'#65bd85','#286a58');box(x+8,a,7,b-a,2,'#a8e492');box(x,lip,52,17,4,'#81d48d','#286a58');box(x+5,lip+3,39,3,1,'#b7ed9c');
 }
 box(-2,472,292,45,0,'#edbb79',ink);box(-2,472,292,11,0,'#abdb72',ink);
 for(let i=0;i<14;i++)box(i*25-frame*2.2%25,492,13,5,2,'#cf945c');
 const Y=y+(state==='ready'?Math.sin(t/260)*5:0);
 g.save();g.translate(70,Y);g.rotate(vy*.05);
 box(-13,-11,26,22,10,'#ffbe42',ink);box(-8,2,19,8,4,'#fff5d6');dot(6,-4,6,ink);dot(6,-4,5,'white');dot(8,-4,2,ink);box(7,0,12,5,2,'#ff714b',ink,1.2);box(-17,-2+Math.sin(frame*.55)*3,14,8,4,'#fff7d7',ink,1.3);
 g.restore();
 box(113,14,62,33,15,'#fffaf0',ink);text(score,144,30,21);
 if(state!=='play'){
  const ready=state==='ready',h=ready?304:194;
  box(24,h+4,240,107,17,ink);box(24,h,240,107,17,'#fff9ed',ink,2);
  const title=ready?['穿过云间的管道','跟着节拍起飞','看看 AI 能飞多远'][mode]:state==='dead'?(mode===TAIKO?'存活 '+(frame/60).toFixed(2)+' 秒 · '+score+' 根':'飞过了 '+score+' 根管道'):'暂停中';
  text(title,144,h+28,19);
  box(53,h+53,182,37,18,'#ffbe48',ink);
  text(ready?(mode===AI_MODE?'点击观看':'点击起飞'):state==='dead'?'再来一局':'继续飞行',144,h+71,16);
 }
 if(mode===TAIKO)drawLane(t);
}
function loop(t){
 const dt=Math.min(100,t-last);last=t;elapsed+=dt;
 while(elapsed>=1000/60){if(state==='play')step();elapsed-=1000/60}
 draw(t);requestAnimationFrame(loop);
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 const m=Number(b.dataset.m);
 if(mode===m)return;
 mode=m;
 document.querySelectorAll('nav button').forEach(a=>a.setAttribute('aria-pressed',Number(a.dataset.m)===m));
 resizeCanvas();reset();
});
c.onpointerdown=e=>{e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch{}tap()};
c.oncontextmenu=e=>e.preventDefault();
window.addEventListener('pointerup',()=>{held=false});
window.addEventListener('pointercancel',()=>{held=false});
$('#pause').onclick=pause;$('#reset').onclick=reset;
onkeydown=e=>{
 if(['Space','ArrowUp'].includes(e.code)){e.preventDefault();if(!e.repeat)tap()}
 else if(e.code==='KeyP')pause();
};
onkeyup=e=>{if(['Space','ArrowUp'].includes(e.code)){e.preventDefault();held=false}};
onblur=()=>{if(state==='play')pause()};
document.onvisibilitychange=()=>{if(document.hidden&&state==='play')pause()};
resizeCanvas();reset();requestAnimationFrame(loop);
