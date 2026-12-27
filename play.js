'use strict';
const $=s=>document.querySelector(s),race=!!$('.race'),c=$('canvas'),buttons=[...document.querySelectorAll('#pad button')],tip=$('#tip').textContent;
g=c.getContext('2d');g.scale(race?1.5:2,race?1.5:2);
const W=new Float32Array(Uint8Array.from(atob(net),b=>b.charCodeAt(0)).buffer);
function predict(v){
 let k=0;
 for(let n of [128,128,race?6:3]){
  let u=new Float32Array(n),b=k+n*v.length;
  for(let i=0;i<n;i++){let z=W[b+i];for(let j=0;j<v.length;j++)z+=v[j]*W[k++];u[i]=n===128?Math.max(0,z):z}
  v=u;k+=n
 }
 return v.indexOf(Math.max(...v))
}
let state,ai=false,best,score,reason,frames,key,wait=0,last=0,ended=0;
let snake,dir,food,queue,track,coins,obs,x,y,vx,vy,angle,air,stuck,gold,jump,course=-1;
const held=new Set(),dirs=[[1,0],[0,1],[-1,0],[0,-1]],clip=(x,m=1)=>Math.max(-m,Math.min(m,x));
function blocked(x,y,end=snake.length){return x<0||y<0||x>=10||y>=10||snake.some(([a,b],i)=>i<end&&x===a&&y===b)}
function spawn(){
 let empty=[];for(let j=0;j<10;j++)for(let i=0;i<10;i++)if(!blocked(i,j))empty.push([i,j]);
 food=empty[Math.floor(Math.random()*empty.length)];if(!food)finish('填满棋盘')
}
function snakeInput(){
 let [a,b]=snake[0],[dx,dy]=dirs[dir],[lx,ly]=dirs[(dir+3)%4],i=food[0]-a,j=food[1]-b;
 let v=[(i*dx+j*dy)/9,(i*lx+j*ly)/9,(Math.abs(i)+Math.abs(j))/20,snake.length/100];
 for(let d of [dir,(dir+3)%4,(dir+1)%4]){
  let [u,w]=dirs[d],n=0;while(n<4&&!blocked(a+(n+1)*u,b+(n+1)*w))n++;v.push(n/4,+(n===0))
 }
 for(let f of [1,0,-1])for(let l of [1,0,-1])v.push(+blocked(a+dx*f+lx*l,b+dy*f+ly*l));
 return v
}
function snakeStep(){
 if(ai)dir=(dir+[0,3,1][predict(snakeInput())])%4;else if(queue.length)dir=queue.shift();
 let [u,w]=dirs[dir],a=snake[0][0]+u,b=snake[0][1]+w,eat=a===food[0]&&b===food[1];
 if(blocked(a,b,snake.length-1))return finish('撞到了');
 snake.unshift([a,b]);frames++;
 if(eat){score++;spawn()}else snake.pop();
 if(frames>=400&&food)finish('完成 400 步')
}
function sample(t,k=0){let h=track[k],p=Math.max(0,Math.min(h.length-1.000001,t/8)),i=Math.floor(p);return h[i]+(p-i)*(h[i+1]-h[i])}
function raceInput(){
 let a=coins.find(o=>!o[2]&&o[0]>=x-40),b=obs.find(o=>o[0]>=x-40),z=sample(x);
 return [vx/700,vy/460,angle*2/Math.PI,+air,clip((y-z)/150),clip(Math.atan(sample(x,1))*4/Math.PI),1-frames/900,a?clip((a[0]-x)/800):0,a?clip((a[1]-y-15)/200):0,+!!a,b?clip((b[0]-x)/800):0,+!!b,b?Math.max(0,clip((b[0]-x)/Math.max(vx,60)/.8)):0,b?clip((b[1]-y)/100,2):0,...Array.from({length:20},(_,i)=>clip((sample(x+32*(i+1))-z)/200))]
}
function raceStep(action){
 let a=action??(ai?predict(raceInput()):jump?3:held.has(3)?4:held.has(4)?5:held.has(0)?2:held.has(2)?1:0),end='';
 jump=false;
 if(!air){
  let p=Math.atan(sample(x,1));
  if(a===3){air=true;vy=460*Math.cos(p)+vx*Math.sin(p)}
  else{vx=Math.min(700,Math.max(0,vx+((a===1?650:a===2?-1000:0)-850*Math.sin(p)-.45*vx)/60));x+=vx/60;y=sample(x);angle+=clip(p-angle,.2)}
 }
 if(air){
  angle+=(-.25+(a===4?2.6:a===5?-2.6:0))/60;vy-=1000/60;vx*=1-.45*.15/60;x+=vx/60;y+=vy/60;
  if(Math.abs(angle)>1.7)end='车身翻转';
  else if(y<=sample(x)){
   let p=Math.atan(sample(x,1));
   if(-vy>900||Math.abs(angle-p)>1.2)end='落地失稳';
   else{y=sample(x);vy=0;angle=p;air=false;vx*=.82}
  }
 }
 frames++;
 if(!end&&obs.some(o=>Math.abs(o[0]-x)<33&&y<o[1]-4))end='撞到路障';
 if(!end)for(let o of coins)if(!o[2]&&Math.abs(o[0]-x)<=26&&Math.abs(o[1]-y-15)<=30){gold++;o[2]=true}
 score=Math.floor(x/100)+gold*3;
 stuck=!air&&vx<25?stuck+1:0;
 if(end)finish(end);else if(x>=8940)finish('到达终点');else if(stuck>150)finish('停留太久');else if(frames>=900)finish('时间到')
}
function finish(msg){
 state='dead';reason=msg;ended=performance.now();held.clear();
 if(score>best){best=score;try{localStorage.setItem(key,best)}catch{}}
 $('#best').textContent='最高 '+best+' 分'
}
function reset(){
 state='ready';key=(race?'race':'snake')+(ai?'-ai':'-manual');best=0;try{best=+localStorage.getItem(key)||0}catch{}
 $('#best').textContent='最高 '+best+' 分';$('#pause').textContent='暂停';$('#tip').textContent=ai?'模型自动操作 · 点画面开始':tip;
 $('#pad').style.visibility=ai?'hidden':'visible';held.clear();wait=score=frames=0;
 if(race){
  course=(course+1)%tracks.length;track=tracks[course];coins=track[2].map(o=>o.slice());obs=track[3];x=vx=vy=gold=stuck=0;air=jump=false;y=sample(0);angle=Math.atan(sample(0,1))
 }else{snake=[[5,5],[4,5],[3,5]];dir=0;queue=[];spawn()}
}
function pause(){if(state==='play'){held.clear();jump=false;state='paused'}else if(state==='paused')state='play';else return;$('#pause').textContent=state==='paused'?'继续':'暂停'}
function start(){
 if(state==='dead'){if(performance.now()-ended<400)return;reset()}
 if(state==='paused')pause();else if(state==='ready'){state='play';wait=0}
}
function input(i){
 if(ai||state==='paused'||(race&&i>=3&&!air))return;start();if(state!=='play')return;
 if(race){if(i===1)jump=true;else held.add(i)}
 else{let d=[2,3,1,0][i];if(queue.length<2&&(d-(queue.at(-1)??dir))%2!==0)queue.push(d)}
}
function drawRace(){
 sky(x*.08);
 let offset=160-x*.68,H=t=>385-t*.68;
 g.save();g.translate(offset,385);g.scale(.68,-.68);
 g.beginPath();g.moveTo(x-260,-30);
 for(let i=x-260;i<x+690;i+=5)g.lineTo(i,sample(i));
 g.lineTo(x+690,-30);g.fillStyle='#edb570';g.fill();g.strokeStyle='#77ad59';g.lineWidth=9;g.stroke();
 for(let i=Math.floor(x/43)*43-260;i<x+690;i+=43)box(i,sample(i)-32,22,8,4,'#d39050');
 for(let [u,v] of obs)if(u>x-260&&u<x+680){box(u-15,v-51,30,51,3,'#e64e39',ink,3);box(u-15,v-23,30,10,1,white)}
 for(let [u,v,got] of coins)if(!got&&Math.abs(u-x)<680)coin(u,v);
 g.restore();
 car(160,H(y)-2,angle,x/13);
 box(16,14,568,10,5,'#fffef1');box(16,14,Math.max(4,568*x/9000),10,5,'#147d72');
 label(Math.floor(x/100)+' m',61,48,20);label('金币 '+gold,539,48,20)
}
function draw(){
 if(race)drawRace();else{
  grid();if(food)fruit(food[0]*45+22,food[1]*45+22);
  for(let i=snake.length-1;i>=0;i--)segment(snake[i][0]*45+22,snake[i][1]*45+22,i,dir)
 }
 $('#points').textContent='得分 '+score;$('#info').textContent=race?'赛道 '+(course+1)+'　'+(15-frames/60).toFixed(1)+' s':frames+' / 400 步';
 if(state==='play')return;
 let u=race?300:225,v=race?130:(state==="ready"&&food[1]<4?337:116);
 box(u-146,v-46,292,98,18,ink);box(u-146,v-51,292,98,18,white,ink,3);
 label(state==='ready'?(ai?'观看 AI 挑战':race?'长按油门出发':'滑动或按方向键出发'):state==='paused'?'已暂停':reason+' · '+score+' 分',u,v-17,23);
 label(state==='dead'?'点击再来一局':state==='paused'?'点击继续':ai?'点击开始':race?'吃金币 +3 分':'每个苹果 +1 分',u,v+19,18,'#a44125')
}
function loop(t){
 let dt=race?1000/60:100;wait+=Math.min(100,t-last);last=t;
 while(wait>=dt){if(state==='play')race?raceStep():snakeStep();wait-=dt}
 draw();requestAnimationFrame(loop)
}
buttons.forEach((b,i)=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input(i)};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>held.delete(i)
});
let origin;
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);origin=[e.clientX,e.clientY];if(ai||race||state==='paused'||state==='dead')start()};
c.onpointerup=e=>{
 if(!origin||ai||race)return;
 let a=e.clientX-origin[0],b=e.clientY-origin[1];origin=null;
 if(Math.max(Math.abs(a),Math.abs(b))>12)input(Math.abs(a)>Math.abs(b)?(a>0?3:0):(b>0?2:1));else start()
};
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{if(ai===!!i)return;ai=!!i;document.querySelectorAll('nav button').forEach((a,j)=>a.setAttribute('aria-pressed',i===j));reset()});
const map=race?{ArrowDown:0,KeyS:0,Space:1,ArrowUp:2,KeyW:2,ArrowLeft:3,ArrowRight:4}:{ArrowLeft:0,KeyA:0,ArrowUp:1,KeyW:1,ArrowDown:2,KeyS:2,ArrowRight:3,KeyD:3};
onkeydown=e=>{if(e.code in map){e.preventDefault();if(!e.repeat)input(map[e.code])}else if(!e.repeat&&e.code==='KeyP')pause()};
onkeyup=e=>held.delete(map[e.code]);
$('#pause').onclick=pause;$('#reset').onclick=reset;
onblur=()=>{if(state==='play')pause()};document.onvisibilitychange=()=>{if(document.hidden&&state==='play')pause()};
reset();requestAnimationFrame(loop);
for(let b of document.querySelectorAll('footer button,nav button')){
 const fn=b.onclick;b.onclick=e=>{if(e.detail===0)fn()};
 b.onpointerdown=e=>{e.preventDefault();fn()}
}
