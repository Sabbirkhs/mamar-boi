// Auto-extracted faithful port of ALL 24 original MAMAR BOI quote designs (drawQ1..dq24)
// @ts-nocheck

export const CLASSIC_QUOTE_DESIGNS: string[] = [
  "ডিজাইন ১ — গোল ছবি",
  "ডিজাইন ২ — চৌকো ছবি",
  "ডিজাইন ৩ — গোল ফ্রেম কার্ড",
  "ডিজাইন ৪ — সবুজ বৃত্ত",
  "ডিজাইন ৫ — ছেঁড়া কিনারা",
  "ডিজাইন ৬ — কাগজ কোলাজ",
  "ডিজাইন ৭ — ছবি ওপরে, লেখা নিচে",
  "ডিজাইন ৮ — দ্বিখণ্ড ফ্রেম",
  "ডিজাইন ৯ — টিল কার্ড",
  "ডিজাইন ১০ — গ্লাস কার্ড",
  "ডিজাইন ১১ — আর্চ",
  "ডিজাইন ১২ — সোনালি ফ্রেম",
  "ডিজাইন ১৩ — সোনালি গ্রেডিয়েন্ট",
  "ডিজাইন ১৪ — সবুজ কার্ড",
  "ডিজাইন ১৫ — নীল বাঁকা",
  "ডিজাইন ১৬ — সবুজ বৃত্ত ও পিল ছবি",
  "ডিজাইন ১৭ — গাঢ় পটভূমি ও বড় বৃত্ত",
  "ডিজাইন ১৮ — গাঢ় সবুজ বক্স",
  "ডিজাইন ১৯ — নীল বুদবুদ",
  "ডিজাইন ২০ — টিল কার্ড ও ডিম্বাকার ছবি",
  "ডিজাইন ২১ — স্লেট নীল",
  "ডিজাইন ২২ — মিনিমাল আর্ক",
  "ডিজাইন ২৩ — জ্যামিতিক",
  "ডিজাইন ২৪ — কমলা"
];

export type ClassicQuoteTheme = 'blue' | 'navy' | 'gold';
export type ClassicQuoteSize = 'p' | 'sq' | 'st';

export interface ClassicQuoteRenderOpts {
  canvas: HTMLCanvasElement;
  designIndex: number; // 1..24
  theme: ClassicQuoteTheme;
  size: ClassicQuoteSize;
  text: string;
  author: string;
  userImg: HTMLImageElement | null;
  logoImg: HTMLImageElement | null;
}

function wrapT(x, t, mw) {
  const out = [];
  String(t || '').split('\n').forEach(p => {
    let l = '';
    p.split(' ').forEach(w => {
      const k = l ? l + ' ' + w : w;
      if (x.measureText(k).width > mw && l) {
        out.push(l);
        l = w;
      } else {
        l = k;
      }
    });
    out.push(l);
  });
  return out;
}

export function renderClassicQuoteDesign(opts: ClassicQuoteRenderOpts): void {
  const { canvas, designIndex, theme, size, text, author, userImg, logoImg } = opts;
  if (!canvas) return;
  const QT = { img: userImg };
  const LI = logoImg || { complete: false, width: 0, height: 0 };
  const _map = {
    '#qd': { value: String(designIndex) },
    '#qth': { value: theme },
    '#qsz': { value: size },
    '#qt': { value: text },
    '#qa': { value: author },
    '#qc': canvas,
  };
  const $ = (sel) => _map[sel] || { value: '' };

  function qc(){const z=$('#qsz').value,W=1080,H=z==='st'?1920:z==='sq'?1080:1350,c=$('#qc');c.width=W;c.height=H;return {x:c.getContext('2d'),W,H,pi:({blue:0,navy:1,gold:2})[$('#qth').value]||0,t:$('#qt').value.trim()||'আপনার উক্তি এখানে লিখুন',n:$('#qa').value.trim()||'লেখকের নাম'}}
function qrr(x,a,b,w,h,r){x.beginPath();if(x.roundRect)x.roundRect(a,b,w,h,r);else x.rect(a,b,w,h)}
function qimg(x,img,a,b,w,h,shape){x.save();if(shape==='circle'){x.beginPath();x.arc(a+w/2,b+h/2,Math.min(w,h)/2,0,7)}else if(shape==='arch'){x.beginPath();x.moveTo(a,b+h);x.lineTo(a,b+w/2);x.arc(a+w/2,b+w/2,w/2,Math.PI,0);x.lineTo(a+w,b+h);x.closePath()}else qrr(x,a,b,w,h,shape||0);x.clip();if(img){const k=Math.max(w/img.width,h/img.height);x.drawImage(img,a+w/2-img.width*k/2,b+h/2-img.height*k/2,img.width*k,img.height*k)}else{x.fillStyle='#e3e7ef';x.fillRect(a,b,w,h);x.fillStyle='#b5bccb';x.beginPath();x.arc(a+w/2,b+h*.4,Math.min(w,h)*.16,0,7);x.fill();x.fillRect(a+w*.2,b+h*.62,w*.6,h*.4)}x.restore()}
function qtxt(x,t,a,b,w,h,o){o=o||{};const fam=o.fam||'"Hind Siliguri",sans-serif',wt=o.wt||'600';let fs=o.max||72,ls;do{x.font=wt+' '+fs+'px '+fam;ls=wrapT(x,t,w);fs-=2}while(ls.length*(fs+2)*(o.lh||1.5)>h&&fs>(o.min||24));const lh=(fs+2)*(o.lh||1.5),tot=ls.length*lh;x.fillStyle=o.col||'#111';x.textAlign=o.al||'left';const y0=b+(o.mid?Math.max(0,(h-tot)/2):0)+lh*.78,px=o.al==='center'?a+w/2:o.al==='right'?a+w:a;ls.forEach((l,i)=>{x.fillStyle=(o.col2&&i>=Math.max(1,Math.round(ls.length*(o.split||.4))))?o.col2:(o.col||'#111');x.fillText(l,px,y0+i*lh)});return tot}
function qq(x,cx,cy,sz,col,flip){x.save();x.fillStyle=col;x.font='700 '+sz+'px "Noto Serif Bengali",serif';x.textAlign='center';x.fillText(flip?'\u201D':'\u201C',cx,cy);x.restore()}
let _nz;function qnz(x,W,H,al){try{if(!_nz){const c=document.createElement('canvas');c.width=c.height=160;const g=c.getContext('2d'),d=g.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255|0;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}g.putImageData(d,0,0);_nz=c}x.save();x.globalAlpha=al;x.globalCompositeOperation='overlay';x.fillStyle=x.createPattern(_nz,'repeat');x.fillRect(0,0,W,H);x.restore()}catch(e){}}
function qft(Q,dark,yy){const {x,W}=Q,nm='MAMAR BOI | মামার বই';x.save();x.font='600 32px "Hind Siliguri",sans-serif';const tw=x.measureText(nm).width,g=56+14+tw,gx=(W-g)/2;if(LI.complete){x.save();qrr(x,gx,yy-34,56,56,12);x.clip();x.drawImage(LI,gx,yy-34,56,56);x.restore()}x.fillStyle=dark?'#fff':'#14213d';x.textAlign='left';x.fillText(nm,gx+70,yy+6);x.restore()}
function qlogo(x,a,b,s){if(LI.complete){x.save();qrr(x,a,b,s,s,s*.2);x.clip();x.drawImage(LI,a,b,s,s);x.restore()}}
function dq3(){const Q=qc(),{x,W,H,pi}=Q,P=[['#d8d6d7','#1c1c1c','#6d6a6a'],['#cdd5e3','#142142','#51608a'],['#e7ddc9','#35290f','#8f6a22']][pi];
 const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#c3c3c4');g.addColorStop(.5,'#8d8d8f');g.addColorStop(1,'#cfcfd0');x.fillStyle=g;x.fillRect(0,0,W,H);qnz(x,W,H,.45);
 const r=Math.round(Math.min(W*.2,H*.15)),cx=W/2,cy=Math.round(H*.05)+r,top=cy+Math.round(r*.35),bot=H-120;
 qrr(x,W*.09,top,W*.82,bot-top,44);x.fillStyle=P[0];x.fill();
 qimg(x,QT.img,cx-r,cy-r,2*r,2*r,'circle');x.lineWidth=10;x.strokeStyle=P[2];x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();
 const tb=cy+r+30,th=bot-tb-120;qq(x,W*.15,tb+70,130,P[2]);qq(x,W*.85,tb+th+70,130,P[2],1);
 qtxt(x,Q.t,W*.2,tb,W*.6,th,{col:P[1],max:62,wt:'500',al:'center',mid:1});
 x.font='700 40px "Noto Serif Bengali",serif';x.fillStyle=P[1];x.textAlign='center';x.fillText(Q.n.toUpperCase(),cx,bot-48);qft(Q,1,H-52)}
