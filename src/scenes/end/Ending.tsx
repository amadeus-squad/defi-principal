import { useLayoutEffect, useRef } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import './ending.css'

interface TeamMember {
  name: string
  role: string
}

interface EndingProps extends ComponentProps<MuseumScreens['Ending']> {
  team?: readonly TeamMember[]
}

export function Ending({ mode, returning, onReturnComplete, team = [] }: EndingProps) {
  const heading = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    heading.current?.focus()
  }, [returning])

  return (
    <main className="museum-ending" data-mode={mode} data-returning={returning}>
      <div className="museum-ending__content">
        <p className="museum-ending__eyebrow">IA des archives</p>
        {returning ? (
          <>
            <h1 ref={heading} tabIndex={-1}>Retour vers 2026</h1>
            <p>Je rétablis la liaison avec ton époque. Tes souvenirs t’accompagnent.</p>
            <button type="button" onClick={onReturnComplete}>Arriver en 2026 <span aria-hidden="true">↗</span></button>
          </>
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1}>Bienvenue en 2026</h1>
            <p>Les années que tu viens d’explorer commencent ici. À toi de décider à quel futur tu veux contribuer.</p>
            <section className="museum-ending__team">
              <h2>Équipe Amadeus</h2>
              {team.length > 0 && (
                <ul role="list">
                  {team.map(({ name, role }) => <li key={`${name}-${role}`}><strong>{name}</strong><span>{role}</span></li>)}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
