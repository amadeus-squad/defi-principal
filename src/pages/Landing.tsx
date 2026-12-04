import { useEffect, useMemo, useRef, useState } from 'react'
import './landing.css'

type DItem = [number, 0 | 1, string, string, string]
const D: DItem[] = [
  [2007, 0, 'Original iPhone', 'Mobile', 'Écran tactile capacitif de 3,5 pouces, multitouch : le modèle des smartphones modernes.'],
  [2007, 0, 'Amazon Kindle (1st Generation)', 'Édition numérique', 'Écran E-Ink de 6 pouces et 3G gratuite : un livre téléchargé en moins de 60 secondes.'],
  [2007, 0, 'IBM Watson (DeepQA Prototype)', 'IA · langage', '90 serveurs, 200 millions de pages analysées : il bat des champions au Jeopardy!'],
  [2012, 0, 'CRISPR-Cas9 Gene Editing', 'Biotechnologie', 'Doudna et Charpentier font du génome un texte que l’on peut corriger avec précision.'],
  [2012, 0, 'AlexNet (Deep Convolutional Neural Networks)', 'IA · vision', '8 couches, 60 millions de paramètres : l’erreur ImageNet passe de 26,2 % à 15,3 %.'],
  [2012, 0, 'Raspberry Pi 1 (Model B)', 'Matériel embarqué', 'Un ordinateur Linux de la taille d’une carte bancaire, à 35 $.'],
  [2016, 0, 'Apple AirPods (1st Generation)', 'Audio sans fil', 'Écouteurs sans fil et boîtier de recharge : plus de 24 h d’écoute au total.'],
  [2016, 0, 'AlphaGo', 'IA · apprentissage', 'Bat Lee Sedol 4–1 à Séoul en mars 2016.'],
  [2016, 0, 'Falcon 9 First-Stage Ocean Drone-Ship Landing', 'Aérospatial', 'Le 8 avril 2016, un premier étage de fusée se pose sur une barge en pleine mer.'],
  [2022, 0, 'ChatGPT (GPT-3.5)', 'IA · dialogue', 'Lancé en novembre 2022 : un assistant conversationnel pour tous.'],
  [2022, 0, 'Stable Diffusion', 'IA · image', 'Génération d’images en open-weight, publiée en août 2022.'],
  [2022, 0, 'NIF Net-Gain Inertial Fusion Ignition', 'Énergie nucléaire', 'Le 5 décembre 2022, première fusion qui dépasse le seuil de rentabilité (Q > 1).'],
  [2034, 1, 'Solid-State Atmospheric Water Harvesters', 'Eau · cleantech', 'Des matériaux MOF captent l’humidité de l’air la nuit pour produire de l’eau, hors réseau.'],
  [2034, 1, 'Targeted Senolytic Cellular Reset Pills', 'Longévité', 'Des pilules ciblent les cellules sénescentes abîmées et épargnent les saines.'],
  [2034, 1, 'Neuromorphic Edge Coprocessors', 'Puces neuromorphiques', 'Des puces où mémoire et calcul sont au même endroit, comme des synapses.'],
  [2034, 1, 'Microfluidic On-Demand Peptide & Drug Synthesizers', 'Microfluidique', 'Un appareil de paillasse qui synthétise des médicaments à la demande.'],
  [2046, 1, 'Compact Modular Aneutronic Fusion Reactors', 'Fusion · propulsion', 'Réacteurs de la taille d’un conteneur, fusion proton–bore 11.'],
  [2046, 1, 'Bidirectional Sensory Neural Lace', 'Neurotechnologies', 'Un maillage d’électrodes injecté par voie vasculaire, qui lit et stimule le cortex.'],
  [2046, 1, 'Programmable Mycelium Structural Bio-Bricks', 'Biologie de synthèse', 'Des briques porteuses cultivées à partir de déchets agricoles et de mycélium.'],
  [2046, 1, 'Orbital Laser-Ablation Debris Sweepers', 'Débris orbitaux', 'Des plateformes en orbite détruisent au laser les débris de 1 à 10 cm.'],
]

const pos = (y: number) => ((y - 2006) / 40) * 92 + 4
const YEARS_TICKS = Array.from({ length: 21 }, (_, i) => 2006 + i * 2)