function dq4(){const Q=qc(),{x,W,H,pi}=Q,P=[['#1a7f5e'],['#14295a'],['#a97a1f']][pi];
 x.fillStyle='#f5f5f2';x.fillRect(0,0,W,H);x.strokeStyle='#e4e4de';x.lineWidth=3;for(let i=0;i<9;i++){x.beginPath();for(let k=0;k<=W;k+=40){const y=H*(i/9)+Math.sin(k/110+i)*30+Math.cos(k/47)*10;k?x.lineTo(k,y):x.moveTo(k,y)}x.stroke()}
 qlogo(x,60,50,110);const r=Math.round(Math.min(W*.26,H*.2)),pcx=W-r-40,pcy=H-r-Math.round(H*.12);
 x.strokeStyle=P[0];x.lineWidth=14;x.beginPath();x.arc(pcx-14,pcy+14,r+34,Math.PI*.62,Math.PI*1.55);x.stroke();
 x.fillStyle=P[0];x.beginPath();x.arc(pcx,pcy,r,0,7);x.fill();qimg(x,QT.img,pcx-r,pcy-r,2*r,2*r,'circle');
 qtxt(x,Q.t,64,Math.round(H*.2),Math.round(W*.5),Math.round(H*.32),{col:'#2a2a2a',max:64,wt:'500',lh:1.55});
 qtxt(x,Q.n,64,Math.round(H*.6),Math.round(W*.4),110,{col:P[0],max:50,wt:'700',lh:1.3,mid:0});qft(Q,0,H-50)}
function dq5(){const Q=qc(),{x,W,H,pi}=Q,P=[['#1f5a4e','#efdfb7','#ffffff'],['#17284f','#e8dfcf','#ffffff'],['#6b4226','#efe1c2','#ffffff']][pi];
 x.fillStyle=P[1];x.fillRect(0,0,W,H);const by=Math.round(H*.48);x.fillStyle=P[0];x.beginPath();x.moveTo(0,H);x.lineTo(0,by+60);for(let k=0;k<=W;k+=24){x.lineTo(k,by+60-(k/W)*110+((k/24)%2?-16:12))}x.lineTo(W,H);x.closePath();x.fill();
 const pw=Math.round(W*.4),ph=Math.round(H*.5),px=Math.round(W*.07),py=Math.round(H*.1);x.save();x.translate(px+pw/2,py+ph/2);x.rotate(-.03);x.shadowColor='#0006';x.shadowBlur=30;x.shadowOffsetY=14;qrr(x,-pw/2,-ph/2,pw,ph,10);x.fillStyle='#fff';x.fill();x.shadowColor='transparent';qimg(x,QT.img,-pw/2+14,-ph/2+14,pw-28,ph-28,6);x.restore();
 const tx=Math.round(W*.52),tw=Math.round(W*.42);qtxt(x,Q.n,tx,Math.round(H*.13),tw,Math.round(H*.2),{col:P[0],fam:'"Noto Serif Bengali",serif',wt:'700',max:62,mid:1,lh:1.35});
 qtxt(x,Q.t,tx,Math.round(H*.56),tw,Math.round(H*.26),{col:P[2],max:50,wt:'500',lh:1.5});qlogo(x,tx,Math.round(H*.37),84);qft(Q,1,H-52)}
