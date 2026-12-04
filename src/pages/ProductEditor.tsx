import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { copy } from '../copy'
import { getProduct, updateProduct, type Product } from '../db'
import { useAutosave } from '../hooks/useAutosave'
import { formatDecimalPeso } from '../lib/format'
import { computeCostSkippingBrokenLines } from '../lib/liveCost'
import type { CostGroup } from '../engine'
import type { SharedExpense } from '../db'
import { createBlankLine } from '../lib/presets'
import { recordItemHistory } from '../lib/history'
import { lineFromShared, resolveLines, withSharedCosts } from '../lib/sharedCosts'
import { useSharedContext } from '../lib/useSharedContext'
import { getProductProblems, type WizardStep } from '../lib/productProblems'
import StepIndicator, { WIZARD_STEPS } from '../components/StepIndicator'
import DetailsStep from '../components/steps/DetailsStep'
import CostsStep from '../components/steps/CostsStep'
import PricingStep from '../components/steps/PricingStep'

/** Writes the edited product back to IndexedDB. Identity and timestamps are not editable fields. */
async function saveProduct(product: Product): Promise<void> {
  const { id, createdAt, updatedAt, ...editableFields } = product
  await updateProduct(id, editableFields)
}

export default function ProductEditor() {
  const text = copy.editor
  const { productId } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // The form edits this copy. It is loaded once from the database, and autosave writes it back.
  const [draft, setDraft] = useState<Product | null>(null)
  const sharedContext = useSharedContext()
  const [isMissing, setIsMissing] = useState(false)
  const [openLineId, setOpenLineId] = useState<string | null>(null)

  useEffect(() => {
    if (!productId) return
    let wasReplaced = false
    getProduct(productId).then((loadedProduct) => {
      if (wasReplaced) return
      if (loadedProduct) setDraft(loadedProduct)
      else setIsMissing(true)
    })
    return () => {
      wasReplaced = true
    }
  }, [productId])

  const saveStatus = useAutosave(draft, saveProduct)

  // Price history: when the owner stops editing (leaves the item, or switches away from the app),
  // log the item's price and costs if they changed. It uses the draft in memory, so it doesn't
  // have to wait for autosave to finish writing.
  const latestRef = useRef({ draft, sharedContext })
  useEffect(() => {
    latestRef.current = { draft, sharedContext }
  })
  useEffect(() => {
    const record = () => {
      const { draft: latestDraft, sharedContext: latestContext } = latestRef.current
      if (latestDraft && latestContext) void recordItemHistory(latestDraft, latestContext)
    }
    const recordWhenHidden = () => {
      if (document.visibilityState === 'hidden') record()
    }
    document.addEventListener('visibilitychange', recordWhenHidden)
    window.addEventListener('pagehide', record)
    return () => {
      document.removeEventListener('visibilitychange', recordWhenHidden)
      window.removeEventListener('pagehide', record)
      record()
    }
  }, [])

  const requestedStep = searchParams.get('step')
  const currentStep: WizardStep = WIZARD_STEPS.some((step) => step.key === requestedStep)
    ? (requestedStep as WizardStep)
    : 'details'
  const currentStepIndex = WIZARD_STEPS.findIndex((step) => step.key === currentStep)
  const isLastStep = currentStepIndex === WIZARD_STEPS.length - 1

  function goToStep(step: WizardStep) {
    setSearchParams({ step }, { replace: true })
    window.scrollTo({ top: 0 })
  }

  function changeDraft(changes: Partial<Product>) {
    setDraft((currentDraft) => (currentDraft ? { ...currentDraft, ...changes } : currentDraft))
  }

  function addLine(group: CostGroup = 'direct') {
    const newLine = createBlankLine(group)
    setDraft((currentDraft) =>
      currentDraft ? { ...currentDraft, lines: [...currentDraft.lines, newLine] } : currentDraft,
    )
    // the new line scrolls itself into view when it opens (see LineEditor)
    setOpenLineId(newLine.id)
  }

  function addFromShared(item: SharedExpense) {
    if (!sharedContext) return
    const newLine = lineFromShared(item, sharedContext)
    setDraft((currentDraft) =>
      currentDraft ? { ...currentDraft, lines: [...currentDraft.lines, newLine] } : currentDraft,
    )
    // A supply still needs "how much does this product use", so open it. A bill needs nothing more.
    if (item.kind === 'supply') setOpenLineId(newLine.id)
  }

  if (isMissing) {
    return (
      <div className="space-y-3">
        <p>{text.productNotFound}</p>
        <Link to="/products" className="btn-secondary">
          {text.backToList}
        </Link>
      </div>
    )
  }
  if (!draft || !sharedContext) return null // still loading

  // What the numbers see: lines from the Shared list carry their current values. Never saved.
  const countedDraft = withSharedCosts(draft, sharedContext)
  const resolvedLines = resolveLines(draft.lines, sharedContext)

  const problems = getProductProblems(countedDraft)
  const stepsWithProblems = [...new Set(problems.map((problem) => problem.step))]
  const { breakdown, skippedLineCount } = computeCostSkippingBrokenLines(resolvedLines, draft.yieldUnits)

  return (
    <div className="flex min-h-[calc(100dvh-2rem)] flex-col md:min-h-[calc(100dvh-4rem)]">
      <header className="mb-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Link to="/products" className="btn-ghost -ml-3">
            {text.backToProducts}
          </Link>
          <div className="flex items-center gap-3">
            <Link to={`/products/${draft.id}/history`} className="btn-ghost">
              {copy.history.openItemHistory}
            </Link>
            <span
              className={`text-xs ${saveStatus === 'error' ? 'text-loss' : 'text-ink-muted'}`}
              role="status"
              aria-live="polite"
            >
              {text.saveStatus[saveStatus]}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 max-w-full truncate text-2xl font-bold">
            {draft.name.trim() || text.newProductTitle}
          </h1>
          {/* Small pill, not a card, so it can't be mistaken for a cost line. Tap to change it in Details. */}
          {currentStep !== 'details' && (
            <button
              type="button"
              title={text.unitsPill.tooltip}
              onClick={() => goToStep('details')}
              className="shrink-0 rounded-full border border-line px-3 py-1 text-xs font-medium text-accent transition-colors hover:border-accent hover:bg-elevated"
            >
              {draft.yieldUnits > 0
                ? draft.costingMethod === 'production'
                  ? text.unitsPill.make(draft.yieldUnits)
                  : text.unitsPill.buy(draft.yieldUnits)
                : text.unitsPill.notSet}
            </button>
          )}
        </div>
        <StepIndicator currentStep={currentStep} stepsWithProblems={stepsWithProblems} onSelect={goToStep} />
      </header>

      <div className="flex-1">
        {currentStep === 'details' && <DetailsStep product={draft} onChange={changeDraft} />}
        {currentStep === 'costs' && (
          <CostsStep
            product={draft}
            resolvedLines={resolvedLines}
            sharedExpenses={sharedContext.shared}
            unitsPerMonth={sharedContext.unitsPerMonth}
            problems={problems}
            openLineId={openLineId}
            onOpenLineChange={setOpenLineId}
            onLinesChange={(lines) => changeDraft({ lines })}
            onAddLine={addLine}
            onAddFromShared={addFromShared}
          />
        )}
        {currentStep === 'pricing' && (
          <PricingStep product={countedDraft} problems={problems} onChange={changeDraft} onGoToStep={goToStep} />
        )}
      </div>

      {/* Always visible: the live cost, plus the buttons to move around */}
      <footer className="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:rounded-t-xl md:px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-ink-muted">{text.footer.costPerUnit}</div>
            <div className="num text-lg font-semibold">{breakdown ? formatDecimalPeso(breakdown.unitCost) : '—'}</div>
            {breakdown && (
              <div className="text-xs text-ink-muted">
                {text.footer.wholeBatch} <span className="num">{formatDecimalPeso(breakdown.totalBatchCost)}</span> ·{' '}
                {draft.yieldUnits} {draft.yieldUnits === 1 ? text.footer.unit : text.footer.units}
              </div>
            )}
            {skippedLineCount > 0 && (
              <div className="text-xs text-warning">{text.footer.linesNotCounted(skippedLineCount)}</div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currentStep === 'costs' && (
              <button type="button" className="btn-secondary" onClick={() => addLine('direct')}>
                {text.footer.addLine}
              </button>
            )}
            {currentStepIndex > 0 && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => goToStep(WIZARD_STEPS[currentStepIndex - 1].key)}
              >
                {text.footer.back}
              </button>
            )}
            {isLastStep ? (
              <button type="button" className="btn-primary" onClick={() => navigate('/products')}>
                {text.footer.done}
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => goToStep(WIZARD_STEPS[currentStepIndex + 1].key)}
              >
                {text.footer.next}
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