function AxisTicks() {
  const P = new Set([2007, 2012, 2016, 2022])
  const F = new Set([2034, 2046])
  const lines = []
  for (let y = 2006; y <= 2046; y++) {
    const x = 50 + (y - 2006) * 25
    const pop = P.has(y)
    const fu = F.has(y)
    const l = pop || fu || y % 10 === 6 ? (pop || fu ? 16 : 10) : 5
    lines.push(
      <line
        key={y}
        x1={x} x2={x} y1={392} y2={392 - l}
        stroke={y === 2016 ? 'var(--ember)' : fu ? 'var(--teal)' : 'var(--mute)'}
        strokeWidth={y === 2016 ? 2 : 1}
        strokeOpacity={pop || fu ? 1 : 0.5}
      />,
    )
  }
  return <g>{lines}</g>
}

type LandingProps = Readonly<{ onExplore?: () => void; onEnter?: string; mode?: string }>

export default function Landing({ onExplore, onEnter = '/src/navigation/preview.html#/portail' }: LandingProps) {
  const groups = useMemo(() => {
    const g: Record<number, DItem[]> = {}
    D.forEach((d) => { (g[d[0]] ||= []).push(d) })
    const years = Object.keys(g).map(Number).sort((a, b) => a - b)
    return { g, years }
  }, [])
  const [selected, setSelected] = useState(Math.max(0, groups.years.indexOf(2016)))
  const [fade, setFade] = useState(0)
  const [acc, setAcc] = useState({ big: false, hi: false, calm: false })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef<HTMLDivElement>(null)

  const year = groups.years[selected] ?? groups.years[0]
  const items = groups.g[year] ?? []
  const prospective = items[0]?.[1] === 1
  const perm = D.filter((d) => d[1] === 0)
  const mem = D.filter((d) => d[1] === 1)

  useEffect(() => {
    const id = 'landing-fonts'
    if (!document.getElementById(id)) {
      const link = document.createElement('link')
      link.id = id
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Antonio:wght@300;400&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap'
      document.head.appendChild(link)
    }
  }, [])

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
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
      for (let i = 0; i < 2600; i++) {
        const px = 60 + rnd() * 980
        const py = 285 + Math.sin(px / 140) * 22 + (rnd() + rnd() + rnd() - 1.5) * 70 * (1 - Math.abs(px - 550) / 1300)
        x.fillStyle = px < 550 ? (rnd() < 0.2 ? 'rgba(233,226,212,.7)' : 'rgba(232,83,42,.45)') : `rgba(108,195,213,${0.2 + rnd() * 0.4})`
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
    const prev = { sb: root.style.scrollBehavior, bm: body.style.margin, bb: body.style.background }
    root.style.scrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    body.style.margin = '0'
    body.style.background = '#0d0b09'
    return () => { root.style.scrollBehavior = prev.sb; body.style.margin = prev.bm; body.style.background = prev.bb }
  }, [])

  useEffect(() => {
    if (!matchMedia('(pointer:fine)').matches) return
    const fx = fxRef.current
    if (!fx) return
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, run = false, raf = 0
    const loop = () => {
      rx += (mx - rx) * 0.2; ry += (my - ry) * 0.2
      fx.style.setProperty('--mx', rx + 'px'); fx.style.setProperty('--my', ry + 'px')
      raf = requestAnimationFrame(loop)
    }
    const onMove = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; if (run) return; run = true; rx = mx; ry = my; fx.classList.add('on'); loop() }
    const onLeave = () => fx.classList.remove('on')
    const onEnterDoc = () => { if (run) fx.classList.add('on') }
    addEventListener('pointermove', onMove)
    document.addEventListener('mouseleave', onLeave)
    document.addEventListener('mouseenter', onEnterDoc)
    return () => { removeEventListener('pointermove', onMove); document.removeEventListener('mouseleave', onLeave); document.removeEventListener('mouseenter', onEnterDoc); cancelAnimationFrame(raf) }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('big', acc.big)
    root.classList.toggle('hi', acc.hi)
    root.classList.toggle('calm', acc.calm)
    return () => { root.classList.remove('big', 'hi', 'calm') }
  }, [acc])

  const enter = (e?: React.MouseEvent) => {
    if (onExplore) { e?.preventDefault(); onExplore() }
  }

  return (
    <div className="landing-page">
      <header className="wrap hero">
        <div className="stage"><div className="sin">
          <div className="halo" aria-hidden="true" />
          <canvas ref={canvasRef} aria-hidden="true" />
          <svg viewBox="0 0 1100 400" role="img" aria-label="Frise de 2007 à 2046 : un tracé orange pour les inventions réelles, un tracé bleu pointillé pour les inventions prospectives">
            <line x1="550" y1="62" x2="550" y2="392" stroke="var(--mute)" strokeOpacity=".6" />
            <text className="lbl" x="550" y="52" textAnchor="middle" fill="var(--ink)">2026 · PRÉSENT</text>
            <path d="M75,300 C130,250 160,262 200,262 S260,300 300,305 S400,345 450,332 S520,230 550,205" fill="none" stroke="var(--ember)" strokeWidth="1.4" />
            <path d="M550,205 C640,250 700,255 750,251 S1000,240 1050,236" fill="none" stroke="var(--teal)" strokeOpacity=".8" strokeDasharray="5 4" />
            <line x1="300" y1="120" x2="300" y2="286" stroke="var(--ember)" />
            <line x1="750" y1="150" x2="750" y2="236" stroke="var(--teal)" strokeOpacity=".6" strokeDasharray="2 3" />
            <text className="lbl" x="742" y="140" fill="var(--teal)">○ 2034 · PROSPECTIF (04 PIÈCES)</text>
            <text className="lbl" x="60" y="378" fill="var(--mute)">2007 · PREMIÈRE PIÈCE ARCHIVÉE</text>
            <g fill="var(--paper)"><circle cx="75" cy="300" r="3.5" /><circle cx="200" cy="262" r="3.5" /><circle cx="450" cy="332" r="3.5" /><circle cx="550" cy="205" r="3" fill="var(--ink)" /></g>
            <circle cx="300" cy="305" r="13" fill="none" stroke="var(--ember)" strokeOpacity=".6" /><circle cx="300" cy="305" r="5.5" fill="var(--ember)" />
            <g fill="none" stroke="var(--teal)"><circle cx="750" cy="251" r="4" /><circle cx="750" cy="251" r="8" strokeOpacity=".6" /><circle cx="1050" cy="236" r="4" /></g>
            <g className="lbl" fill="var(--mute)"><text x="83" y="316">2007</text><text x="208" y="278">2012</text><text x="308" y="322">2016</text><text x="458" y="348">2022</text>
            <text x="758" y="268" fill="var(--teal)">2034</text><text x="1000" y="262" fill="var(--teal)">2046</text></g>
            <AxisTicks />
          </svg>
          <div className="call"><div className="tiny" style={{ color: 'var(--ember)' }}>● 2016 · Documenté · 03 pièces</div>
            <h3>Quand l’IA a battu le Go</h3>
            <p>AlphaGo · Falcon 9 · AirPods</p>
            <a href="#temps" className="tiny" style={{ borderBottom: '1px solid var(--ink)', color: 'var(--ink)' }}>Voir la salle 2016 ↗</a></div>
        </div></div>
        <div className="hero-row">
          <div>
            <div className="tiny" style={{ color: 'var(--teal)' }}>Horizon prospectif · calque translucide</div>
            <h1>Un avenir possible, déplié sur quarante ans.</h1>
            <p className="lead">Un musée de 20 inventions, de 2007 à 2046 : 12 réelles, 8 plausibles.</p>
            <div className="hero-actions">
              <a className="cta" href={onEnter} onClick={enter}>Visiter l’archive</a>
              <a className="ghost" href="#temps">Voir la frise</a>
              <a className="cta doc-agent" href="https://doc-agent-chi.vercel.app/">DocAgent</a>
            </div>
          </div>
          <div className="big" aria-label="2046">2046</div>
        </div>
        <div className="top"><a className="cta xl" href={onEnter} onClick={enter}>Plonger dans le musée</a></div>
      </header>

      <main className="wrap">
        <section id="temps">
          <div className="tiny">Frise · cliquez sur une année</div>
          <h2>Le passé documenté, le futur plausible.</h2>
          <div className="rule" aria-label="Jalons de la frise">
            {YEARS_TICKS.map((y) => <span key={y} className="tick" style={{ left: `${pos(y)}%` }} />)}
            {groups.years.map((y, i) => (
              <button key={y} type="button" className={`ev${groups.g[y][0][1] ? ' p' : ''}`} style={{ left: `${pos(y)}%` }}
                aria-label={`Année ${y} : ${groups.g[y].length} pièces`} aria-pressed={selected === i} onClick={() => setSelected(i)}>
                <span>{y}</span><i />
              </button>
            ))}
          </div>
          <div className={`panel${prospective ? ' p' : ''}`} aria-live="polite">
            <div className="yr">{year}</div>
            <div>
              <div className="tiny">{prospective ? 'Prospectif' : 'Documenté'} · {items.length} pièces</div>
              <div className="its">
                {items.map((d) => (
                  <div key={d[2]} className="it">
                    <h3>{d[2]}</h3>
                    <div className="tiny">{d[3]}</div>
                    <p>{d[4]}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="salles">
          <div className="tiny">Trois salles</div>
          <h2>20 pièces, trois salles.</h2>
          <div className="doms">
            <div className="dom"><div className="n">05</div><h3>Le vivant</h3><p>Génome, longévité, cerveau, matériaux cultivés.</p></div>
            <div className="dom"><div className="n">10</div><h3>Les machines</h3><p>Smartphones, puces, intelligences artificielles.</p></div>
            <div className="dom"><div className="n">05</div><h3>La Terre &amp; l’espace</h3><p>Fusion, eau, fusées, orbites.</p></div>
          </div>
        </section>

        <section id="expos">
          <div className="tiny">À l’affiche</div>
          <h2>Une exposition qui reste, une qui s’efface.</h2>
          <div className="expo">
            <div>
              <h3>Permanente · 12 pièces</h3>
              <ul className="perm">
                {perm.map((d) => <li key={d[2]}><b>{d[0]}</b><span>{d[2]}</span></li>)}
              </ul>
              <span className="tag">Documenté</span>
            </div>
            <div>
              <h3>Éphémère · 8 pièces</h3>
              <div className="ctl"><label className="tiny" htmlFor="fade"><span>Temps écoulé depuis le retour</span><span>{fade} %</span></label>
                <input type="range" id="fade" min={0} max={100} value={fade} onChange={(e) => setFade(Number(e.target.value))} /></div>
              <ul className="mem">
                {mem.map((d, i) => {
                  const k = fade / 100
                  const f = i / (mem.length - 1)
                  const x = Math.min(1, Math.max(0, (k - (0.55 - 0.5 * f)) / 0.4))
                  return <li key={d[2]} style={{ opacity: 1 - 0.85 * x, filter: `blur(${(x * 3).toFixed(1)}px)` }}><b>{d[0]}</b><span>{d[2]}</span></li>
                })}
              </ul>
              <span className="tag e">Prospectif</span>
            </div>
          </div>
        </section>

        <section id="accessible">
          <div className="tiny">Ouvert à toutes et tous</div>
          <h2>Réglez le musée à votre mesure.</h2>
          <div className="acc" role="group" aria-label="Réglages de confort">
            {([['big', 'Texte agrandi'], ['hi', 'Contraste renforcé'], ['calm', 'Sans animations']] as const).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={acc[k]} onClick={() => setAcc((a) => ({ ...a, [k]: !a[k] }))}>{label}</button>
            ))}
          </div>
        </section>
      </main>

      <section className="final wrap" id="entrer" style={{ maxWidth: 'none', paddingLeft: 0, paddingRight: 0 }}>
        <div className="wrap">
          <div className="tiny" style={{ color: 'var(--teal)' }}>Ouvert toute la nuit · entrée libre</div>
          <h2>Entrez avant que le souvenir s’efface.</h2>
          <p className="lead">20 pièces à restaurer, de 2007 à 2046.</p>
          <a className="cta" href={onEnter} onClick={enter}>Plonger dans le musée</a>
        </div>
      </section>

      <footer className="wrap tiny"><span>Archive de l’humanité · 2006–2046</span><span>Les œuvres de 2034 et 2046 sont prospectives.</span></footer>

      <div ref={fxRef} className="fx" aria-hidden="true" />
    </div>
  )
}