function dq6(){const Q=qc(),{x,W,H,pi}=Q,P=[['#1d6b4e','#f3ead6','#c99b2a'],['#17284f','#e9e6df','#b8893a'],['#7a3d1f','#f3e6d0','#2f6f5e']][pi];
 x.fillStyle='#e6dfcf';x.fillRect(0,0,W,H);qnz(x,W,H,.35);
 x.fillStyle='#cfc7b3';x.beginPath();x.moveTo(0,0);x.lineTo(W,0);for(let k=W;k>=0;k-=30)x.lineTo(k,60+((k/30)%3)*12+((k*7)%23));x.closePath();x.fill();
 const bx=40,by=Math.round(H*.17),bw=Math.round(W*.5),bh=Math.round(H*.5);qrr(x,bx,by,bw,bh,26);x.fillStyle=P[1];x.fill();x.setLineDash([12,10]);x.lineWidth=4;x.strokeStyle='#d9ccaa';x.stroke();x.setLineDash([]);
 const pw=Math.round(W*.44),ph=Math.round(H*.58),px=W-pw-40,py=Math.round(H*.28);x.fillStyle=P[2];x.beginPath();x.arc(px+pw*.5,py+ph*.62,pw*.52,0,7);x.fill();qimg(x,QT.img,px,py,pw,ph,40);
 qq(x,bx+bw-60,by+40,130,P[0]);qtxt(x,Q.t,bx+36,by+80,bw-72,bh-110,{col:'#25201a',max:48,wt:'500',lh:1.6,fam:'"Noto Serif Bengali",serif'});
 qtxt(x,Q.n,60,Math.round(H*.74),Math.round(W*.45),100,{col:P[0],max:46,wt:'700',fam:'"Noto Serif Bengali",serif',lh:1.3});x.fillStyle=P[2];x.fillRect(60,Math.round(H*.74)+104,150,5);qft(Q,0,H-50)}
function dq7(){const Q=qc(),{x,W,H,pi}=Q,P=[['#fde8c2','#111','#8a8a8a'],['#eef1f7','#14213d','#5b6c91'],['#1b1b1b','#fff','#b8893a']][pi];
 x.fillStyle=P[0];x.fillRect(0,0,W,H);const ph=Math.round(H*.54);qimg(x,QT.img,0,0,W,ph,0);qlogo(x,36,36,90);
 qtxt(x,Q.t,70,ph+30,W-140,H-ph-230,{col:P[1],max:56,wt:'700',lh:1.5,mid:1,fam:'"Noto Serif Bengali",serif'});
 qtxt(x,'— '+Q.n,70,H-190,W-140,60,{col:P[2],max:40,wt:'500',al:'right',fam:'"Noto Serif Bengali",serif'});qft(Q,P[0]==='#1b1b1b',H-50)}
function dq8(){const Q=qc(),{x,W,H,pi}=Q,P=[['#e3cba6','#0f5d66','#b3262e'],['#d7dbe6','#14295a','#b3262e'],['#d9c9a8','#3d5a1f','#8a3d1f']][pi];
 x.fillStyle='#fbf6ea';x.fillRect(0,0,W,H);x.fillStyle=P[0];x.fillRect(0,0,Math.round(W*.46),H);x.strokeStyle=P[2];x.lineWidth=3;x.strokeRect(18,18,W-36,H-36);
 x.fillStyle='#fff';x.fillRect(Math.round(W*.3),18,Math.round(W*.4),112);qlogo(x,W/2-44,29,88);
 qtxt(x,Q.t,56,Math.round(H*.2),Math.round(W*.4),Math.round(H*.44),{col:'#111',max:56,wt:'700',lh:1.5});
 const pw=Math.round(W*.4),ph=Math.round(H*.5),px=W-pw-70,py=Math.round(H*.24);x.save();x.translate(px+pw/2,py+ph/2);x.rotate(.025);x.shadowColor='#0005';x.shadowBlur=26;x.shadowOffsetY=12;x.fillStyle='#fff';x.fillRect(-pw/2,-ph/2,pw,ph);x.shadowColor='transparent';qimg(x,QT.img,-pw/2+18,-ph/2+18,pw-36,ph-36,0);x.restore();
 qtxt(x,Q.n,60,Math.round(H*.7),Math.round(W*.38),110,{col:P[1],max:54,wt:'700',fam:'"Noto Serif Bengali",serif',lh:1.3});x.fillStyle=P[2];x.fillRect(60,Math.round(H*.7)+112,120,5);qft(Q,0,H-50)}
function dq9(){const Q=qc(),{x,W,H,pi}=Q,P=[['#0f7f8c','#1aa0ad','#f5a623'],['#14295a','#27407a','#f5a623'],['#6b2d7a','#8e44ad','#f2c230']][pi];
 x.fillStyle='#f7f7f5';x.fillRect(0,0,W,H);qnz(x,W,H,.18);
 x.lineWidth=60;x.strokeStyle=P[0];x.beginPath();x.arc(0,60,210,0,Math.PI*1.5);x.stroke();x.beginPath();x.arc(W,H-40,230,Math.PI,Math.PI*2.5);x.stroke();
 const bg=x.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#b0822a');bg.addColorStop(.5,'#d9b25f');bg.addColorStop(1,'#b0822a');x.fillStyle=bg;x.fillRect(Math.round(W*.32),0,Math.round(W*.36),H);
 const cx0=60,cw=W-120,cy0=Math.round(H*.2),ch=Math.round(H*.56),g=x.createLinearGradient(cx0,cy0,cx0+cw,cy0+ch);g.addColorStop(0,P[0]);g.addColorStop(1,P[1]);x.save();x.shadowColor='#0004';x.shadowBlur=30;x.shadowOffsetY=14;qrr(x,cx0,cy0,cw,ch,60);x.fillStyle=g;x.fill();x.restore();
 x.strokeStyle=P[2];x.lineWidth=12;x.lineCap='round';x.beginPath();x.moveTo(cx0+cw-230,cy0+30);x.lineTo(cx0+cw-60,cy0+30);x.moveTo(cx0+cw-30,cy0+60);x.lineTo(cx0+cw-30,cy0+ch*.45);x.moveTo(cx0+30,cy0+ch-30);x.lineTo(cx0+cw*.55,cy0+ch-30);x.moveTo(cx0+30,cy0+ch*.4);x.lineTo(cx0+30,cy0+ch-60);x.stroke();
 const r=Math.round(Math.min(W*.14,H*.1));qimg(x,QT.img,W/2-r,cy0-r,2*r,2*r,'circle');x.strokeStyle='#fff';x.lineWidth=10;x.beginPath();x.arc(W/2,cy0,r,0,7);x.stroke();
 qq(x,cx0+100,cy0+r+100,150,'#fff');qq(x,cx0+cw-100,cy0+ch-90,150,'#fff',1);
 qtxt(x,Q.t,cx0+90,cy0+r+40,cw-180,ch-r-170,{col:'#fff',max:56,wt:'500',lh:1.55,al:'center',mid:1});
 qtxt(x,Q.n,cx0+90,cy0+ch-110,cw-180,70,{col:'#fff',max:38,wt:'600',al:'center',mid:1});qft(Q,0,H-50)}
