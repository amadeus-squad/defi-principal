import { useEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import './gate.css'

const EVENTS = [
  { y: 2006, t: 'Cellules souches induites', d: 'Shinya Yamanaka montre qu\u2019on peut reprogrammer une cellule adulte en cellule souche. Une porte s\u2019ouvre vers la m\u00e9decine r\u00e9g\u00e9n\u00e9rative.', p: 0 },
  { y: 2012, t: 'CRISPR-Cas9', d: 'Un outil de \u00ab ciseaux mol\u00e9culaires \u00bb rend l\u2019\u00e9dition du g\u00e9nome pr\u00e9cise, rapide et accessible \u00e0 de nombreux laboratoires.', p: 0 },
  { y: 2014, t: 'Foldscope', d: 'Un microscope en papier pli\u00e9, qui co\u00fbte moins d\u2019un euro, met la science du minuscule entre les mains de chacun.', p: 0 },
  { y: 2016, t: 'Concours L\u00e9pine', d: 'Le plus ancien concours d\u2019inventeurs de France rappelle que l\u2019id\u00e9e simple et astucieuse compte autant que la prouesse.', p: 0 },
  { y: 2034, t: 'Prospectif \u00b7 restaur\u00e9', d: 'Premi\u00e8re pi\u00e8ce du futur \u00e0 \u00eatre restaur\u00e9e : une hypoth\u00e8se document\u00e9e, d\u00e9taill\u00e9e, d\u00e9sormais assez pr\u00e9cise pour \u00eatre discut\u00e9e.', p: 1 },
  { y: 2039, t: 'Prospectif \u00b7 en effacement', d: 'Plus l\u2019horizon s\u2019\u00e9loigne, plus le trac\u00e9 se brouille. Cette pi\u00e8ce reste \u00e0 imaginer : elle attend d\u2019\u00eatre restaur\u00e9e.', p: 1 },
] as const

const pos = (y: number) => ((y - 2006) / 40) * 92 + 4

export function Landing({ onExplore }: ComponentProps<MuseumScreens['Landing']>) {
  const [selected, setSelected] = useState(1)
  const ruleRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const tempsRef = useRef<HTMLElement>(null)
  const enterRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    function paint() {
      const parent = c!.parentNode as HTMLElement
      const r = parent.getBoundingClientRect()
      const d = devicePixelRatio || 1
      c!.width = r.width * d
      c!.height = r.height * d
      const x = c!.getContext('2d')
      if (!x) return
      const k = c!.width / 1100
      let s = 7
      const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
      for (let i = 0; i < 2600; i++) {
        const px = 60 + rnd() * 980
        const py = 285 + Math.sin(px / 140) * 22 + (rnd() + rnd() + rnd() - 1.5) * 70 * (1 - Math.abs(px - 550) / 1300)
        x.fillStyle = px < 550 ? (rnd() < 0.2 ? 'rgba(233,226,212,.7)' : 'rgba(232,83,42,.45)') : `rgba(108,195,213,${0.2 + rnd() * 0.4})`
        const z = rnd() < 0.1 ? 2 : 1
        x.fillRect(px * k, py * k, z * d, z * d)
      }
    }
    paint()
    window.addEventListener('resize', paint)
    return () => window.removeEventListener('resize', paint)
  }, [])

  useEffect(() => {
    if (!matchMedia('(pointer:fine)').matches) return
    const fx = fxRef.current
    if (!fx) return
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, run = false, raf = 0
    function loop() {
      rx += (mx - rx) * 0.2; ry += (my - ry) * 0.2
      fx!.style.setProperty('--mx', rx + 'px')
      fx!.style.setProperty('--my', ry + 'px')
      raf = requestAnimationFrame(loop)
    }
    const onMove = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; if (!run) { run = true; rx = mx; ry = my; fx.classList.add('on'); loop() } }
    const onLeave = () => fx.classList.remove('on')
    const onEnter = () => fx.classList.add('on')
    addEventListener('pointermove', onMove)
    document.addEventListener('mouseleave', onLeave)
    document.addEventListener('mouseenter', onEnter)
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); document.removeEventListener('mouseleave', onLeave); document.removeEventListener('mouseenter', onEnter) }
  }, [])

  const e = EVENTS[selected]
  const scrollTo = (ref: React.RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="museum-landing">
      <header className="ml-wrap ml-hero">
        <div className="ml-stage"><div className="ml-sin">
          <div className="ml-halo" aria-hidden="true"></div>
          <canvas ref={canvasRef} aria-hidden="true"></canvas>
          <svg viewBox="0 0 1100 400" role="img" aria-label="Frise de 2006 à 2046 : un tracé orange pour le passé, un tracé bleu pointillé pour les années prospectives">
            <line x1="550" y1="62" x2="550" y2="392" stroke="var(--ml-mute)" strokeOpacity=".6"/>
            <text className="ml-lbl" x="550" y="52" textAnchor="middle" fill="var(--ml-ink)">2026 · PRÉSENT</text>
            <path d="M120,362 C250,392 400,372 475,334" fill="none" stroke="var(--ml-ember)" strokeOpacity=".3"/>
            <path d="M350,305 C400,210 480,188 550,205" fill="none" stroke="var(--ml-ember)" strokeWidth="1.4"/>
            <path d="M550,205 C610,240 680,255 740,250 S840,245 875,242" fill="none" stroke="var(--ml-teal)" strokeOpacity=".8" strokeDasharray="5 4"/>
            <line x1="350" y1="120" x2="350" y2="286" stroke="var(--ml-ember)"/>
            <line x1="875" y1="150" x2="875" y2="236" stroke="var(--ml-teal)" strokeOpacity=".6" strokeDasharray="2 3"/>
            <text className="ml-lbl" x="867" y="140" fill="var(--ml-teal)">○ 2039 · PROSPECTIF (02 NON DÉVELOPPÉES)</text>
            <text className="ml-lbl" x="115" y="378" fill="var(--ml-mute)">2009 · AUCUNE PIÈCE ARCHIVÉE</text>
            <g fill="var(--ml-paper)">
              <circle cx="100" cy="300" r="3.5"/><circle cx="250" cy="262" r="3.5"/><circle cx="475" cy="332" r="3.5"/><circle cx="525" cy="268" r="3.5"/><circle cx="550" cy="205" r="3" fill="var(--ml-ink)"/>
            </g>
            <circle cx="350" cy="305" r="13" fill="none" stroke="var(--ml-ember)" strokeOpacity=".6"/><circle cx="350" cy="305" r="5.5" fill="var(--ml-ember)"/>
            <g fill="none" stroke="var(--ml-teal)"><circle cx="675" cy="245" r="4"/><circle cx="750" cy="251" r="4"/><circle cx="750" cy="251" r="8" strokeOpacity=".6"/><circle cx="875" cy="242" r="4"/><circle cx="1000" cy="252" r="4"/></g>
            <g className="ml-lbl" fill="var(--ml-mute)"><text x="108" y="316">2008</text><text x="258" y="278">2012</text><text x="368" y="322">2016</text><text x="483" y="348">2021</text><text x="533" y="284">2025</text>
            <text x="670" y="262" fill="var(--ml-teal)">2031</text><text x="758" y="268" fill="var(--ml-teal)">2034</text><text x="868" y="258" fill="var(--ml-teal)">2039</text><text x="993" y="270" fill="var(--ml-teal)">2044</text></g>
            <g>{Array.from({length:41},(_,i)=>2006+i).map(y=>{const x=50+(y-2006)*25;const P=[2008,2012,2016,2021,2025];const F=[2031,2034,2039,2044];const pop=P.includes(y),fu=F.includes(y);const l=pop||fu||y%10===6?(pop||fu?16:10):5;return <line key={y} x1={x} x2={x} y1="392" y2={392-l} stroke={y===2016?'var(--ml-ember)':fu?'var(--ml-teal)':'var(--ml-mute)'} strokeWidth={y===2016?2:1} strokeOpacity={pop||fu?1:.5}/>})}</g>
          </svg>
          <div className="ml-call"><div className="ml-tiny" style={{color:'var(--ml-ember)'}}>● 2016 · Historique · 03 pièces</div>
            <h3>Concours Lépine &amp; génie du quotidien</h3>
            <p>Alambic solaire modulaire · Lecteur braille tactile · +1</p>
            <button type="button" onClick={onExplore} className="ml-tiny ml-call-link">Entrer dans la salle 2016 ↗</button></div>
        </div></div>
        <div className="ml-hero-row">
          <div>
            <div className="ml-tiny" style={{color:'var(--ml-teal)'}}>Horizon prospectif · calque translucide</div>
            <h1>Un avenir possible, déplié sur quarante ans.</h1>
            <p className="ml-lead">Un musée en ligne consacré aux inventions de 2006 à 2046 : ce que l’humanité a accompli, et ce que nous pourrions encore rendre possible.</p>
            <button type="button" className="ml-cta" onClick={onExplore}>Visiter l’archive</button>
            <button type="button" className="ml-ghost" onClick={()=>scrollTo(tempsRef)}>Voir la frise</button>
          </div>
          <div className="ml-big" aria-label="2046">2046</div>
        </div>
      </header>

      <main className="ml-wrap">
        <section id="temps" ref={tempsRef} className="ml-section">
          <div className="ml-tiny">Frise · cliquez sur un jalon</div>
          <h2>Vingt ans de preuves, vingt ans d’hypothèses.</h2>
          <p className="ml-lead" style={{marginBottom:0}}>Le papier crème montre ce qui existe et se documente. Le calque bleu montre ce qui reste à restaurer, c’est-à-dire à imaginer, puis à construire.</p>
          <div className="ml-rule" ref={ruleRef} aria-label="Jalons de la frise">
            {Array.from({length:21},(_,i)=>2006+i*2).map(y=> <span key={y} className="ml-tick" style={{left:pos(y)+'%'}} />)}
            {EVENTS.map((ev,i)=> (
              <button key={ev.y} type="button" className={`ml-ev${ev.p?' p':''}`} style={{left:pos(ev.y)+'%'}} aria-label={`Année ${ev.y} : ${ev.t}`} aria-pressed={selected===i} onClick={()=>setSelected(i)}>
                <span>{ev.y}</span><i />
              </button>
            ))}
          </div>
          <div className={`ml-panel${e.p?' p':''}`} aria-live="polite">
            <div className="ml-yr">{e.y}</div>
            <div>
              <div className="ml-tiny">{e.p ? 'Prospectif' : 'Documenté'}</div>
              <h3>{e.t}</h3>
              <p>{e.d}</p>
            </div>
          </div>
        </section>

        <section id="domaines" className="ml-section">
          <div className="ml-tiny">Trois salles</div>
          <h2>Chaque invention a sa place dans une salle.</h2>
          <div className="ml-doms">
            <div className="ml-dom"><div className="ml-n">08</div><h3>Le vivant</h3><p>Édition du génome, cellules reprogrammées, médecine de précision : comprendre et réparer le vivant.</p></div>
            <div className="ml-dom"><div className="ml-n">09</div><h3>Les machines</h3><p>Des téléphones aux intelligences artificielles, les outils qui pensent, calculent et prolongent nos gestes.</p></div>
            <div className="ml-dom"><div className="ml-n">07</div><h3>Le frugal</h3><p>Énergie, eau, santé à bas coût : les objets simples qui changent la vie de millions de personnes.</p></div>
          </div>
        </section>

        <section id="methode" className="ml-section">
          <div className="ml-tiny">Méthode</div>
          <h2>Restaurer une pièce, c’est la comprendre.</h2>
          <div className="ml-cols">
            <p><b>Les pièces du passé</b> sont documentées : date, inventeurs, mécanisme, usages, limites. Chacune se manipule à l’écran, comme sur une table à dessin.</p>
            <p><b>Les pièces du futur</b> sont signalées en bleu et s’estompent à mesure que l’horizon s’éloigne. Elles sont des hypothèses, jamais des promesses.</p>
          </div>
        </section>
      </main>

      <section className="ml-final" id="entrer" ref={enterRef}>
        <div className="ml-wrap">
          <div className="ml-tiny" style={{color:'var(--ml-teal)'}}>Prêt à entrer ?</div>
          <h2>Plongez dans le musée interactif.</h2>
          <p className="ml-lead">24 pièces à restaurer, de 2006 à 2046. Choisissez une année et explorez.</p>
          <button type="button" className="ml-cta" onClick={onExplore}>Plonger dans le musée</button>
        </div>
      </section>

      <footer className="ml-wrap ml-footer ml-tiny"><span>Archive de l’humanité · 2006–2046</span><span>Les œuvres de 2034 et 2039 sont prospectives.</span></footer>

      <div ref={fxRef} className="ml-fx" aria-hidden="true"></div>
    </div>
  )
}
