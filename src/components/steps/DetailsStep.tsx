import type { Product } from '../../db'
import { copy } from '../../copy'
import { ChoiceButtons, QuantityField, TextField } from '../fields'

type DetailsStepProps = {
  product: Product
  onChange: (changes: Partial<Product>) => void
}

export default function DetailsStep({ product, onChange }: DetailsStepProps) {
  const isProduction = product.costingMethod === 'production'
  const text = copy.details

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{text.title}</h2>
        <p className="text-sm text-ink-muted">{text.autosaveNote}</p>
      </div>

      <TextField
        label={text.name.label}
        value={product.name}
        onValueChange={(name) => onChange({ name })}
        placeholder={text.name.placeholder}
        hint={text.name.hint}
      />

      <ChoiceButtons
        label={text.method.label}
        value={product.costingMethod}
        options={[
          { value: 'production', label: text.method.make },
          { value: 'procurement', label: text.method.buy },
        ]}
        onValueChange={(costingMethod) => onChange({ costingMethod })}
      />

      <QuantityField
        label={isProduction ? text.yield.makeLabel : text.yield.buyLabel}
        value={product.yieldUnits}
        onValueChange={(yieldUnits) => onChange({ yieldUnits: yieldUnits ?? 0 })}
        hint={isProduction ? text.yield.makeHint : text.yield.buyHint}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={text.category.label}
          value={product.category ?? ''}
          onValueChange={(category) => onChange({ category })}
          placeholder={text.category.placeholder}
        />
        <TextField label={text.sku.label} value={product.sku ?? ''} onValueChange={(sku) => onChange({ sku })} />
      </div>

      <TextField
        label={text.notes.label}
        value={product.description ?? ''}
        onValueChange={(description) => onChange({ description })}
      />
    </div>
  )
}
