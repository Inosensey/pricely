import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation, useNavigate } from 'react-router'
import { createBusiness, getActiveBusinessId, listBusinesses, switchBusiness } from '../db'
import { copy } from '../copy'

const text = copy.businesses
const ADD = '__add__'

/** Pick which business you are working on. The whole app follows this choice. */
export default function BusinessSwitcher({ className = '' }: { className?: string }) {
  const businesses = useLiveQuery(() => listBusinesses(), [])
  const activeId = useLiveQuery(() => getActiveBusinessId(), [])
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (!businesses || businesses.length === 0 || !activeId) return null

  async function handleChange(value: string) {
    if (value === ADD) {
      const name = window.prompt(text.askName)
      if (name === null) return // cancelled
      await createBusiness(name)
    } else {
      await switchBusiness(value)
    }
    // An open item belongs to the business we just left, so go back to the list
    if (pathname.startsWith('/products/')) navigate('/products')
  }

  return (
    <label className={`block text-xs text-ink-muted ${className}`}>
      <span className="sr-only">{text.switcherLabel}</span>
      <select
        className="block w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm font-medium text-ink outline-none focus:border-accent"
        value={activeId}
        onChange={(event) => void handleChange(event.target.value)}
      >
        {businesses.map((business) => (
          <option key={business.id} value={business.id}>
            {business.name}
          </option>
        ))}
        <option value={ADD}>{text.addOption}</option>
      </select>
    </label>
  )
}
