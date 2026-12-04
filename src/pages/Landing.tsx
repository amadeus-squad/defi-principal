import { useEffect, useRef, useState } from 'react'
import './landing.css'

const EVENTS = [
  { y: 2006, t: 'Cellules souches induites', d: 'Shinya Yamanaka montre qu’on peut reprogrammer une cellule adulte en cellule souche. Une porte s’ouvre vers la médecine régénérative.', p: 0 },
  { y: 2012, t: 'CRISPR-Cas9', d: 'Un outil de « ciseaux moléculaires » rend l’édition du génome précise, rapide et accessible à de nombreux laboratoires.', p: 0 },
  { y: 2014, t: 'Foldscope', d: 'Un microscope en papier plié, qui coûte moins d’un euro, met la science du minuscule entre les mains de chacun.', p: 0 },
  { y: 2016, t: 'Concours Lépine', d: 'Le plus ancien concours d’inventeurs de France rappelle que l’idée simple et astucieuse compte autant que la prouesse.', p: 0 },
  { y: 2034, t: 'Prospectif · restauré', d: 'Première pièce du futur à être restaurée : une hypothèse documentée, détaillée, désormais assez précise pour être discutée.', p: 1 },
  { y: 2039, t: 'Prospectif · en effacement', d: 'Plus l’horizon s’éloigne, plus le tracé se brouille. Cette pièce reste à imaginer : elle attend d’être restaurée.', p: 1 },
]

const pos = (y: number) => ((y - 2006) / 40) * 92 + 4
const YEARS = Array.from({ length: 21 }, (_, i) => 2006 + i * 2)
const AXIS_POP = new Set([2008, 2012, 2016, 2021, 2025])
const AXIS_FUTURE = new Set([2031, 2034, 2039, 2044])

function tickLength(y: number, marked: boolean) {
  if (marked) return 16
  return y % 10 === 6 ? 10 : 5
}

function tickStroke(y: number, future: boolean) {
  if (y === 2016) return 'var(--ember)'
  return future ? 'var(--teal)' : 'var(--mute)'
}

function particleColor(px: number, rnd: () => number) {
  if (px >= 550) return `rgba(108,195,213,${0.2 + rnd() * 0.4})`
  return rnd() < 0.2 ? 'rgba(233,226,212,.7)' : 'rgba(232,83,42,.45)'
}

function AxisTicks() {
  const lines = []
  for (let y = 2006; y <= 2046; y++) {
    const x = 50 + (y - 2006) * 25
    const fu = AXIS_FUTURE.has(y)
    const marked = AXIS_POP.has(y) || fu
    const l = tickLength(y, marked)
    lines.push(
      <line
        key={y}
        x1={x}
        x2={x}
        y1="392"
        y2={392 - l}
        stroke={tickStroke(y, fu)}
        strokeWidth={y === 2016 ? 2 : 1}
        strokeOpacity={marked ? 1 : 0.5}
      />,
    )
  }
  return <g>{lines}</g>
}

type LandingProps = Readonly<{ onEnter?: string }>