function dq10(){const Q=qc(),{x,W,H,pi}=Q,P=[['#6a3fa0','#0f6d7a'],['#17284f','#0f6d7a'],['#8a5a14','#7a3d1f']][pi];
 const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#eef0f4');g.addColorStop(.55,'#e2e0ec');g.addColorStop(1,P[0]);x.fillStyle=g;x.fillRect(0,0,W,H);
 const rg=x.createRadialGradient(W*.8,H*.95,10,W*.8,H*.95,W*.6);rg.addColorStop(0,'rgba(246,165,74,1)');rg.addColorStop(1,'rgba(246,165,74,0)');x.fillStyle=rg;x.fillRect(0,0,W,H);
 const cx0=Math.round(W*.1),cw=Math.round(W*.8),cy0=Math.round(H*.12),ch=Math.round(H*.4);x.save();x.shadowColor='#0003';x.shadowBlur=30;x.shadowOffsetY=12;qrr(x,cx0,cy0,cw,ch,50);x.fillStyle='rgba(255,255,255,.93)';x.fill();x.restore();
 qtxt(x,Q.t,cx0+50,cy0+40,cw-100,ch-140,{col:P[1],max:56,wt:'500',lh:1.55,mid:1});qq(x,cx0+80,cy0+ch-24,120,P[0],1);
 const r=Math.round(Math.min(W*.22,H*.17)),pcx=Math.round(W*.6),pcy=cy0+ch+r-20;qimg(x,QT.img,pcx-r,pcy-r,2*r,2*r,'circle');x.strokeStyle='#fff';x.lineWidth=10;x.beginPath();x.arc(pcx,pcy,r,0,7);x.stroke();
 const nx=Math.round(W*.06),nh=Math.round(H*.12),ny=pcy+Math.round(r*.15),nw=Math.round(W*.34);qrr(x,nx,ny,nw,nh,36);x.fillStyle=P[0];x.fill();qtxt(x,Q.n,nx+24,ny+10,nw-48,nh-20,{col:'#fff',max:46,wt:'700',mid:1,al:'center'});qft(Q,1,H-50)}
function dq11(){const Q=qc(),{x,W,H,pi}=Q,P=[['#9a6b57','#6b3f2f'],['#14295a','#14295a'],['#0f6d6a','#0b4f4c']][pi];
 x.fillStyle='#f4e9dc';x.fillRect(0,0,W,H);x.fillStyle='#e8d6c4';for(let i=0;i<W;i+=26)for(let j=0;j<H;j+=26){x.beginPath();x.arc(i,j,2,0,7);x.fill()}
 const ax=Math.round(W*.47),aw=Math.round(W*.5),ay=Math.round(H*.14),ah=Math.round(H*.66);
 x.fillStyle=P[0];x.beginPath();x.moveTo(ax+14,ay+ah+14);x.lineTo(ax+14,ay+14+aw/2);x.arc(ax+14+aw/2,ay+14+aw/2,aw/2,Math.PI,0);x.lineTo(ax+14+aw,ay+ah+14);x.closePath();x.fill();qimg(x,QT.img,ax,ay,aw,ah,'arch');
 const bx=40,by=Math.round(H*.3),bw=Math.round(W*.56),bh=Math.round(H*.46);x.save();x.shadowColor='#0002';x.shadowBlur=20;qrr(x,bx,by,bw,bh,90);x.fillStyle='#fff';x.fill();x.restore();
 qtxt(x,Q.t,bx+54,by+50,bw-130,bh-150,{col:P[1],max:52,wt:'600',lh:1.55,mid:1});
 const ny=by+bh-50,nw=Math.round(W*.46);qrr(x,bx+30,ny,nw,86,43);x.fillStyle=P[0];x.fill();qtxt(x,Q.n,bx+54,ny+8,nw-48,70,{col:'#fff',max:40,wt:'700',mid:1,al:'center'});
 x.fillStyle=P[1];x.fillRect(0,H-110,W,110);qft(Q,1,H-42)}
function dq12(){const Q=qc(),{x,W,H,pi}=Q,P=[['#c9a24a','#1d1d1f'],['#8f6a22','#14213d'],['#1d6b4e','#1d1d1f']][pi];
 x.fillStyle='#f6f4ef';x.fillRect(0,0,W,H);qnz(x,W,H,.25);
 const fx=Math.round(W*.05),fy=Math.round(H*.17),fw=Math.round(W*.45),fh=Math.min(Math.round(H*.5),Math.round(fw*1.15));
 qimg(x,QT.img,fx,fy,fw,fh,70);x.lineWidth=7;x.strokeStyle=P[0];qrr(x,fx+4,fy+4,fw-8,fh-8,66);x.stroke();
 x.fillStyle=P[0];x.save();x.translate(fx+4,fy+fh*.72);x.rotate(Math.PI/4);x.fillRect(-14,-14,28,28);x.restore();
 qq(x,Math.round(W*.9),fy+40,200,P[0],1);
 qtxt(x,Q.t,Math.round(W*.53),fy+60,Math.round(W*.42),fh-40,{col:P[1],max:54,wt:'600',lh:1.6,fam:'"Noto Serif Bengali",serif',mid:1});
 qtxt(x,Q.n,Math.round(W*.53),fy+fh+36,Math.round(W*.42),90,{col:P[0],max:42,wt:'700',lh:1.3,fam:'"Noto Serif Bengali",serif'});qft(Q,0,H-50)}
function dq13(){const Q=qc(),{x,W,H,pi}=Q,P=[['#f6edd6','#d9bf7d','#c9ab62','#4a3a12'],['#e9eef8','#9fb3d9','#5b78b5','#14213d'],['#f6e4e4','#d9a0a0','#b56a6a','#4a1c1c']][pi];
 const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,P[0]);g.addColorStop(1,P[1]);x.fillStyle=g;x.fillRect(0,0,W,H);
 const r=Math.round(Math.min(W*.18,H*.14)),pcx=Math.round(W*.74),pcy=Math.round(H*.16)+r;x.fillStyle='rgba(255,255,255,.45)';x.beginPath();x.arc(pcx,pcy,r+26,0,7);x.fill();qimg(x,QT.img,pcx-r,pcy-r,2*r,2*r,'circle');x.strokeStyle='#fff';x.lineWidth=9;x.beginPath();x.arc(pcx,pcy,r,0,7);x.stroke();
 const nh=Math.round(H*.085),ny=pcy-nh/2-20;qrr(x,Math.round(W*.08),ny,Math.round(W*.52),nh,nh/2);x.fillStyle=P[2];x.fill();qtxt(x,Q.n,Math.round(W*.12),ny+8,Math.round(W*.44),nh-16,{col:'#fff',max:44,wt:'700',al:'center',mid:1});
 x.fillStyle=P[2];x.fillRect(Math.round(W*.31),Math.round(H*.43),32,56);x.fillRect(Math.round(W*.31)+48,Math.round(H*.43),32,56);
 const bx=Math.round(W*.08),by=Math.round(H*.49),bw=Math.round(W*.84),bh=Math.round(H*.36);const g2=x.createLinearGradient(0,by,0,by+bh);g2.addColorStop(0,'#f1e4bd');g2.addColorStop(1,P[1]);qrr(x,bx,by,bw,bh,46);x.fillStyle=g2;x.fill();
 x.fillStyle='rgba(255,255,255,.35)';for(let i=bx+14;i<bx+bw-14;i+=22)for(let j=by+14;j<by+bh-14;j+=22){x.beginPath();x.arc(i,j,2,0,7);x.fill()}
 qtxt(x,Q.t,bx+50,by+30,bw-100,bh-60,{col:P[3],max:54,wt:'700',lh:1.6,al:'center',mid:1});qft(Q,0,H-50)}
