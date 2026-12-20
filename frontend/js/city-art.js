// Canvas artwork shared by the live badge and the full city.
function citySky(day) {
  return 'radial-gradient(ellipse at 50% 60%, '+(day>=500?'#80512f, #251a36':day>=450?'#994f89, #1e133e':day>=400?'#196884, #081434':day>=365?'#392779, #080e25':day>=300?'#933659, #251438':day>=250?'#377dad, #142950':day>=200?'#344578, #160e36':day>=100?'#713856, #111935':'#235977, #0e1b33')+' 76%)';
}
function drawCity(canvas,day,t) {
const ctx=canvas.getContext('2d'),tau=Math.PI*2,scale=canvas.width/770;
const C=ctx,rand=i=>{let a=Math.sin(i*127.13+3.72)*43758;return a-Math.floor(a)};
function poly(p,col,stroke,w=1){C.beginPath();p.forEach(([x,y],i)=>i?C.lineTo(x,y):C.moveTo(x,y));if(col){C.closePath();C.fillStyle=col;C.fill()}if(stroke){C.lineWidth=w;C.strokeStyle=stroke;C.stroke()}}
function dot(x,y,r,c,h=r,a=0){C.beginPath();C.ellipse(x,y,r,h,a,0,tau);C.fillStyle=c;C.fill()}
function glow(x,y,r,c){let g=C.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');dot(x,y,r,g)}
const P=(x,y,z=0)=>[385+(x-y)*28,323+(x+y)*13-z];
function tile(x,y,z,w,d,c){poly([P(x,y,z),P(x+w,y,z),P(x+w,y+d,z),P(x,y+d,z)],c)}
function box(x,y,z,w,d,h,top,l,r){
poly([P(x,y+d,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x,y+d,z+h)],l);
poly([P(x+w,y,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x+w,y,z+h)],r);
tile(x,y,z+h,w,d,top)}
function draw(){
C.setTransform(scale,0,0,scale,0,0);C.clearRect(0,0,770,530);
const god=day>=500,space=day>=365,ice=day>=200&&!space,fest=day>=100&&!space,accent=god?'#ffe18b':ice?'#81fbfa':space?'#9aceff':'#ffbc66';
for(let i=0;i<112;i++){let x=rand(i)*770,y=rand(i+270)*490;if(x<270&&y<105)continue;dot(x,y,rand(i+41)*1.35+.2,'#cdeaff88')}
if(ice&&day<300)for(let j=0;j<110;j++){let line=[];for(let x=0;x<=770;x+=7)line.push([x,88+j*.92+35*Math.sin(x/100+t+j*.009)+13*Math.sin(x/47)]);poly(line,null,j<55?'#45ffce30':'#d369ff30',1.5)}
if(space&&!god){glow(628,101,100,'#aa75ff88');dot(628,101,45,'#baa1fc');dot(637,94,41,'#7462c9');for(let r=66;r<83;r+=4){C.beginPath();C.ellipse(628,101,r,14,-.35,0,Math.PI);C.strokeStyle='#e4cdff';C.lineWidth=2;C.stroke()}
let y=157+Math.sin(t)*8;glow(140,y+40,38,'#ffa65399');poly([[128,y+20],[140,y+65],[152,y+20]],'#ff9959');poly([[117,y+33],[121,y+8],[140,y-4],[159,y+8],[163,y+33],[140,y+19]],'#fb637e');dot(140,y,13,'#f2faff',33);dot(140,y-3,8,'#424da2');dot(138,y-5,4,'#74ecff')}
if(god){
glow(385,100,230,'#ffb35b99');
for(let i=0;i<32;i++){let a=i*tau/32+t*.07;poly([72,88+i%3*9].map(r=>[385+r*Math.cos(a),103+r*Math.sin(a)]),null,accent,2)}
for(let r of [62,66]){C.beginPath();C.arc(385,103,r,0,tau);C.strokeStyle=accent;C.stroke()}
for(let s of [-1,1])for(let i=0;i<8;i++){let x=385+s*(186-i*12),y=44+16*i+5*Math.sin(t);poly([[385,128],[x,y],[x-s*21,y+38],[385+s*36,159]],i%2?'#ffc568':'#fff0b6','#b77847')}
dot(385,91,19,'#fff7d1',22);poly([[361,76],[357,49],[375,63],[385,38],[395,63],[413,49],[409,76]],accent);poly([[385,105],[351,126],[332,202],[438,202],[419,126]],'#fff7d1');poly([[385,116],[367,140],[385,169],[403,140]],'#eba552');dot(385,140,7,'#45c8bf')}
if(fest&&day<250)for(let i=0;i<3;i++){let x=[148,535,655][i],y=[155,83,172][i],r=(t*.4+i*.34+.35)%1,c=[accent,'#ff87af','#88e7ff'][i];C.globalAlpha=1-r*.75;for(let j=0;j<20;j++){let a=j*tau/20;poly([r*48,r*68].map(k=>[x+k*Math.cos(a),y+k*Math.sin(a)+r*r*24]),null,c,2)}C.globalAlpha=1}
if(day>=70&&day<300){let x=218+(t*42+day*3)%490,y=112-x*.08;C.save();C.translate(x,y);C.rotate(-.15);poly([[-90,0],[-22,0]],null,'#ffffff55',2);poly([[-27,-10],[-18,-3],[25,-3],[34,1],[24,4],[-20,4]],'#e2f3ff');poly([[-9,0],[-19,-22],[-10,-22],[12,0],[-10,21],[-19,21]],'#8ee1ec');C.restore()}

// Balloon parade
if(day>=150&&day<200){
 for(const [x,y,r,c] of [[129,109,32,'#fa635d'],[226,63,18,'#ffab34'],[652,118,24,'#de70cf']]){
 C.save();C.translate(x+8*Math.cos(t*.42+x),y+7*Math.sin(t+x));C.scale(r/30,r/30);
 poly([[-14,24],[-6,50],[6,50],[14,24]],null,'#ffd49b',2);
 C.fillStyle='#ca7442';C.fillRect(-8,47,16,12);C.fillStyle='#ffe1a3';C.fillRect(-9,46,18,4);
 poly([[-28,12],[28,12],[9,36],[-9,36]],c);dot(0,0,30,c,31);dot(0,0,20,'#fff2bb',31);dot(0,0,10,c,31);glow(0,38,10,'#ffbe54bb');C.restore()}}
// Phoenix drones
if(day>=300&&day<365){
 C.save();C.translate(385,77+5*Math.sin(t));
 for(let s of [-1,1]){
 for(let j=0;j<5;j++){
 let w=222-j*30,h=-52+j*23+9*Math.sin(t*1.4),p=[[0,10],[s*75,-20+j*10],[s*w,h],[s*(w-38),h+24],[s*42,28+j*7],[0,36]];
 poly(p,j%2?'#ff64443d':'#ffb04244','#ffac6699',1);
 for(let i=1;i<p.length;i++){
 let [x,y]=p[i-1],[u,v]=p[i],n=Math.ceil(Math.hypot(u-x,v-y)/8);
 for(let k=0;k<n;k++){let a=x+(u-x)*k/n,b=y+(v-y)*k/n;dot(a,b,1.8+.6*Math.sin(k+t*3),j%2?'#ff875e':'#ffec98')}}}}
 glow(0,12,56,'#ffc85bd9');poly([[-12,15],[-10,-21],[0,-40],[23,-28],[6,-26],[14,16],[0,60]],'#ffde76');dot(2,-32,2,'#812326');C.restore()}
// Research satellite
if(day>=400&&day<450){
 C.save();C.translate(280+18*Math.cos(t*.3),60+9*Math.sin(t*.6));C.rotate(-.22);
 for(let s of [-1,1]){C.save();C.scale(s,1);C.fillStyle='#c2def2';C.fillRect(0,-3,90,6);
 for(let j=0;j<6;j++)for(let k=0;k<4;k++){C.fillStyle=(j+k)%2?'#3766c0':'#304997';C.fillRect(26+j*11,-20+k*10,11,10);C.strokeStyle='#8fdbff';C.strokeRect(26+j*11,-20+k*10,11,10)}C.restore()}
 C.fillStyle='#b2c5e2';C.fillRect(-17,-20,34,40);dot(0,-20,17,'#f7fbff',7);dot(0,20,17,'#657598',7);dot(0,1,9,'#324476');dot(-2,-2,5,'#98f6ff');C.restore()}
// Star gate
if(day>=450&&!god){
 glow(385,227,235,'#ffc37677');
 for(let r of [163,183,190]){C.beginPath();C.arc(385,227,r,0,tau);C.strokeStyle=r===183?'#ffd979':'#ffba7399';C.lineWidth=r===183?4:2;C.stroke()}
 for(let i=0;i<48;i++){let a=i*tau/48+t*.14;C.save();C.translate(385+174*Math.cos(a),227+174*Math.sin(a));C.rotate(a);let r=i%6===0?25:7;poly([[-r,0],[0,-r*.46],[r,0],[0,r*.46]],i%6?'#ffdd72':'#fff5ce');C.restore()}
 for(let i=0;i<70;i++){let a=rand(i)*tau,r=(rand(i+40)*164+t*28)%164;dot(385+r*Math.cos(a),227+r*Math.sin(a),1.5,'#ffda8e')}}
C.save();if(day>=300&&day<365){C.translate(385,89);C.scale(.83,.83);C.translate(-385,0)}if(god){C.translate(385,163);C.scale(.68,.68);C.translate(-385,0)}
dot(385,420,252,'#030a1e50',64);glow(385,423,155,space?'#69cfff99':'#12b8ff42');
C.save();if(space)C.translate(0,5*Math.sin(t));
box(-5.75,-5.75,-45,11.5,11.5,36,'#367397','#214369','#162d53');
box(-5.8,-5.8,-18,11.6,11.6,4,'#8cf9ed','#428fbc','#235986');
box(-5.8,-5.8,-10,11.6,11.6,10,'#508e9e','#396487','#24476c');
box(-5.45,-5.45,0,10.9,10.9,7,day<14?'#6cc59c':'#779eab','#b8d8c3','#72a2b3');
// One more illuminated tile per day, in bands of fifty.
for(let i=0;i<50;i++){let s=i%25*.44-5.45;box(i<25?s:5.81,i<25?5.81:s,-33,i<25?.32:.035,i<25?.035:.32,6,'#456981',...Array(2).fill(i<(day-1)%50+1&&day?accent:day>50?'#6489b6':'#304c70'))}
if(day>=7){for(let flip=0;flip<2;flip++){C.save();if(flip){C.translate(770,0);C.scale(-1,1)}tile(-5.4,2.48,7,10.8,1.32,'#314661');for(let i=-5;i<6;i++)tile(i,3.1,7,.43,.05,'#ced7cf');C.restore()}}
function tree(x,y,i){let [a,b]=P(x,y,7),h=10+rand(i)*13;dot(a,b,12,'#17395155',5);box(x-.06,y-.06,7,.12,.12,h,'#af875a','#6a4d48','#523d49');for(let j=0;j<3;j++){let r=13-j*2;dot(a,b-h-j*7,r,['#197978','#26978a','#59c898'][j],r*.86)}}
function tower(x,y,n,i,w=1.8){
let h=n*14,z=8+h,light=god?'#ffda85':['#90dcf2','#acacec','#78dcc9','#ffa998'][i%4],left=god?'#b0784e':['#407ca1','#6965a8','#348c92','#ad6468'][i%4];
box(x,y,7,w,w,h+1,light,left,'#273c63');
for(let f=0;f<n;f++){let a=11+14*f;for(let j=0;j<4;j++){let p=w*(.08+j*.23),q=p+w*.145;for(let side=0;side<2;side++){let pt=(v,u)=>side?P(x+w,y+v,u):P(x+v,y+w,u);poly([pt(p,a),pt(q,a),pt(q,a+7),pt(p,a+7)],rand(i*180+f*10+j+side*5)>.57?accent:side?'#45709c':'#b5f1f3')}}
box(x-.02,y-.02,a+9,w+.04,w+.04,1.4,light,light,'#5582ac')}
box(x-.06,y-.06,z,w+.12,w+.12,4,'#dbecf6',light,'#719bc5');tile(x+.1,y+.1,z+4,w-.2,w-.2,day>=250&&day<300?'#ffffff':left);
box(x+.3,y+.25,z+4,w*.44,w*.37,8,light,'#75a8b2','#416488');
if(n>=6){let [a,b]=P(x+.58,y+.52,z+12);poly([[a,b],[a,b-20]],null,'#d0edfc',2);glow(a,b-20,10,'#ff6666bb');dot(a,b-20,3,'#ff8d88')}}
if(day<14){
for(let i=0;i<80;i++){let x=rand(i+20)*10-5,y=rand(i+150)*10-5;if(day>=7&&(x>2.4||y>2.4))continue;tile(x,y,7,.16,.12,i%2?'#8bd6a8':'#54ad88')}
for(let i=0;i<day*2;i++){let x=-3.2+rand(i)*1.5,y=-1+rand(i+53)*3;dot(...P(x,y,10),2.7,i%2?'#fff894':'#fb8698')}
for(let i=0;i<day;i++){let x=-3.5+i*.55;box(x,-3,7,.11,.11,15,'#ffddac','#db995c','#b56d49');box(x,-3,14,.55,.07,4,'#ffddac','#db995c','#b56d49')}
}
if(day>0&&day<14){
let w=day<3?1.5:day<7?2:2.6,h=day<3?32:day<7?44:59,x=-w/2,y=x;
tile(-.39,w/2,7,.78,3.7,'#e0c699');box(x,y,7,w,w,h,'#ffb85d',day<7?'#bc7856':'#ffe2ae','#a65e51');
box(-.28,w/2,7,.56,.025,27,'#ffdc94','#653f49','#502f42');
if(day>=3){for(let s of [-1,1]){let k=w*.58*s;poly([P(-w*.58,k,h+8),P(w*.58,k,h+8),P(w*.58,0,h+38),P(-w*.58,0,h+38)],s>0?'#ff785b':'#fbba81')}
poly([P(w/2,-w/2,h+8),P(w/2,w/2,h+8),P(w/2,0,h+38)],'#d58565');box(-.58,-.32,h+15,.34,.34,34,'#ffe5cb','#be7062','#8d5054')}
else box(x-.1,y-.1,h+7,w+.2,w+.2,5,'#dd9b69','#824f40','#613d44');
if(day>=7)for(let k of [-.96,.55])box(k,w/2,33,.39,.02,16,'#684457','#ffe365','#684457')}
// Building locations [x,y,first day,floors]
let blocks=[[-2.5,-2.5,14,10],[0,-4.8,24,9],[-4.8,-.1,33,6],[-4.9,-4.9,43,7],[.18,-2.2,52,5],[-2.3,.15,59,4],[.25,.25,76,4],[-4.8,-2.6,85,7],[-2.45,-4.9,101,8],[3.95,-4.5,118,5],[-5,4,140,4],[4,-2.2,165,4],[-2.5,4,188,3],[4,.25,230,2],[.2,4,280,2]];
blocks.map(([x,y,start,n],i)=>({x,y,start,n,i})).sort((a,b)=>a.x+a.y-b.x-b.y).forEach(({x,y,start,n,i})=>{if(day>=start)tower(x,y,Math.min(n,day-start+1),i,i>8?1.28:1.83)});
for(let i=0;i<Math.min(20,day);i++){let k=i%2?-5.05:5.03,u=-4.55+(i%10)*.93;if(i<10&&day>=14)continue;if(day>=14&&i%2)continue;if(i>=10&&day>=118&&u<1.9)continue;tree(...(i%2?[k,u]:[u,k]),i)}
if(day>=40)for(let i=0;i<Math.min(5,1+Math.floor((day-40)/10));i++){let u=(t*1.5+i*3.81+day*.17)%9.6-4.8;C.save();if(i%2){C.translate(770,0);C.scale(-1,1)}let x=u,y=2.85;box(x,y,9,.91,.48,7,['#ff6960','#fcba49','#6fdffa'][i%3],'#ee8652','#fff6b8');box(x+.2,y+.04,16,.46,.4,5,'#ecf8ff','#5472a1','#49638e');for(let j of [.17,.73])dot(...P(x+j,y+.49,10),3,'#1d213c');C.restore()}
if(fest){
for(let s of [-1,1]){let prev;for(let i=0;i<=20;i++){let u=i*.5-5,a=s>0?P(u,5.15,65):P(5.15,u,65);a[1]+=17*Math.abs(Math.sin(i*Math.PI/10));if(i%10===0)poly([a,[a[0],a[1]+58]],null,'#795c62',3);if(prev)poly([prev,a],null,'#ebcd91',1.4);prev=a;let c=ice?(i%2?'#83fff4':'#fa9dff'):(i%2?'#ffcf67':'#ff7763');glow(a[0],a[1]+6,14,c+'99');dot(a[0],a[1]+6,4,c,ice?4:6)}}
if(ice){let x=595,y=245;poly([[x-31,y+83],[x,y],[x+31,y+83]],null,'#d4c4ff',6);for(let i=0;i<12;i++){let a=i*tau/12+t*.2,pt=v=>[x+60*Math.cos(v),y+60*Math.sin(v)];poly([[x,y],pt(a),pt(a+tau/12)],null,'#98ebff',2);dot(...pt(a),6,i%2?'#ffa6e3':'#82fdfd',8)}dot(x,y,9,'#fff5fc')}
else for(let i=0;i<9;i++){let x=i%2?95+rand(i)*112:556+rand(i)*125,y=245-((i*47+t*9)%166);glow(x,y,18,'#ff995599');dot(x,y,5,'#ffbb64',8)}
}
if(day>=250&&day<300){
for(let [x,y] of [[109,337],[661,337],[385,475]]){
 for(let s of [-1,1,0]){C.save();C.translate(x,y);C.rotate(s*.53);let h=s?42:69;poly([[-10,-5],[-12,-h*.72],[0,-h],[12,-h*.72],[10,-5],[0,2]],'#69c8ff','#e5ffff');poly([[0,-h],[12,-h*.72],[0,2]],'#edfbff');C.restore()}}
for(let i=0;i<160;i++){let x=rand(i)*770+9*Math.sin(t+i),y=(rand(i+42)*520+t*(10+rand(i)*20))%520;dot(x,y,.6+rand(i+98)*2.1,'#f1ffffc9')}}
if(space)for(let i=0;i<3;i++){let x=385+(i-1)*123,y=480-Math.abs(i-1)*56;glow(x,y,42,god?'#ffce7099':'#71eaffaa');dot(x,y,16,accent,4)}
C.restore();
C.restore();
}
draw();
}
