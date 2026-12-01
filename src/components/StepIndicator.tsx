import { copy } from '../copy'
import type { WizardStep } from '../lib/productProblems'

export const WIZARD_STEPS: { key: WizardStep; label: string }[] = [
  { key: 'details', label: copy.editor.steps.details },
  { key: 'costs', label: copy.editor.steps.costs },
  { key: 'pricing', label: copy.editor.steps.pricing },
]

export default function StepIndicator({
  currentStep,
  stepsWithProblems,
  onSelect,
}: {
  currentStep: WizardStep
  stepsWithProblems: WizardStep[]
  onSelect: (step: WizardStep) => void
}) {
  return (
    <ol className="grid grid-cols-3 gap-2">
      {WIZARD_STEPS.map((step, index) => {
        const isCurrent = step.key === currentStep
        const hasProblems = stepsWithProblems.includes(step.key)
        return (
          <li key={step.key}>
            <button
              type="button"
              aria-current={isCurrent ? 'step' : undefined}
              onClick={() => onSelect(step.key)}
              className={`flex w-full items-center justify-center gap-2 rounded-lg border px-2 py-2 text-sm font-medium transition-colors ${
                isCurrent ? 'border-accent bg-elevated text-accent' : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              <span className="num text-xs">{index + 1}</span>
              <span>{step.label}</span>
              {hasProblems && (
                <span
                  className="text-warning"
                  title={copy.editor.steps.missingTooltip}
                  aria-label={copy.editor.steps.missingLabel}
                >
                  ⚠
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
