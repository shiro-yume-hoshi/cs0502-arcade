'use strict';
const $=s=>document.querySelector(s),c=$('canvas'),g=c.getContext('2d'),ink='#27384c',W=new Float32Array(Uint8Array.from(atob(weights),b=>b.charCodeAt(0)).buffer);
g.scale(3,3);
const A=new Float32Array(128),B=new Float32Array(128),Q=new Float32Array(2);
function layer(x,y,p,relu=true){
 let b=p+x.length*y.length;
 for(let j=0;j<y.length;j++){
  let v=W[b+j];for(let k=0;k<x.length;k++)v+=x[k]*W[p++];
  y[j]=relu?Math.max(v,0):v;
 }
}
function decide(){
 let p=pipes.find(o=>o.x+52>=60);
 layer([y/512,vy/10,(p.x-70)/288,p.mid/512],A,0);layer(A,B,640);layer(B,Q,17152,false);
 return Q[1]>Q[0];
}
let mode=0,state,y,vy,pipes,score,flap,frame,signal,best=0,elapsed=0,last=0,deadAt;
const pipe=x=>({x,mid:95+Math.random()*282,passed:false});
function reset(){
 y=256;vy=score=frame=signal=elapsed=0;state='ready';pipes=[pipe(288)];flap=false;
 try{best=Number(localStorage.getItem('sky-best-'+mode))||0}catch{}
 $('#best').textContent='最高 '+best+' 根';$('#pause').textContent='暂停';
 $('#hint').textContent=['轻触画面或按空格','红色「拍」时点一下','模型自动控制'][mode];
}
function tap(){
 if(state==='dead'&&performance.now()-deadAt<420)return;
 if(state==='paused')return pause();
 if(state==='dead')reset();
 if(state==='ready')state='play';
 if(mode!==2)flap=true;
}
function pause(){if(state==='play')state='paused';else if(state==='paused')state='play';else return;$('#pause').textContent=state==='paused'?'继续':'暂停'}
function step(){
 let ai=mode&&decide();
 signal=ai?10:Math.max(0,signal-1);
 if(mode===2?ai:flap)vy=-6.5;
 flap=false;vy=Math.min(10,vy+.4);y+=vy;frame++;
 if(y<10){y=10;vy=0}
 for(let p of pipes)p.x-=2.2;
 if(pipes.at(-1).x<=118)pipes.push(pipe(pipes.at(-1).x+170));
 pipes=pipes.filter(p=>p.x+52>0);
 for(let p of pipes)if(!p.passed&&p.x+52<70){score++;p.passed=true}
 if(y>=462||pipes.some(p=>p.x<80&&p.x+52>60&&Math.abs(y-p.mid)>45)){
  state='dead';deadAt=performance.now();
  if(score>best){best=score;$('#best').textContent='最高 '+best+' 根';try{localStorage.setItem('sky-best-'+mode,best)}catch{}}
 }
}
function box(x,y,w,h,r,f,s='',l=1.7){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=f;g.fill();if(s){g.lineWidth=l;g.strokeStyle=s;g.stroke()}}
function dot(x,y,r,f){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill()}
function text(t,x,y,n,f=ink){g.font='bold '+n+'px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=f;g.fillText(t,x,y)}
let sky=g.createLinearGradient(0,0,0,470);sky.addColorStop(0,'#86cff9');sky.addColorStop(1,'#ffefd4');
function draw(t){
 g.fillStyle=sky;g.fillRect(0,0,288,512);
 dot(226,80,32,'#ffeca4');dot(226,80,26,'#ffda74');
 for(let i=0;i<7;i++){
 let x=340-((i*173+frame*.22)%420),h=42+i*55;
 box(x-29,h,68,13,7,'#fffdfa');dot(x,h,17,'#fffdfa');dot(x+18,h,11,'#fffdfa')
 }
 for(let i=-1;i<8;i++){dot(i*54-frame*.35%54,466,57+i%3*8,'#80cfbb');dot(i*54-frame*.45%54,493,49+i%2*15,'#41a897')}
 for(let p of pipes){
 for(let [a,b,lip] of [[-6,p.mid-55,p.mid-72],[p.mid+55,480,p.mid+55]]){
 let x=p.x;box(x+3,a,46,b-a,3,'#65bd85','#286a58');box(x+8,a,7,b-a,2,'#a8e492');box(x,lip,52,17,4,'#81d48d','#286a58');box(x+5,lip+3,39,3,1,'#b7ed9c')
 }}
 box(-2,472,292,45,0,'#edbb79',ink);box(-2,472,292,11,0,'#abdb72',ink);
 for(let i=0;i<14;i++)box(i*25-frame*2.2%25,492,13,5,2,'#cf945c');
 let Y=y+(state==='ready'?Math.sin(t/260)*5:0);
 g.save();g.translate(70,Y);g.rotate(vy*.05);box(-13,-11,26,22,10,'#ffbe42',ink);box(-8,2,19,8,4,'#fff5d6');dot(6,-4,6,ink);dot(6,-4,5,'white');dot(8,-4,2,ink);box(7,0,12,5,2,'#ff714b',ink,1.2);box(-17,-2+Math.sin(frame*.55)*3,14,8,4,'#fff7d7',ink,1.3);g.restore();
 if(mode===1&&state==='play'){let h=Y<52?Y+31:Y-32;box(50,h-11,40,22,10,signal?'#b33227':'#00675d');text(signal?'拍 ↑':'等',70,h,13,'white')}
 box(113,14,62,33,15,'#fffaf0',ink);text(score,144,30,21);
 if(state!=='play'){
 let ready=state==='ready',h=ready?304:194;
 box(24,h+4,240,107,17,ink);box(24,h,240,107,17,'#fff9ed',ink,2);
 text(ready?['穿过云间的管道','跟着教练飞','看看 AI 能飞多远'][mode]:state==='dead'?'飞过了 '+score+' 根管道':'暂停中',144,h+28,19);
 box(53,h+53,182,37,18,'#ffbe48',ink);
 text(ready?(mode===2?'点击观看':'点击起飞'):state==='dead'?'再来一局':'继续飞行',144,h+71,16)
 }
}
function loop(t){elapsed+=Math.min(100,t-last);last=t;while(elapsed>=1000/60){if(state==='play')step();elapsed-=1000/60}draw(t);requestAnimationFrame(loop)}
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{if(mode===i)return;mode=i;document.querySelectorAll('nav button').forEach((a,j)=>a.setAttribute('aria-pressed',j===i));reset()});
c.onpointerdown=e=>{e.preventDefault();tap()};$('#pause').onclick=pause;$('#reset').onclick=reset;
onkeydown=e=>{if(['Space','ArrowUp'].includes(e.code)){e.preventDefault();if(!e.repeat)tap()}if(e.code==='KeyP')pause()};
document.onvisibilitychange=()=>{if(document.hidden&&state==='play')pause()};
reset();requestAnimationFrame(loop);
