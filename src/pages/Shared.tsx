import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { KNOWN_UNIT_NAMES, formatPeso } from '../engine'
import {
  createSharedExpense,
  deleteSharedExpense,
  listProducts,
  saveSettings,
  updateSharedExpense,
  type NewSharedExpense,
  type SharedExpense,
} from '../db'
import { copy } from '../copy'
import { EXTRA_UNIT_SUGGESTIONS } from '../lib/presets'
import { billAmountPerUnit, resolveLine, unlinkLine, type SharedContext } from '../lib/sharedCosts'
import { useSharedContext } from '../lib/useSharedContext'
import { ChoiceButtons, MoneyField, QuantityField, TextField } from '../components/fields'
import { UNIT_SUGGESTIONS_ID } from '../components/LineEditor'
import SharingHelp from '../components/SharingHelp'
import { sharedItemSummary } from '../components/steps/CostsStep'

const text = copy.shared

/** Which form is open: a new item of a kind, or an existing item being edited. */
type Editing = { kind: SharedExpense['kind']; item?: SharedExpense } | null

export default function Shared() {
  const context = useSharedContext()
  const products = useLiveQuery(() => listProducts(), [])
  const [editing, setEditing] = useState<Editing>(null)
  if (!context || !products) return null // still loading

  // How many products follow each shared item, so nobody is surprised by what a change touches
  const usedCounts: Record<string, number> = {}
  for (const product of products) {
    const itemIds = new Set(product.lines.flatMap((line) => (line.sharedId ? [line.sharedId] : [])))
    for (const id of itemIds) usedCounts[id] = (usedCounts[id] ?? 0) + 1
  }

  const supplies = context.shared.filter((item) => item.kind === 'supply')
  const bills = context.shared.filter((item) => item.kind === 'bill')

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{text.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{text.intro}</p>
      </div>

      <datalist id={UNIT_SUGGESTIONS_ID}>
        {[...KNOWN_UNIT_NAMES, ...EXTRA_UNIT_SUGGESTIONS].map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>

      <section className="card">
        <QuantityField
          label={text.unitsPerMonth.label}
          value={context.unitsPerMonth}
          onValueChange={(unitsPerMonth) => saveSettings({ unitsPerMonth })}
          hint={text.unitsPerMonth.hint}
        />
      </section>

      <ItemSection
        title={text.supplies.title}
        emptyText={text.supplies.empty}
        addLabel={text.supplies.add}
        items={supplies}
        kind="supply"
        context={context}
        usedCounts={usedCounts}
        editing={editing}
        setEditing={setEditing}
      />
      <ItemSection
        title={text.bills.title}
        emptyText={text.bills.empty}
        addLabel={text.bills.add}
        items={bills}
        kind="bill"
        context={context}
        usedCounts={usedCounts}
        editing={editing}
        setEditing={setEditing}
      />
    </div>
  )
}

type ItemSectionProps = {
  title: string
  emptyText: string
  addLabel: string
  items: SharedExpense[]
  kind: SharedExpense['kind']
  context: SharedContext
  usedCounts: Record<string, number>
  editing: Editing
  setEditing: (editing: Editing) => void
}

function ItemSection({
  title,
  emptyText,
  addLabel,
  items,
  kind,
  context,
  usedCounts,
  editing,
  setEditing,
}: ItemSectionProps) {
  const isAddingHere = editing?.kind === kind && !editing.item

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
      {items.length === 0 && !isAddingHere && <p className="card text-sm text-ink-muted">{emptyText}</p>}

      {items.map((item) =>
        editing?.item?.id === item.id ? (
          <SharedForm
            key={item.id}
            kind={kind}
            item={item}
            context={context}
            usedCount={usedCounts[item.id] ?? 0}
            onDone={() => setEditing(null)}
          />
        ) : (
          <div key={item.id} className="card flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-semibold">{item.name}</div>
              <div className="num text-xs text-ink-muted">{sharedItemSummary(item, context.unitsPerMonth)}</div>
              <div className="text-xs text-ink-muted">{text.usedIn(usedCounts[item.id] ?? 0)}</div>
            </div>
            <button type="button" className="btn-secondary shrink-0" onClick={() => setEditing({ kind, item })}>
              {text.edit}
            </button>
          </div>
        ),
      )}

      {isAddingHere ? (
        <SharedForm kind={kind} context={context} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className="btn-secondary w-full" onClick={() => setEditing({ kind })}>
          {addLabel}
        </button>
      )}
    </section>
  )
}

type FormErrors = {
  name?: string
  amount?: string
  quantity?: string
  unit?: string
  units?: string
}

