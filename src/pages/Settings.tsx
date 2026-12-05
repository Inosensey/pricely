import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { changelog, CURRENT_VERSION } from '../changelog'
import {
  countBusinessData,
  createBusiness,
  deleteBusiness,
  exportBackup,
  getActiveBusinessId,
  getSettings,
  importBackup,
  listBusinesses,
  renameBusiness,
  saveSettings,
  switchBusiness,
} from '../db'
import { copy } from '../copy'
import { downloadJson } from '../lib/download'

const text = copy.settings
const bizText = copy.businesses

function daysAgo(ts?: number): string {
  if (!ts) return text.never
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  return days === 0 ? text.today : text.daysAgo(days)
}

export default function Settings() {
  const settings = useLiveQuery(() => getSettings(), [])
  const businesses = useLiveQuery(() => listBusinesses(), [])
  const activeId = useLiveQuery(() => getActiveBusinessId(), [])
  const [newName, setNewName] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; body: string } | null>(null)

  if (!settings || !businesses) return null

  async function handleAddBusiness() {
    if (!newName.trim()) return
    await createBusiness(newName)
    setNewName('')
  }

  async function handleDeleteBusiness(id: string, name: string) {
    const { items, places, shared } = await countBusinessData(id)
    if (!window.confirm(bizText.deleteConfirm(name, items, places, shared))) return
    await deleteBusiness(id)
  }

  async function handleExport() {
    const backup = await exportBackup()
    const date = new Date().toISOString().slice(0, 10)
    downloadJson(`pricely-backup-${date}.json`, backup)
    await saveSettings({ lastBackupAt: Date.now() })
    setMessage({ kind: 'ok', body: text.downloaded })
  }

  async function handleImport(file: File) {
    if (!window.confirm(text.restoreConfirm)) return
    try {
      const result = await importBackup(JSON.parse(await file.text()))
      setMessage({ kind: 'ok', body: text.restored(result.products, result.businesses) })
    } catch (error) {
      // Our own errors are readable. JSON.parse errors are not, so give those a friendly message.
      const body = error instanceof SyntaxError ? text.invalidFile : (error as Error).message
      setMessage({ kind: 'error', body })
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{text.title}</h1>

      <section className="card space-y-4">
        <div className="space-y-1">
          <h2 className="font-semibold">{bizText.title}</h2>
          <p className="text-sm text-ink-muted">{bizText.intro}</p>
        </div>
        <ul className="space-y-3">
          {businesses.map((business) => (
            <li key={`${business.id}-${business.name}`} className="space-y-2">
              <label className="block text-sm text-ink-muted">
                <span className="sr-only">{bizText.nameLabel}</span>
                <input
                  className="block w-full rounded-lg border border-line bg-elevated px-3 py-2 text-ink outline-none focus:border-accent"
                  defaultValue={business.name}
                  onBlur={(event) => void renameBusiness(business.id, event.target.value)}
                  placeholder={bizText.namePlaceholder}
                />
              </label>
              <div className="flex items-center gap-3 text-sm">
                {business.id === activeId ? (
                  <span className="text-profit">✓ {bizText.openNow}</span>
                ) : (
                  <button
                    className="btn-secondary px-3! py-1.5! text-sm"
                    onClick={() => void switchBusiness(business.id)}
                  >
                    {bizText.open}
                  </button>
                )}
                {businesses.length > 1 && (
                  <button
                    className="ml-auto text-loss hover:underline"
                    onClick={() => void handleDeleteBusiness(business.id, business.name)}
                  >
                    {bizText.delete}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2 border-t border-line pt-4"
          onSubmit={(event) => {
            event.preventDefault()
            void handleAddBusiness()
          }}
        >
          <input
            className="block min-w-0 flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-ink outline-none focus:border-accent"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={bizText.namePlaceholder}
            aria-label={bizText.addTitle}
          />
          <button type="submit" className="btn-secondary" disabled={!newName.trim()}>
            {bizText.add}
          </button>
        </form>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">{text.backupTitle}</h2>
        <p className="text-sm text-ink-muted">{text.backupIntro}</p>
        <p className="text-sm">
          {text.lastBackup} <span className="num">{daysAgo(settings.lastBackupAt)}</span>
        </p>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" onClick={handleExport}>
            {text.download}
          </button>
          <button className="btn-secondary" onClick={() => fileInput.current?.click()}>
            {text.restore}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const chosenFile = event.target.files?.[0]
              if (chosenFile) void handleImport(chosenFile)
              event.target.value = '' // allows choosing the same file again
            }}
          />
        </div>
        {message && (
          <p className={`text-sm ${message.kind === 'ok' ? 'text-profit' : 'text-loss'}`} role="status">
            {message.kind === 'ok' ? '✓ ' : '✕ '}
            {message.body}
          </p>
        )}
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">{copy.whatsNew.settingsTitle}</h2>
        {changelog.map((release) => (
          <div key={release.version} className="space-y-2">
            <div className="text-sm font-medium">
              v{release.version}
              <span className="text-ink-muted">
                {' · '}
                {new Date(`${release.date}T00:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </span>
            </div>
            <ul className="space-y-2">
              {release.items.map((item) => (
                <li key={item.title} className="text-sm">
                  <span className="font-medium">{item.title}.</span> <span className="text-ink-muted">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="border-t border-line pt-3 text-xs text-ink-muted">{copy.whatsNew.version(CURRENT_VERSION)}</p>
      </section>
    </div>
  )
}