function dq14(){const Q=qc(),{x,W,H,pi}=Q,P=[['#55603f','#1faf62','#d8ead8','#1b3a24'],['#2f3b57','#2f6fd0','#dbe4f6','#14213d'],['#5a3d2a','#d2862b','#f4e3cd','#4a2c14']][pi];
 x.fillStyle=P[0];x.fillRect(0,0,W,H);qnz(x,W,H,.35);
 const cx0=Math.round(W*.15),cw=Math.round(W*.7),cy0=Math.round(H*.12),ch=Math.round(H*.78),top=Math.round(ch*.52);
 x.save();qrr(x,cx0,cy0,cw,ch,70);x.clip();x.fillStyle=P[1];x.fillRect(cx0,cy0,cw,top);qimg(x,QT.img,cx0,cy0,cw,top,0);x.fillStyle=P[2];x.fillRect(cx0,cy0+top,cw,ch-top);x.restore();
 const br=48,bx=cx0+Math.round(cw*.2),by=cy0+top;x.fillStyle='#fff';x.beginPath();x.arc(bx,by,br+8,0,7);x.fill();x.fillStyle=P[1];x.beginPath();x.arc(bx,by,br,0,7);x.fill();qq(x,bx,by+30,90,'#fff');
 qtxt(x,Q.n,cx0+40,cy0+top+70,cw-80,100,{col:P[3],max:50,wt:'700',al:'center',lh:1.3,mid:1});
 qtxt(x,Q.t,cx0+50,cy0+top+190,cw-100,ch-top-240,{col:P[3],max:36,wt:'500',al:'center',lh:1.55,mid:0});qft(Q,1,H-50)}
function dq15(){const Q=qc(),{x,W,H,pi}=Q,P=[['#1b4fa8','#0e2f6b','#1b4fa8'],['#8a1f2b','#4a0f16','#8a1f2b'],['#1d6b4e','#0d3a2a','#1d6b4e']][pi];
 x.fillStyle='#fbfaf5';x.fillRect(0,0,W,H);const bh=Math.round(H*.44);
 x.save();x.beginPath();x.moveTo(0,0);x.lineTo(W,0);x.lineTo(W,bh-30);x.quadraticCurveTo(W/2,bh+90,0,bh-30);x.closePath();x.fillStyle=P[0];x.fill();x.clip();qnz(x,W,H,.25);
 const pw=Math.round(W*.56);qimg(x,QT.img,(W-pw)/2,Math.round(H*.02),pw,bh,0);x.restore();
 x.globalAlpha=.3;qq(x,Math.round(W*.16),Math.round(H*.3),420,P[1]);x.globalAlpha=1;
 x.fillStyle=P[2];x.fillRect(Math.round(W*.15),Math.round(H*.53),10,Math.round(H*.27));
 qtxt(x,Q.t,Math.round(W*.2),Math.round(H*.52),Math.round(W*.68),Math.round(H*.3),{col:P[2],col2:'#141414',split:.35,max:58,wt:'500',lh:1.4,fam:'"Noto Serif Bengali",serif'});
 qtxt(x,Q.n,Math.round(W*.2),Math.round(H*.835),Math.round(W*.68),60,{col:'#222',max:34,wt:'500',al:'right'});qft(Q,0,H-50)}
function dq16(){const Q=qc(),{x,W,H,pi}=Q,P=[['#a3cc45','#555'],['#3f8fd6','#1d2a44'],['#e07a3a','#4a2c14']][pi];
 const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#f3f3f3');g.addColorStop(1,'#dcdcdc');x.fillStyle=g;x.fillRect(0,0,W,H);
 x.lineWidth=26;x.strokeStyle=P[0];x.beginPath();x.arc(Math.round(W*.06),Math.round(H*.05),Math.round(W*.14),0,7);x.stroke();x.beginPath();x.arc(W+10,Math.round(H*.5),Math.round(W*.12),Math.PI*.5,Math.PI*1.5);x.stroke();
 const cx0=Math.round(W*.06),cy0=Math.round(H*.12),cw=Math.round(W*.88),ch=Math.round(H*.68);qrr(x,cx0,cy0,cw,ch,44);x.fillStyle='rgba(255,255,255,.96)';x.fill();
 x.fillStyle=P[0];x.beginPath();x.arc(Math.round(W*.16),Math.round(H*.93),Math.round(W*.2),0,7);x.fill();
 const pw=Math.round(W*.37),ph=Math.round(Math.min(H*.5,pw*1.5)),px=Math.round(W*.54),py=cy0+Math.round(ch*.1);qimg(x,QT.img,px,py,pw,ph,pw/2);x.lineWidth=5;x.strokeStyle=P[0];qrr(x,px+2,py+2,pw-4,ph-4,pw/2-2);x.stroke();
 qq(x,Math.round(W*.15),cy0+90,150,P[0]);qq(x,Math.round(W*.36),py+ph-20,150,P[0],1);
 qtxt(x,Q.t,Math.round(W*.1),cy0+130,Math.round(W*.4),ph-100,{col:P[1],max:50,wt:'500',lh:1.5,mid:1});
 qtxt(x,Q.n,Math.round(W*.1),cy0+ch-110,Math.round(W*.42),90,{col:'#2a2a2a',max:44,wt:'700',lh:1.3});qft(Q,0,H-48)}
