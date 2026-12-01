import { useState } from 'react'
import { formatPercent, formatPeso } from '../engine'
import { copy } from '../copy'
import { createChannel, deleteChannel, updateChannel, type SavedChannel } from '../db'
import { getChannelErrors, hasChannelErrors } from '../lib/channels'
import { ChoiceButtons, MoneyField, PercentField, TextField } from './fields'

const text = copy.pricing.channel

/** Stands for "no place picked", i.e. in person with no fees. */
const NO_PLACE = 'none'

/** What the add/edit form is showing right now. */
type PlaceForm = {
  /** Set when editing an existing place. Missing when adding a new one. */
  editingId?: string
  name: string
  feeRate: number | undefined
  fixedFee: number | undefined
  /** Errors stay hidden until the first "Save" attempt, so nobody is scolded while typing. */
  showErrors: boolean
}

type SalesPlaceSectionProps = {
  channels: SavedChannel[]
  selectedChannelId: string | undefined
  onSelect: (channelId: string | undefined) => void
}

/** "Where do you sell this?": pick a place, or add / edit / delete places. */
export default function SalesPlaceSection({ channels, selectedChannelId, onSelect }: SalesPlaceSectionProps) {
  const [form, setForm] = useState<PlaceForm | null>(null)
  const selectedChannel = channels.find((channel) => channel.id === selectedChannelId)

  function openAddForm() {
    setForm({ name: '', feeRate: undefined, fixedFee: undefined, showErrors: false })
  }

  function openEditForm(channel: SavedChannel) {
    setForm({
      editingId: channel.id,
      name: channel.name,
      feeRate: channel.feeRate,
      fixedFee: channel.fixedFee,
      showErrors: false,
    })
  }

  async function savePlace() {
    if (!form) return
    if (hasChannelErrors(getChannelErrors(form))) {
      setForm({ ...form, showErrors: true })
      return
    }
    const values = { name: form.name.trim(), feeRate: form.feeRate ?? 0, fixedFee: form.fixedFee ?? 0 }
    if (form.editingId) {
      await updateChannel(form.editingId, values)
    } else {
      const createdChannel = await createChannel(values)
      onSelect(createdChannel.id) // a place you just added is the one you want to use
    }
    setForm(null)
  }

  async function deletePlace() {
    if (!form?.editingId) return
    if (!window.confirm(text.form.deleteConfirm(form.name.trim() || selectedChannel?.name || ''))) return
    // The database unlinks other products. This product's open form also has to let go,
    // otherwise autosave would write the old link back.
    if (selectedChannelId === form.editingId) onSelect(undefined)
    await deleteChannel(form.editingId)
    setForm(null)
  }

  return (
    <section className="card space-y-4">
      <div>
        <h3 className="font-semibold">{text.title}</h3>
        <p className="text-xs text-ink-muted">{text.hint}</p>
      </div>

      <ChoiceButtons
        label={text.pickLabel}
        value={selectedChannel?.id ?? NO_PLACE}
        options={[
          { value: NO_PLACE, label: text.inPerson },
          ...channels.map((channel) => ({ value: channel.id, label: channel.name })),
        ]}
        onValueChange={(choice) => onSelect(choice === NO_PLACE ? undefined : choice)}
      />

      {selectedChannel && !form && (
        <p className="text-xs text-ink-muted">
          {text.feeLine(
            selectedChannel.name,
            formatPercent(selectedChannel.feeRate, 1),
            selectedChannel.fixedFee > 0 ? formatPeso(selectedChannel.fixedFee) : null,
          )}{' '}
          {text.feesNote}
        </p>
      )}

      {!form && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={openAddForm}>
            {text.add}
          </button>
          {selectedChannel && (
            <button type="button" className="btn-ghost text-accent" onClick={() => openEditForm(selectedChannel)}>
              {text.edit(selectedChannel.name)}
            </button>
          )}
        </div>
      )}

      {form && <PlaceFormFields form={form} onChange={setForm} onSave={savePlace} onDelete={deletePlace} />}
    </section>
  )
}

type PlaceFormFieldsProps = {
  form: PlaceForm
  onChange: (updatedForm: PlaceForm | null) => void
  onSave: () => void
  onDelete: () => void
}

function PlaceFormFields({ form, onChange, onSave, onDelete }: PlaceFormFieldsProps) {
  const formText = text.form
  const errors = form.showErrors ? getChannelErrors(form) : {}
  const isEditing = form.editingId !== undefined

  const nameError = errors.name ? formText.errors.nameRequired : undefined
  const feeError =
    errors.fee === 'required'
      ? formText.errors.feeRequired
      : errors.fee === 'tooHigh'
        ? formText.errors.feeTooHigh
        : undefined

  return (
    <div className="space-y-4 rounded-lg border border-line p-3">
      <h4 className="font-semibold">{isEditing ? formText.editTitle(form.name.trim() || '…') : formText.addTitle}</h4>

      {!isEditing && (
        <div className="space-y-1">
          <div className="text-xs text-ink-muted">{formText.quickAddLabel}</div>
          <div className="flex flex-wrap gap-2">
            {formText.quickAddNames.map((placeName) => (
              <button
                key={placeName}
                type="button"
                className="rounded-full border border-line px-3 py-1 text-xs font-medium text-accent transition-colors hover:bg-elevated"
                onClick={() => onChange({ ...form, name: placeName })}
              >
                {placeName}
              </button>
            ))}
          </div>
        </div>
      )}

      <TextField
        label={formText.name.label}
        value={form.name}
        onValueChange={(name) => onChange({ ...form, name })}
        placeholder={formText.name.placeholder}
        error={nameError}
      />
      <PercentField
        label={formText.fee.label}
        value={form.feeRate}
        onValueChange={(feeRate) => onChange({ ...form, feeRate })}
        hint={formText.fee.hint}
        error={feeError}
      />
      <MoneyField
        label={formText.fixedFee.label}
        value={form.fixedFee}
        onValueChange={(fixedFee) => onChange({ ...form, fixedFee })}
        hint={formText.fixedFee.hint}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={onSave}>
          {formText.save}
        </button>
        <button type="button" className="btn-ghost" onClick={() => onChange(null)}>
          {formText.cancel}
        </button>
        {isEditing && (
          <button type="button" className="btn-ghost ml-auto text-loss" onClick={onDelete}>
            {formText.delete}
          </button>
        )}
      </div>
    </div>
  )
}
