'use strict';
// ============================================================
//  Cidade da Fonte que sobe ao céu (pedido do Sato, 2027-01-01): o desenho vivo da Cidade. js/cidade.js cuida de andar, dos lugares e do online.
//  Arte em img/cidade/fonte (camadas do Sato, já sem a água pintada); água, fogo, fumaça, bandeiras, nuvens e magia são feitos aqui.
//  Medidas em unidades da arte (2576 x 1725); o mundo da Cidade é E vezes isso. t em segundos.
// ============================================================
const CidadeViva = (() => {
const E=1.5,K=2688/2576,DY=306,IW=2576,IH=1725,R=Math.random,S=Math.sin,C=Math.cos,PI=Math.PI,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,suave=t=>t*t*(3-2*t);
const nova=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);const g=c.getContext('2d');return[c,g]};
const poli=(g,p)=>{g.beginPath();p.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath()};
// recortes de pecas.webp: [x,y,largura,altura na imagem, x,y,largura,altura na cidade, extra]
const PECAS={"band":[[998,628,43,29,178,771,41,27,1],[1395,628,30,21,225,783,28,20,1],[1045,628,42,29,258,753,40,27,1],[1091,628,40,28,344,752,38,26,1],[1183,628,40,24,506,757,38,23,1],[1265,628,44,23,585,760,42,22,1],[1313,628,43,22,642,773,41,21,1],[1429,628,30,21,1804,449,28,20,0],[1360,628,31,22,1837,444,29,21,0],[1227,628,34,24,1875,444,32,23,0],[1135,628,44,26,1964,393,42,24,0],[1463,628,31,21,2025,478,29,20,0],[1498,628,34,21,2062,476,32,20,0]],"arv":[[1902,364,34,84,765,732,32,80],[1232,364,35,106,950,878,33,101],[2004,364,36,82,163,908,34,78],[972,628,22,57,853,610,21,54],[679,628,23,62,392,615,22,59]],"trep":[[870,364,157,117,775,368,150,112],[303,628,86,69,1040,376,82,66],[153,628,71,78,1452,376,68,74],[228,628,71,78,537,698,68,74],[393,628,88,69,777,690,84,66],[0,628,65,82,958,693,62,78],[1940,364,60,84,1552,693,57,80],[890,628,78,59,1708,693,74,56],[1271,364,110,101,1833,693,105,96],[1569,364,117,96,658,1018,112,92],[1690,364,101,96,921,1012,96,92],[1475,364,90,99,1560,1012,86,94],[1385,364,86,101,1915,1022,82,96],[1795,364,103,88,2100,1030,98,84],[69,628,80,80,234,1012,76,76]],"varal":[[485,628,190,69,838,498,182,66,4],[1031,364,197,117,1632,440,188,112,2],[706,628,180,61,1740,1042,172,58,4]],"barco":[264,364,178,222],"roda":[1676,0,280,280],"TJ":[1538,0,134,323],"pedra":[444,0,466,344,1066,1071,446,329],"giro":[0,364,260,260],"nuv":[[0,0,440,360],[446,364,420,190],[914,0,620,340]]};
let ceu,base,band,arv,trep,varal,barco,roda,TJ,pedra,giro,nuv,pronta=false,g,W=1,H=1,ve=()=>true,luzes=()=>{},passaNuvem=()=>{},V={cx:0,cy:0,vw:1,vh:1,z:1};
const PR=g=>{g.beginPath();g.ellipse(165.5,1022+DY,29.5,64,0,0,7);g.clip();poli(g,[[120,940+DY],[210,940+DY],[210,1040+DY],[196,1044+DY],[137,1076+DY],[120,1076+DY]]);g.clip()};
const JX=1090,JY=270,JW=400,JH=960,[JC,JG]=nova(JW*K,JH*K);
// braço de água do Portal: desenhado à parte, como o jato, e reaproveitado entre um desenho e outro
const AX=1130,AY=80,AW=320,AH=410,AK=K*1.5,[AC,AG]=nova(AW*AK,AH*AK);
// leve: aparelho lento. Menos gotas e fios (QT) e água refeita menos vezes por segundo (PA = intervalo)
let QT=1,PA=1/31,tJ=-9,tA=-9,jy0=0,jy1=0;
const quedas=[[1043,712,15,190],[1528,712,13,190],[1044,1030,15,250],[1535,1030,13,240],[193,1020,12,180],[2328,1018,12,235],[2387,1014,9,185]];
const BR=(()=>{const P=[[1289,470,67],[1289,432,67],[1289,392,66],[1290,358,63],[1299,324,55],[1323,291,45],[1346,255,37],[1351,215,33],[1334,178,30],[1302,157,28],[1266,157,26],[1236,177,24],[1221,209,22],[1224,245,20.5],[1244,274,19],[1273,287,17],[1302,278,15],[1320,255,13],[1321,228,11.5],[1306,208,10],[1284,204,8.5],[1267,217,7],[1266,236,5.5],[1278,246,4],[1289,238,2]],B=[];let d=0;
for(let i=1;i<P.length-2;i++)for(let j=0;j<12;j++){const u=j/12,c=k=>{const[a,b,e,f]=[P[i-1][k],P[i][k],P[i+1][k],P[i+2][k]];return .5*(2*b+(e-a)*u+(2*a-5*b+4*e-f)*u*u+(3*b-a-3*e+f)*u*u*u)};B.push({x:c(0),y:c(1),w:c(2)})}
B.forEach((o,i)=>{const a=B[Math.max(0,i-2)],b=B[Math.min(B.length-1,i+2)],l=Math.hypot(b.x-a.x,b.y-a.y);o.tx=(b.x-a.x)/l;o.ty=(b.y-a.y)/l;o.nx=-o.ty;o.ny=o.tx;o.s=d;const q=B[i+1];o.d=q?Math.hypot(q.x-o.x,q.y-o.y):0;d+=o.d});return B})();
const puf=(()=>{const[c,g]=nova(64,64);const q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(236,232,236,.55)');q.addColorStop(.55,'rgba(226,222,230,.28)');q.addColorStop(1,'rgba(220,216,228,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return c})();
const luz=c=>{const[a,g]=nova(128,128),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,`rgba(${c},1)`);q.addColorStop(.35,`rgba(${c},.38)`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.fillRect(0,0,128,128);return a},Lq=luz('255,176,80'),La=luz('130,220,255'),Ls=luz('255,232,170');
let gota=[],fag=[],fum=[];const passa=(a,dt,f)=>{for(const o of a){o.t+=dt;f(o,1-o.t/o.l)}return a.filter(o=>o.t<o.l)};
const img=n=>new Promise((ok,erro)=>{const i=new Image();i.onload=()=>(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(()=>ok(i));i.onerror=()=>erro(new Error(n));i.src='img/cidade/fonte/'+n+'.webp?v=1'});
function carrega(){return Promise.all(['ceu','base','pecas'].map(img)).then(([a,b,p])=>{ceu=a;base=b;
 const tira=(r,x)=>{const[c,q]=nova(r[2],r[3]);q.drawImage(p,r[0],r[1],r[2],r[3],0,0,r[2],r[3]);return{c,x:r[4],y:r[5],w:r[6],h:r[7],[x]:r[8]}},T=(k,x)=>PECAS[k].map(r=>tira(r,x));
 band=T('band','d');arv=T('arv');trep=T('trep');varal=T('varal','a');nuv=T('nuv').map(o=>o.c);pedra=tira(PECAS.pedra);[barco,roda,TJ,giro]=['barco','roda','TJ','giro'].map(k=>tira(PECAS[k]).c);pronta=true})}
// tudo o que fica atrás dos jogadores. cx, cy, vw, vh: o pedaço visto; z: pontos da tela por unidade
function fundo(G,t,dt,w,h,cx,cy,vw,vh,z){g=G;W=w;H=h;V={cx,cy,vw,vh,z};
 ve=(x,y,w,h)=>x<cx+vw&&x+w>cx&&y<cy+vh&&y+h>cy;const brilho=luzes=(q,x,y,r,a)=>{if(!ve(x-r,y-r,2*r,2*r))return;g.globalCompositeOperation='lighter';g.globalAlpha=cl(a);g.drawImage(q,x-r,y-r,2*r,2*r);g.globalAlpha=1;g.globalCompositeOperation='source-over'};
 // céu
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;const s=Math.max(W/IW*1.12*(1+Math.min(4,z*IW/W-1)*.16),H/1449*1.06),sw=IW*s,sh=1449*s,ox=-(sw-W)*(vw<IW-1?cx/(IW-vw):.5),oy=-(sh-H)*(cy/(IH-vh));g.drawImage(ceu,ox,oy,sw,sh);
 const sx=ox+1288*s,sy=oy+240*s;g.globalCompositeOperation='lighter';for(let i=0;i<14;i++){const a=i*PI*2/14+t*.035+S(i*5)*.14,l=900*s*(1+.2*S(i*3)),b=.035+.012*(i%3),al=.10+.09*S(t*.8+i*2.1);const q=g.createRadialGradient(sx,sy,60*s,sx,sy,l);q.addColorStop(0,`rgba(255,225,140,${al})`);q.addColorStop(1,'rgba(255,225,140,0)');g.fillStyle=q;g.beginPath();g.moveTo(sx,sy);g.lineTo(sx+C(a-b)*l,sy+S(a-b)*l);g.lineTo(sx+C(a+b)*l,sy+S(a+b)*l);g.fill()}const ps=300*s*(1+.06*S(t*1.3));g.globalAlpha=.4;g.drawImage(Ls,sx-ps,sy-ps,ps*2,ps*2);g.globalAlpha=1;g.globalCompositeOperation='source-over';
 // nuvens, barcos e pássaros, cada um na sua distância
 const longe=f=>g.setTransform(z,0,0,z,-(cx*f+(1-f)*(IW-vw)/2)*z,-(cy*f+(1-f)*(IH-vh)/2)*z);
 const nuvem=passaNuvem=(n,x0,y,e,v,a)=>{const c=nuv[n],w=c.width*e,x=((x0+t*v+w)%(IW+w*2)+IW+w*2)%(IW+w*2)-w;g.globalAlpha=a;g.drawImage(c,x,y,w,c.height*e);g.globalAlpha=1};
 longe(.45);nuvem(1,300,560,1.1,16,.75);nuvem(0,1500,430,.8,13,.6);nuvem(2,2300,690,.8,18,.7);nuvem(1,1100,830,1.3,22,.7);
 const nave=(x,y,e,v,a,vira)=>{g.save();g.translate(x,y+S(t*1.1+e*9)*6);g.rotate(S(t*.9+e*5)*.03);g.scale(vira?-e:e,e);g.globalAlpha=a;g.drawImage(barco,-85,-106,170,212);g.restore()};
 longe(.6);nave(90+t*44,330+S(t*.3)*12,.62,0,.92,0);nave(2560-t*36,250,.45,0,.8,1);
 longe(.75);nuvem(2,500,960,1.1,34,.8);nuvem(0,1900,880,1,30,.75);
 const bando=(x0,y0,vx,n,e)=>{for(let i=0;i<n;i++){const d=Math.ceil(i/2)*(i%2?1:-1),x=x0+vx*t-Math.abs(d)*26*Math.sign(vx)+S(t+i)*5,y=y0+d*13+Math.abs(d)*5+S(t*.9+i*1.7)*7,b=S(t*9+i*1.3)*(S(t*.7+i)>-.3?1:.15),a=11*e;g.fillStyle='rgba(58,52,84,.82)';g.beginPath();g.moveTo(x-a,y-b*a*.75);g.quadraticCurveTo(x-a*.45,y-b*a*.5-3*e,x,y);g.quadraticCurveTo(x+a*.45,y-b*a*.5-3*e,x+a,y-b*a*.75);g.quadraticCurveTo(x+a*.4,y-b*a*.25+1,x,y+2.6*e);g.quadraticCurveTo(x-a*.4,y-b*a*.25+1,x-a,y-b*a*.75);g.fill()}};
 bando(-80,560,105,7,1.15);bando(2500,150,-80,5,.9);bando(-1750,300,112,7,1);
 g.setTransform(z,0,0,z,-cx*z,-cy*z);
 // roda d'água atrás do aro
 if(ve(60,1230,160,220)){g.save();PR(g);g.translate(165.5,1022+DY);g.scale(29.5/64,1);g.rotate(-t*.9);g.drawImage(roda,-65,-65,130,130);g.restore()}
 for(const o of arv)if(ve(o.x-5,o.y,o.w+10,o.h)){const v=S(t*1.5+o.x*.01)*.6+S(t*2.7+o.x)*.3;for(let y=0;y<o.h;y+=2){const f=1-y/o.h;g.drawImage(o.c,0,y*K,o.w*K,2*K,o.x+v*f*f*6,o.y+y,o.w,2.3)}}
 g.drawImage(base,0,0,IW,IH);
 // portal
 if(ve(1160,110,256,250)){g.save();g.beginPath();g.arc(1288,234,118,0,7);g.clip();g.translate(1288,234);g.rotate(-t*.9);g.drawImage(giro,-130,-130,260,260);g.rotate(t*1.5);g.globalAlpha=.28;g.drawImage(giro,-105,-105,210,210);g.restore();g.save();g.beginPath();g.rect(1150,90,280,258);g.clip();g.lineCap='round';for(let i=0;i<40;i++){const a=i/40*2*PI-t*1.3,m=.5+.5*S(i*PI*2/40*7);g.strokeStyle=`rgba(${lerp(70,205,m)|0},${lerp(165,244,m)|0},${lerp(208,255,m)|0},.8)`;g.lineWidth=11;g.beginPath();g.arc(1288,234,122,a,a+.17);g.stroke()}for(let i=0;i<72*QT;i++){const a=i*2.399-t*(1.1+i%4*.16),R1=115+i%6*2.1;g.strokeStyle=i%3?`rgba(226,250,255,${.45+.2*S(t*3+i)})`:'rgba(74,170,212,.55)';g.lineWidth=1.4+i%3*.9;g.beginPath();g.arc(1288,234,R1,a,a+.2+i%5*.05);g.stroke()}g.restore();brilho(Ls,1288,234,120,.13+.07*S(t*2))}
 for(const[x,c]of[[1140,0],[1437,1]])brilho(La,x,237,26,.45+.35*S(t*2.4+c));
 for(let i=0;i<34*QT;i++){const a=i*2.4+t*(.25+i%3*.08),q=(t*.16+i*.137)%1,r=lerp(210,40,q);brilho(i%3?Ls:La,1288+C(a)*r,234+S(a)*r*.95,5+i%4,S(q*PI)*.9)}
 const riacho=(pts,id)=>{const X=u=>{const k=u*(pts.length-1),i=Math.min(pts.length-2,k|0),f=k-i;return[lerp(pts[i][0],pts[i+1][0],f),lerp(pts[i][1],pts[i+1][1],f)]};g.lineCap='round';for(let i=0;i<20;i++){const[a,b]=X(i/20),[c,d]=X((i+1)/20),l=3+i*.16+S(i*.9-t*9+id)*.8;g.strokeStyle=`rgba(150,212,240,${.75*cl(i/6)})`;g.lineWidth=l*1.7;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}for(let j=0;j<12;j++){const u=(t*.9+j/12)%1,[a,b]=X(u),[c,d]=X(Math.min(1,u+.1)),o=j%3*1.8-1.8;g.strokeStyle=`rgba(244,253,255,${.85*S(u*PI)})`;g.lineWidth=1.3;g.beginPath();g.moveTo(a,b+o);g.lineTo(c,d+o);g.stroke()}};
 if(ve(170,980,160,60))riacho([[305,1000],[262,1005],[215,1010],[195,1017],[193,1026]],0);if(ve(2200,980,210,60)){riacho([[2215,994],[2262,1000],[2306,1008],[2326,1016],[2328,1026]],2);riacho([[2290,990],[2340,998],[2374,1006],[2386,1014],[2387,1022]],4)}
 quedas.forEach(([x,y,l,h],i)=>{if(!ve(x-30,y-10,60,h+50))return;const lg=(u,o)=>l*(.9+.22*u+.10*S(u*13-t*12+i+o)+.07*S(u*29-t*25+i*2+o)),Y=u=>y+h*u,c=g.createLinearGradient(0,y,0,y+h);c.addColorStop(0,'rgba(214,241,252,.95)');c.addColorStop(.12,'rgba(128,198,236,.9)');c.addColorStop(.6,'rgba(142,206,240,.72)');c.addColorStop(1,'rgba(190,230,250,0)');
  g.fillStyle=c;g.beginPath();for(let k=0;k<=30;k++)g.lineTo(x-lg(k/30,0),Y(k/30));for(let k=30;k>=0;k--)g.lineTo(x+lg(k/30,4),Y(k/30));g.fill();g.lineCap='round';
  for(let j=0;j<34;j++){const u=(t*(.95+j%4*.09)+j*.618)%1,f=u*(.55+.45*u),f2=Math.min(1,f+.10+j%5*.03),o=S(j*2.4)*.86,a=cl((1-u)*2.4);g.strokeStyle=j%4==3?`rgba(58,138,190,${.42*a})`:`rgba(246,254,255,${(.45+j%3*.2)*a})`;g.lineWidth=1.2+j%3*.9;g.beginPath();g.moveTo(x+o*lg(f,0),Y(f));g.lineTo(x+o*lg(f2,0),Y(f2));g.stroke()}
  for(let j=0;j<14;j++){const u=(t*1.05+j*.29)%1;g.fillStyle=`rgba(235,250,255,${.85*S(u*PI)})`;g.beginPath();g.ellipse(x+S(j*3)*(l+u*9),y+h*(.55+u*.52),1+j%2*.6,2.4,0,0,7);g.fill()}for(let j=0;j<4;j++){const u=(t*.5+j/4)%1;brilho(La,x+S(j*4+t)*8,y+h*(.84+u*.18),16+u*16,.15*S(u*PI))}});
 // fonte: água toda nova; a pedra pintada entra por cima
 if(ve(1040,1040,500,370)){const el=(x,y,a,b)=>{g.beginPath();g.ellipse(x,y,a,b,0,0,7)};g.lineCap='round';
 g.lineWidth=10;g.strokeStyle='#1c1815';el(1288,1298,179,36);g.stroke();g.lineWidth=7;g.strokeStyle='#d3bf94';g.stroke();
 const po=g.createRadialGradient(1288,1306,10,1288,1299,175);po.addColorStop(0,'#a9e2f4');po.addColorStop(.45,'#5db4dc');po.addColorStop(1,'#2c74a8');el(1288,1299,174,32);g.fillStyle=po;g.fill();g.save();g.clip();
 for(let i=0;i<20;i++){const u=(t*.55+i*.271)%1,d=[-124,-78,-14,62,118,-104,16,80][i%8];g.strokeStyle=`rgba(232,250,255,${.75*(1-u)*cl(u*8)})`;g.lineWidth=1.8;el(1288+d,1308-Math.abs(d)*.07,4+u*42,1+u*8);g.stroke()}
 for(let i=0;i<46*QT;i++){const a=i*2.4+t*(i%2?.5:-.42),k=Math.sqrt((i+.5)/46),x=1288+C(a)*170*k,y=1299+S(a)*30*k,l=13+7*S(t*2.3+i*2);g.fillStyle=i%3?`rgba(190,236,252,${.2+.13*S(t*3+i*1.3)})`:`rgba(30,104,160,${.24+.12*S(t*2.4+i)})`;el(x,y,l,2.2+l*.12);g.fill()}
 for(let i=0;i<26;i++){const x=1120+(i*61+t*(i%2?16:-13)+3360)%336,y=1274+i*17%50,l=6+4*S(t*2+i);g.strokeStyle=`rgba(240,253,255,${.28+.24*S(t*2.6+i*1.7)})`;g.lineWidth=1.4;g.beginPath();g.moveTo(x-l,y);g.quadraticCurveTo(x,y-1.6,x+l,y);g.stroke()}g.restore();
 // haste e taças por trás da pedra pintada (tapam os vãos que a água antiga deixou)
 const taca=(y,a,b,fy,fa)=>{g.beginPath();g.moveTo(1288-a,y);g.bezierCurveTo(1288-a*.92,y+(fy-y)*.55,1288-fa*1.7,y+(fy-y)*.8,1288-fa,fy);g.lineTo(1288+fa,fy);g.bezierCurveTo(1288+fa*1.7,y+(fy-y)*.8,1288+a*.92,y+(fy-y)*.55,1288+a,y);g.closePath();const c=g.createLinearGradient(1288-a,0,1288+a,0);c.addColorStop(0,'#5f5d5e');c.addColorStop(.35,'#8b8984');c.addColorStop(.65,'#8b8984');c.addColorStop(1,'#58565a');g.fillStyle=c;g.fill();g.strokeStyle='#1b1715';g.lineWidth=2.4;g.stroke();el(1288,y,a,b);g.fillStyle='#d3bf94';g.fill();g.stroke();el(1288,y-1,a-6,b-3.4);const w=g.createLinearGradient(0,y-b,0,y+b);w.addColorStop(0,'#4fa6d2');w.addColorStop(1,'#a6e2f5');g.fillStyle=w;g.fill();g.save();g.clip();for(let i=0;i<7;i++){const u=(t*.8+i/7)%1;g.strokeStyle=`rgba(240,253,255,${.8*(1-u)})`;g.lineWidth=1.5;el(1288,y,u*a,u*b);g.stroke()}g.restore()};
 const hs=g.createLinearGradient(1262,0,1314,0);hs.addColorStop(0,'#66625f');hs.addColorStop(.5,'#a09a8e');hs.addColorStop(1,'#5f5b5a');g.fillStyle=hs;g.fillRect(1264,1240,48,66);g.fillRect(1276,1150,24,44);
 taca(1202,113,16,1248,37);g.fillRect(1276,1150,24,46);taca(1124,54,8.5,1150,15);
 g.drawImage(pedra.c,pedra.x,pedra.y,pedra.w,pedra.h);
 }
 // jato: nada fica parado, nem a borda
 if(ve(1060,340,460,900)){const onda=(y,l)=>(S(y*.031+t*10+l)*3.2+S(y*.083+t*25+l*2)*1.7+S(y*.013+t*4.6+l*3)*3)*cl((1215-y)/120,.25)*cl((y-428)/120,.04),larg=y=>{const pe=cl((y-1075)/130),a=suave(cl((600-y)/190));return 65+36*pe*pe+2*a},meio=y=>1289+S(y*.011+t*3.4)*3.5*cl((1200-y)/160)*cl((y-400)/120);
 // fitas em espiral que sobem junto
 const fitas=fr=>{for(let f=0;f<4;f++){let A=[],B=[];const solta=()=>{if(A.length>2){for(const[e,c]of[[1.8,'rgba(120,212,240,.38)'],[1,fr?'rgba(222,248,255,.74)':'rgba(150,215,238,.7)']]){g.fillStyle=c;g.beginPath();A.forEach((p,i)=>{const m=(p[1]+B[i][1])/2,h=(B[i][1]-p[1])/2*e;i?g.lineTo(p[0],m-h):g.moveTo(p[0],m-h)});for(let i=B.length-1;i>=0;i--){const m=(A[i][1]+B[i][1])/2,h=(B[i][1]-A[i][1])/2*e;g.lineTo(B[i][0],m+h)}g.fill()}}A=[];B=[]};
  for(let y=1180;y>455;y-=5){const a=y*.0128+t*4.2+(f%2)*PI+(f>1?.34+.1*S(y*.02+t*6):0),fx=Math.pow(cl(S(y*.0085+t*2.79+f*2.2)*.9+.35),.7)*cl((1180-y)/90)*cl((y-455)/70);if((C(a)>-.06)!==fr||fx<.03){solta();continue}const x=meio(y)+S(a)*(larg(y)+13+S(y*.02+t*6)*4),e=(f>1?1.5:7.5*(.55+.45*S(y*.021+t*6.9+f*3)))*fx;A.push([x,y-e]);B.push([x,y+e])}solta()}};
 fitas(false);
 // braço de água: a boca do jato dobra, entra no portal e enrola até o centro
 const braco=()=>{const n=BR.length,M=TJ.height,Z=TJ.width,on=(i,c)=>S(i*.17-t*14+c)*1.5*cl(i/20);g.save();
  for(const[e,c]of[[1.2,'rgba(232,251,255,.5)'],[1.08,'rgba(36,118,156,.6)']]){g.fillStyle=c;g.beginPath();for(let i=0;i<n;i++){const o=BR[i],h=o.w*(1+(e-1)*cl(i/40))+on(i,0);g.lineTo(o.x-o.nx*h,o.y-o.ny*h)}for(let i=n-1;i>=0;i--){const o=BR[i],h=o.w*(1+(e-1)*cl(i/40))+on(i,2);g.lineTo(o.x+o.nx*h,o.y+o.ny*h)}g.fill()}
  for(let i=0;i<n-1;i++){const o=BR[i],v=Math.min(M-5,((((432-JY-o.s*1.15)+t*350)*K)%M+M)%M);g.save();g.transform(o.nx,o.ny,-o.tx,-o.ty,o.x,o.y);g.globalAlpha=cl((n-i)/46);g.drawImage(TJ,0,v,Z,4,-o.w-on(i,0),-o.d-1.3,o.w*2+on(i,0)+on(i,2),o.d+2.6);g.restore()}
  g.lineCap='round';g.lineJoin='round';
  for(let i=0;i<66*QT;i++){const u=(t*(.5+i%5*.04)+i*.618)%1.12,k=S(i*2.4)*.93,a=Math.max(0,u-.06-i%4*.025),b=Math.min(1,u);if(b-a<.01)continue;const e=S(cl(u/1.12)*PI);g.beginPath();for(let j=0;j<=14;j++){const o=BR[Math.min(n-1,lerp(a,b,j/14)*(n-1)|0)];g.lineTo(o.x+o.nx*o.w*k,o.y+o.ny*o.w*k)}g.strokeStyle=i%4==3?`rgba(30,116,162,${.45*e})`:`rgba(250,255,255,${(.4+i%3*.2)*e})`;g.lineWidth=(1.3+i%4*1.1)*(1-.6*b);g.stroke()}
  for(const sd of[-1,1]){g.strokeStyle='rgba(246,254,255,.85)';const q=44;for(let a=0;a<n-1;a+=q){if(sd<0&&a==q)continue;g.globalAlpha=1-.45*a/n;g.lineWidth=3.4*(1-a/n)+.8;g.beginPath();for(let i=a;i<=Math.min(n-1,a+q,sd<0&&!a?33:n);i++){const o=BR[i],h=sd*(o.w-1+on(i,sd<0?0:2));g.lineTo(o.x+o.nx*h,o.y+o.ny*h)}g.stroke()}}
  g.restore()};
 if(Math.abs(t-tJ)>=PA||cy<jy0||cy+vh>jy1){tJ=t;jy0=cy-70;jy1=cy+vh+70;const q=JG,M=TJ.height,Z=TJ.width;q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.globalAlpha=1;q.clearRect(0,0,JC.width,JC.height);
 for(let p=Math.max(0,Math.floor((jy0-JY)*K/2)*2),fim=Math.min(JC.height,(jy1-JY)*K);p<fim;){const y=JY+p/K,ps=(y<620||y>1060?1:2)*(QT<1?2:1),w=larg(y),e=w+onda(y,0),d=w+onda(y,5),x0=(meio(y)-e-JX)*K,lw=(e+d)*K;let v=(p+t*350*K)%M;if(v>M-2)v=M-2;q.globalAlpha=1;q.drawImage(TJ,0,v,Z,2,x0,p,lw,ps+.4);
  v=((p*.86+t*560*K+M*.43)%M);if(v>M-2)v=M-2;q.globalAlpha=.3;q.save();q.translate(x0+lw,0);q.scale(-1,1);q.drawImage(TJ,8+S(y*.02+t*5)*7,v,Z-16,2,0,p,lw,ps);q.restore();p+=ps}
 q.globalAlpha=1;q.setTransform(K,0,0,K,-JX*K,-JY*K);
 // crista viva em cima e sumiço atrás da taça
 q.globalCompositeOperation='destination-in';q.fillStyle='#000';q.beginPath();q.moveTo(JX,JY+JH);q.lineTo(JX,JY);q.lineTo(JX+JW,JY);for(let x=JX+JW;x>=JX;x-=5){const d=cl(Math.abs(x-1289)/103);q.lineTo(x,1202+12.5*Math.sqrt(1-d*d)+S(x*.13+t*9)*1.1)}q.fill();
 q.globalCompositeOperation='source-atop';q.lineCap='round';
 // veios claros e escuros correndo
 for(let i=0;i<78*QT;i++){const v=300+i*97%260,y=1230-((t*v+i*331)%900),l=50+i*29%90,k=S(i*2.4)*.9,f=u=>meio(u)+k*larg(u)+S(u*.016+t*3+i)*4;q.strokeStyle=i%4?`rgba(240,253,255,${.2+.16*(i%3)})`:'rgba(28,112,150,.34)';q.lineWidth=1.6+i%4*1.1;q.beginPath();q.moveTo(f(y),y);for(let j=1;j<7;j++)q.lineTo(f(y+l*j/6),y+l*j/6);q.stroke()}
 // borda clara que ondula
 for(const sd of[-1,1]){q.strokeStyle='rgba(240,253,255,.8)';q.lineWidth=5;q.beginPath();for(let y=1206;y>=300;y-=6){const x=meio(y)+sd*(larg(y)+onda(y,sd<0?0:5)-1);y==1206?q.moveTo(x,y):q.lineTo(x,y)}q.stroke()}
 q.strokeStyle='rgba(30,110,150,.22)';q.lineWidth=16;q.beginPath();q.ellipse(1289,1200,99,13,0,0,PI);q.stroke();const ga=q.createLinearGradient(0,384,0,432);ga.addColorStop(0,'transparent');ga.addColorStop(1,'#000');q.globalCompositeOperation='destination-in';q.fillStyle=ga;q.fillRect(JX,JY,JW,JH);
 }brilho(La,1290,800,230,.14);g.globalAlpha=.97;brilho(La,1288,234,128,.16);if(cy<AY+AH){if(Math.abs(t-tA)>=PA){tA=t;const G=g;g=AG;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,AC.width,AC.height);g.setTransform(AK,0,0,AK,-AX*AK,-AY*AK);g.globalAlpha=1;braco();g=G}g.drawImage(AC,AX,AY,AC.width/AK,AC.height/AK);brilho(Ls,1286,232,30+4*S(t*5),.6);g.globalAlpha=.97}g.drawImage(JC,JX,JY,JC.width/K,JC.height/K);g.globalAlpha=1;
 fitas(true);
 // sucção: fios saem do jato, entram no portal e giram até sumir no centro
 {g.lineCap='round';g.lineJoin='round';
 // gotas do entorno também são puxadas
 for(let i=0;i<34*QT;i++){const u=(t*(.3+i%5*.03)+i*.618)%1,A=.75-(i*.618%1)*4.1,R0=140+i*17%60,f=q=>{const w=Math.pow(cl(q),2.4),a=A-w*PI*1.5,R1=R0*(1-w);return[1288+C(a)*R1,234+S(a)*R1]};g.beginPath();for(let j=0;j<=6;j++)g.lineTo(...f(u-.05+j*.0083));g.strokeStyle=`rgba(244,253,255,${.9*S(u*PI)})`;g.lineWidth=1.4+i%3*.8;g.stroke()}
 // respingo onde o jato cruza a beirada
 for(let i=0;i<40;i++){const u=(t*(1.3+i%4*.1)+i*.381)%1,sd=i%2?1:-1,x=1288+sd*(68+u*(8+i*11%26)),y=398-u*(36+i*17%50)+u*u*46,e=S(u*PI);g.fillStyle=`rgba(246,254,255,${.9*e})`;g.beginPath();g.ellipse(x-sd*u*u*26,y,1.3+i%3*.9,1.8+i%3,0,0,7);g.fill()}
 const pu=(t*.9)%1;brilho(Ls,1288,234,lerp(120,34,pu),.14*S(pu*PI));brilho(La,1288,350,110,.2)}
 // gotas soltas em volta, sempre subindo ou caindo em arco
 for(let i=0;i<70*QT;i++){const u=(t*(.7+i%7*.06)+i*.381)%1,sd=i%2?1:-1,T1=u*1.05,y0=1150-(i*137%640),x=1290+sd*(70+T1*(22+i*11%46)),y=y0-T1*(150+i%5*20)+T1*T1*175,a=S(u*PI);g.fillStyle=`rgba(225,248,255,${.9*a})`;g.beginPath();g.ellipse(x,y,1.1+i%3*.7,1.6+i%3*.9,0,0,7);g.fill()}
 for(let i=0;i<20;i++){const u=(t*(.16+i%5*.03)+i*.21)%1,x=1290+(i%2?1:-1)*(88+i*17%66)+S(t*2+i)*8,y=1180-u*760,r=2.5+i*7%8,a=S(u*PI);g.strokeStyle=`rgba(235,252,255,${.85*a})`;g.lineWidth=1.1;g.fillStyle=`rgba(190,240,255,${.24*a})`;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();g.fillStyle=`rgba(255,255,255,${a})`;g.beginPath();g.arc(x-r*.35,y-r*.35,r*.25,0,7);g.fill()}}

 if(ve(1040,1040,500,370)){g.lineCap='round';
 // a taça de cima aparece de leve dentro da água
 {const h=(1196-1071)*K;g.globalAlpha=.3;g.drawImage(pedra.c,0,0,pedra.c.width,h,pedra.x,pedra.y,pedra.w,h/K);g.globalAlpha=1}
 // espuma no encontro do jato com a água da taça: nasce na borda e se espalha
 for(let i=0;i<90*QT;i++){const u=(t*(.8+i%5*.07)+i*.618)%1,a=i*2.399,fr=S(a)>-.25;if(!fr)continue;const R1=92+u*17,x=1289+C(a)*R1,y=1201+S(a)*(11.5+u*3)-S(u*PI)*(5+i%4*3),e=S(u*PI);g.fillStyle=`rgba(${i%3?'250,255,255':'178,232,248'},${.92*e})`;g.beginPath();g.ellipse(x,y,(3+i%4*1.5)*e+.4,(2.3+i%3)*e+.4,0,0,7);g.fill()}
 brilho(La,1289,1196,135,.3);
 // cortinas: largura, brilho e gotas correm para baixo
 const fio=(x0,y0,x1,y1,W,id)=>{const X=u=>lerp(x0,x1,Math.sqrt(u))+S(u*5-t*9+id)*.5*u,Y=u=>lerp(y0,y1,u*.45+u*u*.55),lg=u=>W*(.95+.13*S(u*7-t*17+id)+.08*S(u*17-t*29+id*3));const cor=g.createLinearGradient(0,y0,0,y1);for(let k=0;k<=12;k++){const m=.5+.5*S(k/12*15-t*13+id*2),b=cl(m*1.1);cor.addColorStop(k/12,`rgba(${lerp(122,250,b)|0},${lerp(194,254,b)|0},${lerp(228,255,b)|0},${lerp(.66,.93,b).toFixed(2)})`)}g.fillStyle=cor;g.beginPath();for(let i=0;i<=14;i++)g.lineTo(X(i/14)-lg(i/14),Y(i/14));for(let i=14;i>=0;i--)g.lineTo(X(i/14)+lg(i/14+.3),Y(i/14));g.fill();
  for(let j=0;j<9;j++){const u=(t*1.7+j/9+id*.37)%1,v=Math.min(1,u+.17),o=(j%3-1)*W*.45;g.strokeStyle=j%2?`rgba(70,160,205,${.5*S(u*PI)})`:`rgba(255,255,255,${.95*S(u*PI)})`;g.lineWidth=1.5;g.beginPath();g.moveTo(X(u)+o,Y(u));g.lineTo(X(v)+o,Y(v));g.stroke()}
  for(let j=0;j<5;j++){const u=(t*1.5+j/5+id*.21)%1,a=S(j*9+id)*13;g.fillStyle=`rgba(246,254,255,${.9*(1-u)})`;g.beginPath();g.arc(x1+a*u,y1-S(u*PI)*(7+j*2),1.1+j%2*.6,0,7);g.fill()}};
 for(const d of[-106,-88,-64,-46,46,64,88,106])fio(1288+d,1206+12*Math.sqrt(1-d*d/12800),1288+d*1.13,1311-Math.abs(d)*.07,Math.abs(d)>70?4.2:3.4,d);for(const d of[-15,0,15])fio(1288+d,1218,1288+d*1.15,1322,4,d+.5);
 // repuxo do alto e espirros do pé do jato
 for(let i=0;i<80*QT;i++){const u=(t*(1+i%4*.08)+i*.381)%1,sd=i%2?1:-1,vx=18+i*29%88,vy=95+i*53%130;g.fillStyle=`rgba(${i%3?'246,254,255':'170,226,246'},${.9*(1-u*u)})`;g.beginPath();g.ellipse(1288+sd*(88+vx*u*.8),1196-vy*u+190*u*u,1.3+i%4*.7,1.5+i%4*.9,0,0,7);g.fill()}
 for(let i=0;i<8;i++){const u=(t*.45+i/8)%1,sd=i%2?1:-1;brilho(La,1288+sd*(92+u*40),1192-u*36,24+u*26,.26*S(u*PI))}}
 // roda: água descendo e respingo
 if(ve(60,1230,140,210)){g.save();g.globalCompositeOperation='lighter';g.lineCap='round';g.globalCompositeOperation='source-over';for(let i=0;i<12;i++){const a=((i/12-t*.9/(2*PI))%1+1)%1*2*PI;if(C(a)>0)continue;const b=S(a);g.strokeStyle='rgba(28,23,24,.9)';g.lineWidth=4.5;for(const o of[0,-2]){g.beginPath();g.moveTo(118+C(a)*37,1018+DY+b*82+o);g.lineTo(156+C(a)*37,1020+DY+b*81+o);g.stroke();g.strokeStyle='rgba(126,106,84,.95)';g.lineWidth=2}}
 for(let i=0;i<84*QT;i++){const q=(t*(.62+i%3*.05)+i*.137)%1,o=(i*7%11)/10*26,f=u=>{const a=lerp(-PI*.45,PI*.47,u);return[124+o-C(a)*36,1019+DY+S(a)*83]},[a,b]=f(q),[c,d]=f(Math.min(1,q+.05)),[e1,e2]=f(Math.min(1,q+.1+i%4*.02));g.lineCap='round';g.strokeStyle=i%4?`rgba(222,246,255,${.75*S(q*PI)+.1})`:'rgba(95,175,220,.7)';g.lineWidth=1.6+i%3*.9;g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(c,d,e1,e2);g.stroke()}
 for(let i=0;i<34*QT;i++){const u=(t*1.3+i*.618)%1,d=S(i*3.3);g.fillStyle=`rgba(238,250,255,${.9*(1-u)})`;g.beginPath();g.arc(110+d*(16+u*30),1104+DY-S(u*PI)*(10+i%5*4),(4.2-u*3)*(.6+i%3*.3),0,7);g.fill()}g.restore();if(R()<.9)gota.push({x:80+R()*55,y:1400,vx:(R()-.5)*70,vy:-50-R()*70,r:1+R()*1.6,t:0,l:.6})}
 gota=passa(gota,dt,(o,k)=>{o.vy+=260*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;g.fillStyle=`rgba(225,246,255,${k})`;g.beginPath();g.arc(o.x,o.y,o.r,0,7);g.fill()});
 // panos
 for(const o of band)if(ve(o.x-4,o.y-6,o.w+8,o.h+12))for(let x=0;x<o.w;x++){const f=o.d?1-x/o.w:x/o.w,y=S(t*6.5-f*5+o.x)*3.6*f;g.drawImage(o.c,x*K,0,K,o.h*K,o.x+x,o.y+y,1.25,o.h)}
 for(const o of varal)if(ve(o.x,o.y-6,o.w,o.h+12))for(let x=0;x<o.w;x+=2){const u=x/o.w;g.drawImage(o.c,x*K,0,2*K,o.h*K,o.x+x,o.y+S(u*PI)*(S(t*1.7+o.x)*o.a+S(t*5+u*14)*.9),2.3,o.h)}
 for(const o of trep)if(ve(o.x-5,o.y,o.w+10,o.h)){const v=S(t*1.35+o.x*.01)*.6+S(t*2.3+o.x)*.4;for(let y=0;y<o.h;y+=2){const f=y/o.h;g.drawImage(o.c,0,y*K,o.w*K,2*K,o.x+v*f*5.5+S(t*3-y*.09+o.x)*f*.9,o.y+y,o.w,2.3)}}
 // barco no cais
 if(ve(2320,1110,180,230)){g.save();g.translate(2410,1322+S(t*1.3)*4);g.rotate(S(t*1.05)*.022);g.drawImage(barco,-85,-202,170,212);g.restore()}
 // forja: fogo, faíscas
 if(ve(300,1200,240,240)){const fl=.5+.5*S(t*11)*S(t*7.3);g.save();g.beginPath();g.ellipse(414,992+DY,23,32,0,PI,0);g.lineTo(437,998+DY);g.lineTo(391,1003+DY);g.clip();{const b=g.createRadialGradient(414,996+DY,3,414,988+DY,36);b.addColorStop(0,'#ffb53c');b.addColorStop(.45,'#d9601a');b.addColorStop(1,'#5a1d10');g.fillStyle=b;g.globalAlpha=.8+.12*fl;g.fillRect(388,955+DY,54,50);g.globalAlpha=1}g.globalCompositeOperation='lighter';for(let i=0;i<9;i++){const x=396+i*4.4,h=(15+13*Math.abs(S(i*1.9)))*(1+.35*S(t*(9+i%4)+i*2)),d=S(t*6+i)*3.4,q=g.createLinearGradient(0,999+DY,0,999+DY-h);q.addColorStop(0,'rgba(255,200,70,.7)');q.addColorStop(.5,'rgba(255,120,25,.45)');q.addColorStop(1,'rgba(255,60,10,0)');g.fillStyle=q;g.beginPath();g.moveTo(x-5,999+DY);g.quadraticCurveTo(x-5,999+DY-h*.5,x+d,999+DY-h);g.quadraticCurveTo(x+6,999+DY-h*.5,x+5,999+DY);g.fill()}g.restore();brilho(Lq,414,985+DY,95,.34+.16*fl);brilho(Lq,425,1012+DY,55,.2+.1*fl);if(R()<.45)fag.push({x:398+R()*32,y:990+DY,vx:(R()-.35)*36,vy:-45-R()*60,r:.8+R()*1.1,t:0,l:.7+R()*.9})}
 fag=passa(fag,dt,(o,k)=>{o.vy+=14*dt;o.x+=(o.vx+S(o.t*8+o.r*9)*16)*dt;o.y+=o.vy*dt;brilho(Lq,o.x,o.y,o.r*5,k);g.fillStyle=`rgba(255,236,170,${k})`;g.beginPath();g.arc(o.x,o.y,o.r,0,7);g.fill()});
 // fumaça das chaminés
 for(const[x,y,e,f]of[[279,818,1,.30],[336,804,1.1,.34],[394,816,1.15,.30],[824,768,1.1,.32],[897,771,.7,.22]])if(R()<f)fum.push({x:x+(R()-.5)*8,y:y+DY,e,t:0,l:2.7+R()*.9,s:R()*9});
 fum=passa(fum,dt,(o,k)=>{const q=1-k;o.x+=(-7-22*q+S(t*1.4+o.s)*5)*dt;o.y-=(40-16*q)*dt;const r=(7+34*q)*o.e;if(!ve(o.x-r,o.y-r,2*r,2*r))return;g.globalAlpha=cl(k*1.15)*cl(q*14)*.5;g.drawImage(puf,o.x-r,o.y-r,2*r,2*r);g.globalAlpha=1});
 // lanternas, tochas e janelas
 [[751,760],[1035,915],[1785,760],[1539,915],[484,1091],[887,930],[1010,1211]].forEach(([x,y],i)=>brilho(Lq,x,y,44,.42+.13*S(t*3.1+i*2)+.08*S(t*13+i*5)));
 [[724,1213],[768,1221],[826,1220],[889,1194],[911,1287],[1806,1265],[2061,1272]].forEach(([x,y],i)=>brilho(Lq,x,y,24,.28+.12*S(t*1.7+i*1.9)));
 [[1051,557],[1523,557]].forEach(([x,y],i)=>{if(!ve(x-50,y-50,100,100))return;g.save();g.globalCompositeOperation='lighter';for(let j=0;j<4;j++){const h=18+8*S(t*(10+j)+j*2+i),d=S(t*7+j*2)*3;g.fillStyle=`rgba(255,${150+j*25},50,.4)`;g.beginPath();g.moveTo(x-6+j,y+9);g.quadraticCurveTo(x-7+j,y-h*.2,x+d,y+6-h);g.quadraticCurveTo(x+7-j,y-h*.2,x+6-j,y+9);g.fill()}g.restore();brilho(Lq,x,y,62,.5+.16*S(t*9+i*3))});
 // vitrais e magia
 [[2018,833],[1942,935],[2107,957],[2168,960],[2220,950],[2271,945]].forEach(([x,y],i)=>brilho(i%2?La:Ls,x,y,i?26:44,.2+.16*S(t*1.2+i*1.3)));
 if(ve(470,230,240,260)){g.save();g.globalCompositeOperation='lighter';g.lineCap='round';for(let j=0;j<2;j++)for(let i=0;i<26;i++){const a=t*2.1+j*PI-i*.06;if(S(a)<0&&Math.abs(C(a))<.5)continue;g.strokeStyle=`rgba(190,245,255,${.75*(1-i/26)})`;g.lineWidth=5*(1-i/26)+.6;g.beginPath();g.ellipse(592,275,88,15,0,a-.07,a);g.stroke()}g.restore();brilho(La,592,275,110,.22+.1*S(t*2));
 for(let i=0;i<5;i++){const u=(t*.45+i/5)%1;brilho(La,lerp(492,668,u),440+S(u*1.5)*56,12,.9*S(u*PI))}
 for(const f of[0,PI]){const pos=u=>{const a=t*.9+f-u;return[590+C(a)*96,392+S(a)*20+S(t*1.3+f-u)*9,S(a),C(a)]};g.save();if(pos(0)[2]<0){g.beginPath();g.rect(380,250,146,300);g.rect(650,250,150,300);g.clip()}for(let i=22;i>0;i--){const[x,y]=pos(i*.045);brilho(La,x,y,13*(1-i/24),.5*(1-i/23))}const[x,y]=pos(0);brilho(La,x,y,42,.7);const q=g.createRadialGradient(x-5,y-6,2,x,y,18);q.addColorStop(0,'rgba(255,255,255,.85)');q.addColorStop(.4,'rgba(165,235,255,.55)');q.addColorStop(1,'rgba(90,195,240,.75)');g.fillStyle=q;g.beginPath();g.arc(x,y,17,0,7);g.fill();g.strokeStyle='rgba(225,250,255,.95)';g.lineWidth=1.6;g.stroke();g.restore()}}
 for(let i=0;i<14;i++){const q=(t*.12+i*.171)%1;brilho(La,540+i*37%110+S(t+i)*10,660-q*420,4+i%3,S(q*PI)*.7)}
}
// pétalas e névoa, na frente de todos
function frente(t){const{cx,cy,vw,vh,z}=V;g.setTransform(z,0,0,z,-cx*z,-cy*z);
 // pétalas no vento e névoa de baixo, na frente
 for(let i=0;i<46*QT;i++){const v=34+i%5*9,x=(i*211+t*v)%(IW+80)-40,y=(i*397+t*(15+i%4*5))%IH+S(t*1.3+i)*14,a=t*(1+i%3*.5)+i;if(!ve(x,y,8,8))continue;g.save();g.translate(x,y);g.rotate(a);g.scale(1,.35+.65*Math.abs(S(a*1.3)));g.globalAlpha=.85;g.fillStyle=['#f6b8b0','#ffd9a8','#f3cfe0'][i%3];g.beginPath();g.ellipse(0,0,4.6,2.5,0,0,7);g.fill();g.restore()}
 g.setTransform(z,0,0,z,-(cx*1.15-(IW-vw)*.075)*z,-cy*z);const nuvem=passaNuvem;nuvem(2,200,1560,1.2,46,.75);nuvem(1,1400,1610,1.5,40,.7);nuvem(0,2300,1540,1,52,.7);g.globalAlpha=1;
 g.setTransform(1,0,0,1,0,0)}

// ---------- jogador na água ----------
let gotas=[],aneis=[],bolhas=[];
const estouro=(x,y,n,f,lado)=>{for(let i=0;i<n;i++){const a=lado?(lado>0?0:PI)+(R()-.5)*1.1:-PI/2+(R()-.5)*2.3,v=f*(.35+R()*.75);gotas.push({x:x+(R()-.5)*26,y:y+(R()-.5)*(lado?40:6),vx:C(a)*v,vy:S(a)*v-(lado?60:0),r:1+R()*2.6,t:0,l:.55+R()*.6,br:R()<.35})}};
const anel=(x,y,r,l,e=.3)=>aneis.push({x,y,r,l,e,t:0});
// o que aconteceu com alguém: entra, dash (lado = para onde), topo, pisa (molhado)
function acontece(q,X,Y,lado){const x=X/E,y=Y/E;if(!ve(x-150,y-150,300,300))return;
 if(q==='entra'){estouro(x,y,80,300);anel(x,y+4,120,.9);anel(x,y+4,78,.7);anel(x,y-22,60,.45,1)}
 else if(q==='dash'){estouro(x+lado*40,y-28,80,420,lado);anel(x+lado*45,y-28,95,.5,1.25);anel(x+lado*45,y-28,58,.4,1.25)}
 else if(q==='topo'){estouro(x,y-10,120,430);anel(x,y-28,150,.6,1);anel(x,y-28,95,.5,1);anel(x,y+10,200,.9,.25)}
 else{estouro(x,y,22,130);anel(x,y,54,.7,.25);anel(x,y,34,.5,.25)}}
const fita=(x,y,t,vel,a0,fr)=>{g.save();g.globalCompositeOperation='lighter';g.lineCap='round';const n=40;for(const f of[0,PI])for(let i=0;i<n;i++){const a=i*.28+f-t*(9+vel*12);if((C(a)>0)!==fr)continue;const r=(30+i*.35)*(1+.1*S(t*9)),p=2.9+vel*3.4,k=(1-i/n)*a0;g.strokeStyle=`rgba(${fr?'225,250,255':'120,205,240'},${.75*k})`;g.lineWidth=(fr?5:3.4)*k+.5;g.beginPath();g.moveTo(x+S(a)*r,y-62+i*p);g.lineTo(x+S(a+.28)*r,y-62+(i+1)*p);g.stroke()}g.restore()};
// atrás e na frente do boneco que sobe; k = há quantos segundos está na água. g fica nas unidades do mundo
function tras(X,Y,t,k){g.save();g.scale(E,E);const x=X/E,y=Y/E,vel=Math.pow(cl(k/1.8),1.3),a=cl(k*6);luzes(La,x,y-28,95+vel*60,.45*a);fita(x,y,t,vel,a,false);g.restore()}
function bolha(X,Y,t,k,dt){g.save();g.scale(E,E);const x=X/E,y=Y/E-30,vel=Math.pow(cl(k/1.8),1.3),a=cl(k*6),rx=(36-vel*5)*(.6+.4*a),ry=(39+vel*9)*(.6+.4*a),q=g.createRadialGradient(x-9,y-14,4,x,y,ry);
 q.addColorStop(0,'rgba(255,255,255,.10)');q.addColorStop(.72,'rgba(150,225,255,.10)');q.addColorStop(1,`rgba(205,246,255,${.55*a})`);g.fillStyle=q;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();g.strokeStyle=`rgba(240,253,255,${.8*a})`;g.lineWidth=1.5;g.stroke();
 g.strokeStyle=`rgba(255,255,255,${.9*a})`;g.lineWidth=3;g.lineCap='round';g.beginPath();g.ellipse(x,y,rx*.78,ry*.78,0,PI*1.12,PI*1.42);g.stroke();fita(x,y+30,t,vel,a,true);g.restore();
 if(bolhas.length<160)for(let i=0;i<(60+vel*240)*dt;i++)bolhas.push({x:x+(R()-.5)*46,y:y+20+R()*40,r:1.5+R()*4.5,t:0,l:.5+R()*.6,vy:-60-R()*80-vel*120})}
// gotas, anéis e bolhas soltas, por cima dos bonecos
function soltas(dt){g.save();g.scale(E,E);
 bolhas=passa(bolhas,dt,(o,k)=>{o.y+=o.vy*dt;o.x+=S(o.t*12+o.r)*.5;g.strokeStyle=`rgba(235,252,255,${.85*k})`;g.lineWidth=1;g.fillStyle=`rgba(200,242,255,${.22*k})`;g.beginPath();g.arc(o.x,o.y,o.r,0,7);g.fill();g.stroke()});
 g.globalCompositeOperation='lighter';aneis=passa(aneis,dt,(o,k)=>{const r=o.r*(1-Math.pow(k,2.6));for(const[l,a]of[[9*k,.16],[4*k,.35],[1.6,.85]]){g.strokeStyle=`rgba(190,240,255,${a*k})`;g.lineWidth=l+.3;g.beginPath();g.ellipse(o.x,o.y,r,r*o.e,0,0,7);g.stroke()}});g.globalCompositeOperation='source-over';
 gotas=passa(gotas,dt,(o,k)=>{o.vy+=620*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;g.fillStyle=o.br?`rgba(255,255,255,${cl(k*1.6)})`:`rgba(150,222,250,${cl(k*1.5)*.9})`;g.beginPath();g.ellipse(o.x,o.y,o.r*(1+Math.hypot(o.vx,o.vy)/260),o.r*.85,Math.atan2(o.vy,o.vx),0,7);g.fill()});
 g.restore()}
return{E,carrega,leve(on){QT=on?.45:1;PA=on?1/21:1/31},get emLeve(){return QT<1},fundo,frente,acontece,tras,bolha,soltas,get pronta(){return pronta}};
})();