export default function Landing({ onEnter = '/src/navigation/preview.html#/portail' }: LandingProps) {
  const [selected, setSelected] = useState(1)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const event = EVENTS[selected]

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const paint = () => {
      const r = (c.parentNode as HTMLElement).getBoundingClientRect()
      const d = devicePixelRatio || 1
      c.width = r.width * d
      c.height = r.height * d
      const x = c.getContext('2d')
      if (!x) return
      const k = c.width / 1100
      let s = 7
      const rnd = () => {
        s = (s * 16807) % 2147483647
        return s / 2147483647
      }
      for (let i = 0; i < 2600; i++) {
        const px = 60 + rnd() * 980
        const py = 285 + Math.sin(px / 140) * 22 + (rnd() + rnd() + rnd() - 1.5) * 70 * (1 - Math.abs(px - 550) / 1300)
        x.fillStyle = particleColor(px, rnd)
        const z = rnd() < 0.1 ? 2 : 1
        x.fillRect(px * k, py * k, z * d, z * d)
      }
    }
    paint()
    addEventListener('resize', paint)
    return () => removeEventListener('resize', paint)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const body = document.body
    const prev = {
      scrollBehavior: root.style.scrollBehavior,
      bodyMargin: body.style.margin,
      bodyBackground: body.style.background,
    }
    root.style.scrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    body.style.margin = '0'
    body.style.background = '#0d0b09'
    return () => {
      root.style.scrollBehavior = prev.scrollBehavior
      body.style.margin = prev.bodyMargin
      body.style.background = prev.bodyBackground
    }
  }, [])

  useEffect(() => {
    if (!matchMedia('(pointer:fine)').matches) return
    const fx = fxRef.current
    if (!fx) return
    let mx = innerWidth / 2
    let my = innerHeight / 2
    let rx = mx
    let ry = my
    let run = false
    let raf = 0
    const loop = () => {
      rx += (mx - rx) * 0.2
      ry += (my - ry) * 0.2
      fx.style.setProperty('--mx', rx + 'px')
      fx.style.setProperty('--my', ry + 'px')
      raf = requestAnimationFrame(loop)
    }
    const onMove = (e: PointerEvent) => {
      mx = e.clientX
      my = e.clientY
      if (run) return
      run = true
      rx = mx
      ry = my
      fx.classList.add('on')
      loop()
    }
    const onLeave = () => fx.classList.remove('on')
    const onEnterDoc = () => {
      if (run) fx.classList.add('on')
    }
    addEventListener('pointermove', onMove)
    document.addEventListener('mouseleave', onLeave)
    document.addEventListener('mouseenter', onEnterDoc)
    return () => {
      removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      document.removeEventListener('mouseenter', onEnterDoc)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="landing-page">
      <header className="wrap hero">
        <div className="stage">
          <div className="sin">
            <div className="halo" aria-hidden="true" />
            <canvas ref={canvasRef} />
            <svg viewBox="0 0 1100 400" role="img" aria-label="Frise de 2006 à 2046 : un tracé orange pour le passé, un tracé bleu pointillé pour les années prospectives">
              <line x1="550" y1="62" x2="550" y2="392" stroke="var(--mute)" strokeOpacity=".6" />
              <text className="lbl" x="550" y="52" textAnchor="middle" fill="var(--ink)">2026 · PRÉSENT</text>
              <path d="M120,362 C250,392 400,372 475,334" fill="none" stroke="var(--ember)" strokeOpacity=".3" />
              <path d="M350,305 C400,210 480,188 550,205" fill="none" stroke="var(--ember)" strokeWidth="1.4" />
              <path d="M550,205 C610,240 680,255 740,250 S840,245 875,242" fill="none" stroke="var(--teal)" strokeOpacity=".8" strokeDasharray="5 4" />
              <line x1="350" y1="120" x2="350" y2="286" stroke="var(--ember)" />
              <line x1="875" y1="150" x2="875" y2="236" stroke="var(--teal)" strokeOpacity=".6" strokeDasharray="2 3" />
              <text className="lbl" x="867" y="140" fill="var(--teal)">○ 2039 · PROSPECTIF (02 NON DÉVELOPPÉES)</text>
              <text className="lbl" x="115" y="378" fill="var(--mute)">2009 · AUCUNE PIÈCE ARCHIVÉE</text>
              <g fill="var(--paper)">
                <circle cx="100" cy="300" r="3.5" /><circle cx="250" cy="262" r="3.5" /><circle cx="475" cy="332" r="3.5" /><circle cx="525" cy="268" r="3.5" /><circle cx="550" cy="205" r="3" fill="var(--ink)" />
              </g>
              <circle cx="350" cy="305" r="13" fill="none" stroke="var(--ember)" strokeOpacity=".6" /><circle cx="350" cy="305" r="5.5" fill="var(--ember)" />
              <g fill="none" stroke="var(--teal)"><circle cx="675" cy="245" r="4" /><circle cx="750" cy="251" r="4" /><circle cx="750" cy="251" r="8" strokeOpacity=".6" /><circle cx="875" cy="242" r="4" /><circle cx="1000" cy="252" r="4" /></g>
              <g className="lbl" fill="var(--mute)">
                <text x="108" y="316">2008</text><text x="258" y="278">2012</text><text x="368" y="322">2016</text><text x="483" y="348">2021</text><text x="533" y="284">2025</text>
                <text x="670" y="262" fill="var(--teal)">2031</text><text x="758" y="268" fill="var(--teal)">2034</text><text x="868" y="258" fill="var(--teal)">2039</text><text x="993" y="270" fill="var(--teal)">2044</text>
              </g>
              <AxisTicks />
              <text className="lbl" x="50" y="396" fill="var(--mute)" style={{ display: 'none' }}>2006</text>
            </svg>
            <div className="call">
              <div className="tiny" style={{ color: 'var(--ember)' }}>● 2016 · Historique · 03 pièces</div>
              <h3>Concours Lépine &amp; génie du quotidien</h3>
              <p>Alambic solaire modulaire · Lecteur braille tactile · +1</p>
              <a href="#entrer" className="tiny" style={{ borderBottom: '1px solid var(--ink)', color: 'var(--ink)' }}>Entrer dans la salle 2016 ↗</a>
            </div>
          </div>
        </div>
        <div className="hero-row">
          <div>
            <div className="tiny" style={{ color: 'var(--teal)' }}>Horizon prospectif · calque translucide</div>
            <h1>Un avenir possible, déplié sur quarante ans.</h1>
            <p className="lead">Un musée en ligne consacré aux inventions de 2006 à 2046 : ce que l’humanité a accompli, et ce que nous pourrions encore rendre possible.</p>
            <div className="hero-actions">
              <a className="cta" href="#entrer">Visiter l’archive</a>
              <a className="ghost" href="#temps">Voir la frise</a>
              <a className="cta doc-agent" href="https://doc-agent-chi.vercel.app/">DocAgent</a>
            </div>
          </div>
          <div className="big" aria-label="2046">2046</div>
        </div>
      </header>

      <main className="wrap">
        <section id="temps">
          <div className="tiny">Frise · cliquez sur un jalon</div>
          <h2>Vingt ans de preuves, vingt ans d’hypothèses.</h2>
          <p className="lead" style={{ marginBottom: 0 }}>Le papier crème montre ce qui existe et se documente. Le calque bleu montre ce qui reste à restaurer, c’est-à-dire à imaginer, puis à construire.</p>
          <div className="rule" aria-label="Jalons de la frise">
            {YEARS.map((y) => <span key={y} className="tick" style={{ left: `${pos(y)}%` }} />)}
            {EVENTS.map((e, i) => (
              <button
                key={e.y}
                type="button"
                className={`ev${e.p ? ' p' : ''}`}
                style={{ left: `${pos(e.y)}%` }}
                aria-label={`Année ${e.y} : ${e.t}`}
                aria-pressed={selected === i}
                onClick={() => setSelected(i)}
              >
                <span>{e.y}</span><i />
              </button>
            ))}
          </div>
          <div className={`panel${event.p ? ' p' : ''}`} aria-live="polite">
            <div className="yr">{event.y}</div>
            <div>
              <div className="tiny">{event.p ? 'Prospectif' : 'Documenté'}</div>
              <h3>{event.t}</h3>
              <p>{event.d}</p>
            </div>
          </div>
        </section>

        <section id="domaines">
          <div className="tiny">Trois salles</div>
          <h2>Chaque invention a sa place dans une salle.</h2>
          <div className="doms">
            <div className="dom"><div className="n">08</div><h3>Le vivant</h3><p>Édition du génome, cellules reprogrammées, médecine de précision : comprendre et réparer le vivant.</p></div>
            <div className="dom"><div className="n">09</div><h3>Les machines</h3><p>Des téléphones aux intelligences artificielles, les outils qui pensent, calculent et prolongent nos gestes.</p></div>
            <div className="dom"><div className="n">07</div><h3>Le frugal</h3><p>Énergie, eau, santé à bas coût : les objets simples qui changent la vie de millions de personnes.</p></div>
          </div>
        </section>

        <section id="methode">
          <div className="tiny">Méthode</div>
          <h2>Restaurer une pièce, c’est la comprendre.</h2>
          <div className="cols">
            <p><b>Les pièces du passé</b> sont documentées : date, inventeurs, mécanisme, usages, limites. Chacune se manipule à l’écran, comme sur une table à dessin.</p>
            <p><b>Les pièces du futur</b> sont signalées en bleu et s’estompent à mesure que l’horizon s’éloigne. Elles sont des hypothèses, jamais des promesses.</p>
          </div>
        </section>
      </main>

      <section className="final wrap" id="entrer" style={{ maxWidth: 'none', paddingLeft: 0, paddingRight: 0 }}>
        <div className="wrap">
          <div className="tiny" style={{ color: 'var(--teal)' }}>Prêt à entrer ?</div>
          <h2>Plongez dans le musée interactif.</h2>
          <p className="lead">24 pièces à restaurer, de 2006 à 2046. Choisissez une année et explorez.</p>
          <a className="cta" href={onEnter}>Plonger dans le musée</a>
        </div>
      </section>

      <footer className="wrap tiny"><span>Archive de l’humanité · 2006–2046</span><span>Les œuvres de 2034 et 2039 sont prospectives.</span></footer>

      <div ref={fxRef} className="fx" aria-hidden="true" />
    </div>
  )
}
