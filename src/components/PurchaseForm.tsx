import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useStore } from '../lib/store'
import { rupiah, todayISO } from '../lib/format'
import { Field, Icon } from './ui'
import { ReceiptPhotoPicker } from './ReceiptPhotoPicker'

interface PurchaseRow {
  key: string
  medicineId: string
  qty: string
  unitPrice: string
}

interface PurchaseFormProps {
  seedMedicineId?: string
  onCancel: () => void
  onSaved: (message: string, date: string) => void
}

function parseNumber(value: string): number {
  return Number(value.replace(',', '.'))
}

export function PurchaseForm({ seedMedicineId, onCancel, onSaved }: PurchaseFormProps) {
  const { state, addPurchase, uploadReceipt, discardReceipt } = useStore()
  const sequence = useRef(0)

  function makeRow(medicineId = ''): PurchaseRow {
    sequence.current += 1
    const medicine = state.medicines.find((item) => item.id === medicineId)
    return {
      key: `row-${sequence.current}`,
      medicineId,
      qty: medicineId ? '1' : '',
      unitPrice: medicine?.price != null ? String(medicine.price) : '',
    }
  }

  const seed = state.medicines.find((medicine) => medicine.id === seedMedicineId)
  const [date, setDate] = useState(todayISO())
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')
  const [rows, setRows] = useState<PurchaseRow[]>(() => {
    if (seed) {
      return [
        {
          key: 'row-seed',
          medicineId: seed.id,
          qty: '1',
          unitPrice: seed.price != null ? String(seed.price) : '',
        },
      ]
    }
    return [{ key: 'row-new', medicineId: '', qty: '', unitPrice: '' }]
  })
  const [photo, setPhoto] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function updateRow(key: string, patch: Partial<PurchaseRow>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function chooseMedicine(key: string, medicineId: string) {
    const medicine = state.medicines.find((item) => item.id === medicineId)
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row
        const keepPrice = row.unitPrice.trim() !== ''
        const nextPrice =
          !keepPrice && medicine?.price != null ? String(medicine.price) : row.unitPrice
        return { ...row, medicineId, unitPrice: nextPrice }
      }),
    )
  }

  function rowSubtotal(row: PurchaseRow): number {
    const qty = parseNumber(row.qty)
    const price = parseNumber(row.unitPrice)
    if (!Number.isFinite(qty) || !Number.isFinite(price) || qty <= 0 || price < 0) return 0
    return qty * price
  }

  const total = rows.reduce((sum, row) => sum + rowSubtotal(row), 0)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const items = rows
      .filter((row) => row.medicineId)
      .map((row) => ({
        medicineId: row.medicineId,
        qty: parseNumber(row.qty),
        unitPrice: parseNumber(row.unitPrice),
      }))
    if (items.length === 0) {
      setError('Pilih minimal satu obat dan isi jumlahnya.')
      return
    }

    setSaving(true)
    let receiptPath: string | null = null
    try {
      if (photo) {
        const upload = await uploadReceipt(photo)
        if (!upload.ok || !upload.path) {
          setError(upload.message)
          return
        }
        receiptPath = upload.path
      }

      const result = addPurchase({
        date: date || todayISO(),
        supplier,
        note,
        items,
        receiptPath,
      })
      if (!result.ok) {
        if (receiptPath) discardReceipt(receiptPath)
        setError(result.message)
        return
      }
      onSaved(result.message, date || todayISO())
    } finally {
      setSaving(false)
    }
  }

  if (state.medicines.length === 0) {
    return (
      <div className="form-note">
        <p>Belum ada obat di daftar. Tambahkan obat dulu sebelum mencatat struk pembelian.</p>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Tutup
        </button>
      </div>
    )
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <Field label="Tanggal pembelian">
        <input
          className="input"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
        />
      </Field>

      <Field label="Dibeli di">
        <input
          className="input"
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
          placeholder="Contoh: Apotek Sehat"
        />
      </Field>

      <div className="span-2">
        <span className="field-label">Item obat</span>
        <div className="items">
          {rows.map((row, index) => (
            <div className="item-row" key={row.key}>
              <div className="item-grid">
                <Field label={`Obat ${index + 1}`}>
                  <select
                    className="select"
                    value={row.medicineId}
                    onChange={(event) => chooseMedicine(row.key, event.target.value)}
                  >
                    <option value="">Pilih obat…</option>
                    {state.medicines.map((medicine) => (
                      <option key={medicine.id} value={medicine.id}>
                        {medicine.name} — sisa {medicine.stock} {medicine.unit}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Jumlah">
                  <input
                    className="input"
                    type="number"
                    min="1"
                    step="1"
                    value={row.qty}
                    onChange={(event) => updateRow(row.key, { qty: event.target.value })}
                  />
                </Field>
                <Field label="Harga satuan">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="1"
                    value={row.unitPrice}
                    onChange={(event) => updateRow(row.key, { unitPrice: event.target.value })}
                    placeholder="0"
                  />
                </Field>
              </div>
              <div className="item-meta">
                <span>Subtotal {rupiah(rowSubtotal(row))}</span>
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label={`Hapus baris ${index + 1}`}
                  onClick={() => setRows((prev) => prev.filter((item) => item.key !== row.key))}
                  disabled={rows.length === 1}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm add-row"
          onClick={() => setRows((prev) => [...prev, makeRow()])}
        >
          <Icon name="plus" size={14} /> Tambah baris
        </button>
      </div>

      <div className="span-2">
        <Field label="Foto struk" hint="Opsional. JPG/PNG/WebP, maksimal 5 MB.">
          <ReceiptPhotoPicker photo={photo} onChange={setPhoto} onError={setError} />
        </Field>
      </div>

      <div className="span-2">
        <Field label="Catatan" hint="Opsional: nomor nota, diskon, dan lain-lain.">
          <input
            className="input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Catatan struk"
          />
        </Field>
      </div>

      <div className="total-line span-2">
        <span>Total pembelian</span>
        <strong>{rupiah(total)}</strong>
      </div>

      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Menyimpan…' : 'Simpan struk'}
        </button>
      </div>
    </form>
  )
}