function dq17(){const Q=qc(),{x,W,H,pi}=Q,P=[['#2fe27c','#fff'],['#4da3ff','#fff'],['#ffb23d','#fff']][pi];
 x.fillStyle='#1c1c1c';x.fillRect(0,0,W,H);const g=x.createRadialGradient(W*.5,H*.5,50,W*.5,H*.5,W);g.addColorStop(0,'rgba(255,255,255,.05)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,W,H);
 const r=Math.round(Math.min(W*.34,H*.24)),pcx=W-Math.round(r*.55),pcy=Math.round(H*.04)+r;x.fillStyle=P[0];x.beginPath();x.arc(pcx,pcy,r,0,7);x.fill();qimg(x,QT.img,pcx-r,pcy-r,2*r,2*r,'circle');
 qq(x,Math.round(W*.1),Math.round(H*.33),170,'#8a8a8a');
 qtxt(x,Q.t,Math.round(W*.08),Math.round(H*.36),Math.round(W*.56),Math.round(H*.36),{col:P[1],col2:P[0],split:.3,max:58,wt:'800',lh:1.25,fam:'"Hind Siliguri",sans-serif'});
 qtxt(x,Q.n,Math.round(W*.08),Math.round(H*.76),Math.round(W*.6),70,{col:'#e8e8e8',max:40,wt:'500'});qft(Q,1,H-48)}
function dq18(){const Q=qc(),{x,W,H,pi}=Q,P=[['#2f4a3c','#4cbf6f','#2f4a3c'],['#1f3a5c','#4da3ff','#1f3a5c'],['#5a3a24','#e8a040','#5a3a24']][pi];
 x.fillStyle='#ececec';x.fillRect(0,0,W,H);const pw=Math.round(W*.5),ph=Math.round(H*.8),px=W-pw-30,py=Math.round(H*.04);qimg(x,QT.img,px,py,pw,ph,36);
 const bx=Math.round(W*.05),by=Math.round(H*.28),bw=Math.round(W*.62),bh=Math.round(H*.38);qrr(x,bx,by,bw,bh,44);x.fillStyle=P[0];x.fill();
 qq(x,bx+80,by-10,300,P[1]);qtxt(x,Q.t,bx+44,by+50,bw-88,bh-80,{col:'#fff',max:50,wt:'500',lh:1.5,mid:1});
 qtxt(x,Q.n,bx+10,by+bh+30,Math.round(W*.45),110,{col:P[1],max:54,wt:'800',lh:1.2});qft(Q,0,H-48)}
function dq19(){const Q=qc(),{x,W,H,pi}=Q,P=[['#143f94','#0a2a66','#2a9be0'],['#6a2f94','#3a1660','#d68cf0'],['#0f6d5c','#06362d','#2fd1a8']][pi];
 const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,P[0]);g.addColorStop(1,P[1]);x.fillStyle=g;x.fillRect(0,0,W,H);
 x.fillStyle='rgba(255,255,255,.55)';for(let i=0;i<5;i++)for(let j=0;j<4;j++){x.beginPath();x.arc(60+i*22,Math.round(H*.3)+j*22,3,0,7);x.fill()}for(let i=0;i<6;i++)for(let j=0;j<4;j++){x.beginPath();x.arc(W-190+i*22,H-150+j*22,3,0,7);x.fill()}
 qtxt(x,Q.n.toUpperCase(),50,50,Math.round(W*.52),Math.round(H*.22),{col:'#fff',max:84,wt:'800',lh:1.1});
 const cx=Math.round(W*.4),cy=Math.round(H*.6),r=Math.round(Math.min(W*.34,H*.3));x.strokeStyle=P[2];x.lineWidth=7;x.beginPath();x.arc(cx-8,cy+8,r+34,Math.PI*.6,Math.PI*1.55);x.stroke();x.fillStyle='#fff';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
 qq(x,cx,cy-r*.28,250,P[2]);qtxt(x,Q.t,cx-r*.72,cy-r*.1,r*1.44,r*.78,{col:'#1b1b1b',max:40,wt:'500',lh:1.45,al:'center',mid:1});
 const pw=Math.round(W*.34),pxx=W-pw-40,py=Math.round(H*.06);x.fillStyle=P[2];qrr(x,pxx-14,py-14,pw+28,pw+28,(pw+28)/2);x.fill();x.fillRect(pxx-14,py+pw+14-(pw+28)/2,(pw+28)/2,(pw+28)/2);qimg(x,QT.img,pxx,py,pw,pw,pw/2);qft(Q,1,H-48)}
function dq20(){const Q=qc(),{x,W,H,pi}=Q,P=[['#3b5b57','#fff'],['#1f3a5c','#fff'],['#5a3a24','#fff']][pi];
 x.fillStyle='#f2f2f0';x.fillRect(0,0,W,H);qnz(x,W,H,.18);qlogo(x,60,50,90);
 const cx0=Math.round(W*.1),cy0=Math.round(H*.2),cw=Math.round(W*.8),ch=Math.round(H*.48);qrr(x,cx0,cy0,cw,ch,56);x.fillStyle=P[0];x.fill();
 const tx=cx0+Math.round(cw*.3);qq(x,tx+30,cy0+120,160,P[1]);qq(x,cx0+cw-70,cy0+ch-30,160,P[1],1);
 qtxt(x,Q.t,tx,cy0+50,cw-(tx-cx0)-60,ch-190,{col:P[1],max:50,wt:'800',lh:1.35,mid:1});qtxt(x,Q.n,tx,cy0+ch-110,cw-(tx-cx0)-120,70,{col:P[1],max:36,wt:'700'});
 const pw=Math.round(W*.22),ph=Math.round(pw*1.5),px=Math.round(W*.06),py=cy0+ch-Math.round(ph*.62);qrr(x,px-8,py-8,pw+16,ph+16,(pw+16)/2);x.fillStyle='#fff';x.fill();qimg(x,QT.img,px,py,pw,ph,pw/2);qft(Q,0,H-50)}
function dq21(){const Q=qc(),{x,W,H,pi}=Q,P=[['#4a5f84','#e6e6e8','#1e2a45'],['#2f3b57','#e8e8ee','#14213d'],['#5a4a3a','#ece6dc','#3a2a1a']][pi];
 x.fillStyle=P[0];x.fillRect(0,0,W,H);x.fillStyle='rgba(20,30,60,.35)';x.beginPath();x.arc(W+60,Math.round(H*.52),Math.round(W*.16),0,7);x.fill();qlogo(x,W-150,40,90);
 const bx=Math.round(W*.18),by=Math.round(H*.28),bw=Math.round(W*.76),bh=Math.round(H*.55);qrr(x,bx,by,bw,bh,26);x.fillStyle=P[1];x.fill();
 const pw=Math.round(W*.3),ph=Math.round(H*.62),px=Math.round(W*.04),py=Math.round(H*.26);qimg(x,QT.img,px,py,pw,ph,pw/2);
 const tx=px+pw+36;qq(x,tx+40,by+110,160,P[2]);qtxt(x,Q.t,tx,by+130,bx+bw-tx-40,bh-300,{col:P[2],max:44,wt:'500',lh:1.55,fam:'"Noto Serif Bengali",serif'});
 qtxt(x,Q.n.toUpperCase(),tx,by+bh-130,bx+bw-tx-40,70,{col:P[2],max:40,wt:'800'});qft(Q,1,H-50)}
