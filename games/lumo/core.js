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
/* World 3 pieces (ice is a list of stretches of ground, ice:[[x0,x1],...]), crumbling stones, buttons and the gates they
   open, lightning that strikes where a cloud glows, and hail clouds. */
const CR = (x,y,w) => ({x, y, w:w||110});
const SW = (x,y,id,tm) => ({x, y, id, tm:tm||0});
const GT = (x,y,id,need,h) => ({x, y, id, need:need||1, h:h||260});
const LZ = (x,w,p,ph) => ({x, w, p, ph:ph||0});
const CL = (x1,x2,y,fl,sp,off,hp,ho) => ({t:'c', x1, x2, y, fl, sp:sp||60, off:off||0, hp:hp||1.7, ho:ho||0});
const BOLT = {warn:0.85, hit:0.27};
/* World 4 pieces: water that holds Lumo up (cur pushes him along it), lily
   rafts that sink while he stands on them, whirlpools that send him from one
   spot to another, and ink fish that leap out of the water now and then. */
const WA = (x0,x1,y,cur,yb) => ({x0, x1, y, cur:cur||0, yb:yb||0});
const RF = (x,y,w) => ({x, y, w:w||110});
const PT = (x1,y1,x2,y2) => ({x1, y1, x2, y2});
const FI = (x,y,h,p,ph) => ({t:'f', x, y, h, p, ph:ph||0});
const FISH = {r:15, warn:0.6};
const fishAir = h => 2*Math.sqrt(2*h/K.g);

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
  boss:{kind:'mill', x:760, fy:480, r:50, x0:0, x1:1200, steps:[[0,220,380],[980,1200,380]]}},

 /* ---------- World 3: the Inkwell Peaks ---------- */
 {n:'Stormfoot', sky:12, wd:3, w:8800, start:[140,480],
  s:[G([-300,480],[1700,480]),
     G([2440,480],[3200,480],[3600,400],[4000,400]), P(2600,370,120),
     G([4200,420],[4800,420]),
     G([5460,240],[6000,240],[6300,480],[7600,480]),
     G([8120,480],[8900,480])],
  ice:[[880,1700],[3200,4000],[7000,7600]],
  cr:[CR(1820,460), CR(2020,440), CR(2220,460), CR(4900,370,100), CR(5080,310,100), CR(5260,250,100), CR(7700,470,120), CR(7920,470,120)],
  mv:[], sp:[[4500,420,90]],
  en:[S(380,800,480,60), CL(2700,3120,300,480,55,0,1.8), S(3700,3950,400,70), S(4280,4440,420,70),
      CL(5600,5950,140,240,50,0,1.6,0.8), S(6550,6900,480,80), S(7150,7500,480,70)],
  st:[[2900,80],[5170,170],[7810,370]],
  cp:[[2500,480],[4260,420],[5520,240],[6420,480]], goal:[8600,480],
  sg:[[700,480,'sgIce'],[1640,480,'sgCrumble'],[2520,480,'sgCloud']]},

 {n:'Icicle Ledge', sky:13, wd:3, w:9300, start:[140,480],
  s:[G([-300,480],[1500,480]),
     G([1760,420],[2300,420],[2700,340],[3300,340]),
     G([3520,300],[3900,300]), PAD(3850,300),
     G([3960,80],[4500,80],[4900,200],[5300,200]),
     G([6040,220],[6600,220],[6900,480],[7400,480]),
     G([8300,460],[9300,460])],
  ice:[[600,1500],[2300,3300],[4500,5300]],
  cr:[CR(1560,450,110), CR(5420,200), CR(5620,220), CR(5820,200)],
  mv:[M(7500,470,120,320,0,4.2,0), M(8040,440,120,0,-160,3.8,0.25)],
  sp:[[1050,480,70],[2850,340,70],[4200,80,60],[7080,480,60]],
  en:[S(1800,2250,420,70), S(2950,3250,340,80), CL(4100,4450,-60,80,50,0,1.5), S(6100,6550,220,80), S(7180,7380,480,90),
      CL(8400,8900,330,460,60,0,1.6), S(8950,9150,460,80)],
  st:[[1085,370],[4330,-40],[7700,360]],
  cp:[[1800,420],[3560,300],[4000,80],[6080,220],[8340,460]], goal:[9100,460], sg:[]},

 {n:'Thunder Locks', sky:14, wd:3, w:9400, start:[140,480],
  s:[G([-300,480],[5650,480]),
     P(700,380,120), P(900,280,170),
     P(3900,250,520),
     G([6150,480],[9400,480]),
     P(6600,390,100), P(7000,160,150)],
  ice:[[2400,3050]],
  cr:[CR(3660,400,100), CR(3780,330,100), CR(5760,470), CR(5960,470)],
  sw:[SW(990,280,1), SW(1700,480,2,6), SW(4300,480,3), SW(4350,250,3), SW(5400,480,4,5.5), SW(7075,160,5)],
  gt:[GT(1200,480,1), GT(2950,480,2), GT(4850,480,3,2), GT(6300,480,4), GT(7500,480,5)],
  mv:[], sp:[],
  en:[S(1350,1650,480,60), S(3150,3500,480,70), S(5050,5300,480,80), CL(5250,5650,320,480,55,0,1.7), CL(6700,7150,330,480,50,0,1.8,0.6),
      S(7700,8100,480,80), S(8250,8650,480,90)],
  st:[[1000,180],[4150,160],[7075,60]],
  cp:[[1500,480],[3100,480],[4920,480],[6350,480],[7560,480]], goal:[9150,480],
  sg:[[560,480,'sgSwitch'],[1580,480,'sgTimer']]},

 {n:'Lightning Ridge', sky:15, wd:3, w:9700, start:[140,480],
  s:[G([-300,480],[1400,480],[1800,380],[2400,380]),
     G([2620,200],[3200,200],[3500,420],[4200,420]),
     G([4940,420],[5600,420]), PAD(5550,420),
     G([5700,140],[6400,140],[6700,480],[7300,480]),
     G([8000,480],[9700,480])],
  cr:[CR(4320,420), CR(4520,400), CR(4720,420)],
  mv:[M(7400,470,120,350,0,4.4,0)], wz:[WZ(2450,140,110)],
  lz:[LZ(700,80,3.0,0), LZ(1050,80,3.0,0.5), LZ(1950,90,2.6,0), LZ(2200,90,2.6,0.4), LZ(3700,80,2.4,0), LZ(3950,80,2.4,0.5),
      LZ(4500,120,3.2,0.2), LZ(5950,80,2.2,0), LZ(6150,80,2.2,0.5), LZ(7600,100,3.0,0.1),
      LZ(8300,80,2.1,0), LZ(8500,80,2.1,0.86), LZ(8700,80,2.1,0.72)],
  sp:[[5150,420,70]],
  en:[S(1500,1750,480,60), S(2750,3100,200,80), S(5000,5100,420,60), S(6450,6650,480,80), S(8900,9200,480,90)],
  st:[[2505,60],[5620,70],[8500,370]],
  cp:[[1450,480],[2680,200],[4980,420],[5760,140],[8060,480]], goal:[9450,480],
  sg:[[520,480,'sgBolt']]},

 {n:'The Inkfall', sky:16, wd:3, w:10400, start:[140,480],
  s:[G([-300,480],[700,480],[1100,400],[1600,400]),
     G([1820,420],[3800,420]), P(2600,310,120),
     G([4300,300],[4900,300]), PAD(4850,300),
     G([4960,60],[5600,60],[5900,300],[6300,300],[6600,480],[7400,480]), P(5650,-60,120),
     G([8200,460],[10400,460])],
  ice:[[700,1600],[3300,3800]],
  cr:[CR(3900,400), CR(4100,340)],
  sw:[SW(2000,420,1,6.5), SW(5710,-60,2)],
  gt:[GT(3350,420,1), GT(6900,480,2)],
  mv:[M(7480,460,120,300,0,4,0), M(7880,440,120,0,-200,4.2,0.3)],
  wz:[], lz:[LZ(2700,80,2.6,0), LZ(3100,80,2.6,0.5), LZ(5100,90,2.3,0.2), LZ(9300,80,2.0,0), LZ(9500,80,2.0,0.85), LZ(9700,80,2.0,0.7)],
  sp:[[1300,400,70],[6100,300,60],[8600,460,70]],
  en:[S(200,620,480,60), S(1900,2350,420,80), CL(2550,2950,300,420,55,0,1.7), S(4400,4750,300,80), CL(5150,5550,-90,60,55,0,1.5,0.5),
      S(6650,6850,480,90), S(7050,7350,480,100), CL(8300,8900,320,460,60,0,1.5), S(8800,8950,460,90)],
  st:[[2660,190],[5710,-160],[7660,350]],
  cp:[[1860,420],[3360,420],[4340,300],[5000,60],[6960,480],[8240,460]], goal:[10150,460], sg:[]},

 {n:'The Inkwell', sky:17, wd:3, w:1200, start:[110,380], arena:true,
  s:[W(-200,-600,200,1700), W(1200,-600,200,1700),
     G([0,380],[220,380],[220,480],[980,480],[980,380],[1200,380])],
  mv:[], sp:[], en:[],
  st:[[110,250],[600,330],[1090,250]],
  cp:[], goal:null, sg:[],
  boss:{kind:'murk', x:600, fy:480, hy:220, r:46, hp:4, x0:0, x1:1200, steps:[[0,220,380],[980,1200,380]]}},

 /* ---------- World 4: the Lantern Lagoon ---------- */
 {n:'Lantern Shore', sky:18, wd:4, w:8500, start:[140,480],
  s:[G([-300,480],[1400,480]),
     G([2000,480],[2700,480],[3000,400],[3500,400]),
     G([4300,400],[5000,400],[5300,480],[5800,480]),
     G([6600,480],[7200,480]),
     G([7600,480],[8600,480])],
  wa:[WA(1400,2000,500), WA(5800,6600,500), WA(7200,7600,500)],
  rf:[RF(3600,380), RF(3880,360), RF(4150,380)],
  mv:[], sp:[[7750,480,80]],
  en:[S(400,900,480,60), S(2200,2650,480,70), S(4500,4900,400,70), FI(6050,500,230,2.6,0), FI(6350,500,230,2.6,0.5),
      S(6700,7100,480,80), FI(7400,500,220,2.4,0.3), S(7950,8250,480,80)],
  st:[[1700,385],[3940,240],[6200,400]],
  cp:[[2060,480],[4360,400],[6660,480]], goal:[8300,480],
  sg:[[1250,480,'sgSwim'],[3420,400,'sgRaft'],[5680,480,'sgFish']]},

 {n:'Whirlpool Docks', sky:19, wd:4, w:9000, start:[140,480],
  s:[G([-300,480],[1200,480]),
     G([2600,480],[3000,480]),
     G([3300,480],[3400,480],[3400,140],[4300,140],[4600,300],[5000,300]),
     G([5600,320],[6200,320],[6500,480],[7000,480]),
     G([8000,480],[9000,480])],
  wa:[WA(1200,2600,500,140), WA(3000,3300,500), WA(7000,8000,500,-110)],
  pt:[PT(3150,525,3560,90)],
  rf:[RF(5100,290), RF(5340,300)],
  mv:[], sp:[[3900,140,70]],
  en:[S(400,1000,480,60), FI(1900,500,220,2.6,0), S(3600,3850,140,70), S(4000,4250,140,80), S(5700,6100,320,80),
      FI(7400,500,230,2.2,0.3), FI(7750,500,230,2.2,0.8), S(8300,8700,480,90)],
  st:[[1550,385],[4150,40],[5390,180]],
  cp:[[2650,480],[3650,140],[5650,320],[8060,480]], goal:[8780,480],
  sg:[[1100,480,'sgCurrent'],[2900,480,'sgPortal']]},

 {n:'Reed Maze', sky:20, wd:4, w:9600, start:[140,480],
  s:[G([-300,480],[1000,480],[1300,380],[1800,380]),
     G([2600,380],[3100,380]),
     G([3400,-40],[4000,-40]),
     G([4800,160],[5400,160],[5700,480],[6300,480]),
     G([7400,480],[8300,480]), PAD(8250,480),
     G([8340,200],[9600,200])],
  wa:[WA(1800,2600,470), WA(6300,7400,500,100)],
  pt:[PT(3060,300,3480,-90)],
  rf:[RF(4100,-20), RF(4340,40), RF(4580,100)],
  mv:[M(6450,420,120,320,0,4,0)], sp:[[8900,200,80]],
  en:[S(300,800,480,60), F(1500,280,0,40,2.2), FI(2200,470,240,2.0,0), S(3550,3950,-40,70), S(5000,5350,160,80),
      FI(6650,500,240,2.3,0), FI(7050,500,240,2.3,0.5), S(7500,8000,480,90), S(9000,9350,200,80)],
  st:[[3700,-150],[4390,-80],[6950,360]],
  cp:[[2660,380],[3500,-40],[4860,160],[7460,480]], goal:[9450,200], sg:[]},

 {n:'Lighthouse Rocks', sky:21, wd:4, w:9800, start:[140,480],
  s:[G([-300,480],[800,480],[1100,380],[1500,380]),
     G([2300,360],[2900,360]), PAD(2850,360),
     G([2950,80],[3600,80],[3900,200],[4300,200],[4300,440],[5300,440],[5300,200],[5800,200],[6100,480],[7400,480]),
     G([8400,260],[9800,260])],
  wa:[WA(4300,5300,230)],
  cr:[CR(1600,360), CR(1820,330), CR(2060,350)],
  sw:[SW(6750,480,1)], gt:[GT(7100,480,1)],
  rf:[RF(7500,440), RF(7750,380), RF(8000,320), RF(8250,280)],
  mv:[], sp:[[9000,260,80]],
  en:[S(300,700,480,60), F(1900,240,0,40,2.0), S(2400,2800,360,70), S(3050,3450,80,80), FI(4600,230,240,2.0,0), FI(4950,230,240,2.0,0.5),
      S(6200,6550,480,80), F(7900,220,50,30,2.2), S(9200,9500,260,90)],
  st:[[3300,-40],[4800,120],[8300,155]],
  cp:[[1200,380],[2400,360],[3000,80],[5700,200],[7250,480]], goal:[9600,260], sg:[]},

 {n:'The Sunken Gate', sky:22, wd:4, w:10400, start:[140,480],
  s:[G([-300,480],[900,480]),
     G([1900,480],[2600,480]),
     G([3200,480],[4100,480]),
     G([4800,80],[5400,80]),
     G([6050,260],[6600,260],[6900,480],[7900,480]),
     G([9000,480],[10400,480])],
  wa:[WA(900,1900,500,120), WA(2600,3200,500,160), WA(4100,4800,520), WA(7900,9000,500,-100)],
  pt:[PT(4450,545,4900,30)],
  cr:[CR(5500,120), CR(5720,170), CR(5940,220)],
  sw:[SW(2000,480,1,5.5), SW(6550,260,2), SW(7300,480,2)],
  gt:[GT(3400,480,1), GT(7650,480,2,2)],
  rf:[RF(8100,440), RF(8400,420), RF(8700,440)],
  mv:[], sp:[],
  en:[FI(1300,500,240,2.2,0), FI(1650,500,240,2.2,0.45), S(3600,4000,480,80), S(4900,5300,80,80), S(7000,7250,480,80),
      FI(8250,500,250,2.0,0.2), FI(8550,500,250,2.0,0.7), S(9200,9600,480,90), S(9700,10000,480,90)],
  st:[[2300,360],[5150,-40],[8460,300]],
  cp:[[1960,480],[3600,480],[4900,80],[6100,260],[7750,480],[9060,480]], goal:[10150,480],
  sg:[[1950,480,'sgTimer']]},

 {n:'Gulp’s Deep', sky:23, wd:4, w:1200, start:[110,380], arena:true,
  s:[W(-200,-600,200,1700), W(1200,-600,200,1700),
     G([0,380],[240,380],[240,620],[960,620],[960,380],[1200,380])],
  wa:[WA(240,960,440,0,620)],
  mv:[], sp:[], en:[],
  st:[[110,250],[600,330],[1090,250]],
  cp:[], goal:null, sg:[],
  boss:{kind:'gulp', x:600, fy:440, r:46, hp:4, x0:0, x1:1200, ledges:[[0,240,380],[960,1200,380]]}}

];

