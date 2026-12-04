import { useEffect, useRef } from 'react'

export function NavigationHeading({ title, className }: { title: string; className?: string }) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus()
  }, [title])

  return <h1 ref={heading} tabIndex={-1} className={className}>{title}</h1>
}
