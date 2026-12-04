import { useEffect, useRef } from 'react'
import type { ComponentProps } from 'react'
import { NavLink } from 'react-router-dom'
import { mapPath } from '../../app/paths'
import type { MuseumScreens } from '../../app/screens'
import './map.css'

export function ArchiveMap({
  kind,
  achievements: _achievements,
  onOpenGroup,
}: ComponentProps<MuseumScreens['Map']>) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = root.current
    if (!host) return
    let dispose: (() => void) | undefined
    let active = true
    void import('./futuristicMapScene').then(({ mountFuturisticMap }) => {
      if (!active) return
      dispose = mountFuturisticMap(host, {
        mode: 'time',
        onEnter: (id) => onOpenGroup(String(id)),
      })
    })
    return () => {
      active = false
      dispose?.()
    }
  }, [kind, onOpenGroup])

  return (
    <div ref={root} className="fmap">
      <div className="fmap__cone" />
      <div className="fmap__glow" />
      <canvas className="fmap__canvas" />
      <svg className="fmap__wire"><polyline className="fmap__wl" fill="none" stroke="#ff5a2c" strokeWidth="1" /><circle className="fmap__wd" r="2" fill="#ff5a2c" /></svg>
      <div className="fmap__labels" />

      <header className="fmap__header">
        <div>HUMANITY ARCHIVE &nbsp;·&nbsp; 2006–2046<div className="fmap__bar" /></div>
        <div className="fmap__tabs">
          <NavLink to={mapPath('annee')} end className={({ isActive }) => isActive ? 'on' : ''}>
            TEMPS
          </NavLink>
        </div>
        <span className="fmap__ret">MUSÉE AMADEUS</span>
      </header>

      <aside className="fmap__panel">
        <p className="fmap__tag" />
        <h1 className="fmap__ttl" />
        <div className="fmap__row"><div className="fmap__thumb" /><ul className="fmap__lst" /></div>
        <button type="button" className="fmap__enter" />
      </aside>

      <nav className="fmap__nav">
        <div className="fmap__nw" />
        <div className="fmap__nd" />
        <div className="fmap__nt">
          <div className="fmap__ruler" />
          <div className="fmap__ctl"><span>← ANNÉE PRÉCÉDENTE</span><span>FAITES DÉFILER OU CLIQUEZ SUR UNE ANNÉE POUR ENTRER</span><span>ANNÉE SUIVANTE →</span></div>
        </div>
      </nav>
    </div>
  )
}
