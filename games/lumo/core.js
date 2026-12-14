/* Lumo and the Ink Night: game core (physics, levels, rules). No DOM here. */
(function (root) {
'use strict';
const K = {g:1900, r:18, maxv:430, acc:1900, aacc:1150, turn:2.1, fric:1300, jump:700, cut:0.45,
  pad:1080, maxfall:1150, dt:1/120, coy:0.1, buf:0.13, death:660, stomp:540, stompHi:800};
const BOT = 1100;
const rect = (x,y,w,h) => [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const ter = (...p) => { const a=p[0], b=p[p.length-1]; return p.concat([[b[0],BOT],[a[0],BOT]]); };
const G = (...p) => ({k:'g', p:ter(...p)});
const P = (x,y,w) => ({k:'p', p:rect(x,y,w,24)});
const PAD = (x,y) => ({k:'pad', p:rect(x-24,y-18,48,18)});
const W = (x,y,w,h) => ({k:'w', p:rect(x,y,w,h)});
const S = (x1,x2,y,sp,off) => ({t:'s', x1, x2, y, sp:sp||70, off:off||0});
const F = (x,y,ax,ay,p,ph) => ({t:'w', x, y, ax, ay, p, ph:ph||0});
const M = (x,y,w,dx,dy,p,ph) => ({x, y, w, dx, dy, p, ph:ph||0});
const B = (x1,x2,y,sp,off) => ({t:'b', x1, x2, y, sp:sp||70, off:off||0});
const WZ = (x,top,w) => ({x, y:top, w, h:700-top, fy:-4200});

const LEVELS = [
 {n:'Fen Edge', sky:0, w:4250, start:[140,480],
  s:[G([-300,480],[900,480],[900,420],[1400,420],[1700,500],[2000,500]),
     G([2160,500],[2600,500],[2900,400],[3300,400]),
     G([3460,420],[4400,420])],
  sp:[], mv:[],
  en:[S(1060,1340,420,60), S(2280,2560,500,70), S(3560,3880,420,80)],
  st:[[900,330],[2080,410],[3380,300]],
  cp:[[2230,500]], goal:[4080,420],
  sg:[[250,480,'sgRoll'],[700,480,'sgJump'],[960,420,'sgStomp']]},

 {n:'Lily Steps', sky:1, w:4800, start:[140,480],
  s:[G([-300,480],[700,480]), P(820,440,140), P(1060,400,140), P(1300,440,140),
     G([1540,470],[2100,470]),
     G([2720,470],[3300,470],[3300,250],[3900,250]), PAD(3200,470),
     G([4050,480],[4900,480])],
  mv:[M(2180,470,140,300,0,4,0)],
  sp:[[2900,470,80],[4300,480,80]],
  en:[S(1640,2000,470,70), S(3420,3820,250,90), S(4450,4700,480,80)],
  st:[[1130,320],[2400,380],[3230,170]],
  cp:[[1600,470],[2780,470]], goal:[4650,480],
  sg:[[3080,470,'sgPad']]},

 {n:'Thistle Hills', sky:2, w:4650, start:[140,480],
  s:[G([-300,480],[500,480],[800,380],[1000,380],[1300,480],[1700,480]),
     G([1860,500],[2300,500]),
     G([2560,240],[3100,240],[3500,460],[3700,460]),
     G([3860,460],[4700,460])],
  mv:[M(2380,500,130,0,-240,4.5,0)],
  sp:[[1330,480,120],[2750,240,80],[3560,460,90]],
  en:[S(1950,2250,500,80), S(2860,3060,240,90), S(3950,4200,460,90), S(4260,4430,460,110,100)],
  st:[[900,290],[2445,190],[3605,370]],
  cp:[[1920,500],[3900,460]], goal:[4520,460],
  sg:[[1180,430,'sgThistle']]},

 {n:'Willow Wind', sky:3, w:4950, start:[140,480],
  s:[G([-300,480],[600,480]), P(700,430,120), P(940,380,120), P(1180,330,120),
     G([1400,330],[1900,330]),
     G([2900,380],[3500,380]), PAD(3420,380),
     G([3560,140],[4200,140]),
     G([4300,420],[5000,420])],
  mv:[M(1980,360,120,300,0,3.6,0), M(2440,320,120,300,0,3.6,0.5)],
  sp:[[3800,140,80]],
  en:[F(820,370,0,50,2.4), F(1060,270,0,45,2.0,0.3), S(1500,1850,330,80), F(3150,300,40,40,2.2),
      S(3220,3360,380,80), F(4000,70,0,40,2.0), S(4450,4700,420,90)],
  st:[[1240,250],[2420,250],[3440,60]],
  cp:[[1450,330],[2960,380],[3620,140]], goal:[4820,420], sg:[]},

 {n:'Murk Gate', sky:4, w:5250, start:[140,480],
  s:[G([-300,480],[520,480],[520,540],[1080,540],[1080,480],[1500,480]),
     P(600,430,110), P(800,400,110),
     G([1760,200],[2300,200],[2600,420],[2800,420]),
     G([3420,440],[4000,440]), PAD(3940,440),
     G([4080,200],[4600,200]),
     G([4700,460],[5300,460])],
  mv:[M(1560,480,120,0,-280,4.2,0), M(2880,420,120,320,0,4,0)],
  sp:[[530,540,540],[2150,200,70],[4300,200,70]],
  en:[S(1150,1450,480,90), S(1200,1450,480,130,300), F(2000,120,0,40,2.2), F(3370,330,0,80,2.6),
      S(3550,3750,440,100), S(3780,3880,440,80), S(4440,4580,200,110)],
  st:[[855,320],[2060,110],[3040,330]],
  cp:[[1150,480],[1800,200],[3460,440]], goal:[5120,460], sg:[]},

 {n:'Sludge Pond', sky:5, w:1200, start:[110,380], arena:true,
  s:[W(-200,-600,200,1700), W(1200,-600,200,1700),
     G([0,380],[220,380],[220,480],[980,480],[980,380],[1200,380])],
  mv:[], sp:[], en:[],
  st:[[110,250],[600,330],[1090,250]],
  cp:[], goal:null, sg:[],
  boss:{x:760, fy:480, r:48, x0:0, x1:1200, steps:[[0,220,380],[980,1200,380]]}},

 /* ---------- World 2: the Misty Mills ---------- */
 {n:'Mill Road', sky:6, wd:2, w:4700, start:[140,480],
  s:[G([-300,480],[1200,480],[1500,420],[1900,420]),
     G([2300,220],[2900,220],[3200,420],[3500,420]),
     G([3650,460],[4800,460])],
  mv:[], wz:[WZ(1980,150,110)],
  sp:[],
  en:[B(700,1100,480,70), S(1550,1850,420,70), S(2450,2800,220,80), B(3900,4250,460,90)],
  st:[[900,360],[2035,90],[3350,320]],
  cp:[[1700,420],[2400,220]], goal:[4560,460],
  sg:[[560,480,'sgBurr'],[1820,420,'sgWind']]},

 {n:'Fog Bridges', sky:7, wd:2, w:5050, start:[140,480],
  s:[G([-300,480],[600,480]), P(720,430,120), P(940,390,120), P(1160,430,120),
     G([1380,460],[1900,460]),
     G([2560,440],[3000,440]),
     G([3260,200],[3700,200]),
     G([3800,460],[4300,460]),
     G([4520,460],[5100,460])],
  mv:[M(1980,460,130,320,0,4,0)], wz:[WZ(3080,140,100)],
  sp:[],
  en:[F(1050,300,0,40,2.2), B(1450,1820,460,90), S(3320,3650,200,90), B(3880,4230,460,110), F(4100,360,60,30,2)],
  st:[[1000,300],[2150,350],[3130,70]],
  cp:[[1420,460],[2600,440],[3850,460]], goal:[4900,460], sg:[]},

 {n:'Wheelwater', sky:8, wd:2, w:4950, start:[140,480],
  s:[G([-300,480],[700,480],[900,400],[1300,400]),
     G([1620,220],[2100,220]),
     G([2700,420],[3200,420]),
     G([3460,180],[3900,180]),
     G([4000,460],[4850,460])],
  mv:[M(1400,480,120,0,-260,4.5,0), M(2180,260,120,280,120,4.2,0)], wz:[WZ(3280,120,100)],
  sp:[[1050,400,90],[2880,420,90]],
  en:[B(1700,2060,220,90), S(3000,3180,420,100), F(3700,100,0,40,2), B(4100,4400,460,120), S(4450,4650,460,90)],
  st:[[1095,300],[2330,180],[3330,70]],
  cp:[[1660,220],[2740,420],[4040,460]], goal:[4720,460], sg:[]},

 {n:'High Sails', sky:9, wd:2, w:5300, start:[140,480],
  s:[G([-300,480],[500,480]), PAD(440,480),
     G([560,220],[1000,220]),
     G([1260,-20],[1800,-20]),
     G([1900,200],[2400,200],[2700,420],[3000,420]),
     G([3560,440],[4000,440]), PAD(3940,440),
     G([4060,160],[4500,160]),
     G([4600,460],[5250,460])],
  mv:[M(3080,420,120,300,0,3.8,0)], wz:[WZ(1080,-100,100)],
  sp:[[4250,160,80]],
  en:[B(620,950,220,80), S(1350,1720,-20,90), F(1550,-120,0,40,2.2), B(2750,2980,420,100)],
  st:[[780,110],[1130,-170],[4290,60]],
  cp:[[600,220],[1950,200],[3600,440]], goal:[5080,460], sg:[]},

 {n:'Grindstone Pass', sky:10, wd:2, w:5150, start:[140,480],
  s:[G([-300,480],[500,480],[500,540],[1000,540],[1000,480],[1300,480]),
     P(580,430,100), P(780,400,100),
     G([1560,160],[2000,160]),
     G([2300,460],[2700,460]),
     G([3300,440],[3700,440]), PAD(3660,440),
     G([3760,150],[4200,150]),
     G([4300,460],[5100,460])],
  mv:[M(2080,200,120,0,260,4,0), M(2780,440,110,300,0,3.6,0)], wz:[WZ(1380,100,100)],
  sp:[[510,540,480],[1740,160,60]],
  en:[F(700,300,0,50,2.4), B(1050,1280,480,110), B(1830,1990,160,80), S(2350,2650,460,120), S(2400,2650,460,140,200),
      B(3380,3620,440,130), F(3980,60,50,30,2), B(4400,4700,460,140)],
  st:[[690,330],[1430,30],[3020,350]],
  cp:[[1080,480],[1600,160],[2340,460],[3340,440]], goal:[4900,460], sg:[]},

 {n:'The Great Mill', sky:11, wd:2, w:1200, start:[110,380], arena:true,
  s:[W(-200,-600,200,1700), W(1200,-600,200,1700),
     G([0,380],[220,380],[220,480],[980,480],[980,380],[1200,380])],
  mv:[], sp:[], en:[],
  st:[[110,250],[600,330],[1090,250]],
  cp:[], goal:null, sg:[],
  boss:{kind:'mill', x:760, fy:480, r:50, x0:0, x1:1200, steps:[[0,220,380],[980,1200,380]]}}
];

function prep(L) {
  if (L._prep) return L;
  for (const s of L.s) {
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for (const [x,y] of s.p) { x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y); }
    s.bb = [x0,y0,x1,y1];
  }
  L._prep = true; return L;
}

function moverAt(m, t) {
  const a = 2*Math.PI*(t/m.p + m.ph);
  const o = (1-Math.cos(a))/2, dv = Math.sin(a)*Math.PI/m.p;
  return {x:m.x+m.dx*o, y:m.y+m.dy*o, vx:m.dx*dv, vy:m.dy*dv};
}
function enemyPos(e, t) {
  if (e.t === 'r') return {x:e.x0 + e.dir*e.sp*(t-e.born), y:e.y-16, dir:e.dir, r:16};
  if (e.t === 's' || e.t === 'b') {
    const d = e.x2-e.x1, u = (((t*e.sp+e.off) % (2*d)) + 2*d) % (2*d);
    return {x: u<d ? e.x1+u : e.x1+2*d-u, y: e.y-17, dir: u<d?1:-1, r: e.t==='b'?16:17};
  }
  const a = 2*Math.PI*(t/e.p + e.ph);
  return {x:e.x+e.ax*Math.cos(a), y:e.y+e.ay*Math.sin(a), dir: Math.sin(a)>0?-1:1, r:16};
}

function newState(L) {
  prep(L);
  const S = {t:0, b:null, en:L.en.map(e => Object.assign({alive:true, dt:-1}, e)),
    st:L.st.map(()=>false), cp:-1, lives:5, dead:0, over:false, win:false, wt:0, shake:0, deaths:0,
    boss: L.boss ? {x:L.boss.x, y:L.boss.fy-L.boss.r, vx:0, vy:0, r:L.boss.r, hp:3, m:'walk', tm:2.2, inv:0, pop:0, pb:L.boss.fy, hit:-9} : null};
  spawnBall(S, L.start);
  return S;
}
function spawnBall(S, p) {
  S.b = {x:p[0], y:p[1]-K.r-1, vx:0, vy:0, a:0, w:0, gr:false, gvx:0, gvy:0, cy:0, jb:0, jh:true, jc:false, sq:0, face:1, pad:false, born:S.t};
}
function respawn(S, L) {
  spawnBall(S, S.cp>=0 ? L.cp[S.cp] : L.start);
  if (S.boss) { const B=S.boss; B.x=L.boss.x; B.y=L.boss.fy-B.r; B.vx=0; B.vy=0; B.m='walk'; B.tm=2; B.inv=1; B.pb=L.boss.fy; }
}

function collideShape(b, pts, bb, vx, vy, kind) {
  const R = K.r;
  if (b.x+R<bb[0] || b.x-R>bb[2] || b.y+R<bb[1] || b.y-R>bb[3]) return;
  const n = pts.length;
  for (let i=0;i<n;i++) {
    const p = pts[i], q = pts[(i+1)%n];
    const ex=q[0]-p[0], ey=q[1]-p[1];
    let u = ((b.x-p[0])*ex + (b.y-p[1])*ey) / (ex*ex+ey*ey);
    u = u<0?0:u>1?1:u;
    const cx=p[0]+ex*u, cy=p[1]+ey*u;
    const dx=b.x-cx, dy=b.y-cy, d2=dx*dx+dy*dy;
    if (d2 >= R*R) continue;
    const d = Math.sqrt(d2);
    let nx, ny;
    if (d < 1e-4) { nx=0; ny=-1; } else { nx=dx/d; ny=dy/d; }
    b.x += nx*(R-d); b.y += ny*(R-d);
    const rvx=b.vx-vx, rvy=b.vy-vy, vn=rvx*nx+rvy*ny;
    if (vn < 0) {
      const e = (ny<-0.5 && vn<-420) ? 0.18 : 0;
      b.vx -= (1+e)*vn*nx; b.vy -= (1+e)*vn*ny;
    }
    if (ny < -0.55) { b.gr=true; b.gvx=vx; b.gvy=vy; if (kind==='pad') b.pad=true; }
  }
}
function moverRect(m, t) { const q=moverAt(m,t); return {q, pts:rect(q.x,q.y,m.w,24), bb:[q.x,q.y,q.x+m.w,q.y+24]}; }

function circRect(x,y,r,x0,y0,x1,y1) {
  const cx=Math.max(x0,Math.min(x,x1)), cy=Math.max(y0,Math.min(y,y1));
  return (x-cx)**2+(y-cy)**2 < r*r;
}

function die(S, ev) {
  if (S.dead>0 || S.win || S.over) return;
  S.dead = 1.1; S.lives--; S.deaths++;
  ev.push({e:'die', x:S.b.x, y:S.b.y});
}

function bossStep(S, L, dt, ev) {
  const B = S.boss, b = S.b, BL = L.boss;
  if (B.hp <= 0) { B.pop += dt; if (B.pop>1.8 && !S.win) { S.win=true; ev.push({e:'win'}); } return; }
  B.inv = Math.max(0, B.inv-dt);
  const mill = BL.kind === 'mill';
  const spd = mill ? [0,200,160,120][B.hp] : [0,175,125,85][B.hp];
  const tx = S.dead>0 ? BL.x : b.x;
  if (B.m==='walk') {
    B.vx = Math.abs(tx-B.x)<8 ? 0 : Math.sign(tx-B.x)*spd;
    B.tm -= dt; if (B.tm<=0) { B.m='crouch'; B.tm=0.5; B.vx=0; }
  } else if (B.m==='crouch') {
    B.vx=0; B.tm -= dt;
    if (B.tm<=0) { B.m='air'; B.vy=-760-(3-B.hp)*70; const lim=260+(3-B.hp)*60;
      B.vx = Math.max(-lim, Math.min(lim, (tx-B.x)*1.15)); ev.push({e:'bjump'}); }
  } else if (B.m==='stun') {
    B.vx=0; B.tm -= dt; if (B.tm<=0) { B.m='walk'; B.tm = 1.2+B.hp*0.3; }
  }
  B.pb = B.y + B.r;
  B.vy = Math.min(K.maxfall, B.vy + K.g*dt);
  B.x += B.vx*dt; B.y += B.vy*dt;
  let gy = BL.fy;
  for (const s of BL.steps) if (B.x>s[0]-B.r*0.3 && B.x<s[1]+B.r*0.3 && B.pb<=s[2]+2) gy=Math.min(gy,s[2]);
  if (B.y+B.r >= gy && B.vy>=0) {
    B.y = gy-B.r;
    if (B.m==='air') { B.m='stun'; B.tm=mill?1.25:0.85; S.shake=0.45; ev.push({e:'bland', x:B.x, y:gy});
      if (mill && gy===BL.fy) for (const dir of [-1,1]) S.en.push({t:'r', x0:B.x+dir*(B.r-6), dir, sp:230+(3-B.hp)*45, y:BL.fy, born:S.t, alive:true, dt:-1}); }
    B.vy = 0;
  }
  for (const s of BL.steps) if (B.y+B.r > s[2]+2) {
    if (s[0]<=BL.x0+1) B.x=Math.max(B.x, s[1]+B.r); else B.x=Math.min(B.x, s[0]-B.r);
  }
  B.x = Math.max(BL.x0+B.r, Math.min(BL.x1-B.r, B.x));
  if (S.dead>0 || S.win) return;
  const dx=b.x-B.x, dy=b.y-B.y, rr=K.r+B.r-4;
  if (dx*dx+dy*dy < rr*rr) {
    if (dy < -B.r*0.4 && b.vy > -100 && (!mill || B.m==='stun' || B.inv>0)) {
      if (B.inv<=0) {
        B.hp--; B.inv=1.6; B.hit=S.t; S.shake=0.35;
        ev.push({e:'bosshit', x:B.x, y:B.y-B.r});
        if (B.hp>0 && !mill) {
          const n = B.hp===2 ? 1 : 2;
          for (let i=0;i<n;i++) {
            const sp=95+i*35, d=720, x1=240, want=Math.max(0, Math.min(d, B.x-x1));
            S.en.push({t:'s', x1, x2:x1+d, y:BL.fy, sp, off:(i ? 2*d-want : want) - S.t*sp, alive:true, dt:-1, born:S.t});
          }
          if (B.m!=='air') { B.m='walk'; B.tm=1.0; }
        }
        if (mill && B.hp>0) { B.m='walk'; B.tm=1.1; }
      }
      b.vy = -820; b.vx = (dx>=0?1:-1)*260; b.jc=false; b.gr=false; b.cy=0;
    } else if (B.inv<=0) die(S, ev);
  }
}

function step(S, L, inp) {
  const ev = [], dt = K.dt;
  S.t += dt; if (S.shake>0) S.shake -= dt;
  if (S.win) { S.wt += dt; if (S.boss) bossStep(S,L,dt,ev); return ev; }
  if (S.over) return ev;
  if (S.boss) bossStep(S, L, dt, ev);
  if (S.win) return ev;
  if (S.dead > 0) {
    S.dead -= dt;
    if (S.dead <= 0) { S.dead=0; if (S.lives<=0) { S.over=true; ev.push({e:'over'}); } else { respawn(S,L); ev.push({e:'respawn'}); } }
    return ev;
  }
  const b = S.b;
  if (inp.j && !b.jh) b.jb = K.buf; else b.jb = Math.max(0, b.jb-dt);
  b.jh = !!inp.j;
  const dir = (inp.r?1:0) - (inp.l?1:0);
  if (dir) b.face = dir;
  const gvx = b.gr ? b.gvx : 0;
  let rv = b.vx - gvx;
  if (dir) {
    let a = b.gr ? K.acc : K.aacc; if (rv*dir < 0) a *= K.turn;
    if (rv*dir < K.maxv) { rv += dir*a*dt; if (rv*dir > K.maxv) rv = dir*K.maxv; }
    else if (b.gr) rv = dir*Math.max(K.maxv, rv*dir - K.fric*0.6*dt);
  } else if (b.gr) { const f=K.fric*dt; rv = Math.abs(rv)<=f ? 0 : rv-Math.sign(rv)*f; }
  else { rv *= (1-0.5*dt); if (Math.abs(rv) > K.maxv*1.1) rv -= Math.sign(rv)*450*dt; }
  b.vx = rv + gvx;
  if (b.jb>0 && b.cy>0) {
    b.vy = -K.jump + Math.min(0, b.gr?b.gvy:0);
    b.jb=0; b.cy=0; b.jc=true; b.gr=false;
    ev.push({e:'jump', x:b.x, y:b.y+K.r});
  }
  if (b.jc && !b.jh && b.vy < -K.jump*K.cut) { b.vy = -K.jump*K.cut; b.jc=false; }
  if (b.vy >= 0) b.jc = false;
  b.vy = Math.min(K.maxfall, b.vy + K.g*dt);
  b.wind = false;
  if (L.wz) for (const z of L.wz) if (b.x>z.x && b.x<z.x+z.w && b.y>z.y && b.y<z.y+z.h) {
    b.vy += z.fy*dt; if (b.vy < -520) b.vy = -520; b.wind = true; b.jc = false;
  }
  b.x += b.vx*dt; b.y += b.vy*dt;
  const wasGr = b.gr, vyb = b.vy;
  b.gr = false; b.pad = false;
  const mvs = L.mv.map(m => moverRect(m, S.t));
  for (let it=0; it<2; it++) {
    for (const s of L.s) collideShape(b, s.p, s.bb, 0, 0, s.k);
    for (const m of mvs) collideShape(b, m.pts, m.bb, m.q.vx, m.q.vy, 'p');
  }
  if (b.gr) { b.cy = K.coy; if (!wasGr && vyb>380) { b.sq=Math.min(1,vyb/1100); ev.push({e:'land', x:b.x, y:b.y+K.r, v:vyb}); } }
  else b.cy = Math.max(0, b.cy-dt);
  if (b.pad) { b.vy=-K.pad; b.gr=false; b.cy=0; b.jc=false; ev.push({e:'pad', x:b.x, y:b.y+K.r}); }
  b.w = b.gr ? (b.vx-b.gvx)/K.r : b.w*0.995;
  b.a += b.w*dt;
  if (b.sq>0) b.sq = Math.max(0, b.sq-dt*4);
  if (b.x < K.r) { b.x=K.r; if (b.vx<0) b.vx=0; }
  if (b.x > L.w-K.r) { b.x=L.w-K.r; if (b.vx>0) b.vx=0; }
  // hazards
  for (const s of L.sp) if (circRect(b.x,b.y,K.r-3, s[0]+4, s[1]-15, s[0]+s[2]-4, s[1])) { die(S,ev); return ev; }
  if (b.y > K.death) { die(S, ev); return ev; }
  // enemies
  for (const e of S.en) {
    if (!e.alive) continue;
    if (e.t==='r') { const p=enemyPos(e,S.t); if (p.x<236 || p.x>964) { e.alive=false; e.dt=S.t; e.dx=p.x; e.dy=p.y; ev.push({e:'rpop', x:p.x, y:p.y}); continue; } }
    if (e.born!==undefined && S.t-e.born < (e.t==='r'?0.15:0.6)) continue;
    const p = enemyPos(e, S.t), dx=b.x-p.x, dy=b.y-p.y, rr=K.r+p.r-3;
    if (dx*dx+dy*dy < rr*rr) {
      if (e.t!=='b' && e.t!=='r' && dy < -p.r*0.3 && b.vy > -60) {
        e.alive=false; e.dt=S.t; e.dx=p.x; e.dy=p.y;
        b.vy = b.jh ? -K.stompHi : -K.stomp; b.jc=false; b.gr=false; b.cy=0;
        ev.push({e:'stomp', x:p.x, y:p.y});
      } else { die(S, ev); return ev; }
    }
  }
  for (let i=0;i<L.st.length;i++) {
    if (S.st[i]) continue;
    const s=L.st[i]; if ((b.x-s[0])**2+(b.y-s[1])**2 < (K.r+14)**2) { S.st[i]=true; ev.push({e:'star', x:s[0], y:s[1], i}); }
  }
  for (let i=0;i<L.cp.length;i++) {
    const c=L.cp[i]; if (i>S.cp && Math.abs(b.x-c[0])<34 && b.y>c[1]-140 && b.y<c[1]+4) { S.cp=i; ev.push({e:'check', x:c[0], y:c[1]}); }
  }
  if (L.goal && b.x > L.goal[0]-40 && Math.abs(b.y-(L.goal[1]-60))<100) { S.win=true; ev.push({e:'win'}); }
  return ev;
}

const api = {K, LEVELS, prep, newState, step, moverAt, enemyPos, respawn};
if (typeof module!=='undefined' && module.exports) module.exports = api; else root.LumoCore = api;
})(typeof window!=='undefined' ? window : this);