function prep(L) {
  if (L._prep) return L;
  for (const s of L.s) {
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for (const [x,y] of s.p) { x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y); }
    s.bb = [x0,y0,x1,y1];
  }
  for (const c of (L.cr || [])) { c.p = rect(c.x, c.y, c.w, 24); c.bb = [c.x, c.y, c.x+c.w, c.y+24]; }
  L.sp = L.sp || []; L.mv = L.mv || [];
  L._prep = true; return L;
}

function moverAt(m, t) {
  const a = 2*Math.PI*(t/m.p + m.ph);
  const o = (1-Math.cos(a))/2, dv = Math.sin(a)*Math.PI/m.p;
  return {x:m.x+m.dx*o, y:m.y+m.dy*o, vx:m.dx*dv, vy:m.dy*dv};
}
function enemyPos(e, t) {
  if (e.t === 'r') return {x:e.x0 + e.dir*e.sp*(t-e.born), y:e.y-16, dir:e.dir, r:16};
  if (e.t === 'f') { // under water (hid) until it leaps; u is time into the leap
    const ta = fishAir(e.h), v = Math.sqrt(2*K.g*e.h), u = ((((t/e.p + e.ph) % 1) + 1) % 1)*e.p;
    if (u >= ta) return {x:e.x, y:e.y + 30, dir:1, r:FISH.r, hid:true, u, ta, vy:0};
    return {x:e.x, y:e.y + 10 - (v*u - K.g*u*u/2), dir:1, r:FISH.r, hid:false, u, ta, vy:K.g*u - v};
  }
  if (e.t === 'd') { const a = t-e.born; return {x:e.x0, y:e.y0 + 750*a*a, dir:1, r:11}; }
  if (e.t === 'c') {
    const d = e.x2-e.x1, u = (((t*e.sp+e.off) % (2*d)) + 2*d) % (2*d);
    return {x: u<d ? e.x1+u : e.x1+2*d-u, y: e.y + Math.sin(t*2 + e.off)*5, dir: u<d?1:-1, r:30};
  }
  if (e.t === 's' || e.t === 'b') {
    const d = e.x2-e.x1, u = (((t*e.sp+e.off) % (2*d)) + 2*d) % (2*d);
    return {x: u<d ? e.x1+u : e.x1+2*d-u, y: e.y-17, dir: u<d?1:-1, r: e.t==='b'?16:17};
  }
  const a = 2*Math.PI*(t/e.p + e.ph);
  return {x:e.x+e.ax*Math.cos(a), y:e.y+e.ay*Math.sin(a), dir: Math.sin(a)>0?-1:1, r:16};
}

