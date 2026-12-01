import { useEffect, useId, useState, type ChangeEvent, type ReactNode } from 'react'
import { centavosToPesos, pesosToCentavos, toDecimal } from '../engine'

/* ------------------------------------------------------------------ */
/* Small form pieces shared by every step                              */
/* ------------------------------------------------------------------ */

type FieldShellProps = {
  inputId: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
}

/** The label above a field, and the hint or error below it. */
function FieldShell({ inputId, label, hint, error, children }: FieldShellProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-ink-muted">{hint}</p>}
      {error && (
        <p className="text-xs text-warning" role="alert">
          ⚠ {error}
        </p>
      )}
    </div>
  )
}

const boxClass = 'block w-full rounded-lg border bg-elevated px-3 py-2 text-ink outline-none focus:border-accent'

/* ---------- Text ---------- */

type TextFieldProps = {
  label: string
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string
  /** id of a <datalist> that offers suggestions while typing */
  suggestionsId?: string
}

export function TextField({ label, value, onValueChange, placeholder, hint, error, suggestionsId }: TextFieldProps) {
  const inputId = useId()
  return (
    <FieldShell inputId={inputId} label={label} hint={hint} error={error}>
      <input
        id={inputId}
        className={`${boxClass} ${error ? 'border-warning' : 'border-line'}`}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        list={suggestionsId}
      />
    </FieldShell>
  )
}

/* ---------- Numbers ---------- */

type NumericFieldProps = {
  label: string
  /** The stored number (centavos, a ratio, a plain quantity...). undefined = empty. */
  value: number | undefined
  /** Called with undefined when the owner clears the box. */
  onValueChange: (value: number | undefined) => void
  /** Stored number -> what the box shows */
  numberToText: (value: number) => string
  /** What the owner typed -> stored number */
  textToNumber: (text: string) => number
  prefix?: string
  suffix?: string
  placeholder?: string
  hint?: string
  error?: string
}

/**
 * While typing, the box keeps the owner's own text ("12." or "0.5") instead of
 * re-formatting every keystroke. When the box loses focus it tidies up ("12.00").
 * Zero shows as an empty box with a grey "0" hint, so unfilled starter lines look empty.
 */
function NumericField({
  label,
  value,
  onValueChange,
  numberToText,
  textToNumber,
  prefix,
  suffix,
  placeholder,
  hint,
  error,
}: NumericFieldProps) {
  const inputId = useId()
  const [text, setText] = useState(() => formatForBox(value, numberToText))
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (!isFocused) setText(formatForBox(value, numberToText))
  }, [value, isFocused, numberToText])

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const typedText = event.target.value
    // Only digits and one dot are allowed. Anything else is ignored.
    if (!/^\d*\.?\d*$/.test(typedText)) return
    setText(typedText)
    const isStillEmpty = typedText === '' || typedText === '.'
    onValueChange(isStillEmpty ? undefined : textToNumber(typedText.replace(/\.$/, '')))
  }

  return (
    <FieldShell inputId={inputId} label={label} hint={hint} error={error}>
      <div
        className={`flex items-center rounded-lg border bg-elevated focus-within:border-accent ${
          error ? 'border-warning' : 'border-line'
        }`}
      >
        {prefix && <span className="num pl-3 text-ink-muted">{prefix}</span>}
        <input
          id={inputId}
          inputMode="decimal"
          className="num w-full min-w-0 bg-transparent px-3 py-2 text-ink outline-none"
          value={text}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={placeholder ?? '0'}
        />
        {suffix && <span className="pr-3 text-ink-muted">{suffix}</span>}
      </div>
    </FieldShell>
  )
}

function formatForBox(value: number | undefined, numberToText: (value: number) => string): string {
  return value === undefined || value === 0 ? '' : numberToText(value)
}

type SimpleNumericProps = Omit<
  NumericFieldProps,
  'numberToText' | 'textToNumber' | 'prefix' | 'suffix' | 'placeholder'
> & { placeholder?: string }

// These are defined once, outside the components, so their identity never changes between renders.
const centavosToText = (centavos: number) => centavosToPesos(centavos).toFixed(2)
const textToCentavos = (text: string) => pesosToCentavos(text)
const ratioToText = (ratio: number) => toDecimal(ratio).times(100).toString()
const textToRatio = (text: string) => toDecimal(text).div(100).toNumber()
const plainNumberToText = (value: number) => String(value)
const textToPlainNumber = (text: string) => Number(text)

/** Typed as pesos ("142.86"), stored as whole centavos (14286). */
export function MoneyField(props: SimpleNumericProps) {
  return (
    <NumericField
      {...props}
      numberToText={centavosToText}
      textToNumber={textToCentavos}
      prefix="₱"
      placeholder={props.placeholder ?? '0.00'}
    />
  )
}

/** Typed as a percent ("30"), stored as a ratio (0.3). */
export function PercentField(props: SimpleNumericProps) {
  return <NumericField {...props} numberToText={ratioToText} textToNumber={textToRatio} suffix="%" />
}

/** A plain number, like a quantity or a yield. Pass `suffix` for a unit label. */
export function QuantityField(props: SimpleNumericProps & { suffix?: string }) {
  return <NumericField {...props} numberToText={plainNumberToText} textToNumber={textToPlainNumber} />
}

/* ---------- Choices ---------- */

type ChoiceOption<Value extends string> = { value: Value; label: string }

/** A few buttons where exactly one is selected. Better than a dropdown when there are only 2-3 options. */
export function ChoiceButtons<Value extends string>({
  label,
  value,
  options,
  onValueChange,
  hint,
}: {
  label: string
  value: Value
  options: ChoiceOption<Value>[]
  onValueChange: (value: Value) => void
  hint?: string
}) {
  return (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-sm font-medium text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onValueChange(option.value)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                isSelected ? 'border-accent bg-elevated text-accent' : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </fieldset>
  )
}

export function SelectField<Value extends string>({
  label,
  value,
  options,
  onValueChange,
  hint,
}: {
  label: string
  value: Value
  options: ChoiceOption<Value>[]
  onValueChange: (value: Value) => void
  hint?: string
}) {
  const inputId = useId()
  return (
    <FieldShell inputId={inputId} label={label} hint={hint}>
      <select
        id={inputId}
        className={`${boxClass} border-line`}
        value={value}
        onChange={(event) => onValueChange(event.target.value as Value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  )
}