function dq22(){const Q=qc(),{x,W,H,pi}=Q,P=[['#0b1f4b','#f4f8fb','#e6eef6'],['#4a1c1c','#faf4f4','#f1e4e4'],['#0d3a2a','#f4faf6','#e2f0e8']][pi];
 const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,P[1]);g.addColorStop(1,P[2]);x.fillStyle=g;x.fillRect(0,0,W,H);
 x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=3;qrr(x,24,24,W-48,H-48,40);x.stroke();
 qq(x,70,Math.round(H*.2),140,P[0]);x.fillStyle='#c9d6e4';x.fillRect(150,Math.round(H*.2)-48,W-300,2);
 qtxt(x,Q.t,70,Math.round(H*.24),W-160,Math.round(H*.3),{col:P[0],max:60,wt:'500',lh:1.5});
 const r=Math.round(Math.min(W*.2,H*.16)),pcx=W-r-90,pcy=H-r-Math.round(H*.17);x.strokeStyle=P[0];x.lineWidth=44;x.beginPath();x.arc(pcx,pcy,r+40,Math.PI*.7,Math.PI*1.95);x.stroke();qimg(x,QT.img,pcx-r,pcy-r,2*r,2*r,'circle');
 qtxt(x,Q.n,70,pcy+r*.2,Math.round(W*.5),90,{col:P[0],max:44,wt:'500',lh:1.3,fam:'"Noto Serif Bengali",serif'});qft(Q,0,H-50)}
function dq23(){const Q=qc(),{x,W,H,pi}=Q,P=[['#0f9d58','#d9d9dc'],['#1b4fa8','#d9dde8'],['#c2571a','#e6dcd2']][pi];
 x.fillStyle='#f6f6f7';x.fillRect(0,0,W,H);const tr=[[[0,0],[W*.5,0],[W*.2,H*.3]],[[W*.5,0],[W,0],[W*.8,H*.35]],[[0,H*.4],[W*.3,H*.25],[W*.25,H*.7]],[[W,H*.3],[W*.7,H*.6],[W,H*.8]],[[0,H],[W*.4,H*.75],[W*.6,H]],[[W*.6,H],[W,H*.85],[W,H]]];
 tr.forEach((t,i)=>{x.fillStyle=i%2?'rgba(210,212,218,.55)':'rgba(235,236,240,.8)';x.beginPath();x.moveTo(t[0][0],t[0][1]);x.lineTo(t[1][0],t[1][1]);x.lineTo(t[2][0],t[2][1]);x.closePath();x.fill()});
 qlogo(x,60,50,90);const px=Math.round(W*.08),py=Math.round(H*.17),pw=Math.round(W*.5),ph=Math.round(H*.62);x.fillStyle=P[0];x.fillRect(px,py+Math.round(ph*.2),pw,Math.round(ph*.3));qimg(x,QT.img,px,py,pw,ph,0);
 const bx=Math.round(W*.5),by=Math.round(H*.28),bw=Math.round(W*.42),bh=Math.round(H*.37);qrr(x,bx,by,bw,bh,30);x.fillStyle='rgba(205,206,210,.92)';x.fill();
 qq(x,bx+50,by+40,110,P[0]);qq(x,bx+bw-40,by+bh+34,110,P[0],1);qtxt(x,Q.t,bx+34,by+60,bw-68,bh-90,{col:'#111',max:42,wt:'700',lh:1.45,mid:1,fam:'"Hind Siliguri",sans-serif'});
 qtxt(x,'— '+Q.n.toUpperCase(),bx,H-Math.round(H*.17),Math.round(W*.46),80,{col:P[0],max:46,wt:'800'});qft(Q,0,H-44)}
function dq24(){const Q=qc(),{x,W,H,pi}=Q,P=[['#ff9f1a','#f07c00','#fff3ea','#5a2d0a'],['#2f7bf0','#1a4fb0','#eef4ff','#14213d'],['#9b3fd1','#5e1f8a','#f6eefc','#3a1257']][pi];
 const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,P[0]);g.addColorStop(1,P[1]);x.fillStyle=g;x.fillRect(0,0,W,H);
 x.fillStyle='rgba(255,255,255,.12)';x.beginPath();x.arc(W*.85,H*.05,W*.35,0,7);x.fill();x.strokeStyle='rgba(255,255,255,.25)';x.lineWidth=3;x.beginPath();x.arc(W*.6,H*.9,W*.5,0,7);x.stroke();
 const cx0=Math.round(W*.08),cy0=Math.round(H*.2),cw=Math.round(W*.84),ch=Math.round(H*.56);qrr(x,cx0,cy0,cw,ch,48);x.fillStyle=P[2];x.fill();
 x.fillStyle=P[1];x.beginPath();x.arc(cx0+70,cy0+60,50,0,7);x.fill();x.fillStyle=P[0];x.globalAlpha=.85;x.beginPath();x.arc(cx0+120,cy0+70,50,0,7);x.fill();x.globalAlpha=1;
 qtxt(x,Q.t,cx0+60,cy0+150,cw-120,ch-330,{col:P[3],max:50,wt:'500',lh:1.55,mid:1});qtxt(x,Q.n,cx0+60,cy0+ch-130,Math.round(cw*.5),70,{col:'#8a6a58',max:36,wt:'600'});
 const r=Math.round(Math.min(W*.17,H*.13)),pcx=cx0+cw-r-50,pcy=cy0+ch-30;x.fillStyle=P[0];x.beginPath();x.arc(pcx+14,pcy+10,r+10,0,7);x.fill();x.save();x.shadowColor='#0004';x.shadowBlur=24;x.shadowOffsetY=10;x.fillStyle='#fff';x.beginPath();x.arc(pcx,pcy,r,0,7);x.fill();x.restore();qimg(x,QT.img,pcx-r,pcy-r,2*r,2*r,'circle');qft(Q,1,H-50)}
