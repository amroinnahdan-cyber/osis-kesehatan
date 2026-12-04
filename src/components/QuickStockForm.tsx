import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Medicine } from '../types'
import { useStore } from '../lib/store'
import { rupiah, todayISO } from '../lib/format'
import { Field } from './ui'

interface QuickStockFormProps {
  medicine: Medicine
  onCancel: () => void
  onSaved: (message: string) => void
}

export function QuickStockForm({ medicine, onCancel, onSaved }: QuickStockFormProps) {
  const { addPurchase } = useStore()
  const [qty, setQty] = useState('1')
  const [date, setDate] = useState(todayISO())
  const [price, setPrice] = useState(
    medicine.price === null ? '' : String(medicine.price),
  )
  const [supplier, setSupplier] = useState('')
  const [error, setError] = useState('')

  const qtyNumber = Number(qty.replace(',', '.'))
  const priceNumber = price.trim() === '' ? 0 : Number(price.replace(',', '.'))

  function changeQty(next: number) {
    setQty(String(Math.max(1, next)))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!Number.isFinite(qtyNumber) || qtyNumber <= 0) {
      setError('Jumlah harus lebih dari 0.')
      return
    }
    if (!Number.isFinite(priceNumber) || priceNumber < 0) {
      setError('Harga harus angka 0 atau lebih, atau dikosongkan.')
      return
    }
    const result = addPurchase({
      date: date || todayISO(),
      supplier,
      note: 'Isi ulang stok',
      items: [{ medicineId: medicine.id, qty: qtyNumber, unitPrice: priceNumber }],
    })
    if (!result.ok) {
      setError(result.message)
      return
    }
    onSaved(
      `${qtyNumber} ${medicine.unit} ${medicine.name} masuk, sisa ${medicine.stock + qtyNumber}.`,
    )
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <div className="span-2">
        <div className="stock-summary">
          <div>
            <strong>{medicine.name}</strong>
            <span>
              sisa {medicine.stock} {medicine.unit} · batas menipis {medicine.minStock}
            </span>
          </div>
          <span className="qty-pill">{medicine.unit}</span>
        </div>
      </div>

      <Field label="Jumlah masuk">
        <div className="stepper">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => changeQty(qtyNumber - 1)}
            aria-label="Kurangi jumlah"
            disabled={qtyNumber <= 1}
          >
            −
          </button>
          <input
            className="input"
            type="number"
            min="1"
            step="1"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
            aria-label="Jumlah masuk"
            autoFocus
          />
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => changeQty((Number.isFinite(qtyNumber) ? qtyNumber : 1) + 1)}
            aria-label="Tambah jumlah"
          >
            +
          </button>
        </div>
      </Field>

      <Field label="Tanggal">
        <input
          className="input"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </Field>

      <Field label="Harga satuan" hint="Opsional, untuk rekap belanja.">
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          placeholder="0"
        />
      </Field>

      <Field label="Dibeli di" hint="Opsional.">
        <input
          className="input"
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
          placeholder="Contoh: Apotek Sehat"
        />
      </Field>

      <p className="field-hint span-2">
        {Number.isFinite(qtyNumber) && qtyNumber > 0
          ? `Sisa setelah diisi: ${medicine.stock + qtyNumber} ${medicine.unit}`
          : ''}
        {priceNumber > 0 && Number.isFinite(qtyNumber)
          ? ` · total ${rupiah(priceNumber * qtyNumber)}`
          : ''}
      </p>

      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary">
          Tambah stok
        </button>
      </div>
    </form>
  )
}
