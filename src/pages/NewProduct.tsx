import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { deleteTemplate, listTemplates, type Product } from '../db'
import { copy } from '../copy'
import { PRESETS } from '../lib/presets'
import { startProductFromPreset, startProductFromTemplate } from '../lib/startProduct'

const text = copy.newProduct

/** Step zero: pick a starting point. The product is saved right away, then the form opens. */
export default function NewProduct() {
  const navigate = useNavigate()
  const templates = useLiveQuery(() => listTemplates(), [])
  const [isStarting, setIsStarting] = useState(false)

  async function startAndOpen(createStartingProduct: () => Promise<Product>) {
    if (isStarting) return // ignore a second tap while the first is working
    setIsStarting(true)
    const product = await createStartingProduct()
    // "replace" so pressing Back from the form goes to the list, not to this chooser
    navigate(`/products/${product.id}?step=details`, { replace: true })
  }

  function confirmAndDeleteTemplate(templateId: string, templateName: string) {
    if (window.confirm(text.deleteConfirm(templateName))) {
      void deleteTemplate(templateId)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link to="/products" className="btn-ghost -ml-3">
          {text.back}
        </Link>
        <h1 className="text-2xl font-bold">{text.title}</h1>
        <p className="text-sm text-ink-muted">{text.intro}</p>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">{text.kindTitle}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isStarting}
              onClick={() => startAndOpen(() => startProductFromPreset(preset))}
              className="card text-left transition-colors hover:border-accent disabled:opacity-60"
            >
              <span className="block font-semibold">{preset.label}</span>
              <span className="mt-1 block text-sm text-ink-muted">{preset.description}</span>
              {preset.lines.length > 0 && (
                <span className="mt-2 block text-xs text-ink-muted">
                  {text.startsWith(preset.lines.map((line) => line.name).join(', '))}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {templates && templates.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">{text.templatesTitle}</h2>
          <ul className="space-y-2">
            {templates.map((template) => (
              <li key={template.id} className="card flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-medium">{template.name}</div>
                  <div className="text-xs text-ink-muted">{text.lineCount(template.lines.length)}</div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={isStarting}
                    onClick={() => startAndOpen(() => startProductFromTemplate(template))}
                  >
                    {text.use}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost text-loss"
                    onClick={() => confirmAndDeleteTemplate(template.id, template.name)}
                  >
                    {text.delete}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-ink-muted">{text.blankHint}</p>
    </div>
  )
}