function drawQ(){const d=$('#qd')?$('#qd').value:'1';return ({'1':drawQ1,'2':drawQ2,'3':dq3,'4':dq4,'5':dq5,'6':dq6,'7':dq7,'8':dq8,'9':dq9,'10':dq10,'11':dq11,'12':dq12,'13':dq13,'14':dq14,'15':dq15,'16':dq16,'17':dq17,'18':dq18,'19':dq19,'20':dq20,'21':dq21,'22':dq22,'23':dq23,'24':dq24}[d]||drawQ1)()}
function drawQ1(){const c=$('#qc');if(!c)return;const z=$('#qsz').value,W=1080,H=z==='st'?1920:z==='sq'?1080:1350;c.width=W;c.height=H;const x=c.getContext('2d');
 const P={blue:['#0b5cff','#0b5cff'],navy:['#0b1b3f','#1e47b8'],gold:['#b8893a','#8f6a22']}[$('#qth').value];
 x.fillStyle='#fff';x.fillRect(0,0,W,H);const yb=Math.round(H*.595);x.fillStyle=P[0];x.fillRect(0,yb,W,H-yb);
 const r=Math.min(216,Math.round(H*.12)),cy=yb+10,mx=W-90;
 if(LI.complete)x.drawImage(LI,48,36,130,130);
 const t=$('#qt').value.trim()||'আপনার উক্তি এখানে লিখুন',top=200,bot=cy-r-40,mw=W-160;let fs=64,ls;
 do{x.font='600 '+fs+'px "Hind Siliguri",sans-serif';ls=wrapT(x,t,mw);fs-=2}while(ls.length*(fs+2)*1.55>bot-top&&fs>24);
 const lh=(fs+2)*1.55;x.fillStyle='#0a0a0a';x.textAlign='left';ls.forEach((l,i)=>x.fillText(l,80,top+lh*.8+i*lh));
 x.fillStyle='#d9ac00';x.beginPath();x.arc(W/2,cy,r+10,0,7);x.fill();
 if(QT.img){x.save();x.beginPath();x.arc(W/2,cy,r,0,7);x.clip();const k=Math.max(2*r/QT.img.width,2*r/QT.img.height);x.drawImage(QT.img,W/2-QT.img.width*k/2,cy-QT.img.height*k/2,QT.img.width*k,QT.img.height*k);x.restore()}else{x.fillStyle='#e6ecfa';x.beginPath();x.arc(W/2,cy,r,0,7);x.fill()}
 const nm=$('#qa').value.trim()||'লেখকের নাম',av=mx-(W/2+r+30);let nf=52;x.font='700 '+nf+'px "Hind Siliguri",sans-serif';while(x.measureText(nm).width>av&&nf>26){nf-=2;x.font='700 '+nf+'px "Hind Siliguri",sans-serif'}
 x.fillStyle=P[1];x.textAlign='right';x.fillText(nm,mx,yb-40);
 x.globalAlpha=.14;x.fillStyle='#fff';x.textAlign='center';x.font='700 150px "Hind Siliguri",sans-serif';x.fillText('MAMAR BOI',W/2,(cy+r+H-150)/2+50);x.globalAlpha=1;
 const sn='MAMAR BOI | মামার বই';x.strokeStyle='#fff';x.globalAlpha=.5;x.lineWidth=2;x.beginPath();x.moveTo(W/2-140,H-150);x.lineTo(W/2+140,H-150);x.stroke();x.globalAlpha=1;
 x.font='700 38px "Hind Siliguri",sans-serif';const tw=x.measureText(sn).width,gw=84+16+tw,gx=(W-gw)/2,gy=H-125;
 if(LI.complete){x.save();x.beginPath();if(x.roundRect)x.roundRect(gx,gy,84,84,18);else x.rect(gx,gy,84,84);x.clip();x.drawImage(LI,gx,gy,84,84);x.restore()}
 x.fillStyle='#fff';x.textAlign='left';x.fillText(sn,gx+100,gy+54);x.globalAlpha=1}
function rrp(x,a,b,w,h,r){x.beginPath();if(x.roundRect)x.roundRect(a,b,w,h,r);else x.rect(a,b,w,h)}
function drawQ2(){const c=$('#qc');if(!c)return;const z=$('#qsz').value,W=1080,H=z==='st'?1920:z==='sq'?1080:1350;c.width=W;c.height=H;const x=c.getContext('2d');
 const BL={blue:'#1b77ff',navy:'#0b1b3f',gold:'#b8893a'}[$('#qth').value];x.fillStyle='#fff';x.fillRect(0,0,W,H);const yb=Math.round(H*.627);x.fillStyle=BL;x.fillRect(0,yb,W,H-yb);
 if(LI.complete)x.drawImage(LI,70,Math.round(H*.035),150,150);
 const t=$('#qt').value.trim()||'আপনার উক্তি এখানে লিখুন',top=Math.round(H*.2),bot=Math.round(H*.4),mw=W-160;let fs=66,ls;
 do{x.font='700 '+fs+'px "Hind Siliguri",sans-serif';ls=wrapT(x,t,mw);fs-=2}while(ls.length*(fs+2)*1.5>bot-top&&fs>26);
 const lh=(fs+2)*1.5;x.fillStyle='#0a0a0a';x.textAlign='left';ls.forEach((l,i)=>x.fillText(l,80,top+lh*.8+i*lh));
 const px=Math.round(W*.43),pw=Math.round(W*.535),py=Math.round(H*.418),ph=Math.round(H*.462),r=Math.round(W*.065),bw=18;
 x.fillStyle='#dcb000';rrp(x,px-bw,py-bw,pw+2*bw,ph+2*bw,r+bw);x.fill();
 x.save();rrp(x,px,py,pw,ph,r);x.clip();if(QT.img){const k=Math.max(pw/QT.img.width,ph/QT.img.height);x.drawImage(QT.img,px+pw/2-QT.img.width*k/2,py+ph/2-QT.img.height*k/2,QT.img.width*k,QT.img.height*k)}else{x.fillStyle='#e6ecfa';x.fillRect(px,py,pw,ph)}x.restore();
 const nm=$('#qa').value.trim()||'লেখকের নাম';let nf=60;x.font='500 '+nf+'px "Hind Siliguri",sans-serif';const av=px-bw-60-80;while(x.measureText(nm).width>av&&nf>28){nf-=2;x.font='500 '+nf+'px "Hind Siliguri",sans-serif'}
 x.fillStyle=BL;x.textAlign='left';x.fillText(nm,80,yb-40);x.fillStyle='#fff';x.font='600 40px "Hind Siliguri",sans-serif';x.fillText('MAMAR BOI | মামার বই',60,H-60)}

  drawQ();
}
