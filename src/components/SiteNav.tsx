import { NavLink } from 'react-router-dom'

const LINKS = [
  { to: '/', label: 'Today' },
  { to: '/explore', label: 'Explore' },
  { to: '/archive', label: 'Archive' },
]

export function SiteNav() {
  return (
    <nav aria-label="Main" className="flex gap-1 font-sans text-[13px]">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end
          data-goatcounter-click={`nav-${l.label.toLowerCase()}`}
          className="rounded-md px-3 py-1 text-[var(--pulse-muted)] hover:text-[var(--pulse-text)] aria-[current=page]:bg-[var(--pulse-panel2)] aria-[current=page]:text-[var(--pulse-text)]"
        >
          {l.label}
        </NavLink>
      ))}
    </nav>
  )
}
