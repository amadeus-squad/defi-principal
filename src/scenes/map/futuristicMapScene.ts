import * as THREE from 'three'

type Mode = 'time' | 'world' | 'dom'

interface Options {
  mode: Mode
  onEnter: (id: string | number) => void
}

export function mountFuturisticMap(host: HTMLDivElement, options: Options) {
  const T = THREE
  const $ = <E extends Element = Element>(s: string) => host.querySelector<E>(s)!
  const p2 = (n: number) => String(n).padStart(2, '0')
  const NOW = 2026

  const EDATA: [number, string, number, string][] = [[2008,'CA',1,'Ice-Core Climate Vault'],[2012,'FR',0,'CRISPR-Cas9 Gene Editing'],[2016,'FR',5,'Modular Solar Water Still'],[2016,'KE',6,'Mobile Money Schooling'],[2018,'FR',0,'Audio-Braille Reader'],[2020,'FR',0,'mRNA Therapeutics'],[2021,'KE',1,'Pay-As-You-Go Solar'],[2022,'JP',7,'Soft Exosuit Actuators'],[2025,'BR',5,'Canopy Sensor Network'],[2031,'INT',6,'Open Curriculum Mesh'],[2034,'JP',4,'Maglev Freight Loop'],[2036,'CL',2,'Atacama Orbital Relay'],[2038,'FR',5,'Mycelium Acoustic Domes'],[2039,'FR',0,'Cellular Regeneration'],[2041,'IS',1,'Geothermal Carbon Vaults'],[2044,'INT',3,'Planetary Commons Network']]
  const C: Record<string, [string, string, number, number]> = {CA:['Canada','Canada — Cold Frontiers',56,-106],FR:['France','France — From Concours Lépine to Bio-Architecture',46,2],KE:['Kenya','Kenya — Power Without a Grid',0,38],JP:['Japan','Japan — Machines That Move With Us',36,138],BR:['Brazil','Brazil — Reading the Canopy',-10,-52],CL:['Chile','Chile — Building Toward the Sky',-33,-71],IS:['Iceland','Iceland — Heat From Below',65,-18],INT:['International','International — Shared Infrastructure',-62,100]}
  const ORDER = ['CA','FR','KE','JP','BR','CL','IS','INT']
  const D: [string, string, string][] = [['HEALTH','HEALTH','Health — Healing, Access & Cellular Renewal'],['ENERGY','ENERGY & CLIMATE','Energy & Climate — Power at the Source'],['SPACE','SPACE','Space — Reaching Past the Atmosphere'],['DIGITAL & AI','DIGITAL & AI','Digital & AI — Minds Without Borders'],['TRANSPORT','TRANSPORT','Transport — Moving Without Friction'],['ENVIRONMENT','ENVIRONMENT & FOOD','Environment & Food — Feeding a Warm Planet'],['SOCIETY','SOCIETY & EDUCATION','Society & Education — Knowledge for Everyone'],['MATERIALS','MATERIALS & ROBOTICS','Materials & Robotics — Matter That Adapts']]
  const YEARS = [...new Set(EDATA.map(e => e[0]))].sort((a,b)=>a-b)
  const isPro = (y: number) => y > NOW
  const firstYear = (cc: string) => Math.min(...EDATA.filter(e => e[1]===cc).map(e => e[0]))
  const DCOL = ['#ff5a2c','#ffb02c','#9d8cff','#6fb7d6','#8fd6a2','#d6e66f','#ff8fa3','#cfc7ba']

  const cv = $<HTMLCanvasElement>('.fmap__canvas')
  const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(40, 1, .1, 100)
  const gs = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random())
  const ctex = (f: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = 64; f(c.getContext('2d')!); return new T.CanvasTexture(c) }
  const arcp = (x: CanvasRenderingContext2D, r: number, w: number) => { x.lineWidth = w; x.beginPath(); x.arc(32,32,r,0,7); x.stroke() }
  const dotT = ctex(x => { x.fillStyle='#fff'; x.beginPath(); x.arc(32,32,28,0,7); x.fill() })
  const ringT = ctex(x => { x.strokeStyle='#fff'; arcp(x,23,7) })
  const haloT = ctex(x => { x.fillStyle='#fff'; x.beginPath(); x.arc(32,32,9,0,7); x.fill(); x.strokeStyle='#fff'; arcp(x,27,3) })
  const spr = (t: THREE.Texture, col: number, s: number) => { const m = new T.Sprite(new T.SpriteMaterial({ map:t, color:col, transparent:true, depthWrite:false })); m.scale.set(s,s,1); return m }
  function pts(P: number[], col: number, size: number, op: number) {
    const g = new T.BufferGeometry(), c = new Float32Array(P.length), k = new T.Color(col)
    for (let i=0;i<P.length;i+=3){ const b=.3+Math.random()*.7; c[i]=k.r*b; c[i+1]=k.g*b; c[i+2]=k.b*b }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P),3))
    g.setAttribute('color', new T.BufferAttribute(c,3))
    return new T.Points(g, new T.PointsMaterial({ size, map:dotT, vertexColors:true, transparent:true, opacity:op, depthWrite:false, blending:T.AdditiveBlending, alphaTest:.01 }))
  }
  function ln(P: THREE.Vector3[], col: number, dash: boolean, op: number) {
    const g = new T.BufferGeometry().setFromPoints(P)
    const m = dash ? new T.LineDashedMaterial({ color:col, dashSize:.07, gapSize:.06, transparent:true, opacity:op }) : new T.LineBasicMaterial({ color:col, transparent:true, opacity:op })
    const l = new T.Line(g,m); if (dash) l.computeLineDistances(); return l
  }
  const ll2v = (lat: number, lon: number, r: number) => { lat*=Math.PI/180; lon*=Math.PI/180; return new T.Vector3(r*Math.cos(lat)*Math.sin(lon), r*Math.sin(lat), r*Math.cos(lat)*Math.cos(lon)) }

  type Lab = { e: HTMLDivElement; v: THREE.Vector3; g: THREE.Group; m: Mode; cond: () => boolean; dx: number; dy: number }
  const labs: Lab[] = []
  function lab(txt: string, cls: string, v: THREE.Vector3, g: THREE.Group, m: Mode, cond?: () => boolean, dx = 10, dy = -6) {
    const e = document.createElement('div'); e.className = 'fmap__lb ' + cls; e.textContent = txt; $<HTMLDivElement>('.fmap__labels').appendChild(e)
    const o: Lab = { e, v, g, m, cond: cond || (() => true), dx, dy }; labs.push(o); return o
  }

  const R = 1.7
  const gW = new T.Group(); scene.add(gW)
  gW.add(new T.Mesh(new T.SphereGeometry(R,28,18), new T.MeshBasicMaterial({ color: 0x6a5a4a, wireframe: true, transparent: true, opacity: .07 })))
  {
    const P: number[] = []
    for (let i=0;i<2400;i++){ const v = new T.Vector3(gs(),gs(),gs()).normalize().multiplyScalar(R*(.25+.75*Math.cbrt(Math.random()))); P.push(v.x,v.y,v.z) }
    ORDER.forEach(cc => { const c = ll2v(C[cc][2], C[cc][3], R); for (let i=0;i<70;i++){ const v = c.clone().add(new T.Vector3(gs(),gs(),gs()).multiplyScalar(.2)).normalize().multiplyScalar(R*(.9+Math.random()*.1)); P.push(v.x,v.y,v.z) } })
    gW.add(pts(P, 0xe9e4dc, .028, .9))
  }
  ;[[3.0,1.15,.35,1.0],[2.5,2.1,-.3,.4]].forEach(([a,b,rz,rx]) => {
    const P: THREE.Vector3[] = []
    for (let i=0;i<=120;i++){ const t = i/120*6.2832; P.push(new T.Vector3(a*Math.cos(t), b*Math.sin(t), 0)) }
    const l = ln(P, 0x6fb7d6, true, .35); l.rotation.set(rx as number, 0, rz as number); gW.add(l)
  })
  const mk: Record<string, { v: THREE.Vector3; s: THREE.Sprite }> = {}
  ORDER.forEach(cc => {
    const pro = isPro(firstYear(cc)), v = ll2v(C[cc][2], C[cc][3], R), s = spr(pro ? ringT : dotT, pro ? 0x6fb7d6 : 0xe9e4dc, pro ? .15 : .11)
    s.position.copy(v); gW.add(s); mk[cc] = { v, s }
    const n = EDATA.filter(e => e[1]===cc).length
    lab(cc==='INT' ? `INTERNATIONAL · ${p2(n)} GLOBAL EXHIBITS` : `${C[cc][0].toUpperCase()} (${cc}${pro?' · '+firstYear(cc):''})`, pro ? 'pro' : '', v, gW, 'world')
  })
  for (let i=0;i<ORDER.length-1;i++) {
    const a = ORDER[i], b = ORDER[i+1], pro = isPro(firstYear(b)), P: THREE.Vector3[] = [], A = mk[a].v.clone().normalize(), B = mk[b].v.clone().normalize()
    for (let k=0;k<=40;k++){ const t=k/40; P.push(A.clone().lerp(B,t).normalize().multiplyScalar(R*(1+.16*Math.sin(Math.PI*t)))) }
    gW.add(ln(P, pro?0x6fb7d6:0xff5a2c, pro, pro?.45:.5))
  }
  const haloW = spr(haloT, 0xff5a2c, .42); gW.add(haloW)

  const gT = new T.Group(); scene.add(gT); const SC = .21, xOf = (y: number) => (y-NOW)*SC, yOf = (x: number) => .35*Math.sin(x*.85+1)-.05
  {
    const a: number[] = [], b: number[] = []
    for (let i=0;i<3600;i++){ const x=(Math.random()*2-1)*4.9, y=yOf(x)+gs()*.26*(1-Math.abs(x)/9), z=gs()*.8; (x<0?a:b).push(x,y,z) }
    gT.add(pts(a,0xff8a5c,.03,.85), pts(b,0x6fb7d6,.03,.8))
  }
  {
    const h: THREE.Vector3[] = [], p: THREE.Vector3[] = []
    for (let x=xOf(2008); x<=xOf(2044)+.001; x+=.05) (x<=0?h:p).push(new T.Vector3(x,yOf(x),0))
    if (p.length>0) p.unshift(new T.Vector3(0,yOf(0),0))
    gT.add(ln(h,0xff5a2c,false,.9), ln(p,0x6fb7d6,true,.7))
    gT.add(ln([new T.Vector3(0,-2.6,0), new T.Vector3(0,3.4,0)], 0xe9e4dc, false, .35))
  }
  const tn: Record<number, { v: THREE.Vector3; s: THREE.Sprite }> = {}
  YEARS.forEach(y => { const pro = isPro(y), x = xOf(y), v = new T.Vector3(x, yOf(x), 0), s = spr(pro?ringT:dotT, pro?0x6fb7d6:0xe9e4dc, pro?.17:.14); s.position.copy(v); gT.add(s); tn[y]={v,s}; lab(String(y), pro?'pro':'dim', v, gT, 'time', undefined, -10, 12) })
  const pn = spr(dotT, 0xffffff, .09); pn.position.set(0, yOf(0), 0); gT.add(pn)
  lab('2026 · PRÉSENT', 'dim', new T.Vector3(0,3.4,0), gT, 'time', undefined, -34, -18)
  const haloT2 = spr(haloT, 0xff5a2c, .5); gT.add(haloT2)

  const gD = new T.Group(); scene.add(gD)
  const dc: THREE.Vector3[] = [], dn: { v: THREE.Vector3; s: THREE.Sprite; e: [number,string,number,string] }[][] = [], dcl: THREE.Points[] = [], dlines: { l: THREE.Line; i: number }[] = []
  D.forEach((d, i) => {
    const a = (i-1)/7*6.2832+.35, c = i ? new T.Vector3(Math.cos(a)*4.3, Math.sin(a)*2.5, gs()*.7) : new T.Vector3(-.2,0,0); dc.push(c)
    const sg = i ? .36 : .58, n = i ? 1000 : 1900, P: number[] = []
    for (let k=0;k<n;k++){ const s = k%3?sg*.55:sg; P.push(c.x+gs()*s, c.y+gs()*s*.9, c.z+gs()*s*.8) }
    const cl = pts(P, i?0xcfc7ba:0xffb89a, .036, .55); gD.add(cl); dcl.push(cl)
    lab(`${p2(i+1)} · ${d[1]}`, 'dim', c.clone().add(new T.Vector3(i?-.7:-.3, i?.9:.1, 0)), gD, 'dom', undefined, 0, 0)
    dn[i] = []
    EDATA.filter(e => e[2]===i).forEach(e => {
      const v = c.clone().add(new T.Vector3(gs()*sg*.9, gs()*sg*.7, gs()*.3))
      const pro = isPro(e[0]), s = spr(pro?ringT:dotT, pro?0x6fb7d6:0xe9e4dc, pro?.15:.12); s.position.copy(v); gD.add(s)
      const l = ln([c,v], pro?0x6fb7d6:0xff5a2c, pro, .7); gD.add(l); dlines.push({ l, i })
      lab(`${e[0]} · ${e[3]}`, pro?'pro':'', v, gD, 'dom', () => sel.dom===i, 8, -4)
      dn[i].push({ v, s, e })
    })
  })
  const links: { l: THREE.Line; a: number; b: number }[] = []
  { const pairs = [[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,1],[0,3],[0,7]]
    pairs.forEach(([a,b]) => {
      const A = dc[a], B = dc[b], m = A.clone().add(B).multiplyScalar(.5)
      const ctl = (a&&b) ? m.clone().add(m.clone().setZ(0).normalize().multiplyScalar(.55)) : m.clone().add(new T.Vector3(-(B.y-A.y), B.x-A.x, 0).normalize().multiplyScalar(.7))
      const curve = new T.QuadraticBezierCurve3(A,ctl,B)
      const P = curve.getPoints(48).slice(6,-6)
      const l = ln(P, 0x6fb7d6, true, .22); gD.add(l); links.push({ l, a, b })
    })
  }
  const haloD = spr(haloT, 0xff5a2c, .55); gD.add(haloD)


  let mode: Mode = options.mode
  const sel = { world: 'FR', time: 2016, dom: 0 }
  let mx = 0, my = 0, px = 0, py = 0, camZ = 7, rx = 0, ry = 0, rv = 0
  let tgt: { ry: number; rx: number } | null = null
  let drag: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null
  let raf = 0
  const disposers: (() => void)[] = []

  const nodeV = () => mode === 'world' ? mk[sel.world].v : mode === 'time' ? tn[sel.time].v : dc[sel.dom]
  const grp = () => mode === 'world' ? gW : mode === 'time' ? gT : gD

  function info() {
    let ex: [number,string,number,string][], label: string, title: string, enter: string
    if (mode === 'world') { const id = sel.world; ex = EDATA.filter(e => e[1]===id); label = `${C[id][0].toUpperCase()} (${id})`; title = C[id][1]; enter = `ENTRER DANS LA SALLE ${C[id][0].toUpperCase()}` }
    else if (mode === 'time') { const y = sel.time; ex = EDATA.filter(e => e[0]===y); label = `${y} · ${isPro(y)?'PROSPECTIF':'HISTORIQUE'}`; title = ex.slice(0,2).map(e => e[3]).join(' & '); enter = `ENTRER DANS LA SALLE ${y}` }
    else { const i = sel.dom; ex = EDATA.filter(e => e[2]===i); label = `${p2(i+1)} · ${D[i][1]}`; title = D[i][2]; enter = `ENTRER DANS LA SALLE ${D[i][0]}` }
    return { ex, label, title, enter }
  }

  function panel() {
    const { ex, label, title, enter } = info()
    const h = ex.filter(e => !isPro(e[0])).length, p = ex.length - h
    const parts = [h && `${p2(h)} HISTORIQUE`, p && `${p2(p)} PROSPECTIF`].filter(Boolean).join(' · ')
    ;($<HTMLElement>('.fmap__tag')).textContent = `● ${label}  ·  ${p2(ex.length)} EXPOSITIONS (${parts})`
    ;($<HTMLElement>('.fmap__ttl')).textContent = title
    ;($<HTMLElement>('.fmap__lst')).innerHTML = ex.map(e => `<li class="${isPro(e[0])?'p':''}">${isPro(e[0])?'○':'●'} ${e[3]} (${e[0]})</li>`).join('')
    const col = DCOL[ex[0][2]]; ($<HTMLElement>('.fmap__thumb')).style.background = `radial-gradient(circle at 35% 60%,${col}99,transparent 55%),radial-gradient(circle,#ffffff44 1px,transparent 1.5px) 0 0/6px 6px,#120f0d`
    ;($<HTMLElement>('.fmap__enter')).textContent = enter + ' ↗'
    const P = $<HTMLElement>('.fmap__panel')
    P.classList.toggle('left', mode === 'time')
    P.classList.remove('in'); void P.offsetWidth; P.classList.add('in')
  }

  function apply(focus: boolean) {
    haloW.visible = mode === 'world'; haloT2.visible = mode === 'time'; haloD.visible = mode === 'dom'
    haloW.position.copy(mk[sel.world].v); haloT2.position.copy(tn[sel.time].v); haloD.position.copy(dc[sel.dom])
    dcl.forEach((c, i) => (c.material as THREE.PointsMaterial).opacity = i === sel.dom ? 1 : .6)
    dlines.forEach(o => { o.l.visible = o.i === sel.dom })
    links.forEach(o => { const hot = o.a === sel.dom || o.b === sel.dom; (o.l.material as THREE.LineDashedMaterial).opacity = hot ? .85 : .22; (o.l.material as THREE.LineDashedMaterial).color.set(hot ? 0xff5a2c : 0x6fb7d6) })
    if (mode === 'world' && focus) { const c = C[sel.world]; tgt = { ry: -c[3]*Math.PI/180, rx: c[2]*Math.PI/180*.75 } }
    host.querySelectorAll<HTMLElement>('[data-id]').forEach(b => b.classList.toggle('on', b.dataset.id === (mode === 'world' ? sel.world : String(mode === 'time' ? sel.time : sel.dom)) && b.dataset.k === mode))
    host.querySelectorAll<HTMLElement>('.fmap__tk.pop').forEach(t => t.classList.toggle('on', +t.dataset.y! === sel.time))
    panel()
  }

  function select(id: string | number, focus = true) { (sel as any)[mode === 'dom' ? 'dom' : mode] = id; apply(focus) }
  function step(d: number) {
    if (mode === 'world') select(ORDER[(ORDER.indexOf(sel.world) + d + 8) % 8])
    else if (mode === 'time') select(YEARS[(YEARS.indexOf(sel.time) + d + YEARS.length) % YEARS.length])
    else select((sel.dom + d + 8) % 8)
  }
  function setMode(m: Mode) {
    mode = m
    gW.visible = m === 'world'; gT.visible = m === 'time'; gD.visible = m === 'dom'
    $<HTMLElement>('.fmap__nw').classList.toggle('on', m === 'world')
    $<HTMLElement>('.fmap__nt').classList.toggle('on', m === 'time')
    $<HTMLElement>('.fmap__nd').classList.toggle('on', m === 'dom')
    cv.classList.toggle('grab', m === 'world')
    resize(); apply(true)
  }

  ;($<HTMLElement>('.fmap__bar')).innerHTML = EDATA.map(e => `<i class="${isPro(e[0])?'':'on'}"></i>`).join('')
  ;($<HTMLElement>('.fmap__nw')).innerHTML = ORDER.map(cc => `<button type="button" class="fmap__it ${isPro(firstYear(cc))?'p':''}" data-k="world" data-id="${cc}">${isPro(firstYear(cc))?'○':'●'} ${C[cc][0].toUpperCase()}</button>`).join('')
  ;($<HTMLElement>('.fmap__nd')).innerHTML = D.map((d,i) => `<button type="button" class="fmap__it" data-k="dom" data-id="${i}">${p2(i+1)} ${d[0]}</button>`).join('')
  { let h = ''; for (let y=2006;y<=2046;y++) h += `<i class="fmap__tk ${YEARS.includes(y)?'pop':''} ${isPro(y)?'pro':''} ${y===NOW?'now':''}" data-y="${y}"></i>`; ($<HTMLElement>('.fmap__ruler')).innerHTML = h }

  host.querySelectorAll<HTMLElement>('[data-id]').forEach(b => { const fn = () => select(b.dataset.k === 'world' ? b.dataset.id! : +b.dataset.id!); b.addEventListener('click', fn); disposers.push(() => b.removeEventListener('click', fn)) })
  host.querySelectorAll<HTMLElement>('.fmap__tk.pop').forEach(t => { const fn = () => select(+t.dataset.y!); t.addEventListener('click', fn); disposers.push(() => t.removeEventListener('click', fn)) })

  const onEnterClick = () => {
    const id = mode === 'world' ? sel.world : mode === 'time' ? sel.time : sel.dom
    options.onEnter(id)
  }
  $<HTMLElement>('.fmap__enter').addEventListener('click', onEnterClick); disposers.push(() => $<HTMLElement>('.fmap__enter').removeEventListener('click', onEnterClick))

  const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }
  window.addEventListener('keydown', onKey); disposers.push(() => window.removeEventListener('keydown', onKey))

  let wl = 0
  const onWheel = (e: WheelEvent) => { if (mode !== 'time' || Date.now() - wl < 260) return; wl = Date.now(); step(e.deltaY > 0 ? 1 : -1) }
  window.addEventListener('wheel', onWheel, { passive: true }); disposers.push(() => window.removeEventListener('wheel', onWheel))

  const onPointerMove = (e: PointerEvent) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1 }
  window.addEventListener('pointermove', onPointerMove); disposers.push(() => window.removeEventListener('pointermove', onPointerMove))

  const onDown = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId) }
  const onDragMove = (e: PointerEvent) => {
    if (!drag) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true
    if (mode === 'world' && drag.moved) { tgt = null; ry += dx * .006; rx = Math.max(-1.2, Math.min(1.2, rx + dy * .006)); rv = dx * .006 }
  }
  const V = new T.Vector3()
  const scr = (v: THREE.Vector3, g: THREE.Group) => { V.copy(v); g.localToWorld(V); const w = V.clone(); V.project(cam); return { x: (V.x+1)/2*innerWidth, y: (1-V.y)/2*innerHeight, w } }
  const facing = (w: THREE.Vector3, g: THREE.Group) => { const n = w.clone().sub(g.position).normalize(); return n.dot(cam.position.clone().sub(w).normalize()) }
  function pick(x: number, y: number) {
    let cands: { id: string | number; v: THREE.Vector3; g: THREE.Group; th: number }[] = []
    if (mode === 'world') ORDER.forEach(id => cands.push({ id, v: mk[id].v, g: gW, th: 30 }))
    else if (mode === 'time') YEARS.forEach(id => cands.push({ id, v: tn[id].v, g: gT, th: 28 }))
    else { dc.forEach((v,id) => cands.push({ id, v, g: gD, th: 85 })); dn.forEach((a) => a.forEach(n => cands.push({ id: sel.dom, v: n.v, g: gD, th: 22 }))) }
    let best: typeof cands[number] | null = null, bs = 1
    cands.forEach(o => { const s = scr(o.v, o.g); if (mode === 'world' && facing(s.w, o.g) < -.05) return; const r = Math.hypot(s.x-x, s.y-y) / o.th; if (r < bs) { bs = r; best = o } })
    if (best) select((best as any).id, mode === 'world')
  }
  const onUp = (e: PointerEvent) => { if (drag && !drag.moved) pick(e.clientX, e.clientY); drag = null }
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onDragMove); cv.addEventListener('pointerup', onUp)
  disposers.push(() => { cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onDragMove); cv.removeEventListener('pointerup', onUp) })

  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  const $wl = $<SVGPolylineElement>('.fmap__wl')
  const $wd = $<SVGCircleElement>('.fmap__wd')

  function resize() {
    const w = host.clientWidth, h = host.clientHeight, a = w / h, wide = a > 1.15
    renderer.setSize(w, h, false); cam.aspect = a; cam.updateProjectionMatrix()
    const half = mode === 'world' ? 2.7 : 4.7
    camZ = mode === 'dom' ? Math.max(9.8, (wide ? 6.4 : 5.2) / (.364 * a)) : Math.max(6.5, half / (.364 * a))
    gW.position.set(wide ? -.9 : 0, wide ? 0 : .8, 0)
    gD.position.set(wide ? -.9 : 0, wide ? 0 : .9, 0)
    gT.position.set(0, wide ? -.55 : .4, 0)
  }
  const ro = new ResizeObserver(resize); ro.observe(host); disposers.push(() => ro.disconnect())
  window.addEventListener('resize', resize); disposers.push(() => window.removeEventListener('resize', resize))

  function frame() {
    raf = requestAnimationFrame(frame)
    px += (mx - px) * .05; py += (my - py) * .05
    cam.position.set(px * .6, -py * .35, camZ); cam.lookAt(0, 0, 0)
    if (mode === 'world' && !drag) { if (tgt) { ry += wrap(tgt.ry - ry) * .08; rx += (tgt.rx - rx) * .08 } else { ry += rv; rv *= .95 } }
    gW.rotation.set(rx, ry, 0)
    scene.updateMatrixWorld()

    labs.forEach(o => {
      let on = o.m === mode && o.cond()
      if (on) {
        const s = scr(o.v, o.g)
        o.e.style.transform = `translate(${s.x + o.dx}px,${s.y + o.dy}px)`
        o.e.style.opacity = o.g === gW ? (facing(s.w, gW) > -.05 ? '1' : '0.1') : '1'
      } else o.e.style.opacity = '0'
    })
    if (mode === 'world') ORDER.forEach(id => { const s = scr(mk[id].v, gW); (mk[id].s.material as THREE.SpriteMaterial).opacity = facing(s.w, gW) > 0 ? 1 : .25 })

    const P = $<HTMLElement>('.fmap__panel').getBoundingClientRect()
    const s = scr(nodeV(), grp())
    const mob = innerWidth <= 700
    let pl = ''
    if (!mob) {
      if (mode === 'time') { pl = `${s.x},${s.y} ${s.x},${P.bottom + 14}` }
      else if (s.x < P.left - 30) { const ay = Math.max(P.top + 12, Math.min(P.bottom - 12, s.y)); pl = `${s.x},${s.y} ${P.left - 26},${s.y} ${P.left},${ay}` }
    }
    $wl.setAttribute('points', pl)
    $wl.style.opacity = pl ? ((mode === 'world' && facing(s.w, gW) < 0) ? '0' : '0.9') : '0'
    $wd.setAttribute('cx', String(s.x)); $wd.setAttribute('cy', String(s.y)); $wd.style.opacity = '0'

    renderer.render(scene, cam)
  }

  setMode(mode)
  { const c = C.FR; ry = -c[3] * Math.PI / 180; rx = c[2] * Math.PI / 180 * .75; tgt = null }
  frame()

  return () => {
    cancelAnimationFrame(raf)
    disposers.forEach(d => d())
    renderer.dispose()
    scene.traverse((obj) => {
      const mesh = obj as any
      mesh.geometry?.dispose?.()
      const mat = mesh.material
      if (Array.isArray(mat)) mat.forEach((m: any) => { m.map?.dispose?.(); m.dispose?.() })
      else { mat?.map?.dispose?.(); mat?.dispose?.() }
    })
    labs.forEach(l => l.e.remove())
  }
}
