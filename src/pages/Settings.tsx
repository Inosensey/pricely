import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { exportBackup, getSettings, importBackup, saveSettings } from '../db'
import { copy } from '../copy'
import { downloadJson } from '../lib/download'

const text = copy.settings

function daysAgo(ts?: number): string {
  if (!ts) return text.never
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  return days === 0 ? text.today : text.daysAgo(days)
}

export default function Settings() {
  const settings = useLiveQuery(() => getSettings(), [])
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; body: string } | null>(null)

  if (!settings) return null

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
      setMessage({ kind: 'ok', body: text.restored(result.products) })
    } catch (error) {
      // Our own errors are readable. JSON.parse errors are not, so give those a friendly message.
      const body = error instanceof SyntaxError ? text.invalidFile : (error as Error).message
      setMessage({ kind: 'error', body })
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{text.title}</h1>

      <section className="card space-y-3">
        <h2 className="font-semibold">{text.businessTitle}</h2>
        <label className="block text-sm text-ink-muted">
          {text.businessName}
          <input
            className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2 text-ink outline-none focus:border-accent"
            defaultValue={settings.businessName}
            onBlur={(event) => saveSettings({ businessName: event.target.value.trim() })}
            placeholder={text.businessPlaceholder}
          />
        </label>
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
    </div>
  )
}
