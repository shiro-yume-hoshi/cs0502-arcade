'use strict';
const ink='#27384c',white='#fffcf2';
let g;
function box(x,y,w,h,r,f,s='',l=2){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=f;g.fill();if(s){g.lineWidth=l;g.strokeStyle=s;g.stroke()}}
function dot(x,y,r,f){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill()}
function label(t,x,y,n,f=ink){g.font='bold '+n+'px system-ui,sans-serif';g.fillStyle=f;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y)}
function sky(t){
 let s=g.createLinearGradient(0,0,0,400);s.addColorStop(0,'#8cd3ff');s.addColorStop(1,'#fff2cc');g.fillStyle=s;g.fillRect(0,0,600,400);dot(425,79,46,'#fff3b5');dot(425,79,36,'#ffda70');
 for(let i=0;i<6;i++){let x=670-(i*263+t)%760,y=60+i*35;box(x-56,y,116,19,10,white);dot(x-18,y,19,white);dot(x+10,y,31,white)}
 for(let i=0;i<13;i++){dot(i*70-t%70,390,124+Math.cos(i)*25,'#83d0bd');dot(i*60,420,106+Math.cos(i)*17,'#44aa97')}
}
function car(x,y,p,a){
 g.save();g.translate(x,y);g.rotate(-p);
 box(-20,-29,38,22,9,'#f56c53',ink);box(-14,-26,24,13,4,'#ddfaff',ink);box(-4,-26,3,13,0,ink);
 box(-32,-19,65,15,6,'#fe6f4c',ink);box(23,-16,9,6,2,'#ffe890');
 for(let i of [-20,20]){dot(i,-6,9,ink);dot(i,-6,5,white);dot(i+Math.cos(a)*3,-6+Math.sin(a)*3,1.7,ink)}
 g.restore()
}
function coin(x,y){dot(x,y,13,'#bb7415');dot(x,y,11,'#ffcb42');box(x-2,y-7,4,14,2,'#fff7ae')}
function grid(){for(let y=0;y<10;y++)for(let x=0;x<10;x++)box(x*45,y*45,45,45,0,(x+y)%2?'#ffefd9':'#fff8ec')}
function fruit(x,y){dot(x,y+1,15,'#ec5247');dot(x-6,y-4,4,'#ffbca6');box(x,y-18,13,6,3,'#239571')}
function segment(x,y,i,d){
 box(x-20,y-20,40,40,10,i?'#46bcab':'#137d72','#106658');box(x-14,y-15,20,4,2,'#89dfc5');
 if(!i){g.save();g.translate(x,y);g.rotate(d*Math.PI/2);for(let v of [-9,9]){dot(6,v,6,'white');dot(8,v,3,ink)}g.restore()}
}
if(document.querySelector('.home')){
const canvases=document.querySelectorAll('canvas');
function preview(t){
 t=matchMedia('(prefers-reduced-motion:reduce)').matches?0:t/1000;
 g=canvases[0].getContext('2d');sky(t*10);
 for(let x of [81,412])for(let y of [-160,269]){box(x,y,82,248,6,'#60bf82','#286a58',4);box(x+9,y,12,241,5,'#bdec99');box(x-7,y<0?60:y,96,30,5,'#89d880','#286a58',4)}
 g.save();g.translate(278,170+Math.sin(t*3)*24);g.scale(2.2,2.2);
 box(-24,-18,48,36,18,'#ffc349',ink);box(-12,5,29,12,6,white);dot(12,-6,10,ink);dot(12,-6,8,'white');dot(15,-6,4,ink);box(13,1,21,9,4,'#ff7248',ink);box(-32,-4+Math.sin(t*10)*5,24,13,6,white,ink);g.restore();
 g=canvases[1].getContext('2d');sky(t*18);let road=x=>261+42*Math.sin(x/106);
 for(let x=0;x<600;x+=2){box(x,road(x),3,180,0,'#efbc7c');box(x,road(x),3,13,0,'#87bf62');box(x,road(x),3,4,0,ink)}
 for(let i=0;i<4;i++)coin(357+i*47,158-i*12+4*Math.sin(t*3+i));
 g.save();g.translate(260,road(260)-11);g.scale(2.55,2.55);car(0,0,.28,t*5);g.restore();
 g=canvases[2].getContext('2d');g.save();g.scale(1.34,1.34);grid();
 let x=246+6*Math.sin(t*3);fruit(337,111);[[x,111],[202,111],[157,111],[157,156],[157,201],[202,201],[247,201]].forEach(([x,y],i)=>segment(x,y,i,0));g.restore()
}
preview(0);if(!matchMedia('(prefers-reduced-motion:reduce)').matches)setInterval(()=>{if(!document.hidden)preview(performance.now())},65)
}