function SharedForm({
  kind,
  item,
  context,
  usedCount = 0,
  onDone,
}: {
  kind: SharedExpense['kind']
  item?: SharedExpense
  context: SharedContext
  /** How many products follow this item. Shown in the delete warning. */
  usedCount?: number
  onDone: () => void
}) {
  const form = text.form
  const supply = item?.kind === 'supply' ? item : undefined
  const bill = item?.kind === 'bill' ? item : undefined

  const [name, setName] = useState(item?.name ?? '')
  // supply
  const [pricePaid, setPricePaid] = useState<number | undefined>(supply?.pricePaid)
  const [purchaseQty, setPurchaseQty] = useState<number | undefined>(supply?.purchaseQty)
  const [purchaseUnit, setPurchaseUnit] = useState(supply?.purchaseUnit ?? '')
  // bill
  const [rule, setRule] = useState<'spread' | 'perBatch'>(bill?.rule ?? 'spread')
  const [amount, setAmount] = useState<number | undefined>(bill?.amount)
  const [errors, setErrors] = useState<FormErrors>({})

  const perUnitPreview =
    kind === 'bill' && rule === 'spread' && amount && context.unitsPerMonth
      ? formatPeso(billAmountPerUnit({ id: '', businessId: '', kind: 'bill', name: '', rule, amount }, context.unitsPerMonth))
      : null

  async function save() {
    const found: FormErrors = {}
    if (!name.trim()) found.name = form.errors.nameRequired
    if (kind === 'supply') {
      if (!pricePaid) found.amount = form.errors.amountRequired
      if (!purchaseQty) found.quantity = form.errors.quantityRequired
      if (!purchaseUnit.trim()) found.unit = form.errors.unitRequired
    } else {
      if (!amount) found.amount = form.errors.amountRequired
      if (rule === 'spread' && !context.unitsPerMonth) found.units = form.needUnits
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const input: NewSharedExpense =
      kind === 'supply'
        ? {
            kind: 'supply',
            name,
            pricePaid: pricePaid ?? 0,
            purchaseQty: purchaseQty ?? 0,
            purchaseUnit: purchaseUnit.trim().toLowerCase(),
          }
        : { kind: 'bill', name, rule, amount: amount ?? 0 }

    if (item) await updateSharedExpense(item.id, input)
    else await createSharedExpense(input)
    onDone()
  }

  async function remove() {
    if (!item || !window.confirm(form.deleteConfirm(item.name, usedCount))) return
    // Lines that followed this item keep its last values, so no product's numbers change
    await deleteSharedExpense(item.id, (line) => unlinkLine(resolveLine(line, context)))
    onDone()
  }

  return (
    <div className="card space-y-4">
      <h3 className="font-semibold">
        {item ? form.editTitle(item.name) : kind === 'supply' ? form.addSupply : form.addBill}
      </h3>

      <TextField
        label={form.name.label}
        value={name}
        onValueChange={setName}
        placeholder={kind === 'supply' ? form.name.supplyPlaceholder : form.name.billPlaceholder}
        error={errors.name}
      />

      {kind === 'supply' ? (
        <>
          <MoneyField label={form.pricePaid} value={pricePaid} onValueChange={setPricePaid} error={errors.amount} />
          <div className="grid grid-cols-2 gap-3">
            <QuantityField
              label={form.amountBought}
              value={purchaseQty}
              onValueChange={setPurchaseQty}
              error={errors.quantity}
            />
            <TextField
              label={form.boughtIn}
              value={purchaseUnit}
              onValueChange={setPurchaseUnit}
              suggestionsId={UNIT_SUGGESTIONS_ID}
              placeholder={form.boughtInPlaceholder}
              error={errors.unit}
            />
          </div>
        </>
      ) : (
        <>
          <ChoiceButtons
            label={form.rule.label}
            value={rule}
            options={[
              { value: 'spread', label: form.rule.spread },
              { value: 'perBatch', label: form.rule.perBatch },
            ]}
            onValueChange={setRule}
            hint={rule === 'spread' ? form.rule.spreadHint : form.rule.perBatchHint}
          />
          <SharingHelp />
          <MoneyField
            label={rule === 'spread' ? form.amountMonthly : form.amountBatch}
            value={amount}
            onValueChange={setAmount}
            error={errors.amount}
            hint={perUnitPreview ? form.preview(perUnitPreview) : undefined}
          />
          {errors.units && (
            <p className="text-xs text-warning" role="alert">
              ⚠ {errors.units}
            </p>
          )}
        </>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={save}>
          {form.save}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          {form.cancel}
        </button>
        {item && (
          <button type="button" className="btn-ghost ml-auto text-loss" onClick={remove}>
            {form.delete}
          </button>
        )}
      </div>
    </div>
  )
}