/* Hail falls from a cloud every e.hp seconds, straight down from where the
   cloud was when it let go, and breaks when it reaches e.fl. */
function hailOf(e, t) {
  const out = [], k = Math.floor((t + e.ho)/e.hp);
  for (let j=k; j>=k-1; j--) {
    const ti = j*e.hp - e.ho, a = t - ti; if (a < 0) continue;
    const y = e.y + 22 + 750*a*a; if (y > e.fl) continue;
    out.push({x: enemyPos(e, ti).x, y, a});
  }
  return out;
}
/* A lightning spot glows for a while, then strikes for a moment. */
function boltPhase(z, t) { const u = ((((t/z.p + z.ph) % 1) + 1) % 1)*z.p; return u - (z.p - BOLT.warn - BOLT.hit); }
function floorAt(L, x) { if (!L.boss) return 480; let y = L.boss.fy; for (const s of L.boss.steps) if (x > s[0] && x < s[1]) y = Math.min(y, s[2]); return y; }

function newState(L) {
  prep(L);
  const S = {t:0, b:null, en:L.en.map(e => Object.assign({alive:true, dt:-1}, e)),
    st:L.st.map(()=>false), cp:-1, lives:5, dead:0, over:false, win:false, wt:0, shake:0, deaths:0,
    cr:(L.cr||[]).map(()=>({t:-1, gone:-1})), rf:(L.rf||[]).map(()=>({d:0, on:false})), ptc:0, sw:(L.sw||[]).map(()=>({on:false, t:0})), gp:(L.gt||[]).map(()=>0), bolts:[],
    boss: L.boss ? {x:L.boss.x, y:L.boss.fy-L.boss.r, vx:0, vy:0, r:L.boss.r, hp:L.boss.hp||3, max:L.boss.hp||3, m:'walk', tm:2.2, inv:0, pop:0, pb:L.boss.fy, hit:-9, nb:0, dd:0} : null};
  if (S.boss && L.boss.kind === 'murk') { S.boss.y = L.boss.hy; S.boss.m = 'float'; S.boss.tm = 2.4; }
  if (S.boss && L.boss.kind === 'gulp') { S.boss.y = L.boss.fy + 110; S.boss.m = 'swim'; S.boss.tm = 2.4; }
  spawnBall(S, L.start);
  return S;
}
function spawnBall(S, p) {
  S.b = {x:p[0], y:p[1]-K.r-1, vx:0, vy:0, a:0, w:0, gr:false, gvx:0, gvy:0, cy:0, jb:0, jh:true, jc:false, sq:0, face:1, pad:false, born:S.t};
}
function respawn(S, L) {
  spawnBall(S, S.cp>=0 ? L.cp[S.cp] : L.start);
  if (S.boss) { const B=S.boss; B.x=L.boss.x; B.y=L.boss.fy-B.r; B.vx=0; B.vy=0; B.m='walk'; B.tm=2; B.inv=1; B.pb=L.boss.fy;
    if (L.boss.kind === 'murk') { B.y = L.boss.hy; B.m = 'float'; B.tm = 2.2; B.nb = 0; }
    if (L.boss.kind === 'gulp') { B.y = L.boss.fy + 110; B.m = 'swim'; B.tm = 2.2; } }
  S.bolts = []; S.en = S.en.filter(e => e.t !== 'd' && (e.t !== 'r' || !e.ink));
  S.cr.forEach(c => { c.t = -1; c.gone = -1; }); S.rf.forEach(r => { r.d = 0; r.on = false; }); S.ptc = 0;
  (L.sw||[]).forEach((w,i) => { if (w.tm) S.sw[i].on = false; });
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
  if (BL.kind === 'murk') return murkStep(S, L, dt, ev);
  if (BL.kind === 'gulp') return gulpStep(S, L, dt, ev);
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

/* Mother Murk floats over the arena. She calls lightning down where Lumo is,
   drips ink, then drops to the floor to strike it, and only then, while she
   is dazed on the floor, can Lumo land on her. She gets quicker as she weakens. */
function murkStep(S, L, dt, ev) {
  const B = S.boss, b = S.b, BL = L.boss, hp = B.hp;
  const tx = S.dead>0 ? BL.x : b.x, spd = [0,200,175,150,125][hp];
  const ease = (y, k) => { B.y += (y - B.y)*Math.min(1, dt*k); };
  if (B.m === 'float' || B.m === 'aim') {
    const v = B.m === 'aim' ? spd*0.45 : spd;
    B.vx = Math.abs(tx-B.x) < 10 ? 0 : Math.sign(tx-B.x)*v;
    B.x += B.vx*dt; ease(BL.hy + Math.sin(S.t*2)*14, 3);
    if (hp <= 3 && S.dead <= 0) { B.dd -= dt; if (B.dd <= 0) { B.dd = hp <= 1 ? 0.75 : hp === 2 ? 1.0 : 1.4;
      S.en.push({t:'d', x0:B.x, y0:B.y + B.r*0.6, fl:floorAt(L, B.x), born:S.t, alive:true, dt:-1}); } }
    B.tm -= dt;
    if (B.m === 'float' && B.tm <= 0) { B.m = 'aim'; B.nb = [0,4,3,3,2][hp]; B.tm = 0.1; }
    else if (B.m === 'aim' && B.tm <= 0) {
      if (B.nb > 0 && S.dead <= 0) {
        const x = Math.max(BL.x0+40, Math.min(BL.x1-40, b.x + b.vx*0.18));
        S.bolts.push({x, t0:S.t, w:70}); B.nb--; B.tm = [0,0.6,0.75,0.85,1.0][hp]; ev.push({e:'warn', x});
      } else if (B.nb <= 0) { B.m = 'drop'; B.vy = 0; B.vx = 0; B.tm = 0.35; }
      else B.tm = 0.3;
    }
  } else if (B.m === 'drop') {
    B.tm -= dt;
    if (B.tm > 0) { B.y -= 40*dt; }
    else {
      B.vy = Math.min(1600, B.vy + 3000*dt); B.y += B.vy*dt;
      const gy = floorAt(L, B.x);
      if (B.y + B.r >= gy) { B.y = gy - B.r; B.vy = 0; B.m = 'stun'; B.tm = [0,1.2,1.3,1.45,1.6][hp]; S.shake = 0.5; ev.push({e:'bland', x:B.x, y:gy});
        if (hp <= 2 && gy === BL.fy) for (const dir of [-1,1]) S.en.push({t:'r', ink:true, x0:B.x+dir*(B.r-6), dir, sp:240+(2-hp)*50, y:BL.fy, born:S.t, alive:true, dt:-1}); }
    }
  } else if (B.m === 'stun') {
    B.tm -= dt; if (B.tm <= 0) { B.m = 'rise'; }
  } else if (B.m === 'rise') {
    B.y -= 330*dt; if (B.y <= BL.hy) { B.y = BL.hy; B.m = 'float'; B.tm = 1.4 + hp*0.3; B.dd = 0.6; }
  }
  B.x = Math.max(BL.x0+B.r, Math.min(BL.x1-B.r, B.x));
  for (let i = S.bolts.length-1; i >= 0; i--) {
    const z = S.bolts[i], a = S.t - z.t0;
    if (a > BOLT.warn + 0.6) { S.bolts.splice(i, 1); continue; }
    if (S.dead <= 0 && !S.win && a >= BOLT.warn && a < BOLT.warn + BOLT.hit && Math.abs(b.x - z.x) < z.w/2 + K.r*0.4) die(S, ev);
  }
  if (S.dead>0 || S.win) return;
  const dx=b.x-B.x, dy=b.y-B.y, rr=K.r+B.r-6;
  if (dx*dx+dy*dy < rr*rr) {
    if (B.m === 'stun' && dy < -B.r*0.35 && b.vy > -100) {
      if (B.inv <= 0) { B.hp--; B.inv = 1.8; B.hit = S.t; S.shake = 0.4; ev.push({e:'bosshit', x:B.x, y:B.y-B.r}); if (B.hp > 0) B.m = 'rise'; S.bolts = []; }
      b.vy = -820; b.vx = (dx>=0?1:-1)*280; b.jc=false; b.gr=false; b.cy=0;
    } else if (B.inv <= 0 && B.m !== 'rise') die(S, ev);
  }
}

/* Old Gulp lives in the lagoon between two shores. While Lumo stands on a
   shore, Gulp swims to it, ripples the water, and flops out onto that shore;
   there he lies gasping for a moment and Lumo can land on him. While Lumo is
   in the water, Gulp leaps straight up under him instead. */
const onShore = (BL, x) => BL.ledges.findIndex(l => x > l[0] && x < l[1]);
function gulpStep(S, L, dt, ev) {
  const B = S.boss, b = S.b, BL = L.boss, hp = B.hp, surf = BL.fy;
  const shore = S.dead > 0 ? -1 : onShore(BL, b.x), deep = surf + 110;
  if (B.m === 'swim') {
    const tx = shore === 0 ? BL.ledges[0][1] + 60 : shore === 1 ? BL.ledges[1][0] - 60 : S.dead > 0 ? BL.x : b.x;
    const v = [0,300,260,220,190][hp];
    B.vx = Math.abs(tx - B.x) < 8 ? 0 : Math.sign(tx - B.x)*v; B.x += B.vx*dt;
    B.y += (deep + Math.sin(S.t*2)*8 - B.y)*Math.min(1, dt*3);
    B.x = Math.max(BL.ledges[0][1] + B.r*0.6, Math.min(BL.ledges[1][0] - B.r*0.6, B.x));
    B.tm -= dt;
    if (B.tm <= 0 && S.dead <= 0 && Math.abs(tx - B.x) < 30) { B.m = 'warn'; B.tm = [0,0.55,0.65,0.75,0.85][hp]; B.tg = shore; ev.push({e:'warn', x:B.x}); }
  } else if (B.m === 'warn') {
    B.y += (surf + 50 - B.y)*Math.min(1, dt*4);
    if (B.tg < 0 && S.dead <= 0) B.x += Math.max(-120*dt, Math.min(120*dt, b.x - B.x));
    B.tm -= dt;
    if (B.tm <= 0) {
      ev.push({e:'splash', x:B.x, y:surf});
      if (B.tg >= 0) { // onto the shore, to the middle of it
        const l = BL.ledges[B.tg], aim = hp <= 3 && S.dead <= 0 ? b.x : (l[0] + l[1])/2;
        const tx = Math.max(l[0] + B.r + 4, Math.min(l[1] - B.r - 4, aim)), T = hp <= 2 ? 0.85 : 1.0, ty = l[2] - B.r;
        B.m = 'leap'; B.vx = (tx - B.x)/T; B.vy = (ty - B.y)/T - K.g*T/2;
      } else { B.m = 'breach'; B.vx = 0; B.vy = -Math.sqrt(2*K.g*(B.y - (surf - 230))); }
    }
  } else if (B.m === 'leap' || B.m === 'breach' || B.m === 'flop') {
    B.vy = Math.min(1400, B.vy + K.g*dt); B.x += B.vx*dt; B.y += B.vy*dt;
    const li = onShore(BL, B.x);
    if (B.m === 'leap' && li >= 0 && B.vy > 0 && B.y + B.r >= BL.ledges[li][2]) {
      B.y = BL.ledges[li][2] - B.r; B.vx = 0; B.vy = 0; B.m = 'stun'; B.tm = [0,1.25,1.4,1.55,1.7][hp]; S.shake = 0.45; ev.push({e:'bland', x:B.x, y:BL.ledges[li][2]});
    } else if (B.m !== 'leap' && B.vy > 0 && li < 0 && B.y > surf + 10) {
      B.m = 'swim'; B.tm = [0,0.9,1.2,1.5,1.9][hp]; ev.push({e:'splash', x:B.x, y:surf});
    } else if (B.y > deep + 40) { B.m = 'swim'; B.tm = 1; }
  } else if (B.m === 'stun') {
    B.tm -= dt;
    if (B.tm <= 0) { B.m = 'flop'; const tx = B.x < BL.x ? BL.ledges[0][1] + 140 : BL.ledges[1][0] - 140; B.vx = (tx - B.x)/0.8; B.vy = -560; }
  }
  B.x = Math.max(BL.x0+B.r, Math.min(BL.x1-B.r, B.x));
  if (S.dead>0 || S.win) return;
  const dx=b.x-B.x, dy=b.y-B.y, rr=K.r+B.r-6;
  if (dx*dx+dy*dy < rr*rr) {
    if (B.m === 'stun') {
      if (dy < -B.r*0.35 && b.vy > -100) {
        if (B.inv <= 0) { B.hp--; B.inv = 1.8; B.hit = S.t; S.shake = 0.4; ev.push({e:'bosshit', x:B.x, y:B.y-B.r}); if (B.hp > 0) { B.tm = Math.min(B.tm, 0.25); } }
        b.vy = -820; b.vx = (dx>=0?1:-1)*240; b.jc=false; b.gr=false; b.cy=0;
      } else { b.vx = (dx>=0?1:-1)*320; b.vy = Math.min(b.vy, -260); b.gr=false; b.cy=0; }
    } else if (B.inv <= 0 && B.m !== 'flop' && B.m !== 'swim') die(S, ev);
    else if (B.m === 'swim' && B.inv <= 0 && dy > -B.r*0.2) die(S, ev);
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
  const gvx = b.gr ? b.gvx : 0, ice = b.gr && b.ice;
  let rv = b.vx - gvx;
  if (dir) {
    let a = b.gr ? (ice ? K.acc*0.4 : K.acc) : K.aacc; if (rv*dir < 0) a *= ice ? 1.25 : K.turn;
    if (rv*dir < K.maxv) { rv += dir*a*dt; if (rv*dir > K.maxv) rv = dir*K.maxv; }
    else if (b.gr) rv = dir*Math.max(K.maxv, rv*dir - K.fric*(ice ? 0.06 : 0.6)*dt);
  } else if (b.gr) { const f=K.fric*(ice ? 0.07 : 1)*dt; rv = Math.abs(rv)<=f ? 0 : rv-Math.sign(rv)*f; }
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
  b.wet = 0;
  if (L.wa) for (const z of L.wa) if (b.x > z.x0 && b.x < z.x1 && b.y > z.y - K.r*0.3) {
    const dep = Math.min(1.8, (b.y - (z.y - K.r*0.3))/K.r);
    b.vy -= (K.g + 950)*dep*dt; b.vy *= 1 - 2.6*dt;
    if (!dir) b.vx *= 1 - 1.2*dt;
    b.x += z.cur*Math.min(1, dep)*dt;
    if (b.y > z.y + 150) { b.y = z.y + 150; if (b.vy > 0) b.vy = 0; }
    if (!b.wasWet && b.vy > 200) ev.push({e:'splash', x:b.x, y:z.y});
    b.wet = dep; if (dep < 1.3) b.cy = K.coy; b.jc = false;
    break;
  }
  b.wasWet = b.wet > 0;
  b.x += b.vx*dt; b.y += b.vy*dt;
  const wasGr = b.gr, vyb = b.vy;
  b.gr = false; b.pad = false; b.ice = false;
  const mvs = L.mv.map(m => moverRect(m, S.t));
  // buttons: pressed while Lumo sits on them; a timed one lets go after tm seconds
  if (L.sw) L.sw.forEach((w, i) => {
    const st = S.sw[i];
    if (Math.abs(b.x - w.x) < 28 && b.y > w.y - K.r - 18 && b.y < w.y + 4) { if (!st.on) ev.push({e:'sw', x:w.x, y:w.y}); st.on = true; st.t = S.t; }
    else if (w.tm && st.on && S.t - st.t > w.tm) { st.on = false; ev.push({e:'swoff', x:w.x, y:w.y}); }
  });
  const gts = [];
  if (L.gt) L.gt.forEach((g, i) => {
    let n = 0; L.sw.forEach((w, j) => { if (w.id === g.id && S.sw[j].on) n++; });
    const open = n >= g.need, under = b.x + K.r > g.x - 2 && b.x - K.r < g.x + 32;
    if (open) S.gp[i] = Math.min(1, S.gp[i] + dt*1.8); else if (!under) S.gp[i] = Math.max(0, S.gp[i] - dt*2.4);
    const y1 = g.y - g.h*S.gp[i], y0 = y1 - g.h;
    gts.push({pts:rect(g.x, y0, 30, y1-y0), bb:[g.x, y0, g.x+30, y1]});
  });
  // cracked stones drop half a second after Lumo lands, and come back later
  const crs = [];
  if (L.cr) L.cr.forEach((c, i) => {
    const st = S.cr[i];
    if (st.gone >= 0 && S.t - st.gone > 2.6 && !circRect(b.x, b.y, K.r+2, c.x, c.y, c.x+c.w, c.y+24)) { st.gone = -1; st.t = -1; }
    if (st.t >= 0 && st.gone < 0 && S.t - st.t > 0.5) { st.gone = S.t; ev.push({e:'crumble', x:c.x + c.w/2, y:c.y}); }
    if (st.gone < 0) crs.push(i);
  });
  // lily rafts sink while Lumo stands on them and float back up after
  const rfs = (L.rf||[]).map((r, i) => { const st = S.rf[i], y = r.y + st.d; return {pts:rect(r.x, y, r.w, 18), bb:[r.x, y, r.x+r.w, y+18], vy: st.on ? 75 : st.d > 0 ? -50 : 0}; });
  const rfOn = [];
  for (let it=0; it<2; it++) {
    for (const s of L.s) collideShape(b, s.p, s.bb, 0, 0, s.k);
    for (const m of mvs) collideShape(b, m.pts, m.bb, m.q.vx, m.q.vy, 'p');
    for (const g of gts) collideShape(b, g.pts, g.bb, 0, 0, 'w');
    for (const i of crs) { const c = L.cr[i], g0 = b.gr; b.gr = false; collideShape(b, c.p, c.bb, 0, 0, 'p'); if (b.gr && S.cr[i].t < 0) S.cr[i].t = S.t; b.gr = b.gr || g0; }
    rfs.forEach((r, i) => { const g0 = b.gr; b.gr = false; collideShape(b, r.pts, r.bb, 0, r.vy, 'p'); if (b.gr) rfOn[i] = true; b.gr = b.gr || g0; });
  }
  S.rf.forEach((st, i) => { if (rfOn[i] && !st.on) ev.push({e:'raft', x:L.rf[i].x + L.rf[i].w/2, y:L.rf[i].y + st.d}); st.on = !!rfOn[i]; st.d = st.on ? Math.min(700, st.d + 75*dt) : Math.max(0, st.d - 50*dt); });
  // whirlpools carry Lumo to their twin and spit him out upwards
  if (L.pt) { S.ptc = Math.max(0, S.ptc - dt); if (S.ptc <= 0) for (const p of L.pt) if ((b.x-p.x1)**2 + (b.y-p.y1)**2 < 34*34) {
    ev.push({e:'warp', x:p.x1, y:p.y1, x2:p.x2, y2:p.y2}); b.x = p.x2; b.y = p.y2; b.vy = -520; b.vx *= 0.5; b.gr = false; b.cy = 0; b.jc = false; S.ptc = 0.8; break; } }
  if (b.gr && L.ice) for (const r of L.ice) if (b.x > r[0] && b.x < r[1] && b.y > -900) { b.ice = true; break; }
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
  if (b.y > K.death && !b.wet) { die(S, ev); return ev; }
  if (L.lz) for (const z of L.lz) {
    const ph = boltPhase(z, S.t);
    if (ph >= BOLT.warn && ph < BOLT.warn + BOLT.hit && b.x + K.r*0.5 > z.x && b.x - K.r*0.5 < z.x + z.w) { die(S, ev); return ev; }
  }
  // enemies
  for (const e of S.en) {
    if (!e.alive) continue;
    if (e.t==='r') { const p=enemyPos(e,S.t); if (p.x<236 || p.x>964) { e.alive=false; e.dt=S.t; e.dx=p.x; e.dy=p.y; ev.push({e:'rpop', x:p.x, y:p.y}); continue; } }
    if (e.t==='d') { const p=enemyPos(e,S.t); if (p.y > e.fl-10) { e.alive=false; e.dt=S.t; e.dx=p.x; e.dy=e.fl-10; ev.push({e:'splash', x:p.x, y:e.fl}); continue; } }
    if (e.born!==undefined && S.t-e.born < (e.t==='d' ? 0 : e.t==='r'?0.15:0.6)) continue;
    const p = enemyPos(e, S.t), dx=b.x-p.x, dy=b.y-p.y, rr=K.r+p.r-3;
    if (p.hid) continue;
    if (e.t==='c') {
      // storm clouds are soft to land on and bounce you high; their hail hurts
      if (dx*dx+dy*dy < rr*rr && dy < -p.r*0.35 && b.vy > -60) { b.vy = -980; b.jc=false; b.gr=false; b.cy=0; ev.push({e:'puff', x:p.x, y:p.y-p.r}); }
      for (const h of hailOf(e, S.t)) if ((b.x-h.x)**2 + (b.y-h.y)**2 < (K.r+7)**2) { die(S, ev); return ev; }
      continue;
    }
    if (dx*dx+dy*dy < rr*rr) {
      if (e.t!=='b' && e.t!=='r' && e.t!=='d' && dy < -p.r*0.3 && b.vy > -60) {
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

const api = {K, LEVELS, BOLT, FISH, fishAir, prep, newState, step, moverAt, enemyPos, respawn, hailOf, boltPhase};
if (typeof module!=='undefined' && module.exports) module.exports = api; else root.LumoCore = api;
})(typeof window!=='undefined' ? window : this);
