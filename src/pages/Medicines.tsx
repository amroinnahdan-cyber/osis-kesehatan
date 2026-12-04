import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Intent, Medicine, Result } from '../types'
import { UNIT_SUGGESTIONS } from '../types'
import { useStore } from '../lib/store'
import type { MedicineInput } from '../lib/store'
import {
  formatDate,
  rupiah,
  stockLabel,
  stockStatus,
  stockTone,
} from '../lib/format'
import type { StockStatus } from '../lib/format'
import { Badge, Confirm, EmptyState, Field, Icon, Modal, useToast } from '../components/ui'

interface MedicinesProps {
  intent: Intent | null
  clearIntent: () => void
  onAddStock: (medicineId: string) => void
}

export function Medicines({ intent, clearIntent, onAddStock }: MedicinesProps) {
  const { state, addMedicine, updateMedicine, deleteMedicine } = useStore()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'semua' | StockStatus>('semua')
  const [sort, setSort] = useState<'nama' | 'stok'>('nama')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Medicine | null>(null)
  const [deleting, setDeleting] = useState<Medicine | null>(null)

  useEffect(() => {
    if (intent?.kind !== 'new-medicine') return
    setEditing(null)
    setFormOpen(true)
    clearIntent()
  }, [intent, clearIntent])

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return state.medicines
      .filter((medicine) => {
        if (query && !medicine.name.toLowerCase().includes(query)) return false
        if (filter !== 'semua' && stockStatus(medicine) !== filter) return false
        return true
      })
      .sort((a, b) =>
        sort === 'nama'
          ? a.name.localeCompare(b.name)
          : a.stock - b.stock || a.name.localeCompare(b.name),
      )
  }, [state.medicines, search, filter, sort])

  const counts = useMemo(() => {
    const result = { aman: 0, menipis: 0, habis: 0 }
    for (const medicine of state.medicines) {
      result[stockStatus(medicine)] += 1
    }
    return result
  }, [state.medicines])

  function openNew() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(medicine: Medicine) {
    setEditing(medicine)
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditing(null)
  }

  function save(input: MedicineInput): Result {
    return editing ? updateMedicine(editing.id, input) : addMedicine(input)
  }

  function handleSaved(message: string) {
    closeForm()
    toast(message)
  }

  return (
    <div className="page">
      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Stok obat UKS</h2>
          <button type="button" className="btn btn-primary" onClick={openNew}>
            <Icon name="plus" size={15} /> Tambah obat
          </button>
        </div>
        <div className="panel-body">
          <div className="filters">
            <div className="search">
              <Icon name="search" size={15} />
              <input
                className="input"
                type="search"
                placeholder="Cari nama obat…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Cari obat"
              />
            </div>
            <div className="chips">
              <button
                type="button"
                className={`chip${filter === 'semua' ? ' is-active' : ''}`}
                onClick={() => setFilter('semua')}
              >
                Semua · {state.medicines.length}
              </button>
              <button
                type="button"
                className={`chip${filter === 'aman' ? ' is-active' : ''}`}
                onClick={() => setFilter('aman')}
              >
                Aman · {counts.aman}
              </button>
              <button
                type="button"
                className={`chip${filter === 'menipis' ? ' is-active' : ''}`}
                onClick={() => setFilter('menipis')}
              >
                Menipis · {counts.menipis}
              </button>
              <button
                type="button"
                className={`chip${filter === 'habis' ? ' is-active' : ''}`}
                onClick={() => setFilter('habis')}
              >
                Habis · {counts.habis}
              </button>
            </div>
            <label className="inline-field">
              <span>Urutkan</span>
              <select
                className="select"
                value={sort}
                onChange={(event) => setSort(event.target.value === 'stok' ? 'stok' : 'nama')}
                aria-label="Urutkan obat"
              >
                <option value="nama">Nama obat</option>
                <option value="stok">Stok terendah</option>
              </select>
            </label>
          </div>
        </div>

        {state.medicines.length === 0 ? (
          <div className="panel-body">
            <EmptyState
              title="Belum ada obat"
              description="Catat obat yang tersedia di UKS beserta stok awal dan batas minimumnya."
              action={
                <button type="button" className="btn btn-primary" onClick={openNew}>
                  <Icon name="plus" size={15} /> Tambah obat
                </button>
              }
            />
          </div>
        ) : visible.length === 0 ? (
          <div className="panel-body">
            <p className="muted-text">Tidak ada obat yang cocok dengan pencarian atau filter.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nama obat</th>
                  <th>Satuan</th>
                  <th className="num">Stok</th>
                  <th className="num">Minimum</th>
                  <th>Status</th>
                  <th>Harga</th>
                  <th aria-label="Aksi" />
                </tr>
              </thead>
              <tbody>
                {visible.map((medicine) => {
                  const status = stockStatus(medicine)
                  return (
                    <tr key={medicine.id}>
                      <td>
                        <span className="cell-strong">{medicine.name}</span>
                        <span className="cell-sub">Dicatat {formatDate(medicine.createdAt)}</span>
                      </td>
                      <td>{medicine.unit}</td>
                      <td className="num cell-strong">{medicine.stock}</td>
                      <td className="num">{medicine.minStock}</td>
                      <td>
                        <Badge tone={stockTone(status)}>{stockLabel(status)}</Badge>
                      </td>
                      <td>{medicine.price === null ? '—' : rupiah(medicine.price)}</td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onAddStock(medicine.id)}
                          >
                            <Icon name="plus" size={13} /> Tambah stok
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit"
                            aria-label={`Edit ${medicine.name}`}
                            onClick={() => openEdit(medicine)}
                          >
                            <Icon name="edit" size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Hapus"
                            aria-label={`Hapus ${medicine.name}`}
                            onClick={() => setDeleting(medicine)}
                          >
                            <Icon name="trash" size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={formOpen}
        title={editing ? 'Edit obat' : 'Tambah obat'}
        subtitle="Stok dipakai saat memberi obat ke orang sakit."
        onClose={closeForm}
        size="md"
      >
        <MedicineForm
          key={editing?.id ?? 'new'}
          initial={editing}
          onCancel={closeForm}
          onSave={save}
          onSuccess={handleSaved}
        />
      </Modal>

      <Confirm
        open={deleting !== null}
        title="Hapus obat?"
        message={`Hapus "${deleting?.name ?? ''}" dari daftar obat? Obat yang sudah punya riwayat tidak bisa dihapus.`}
        confirmLabel="Hapus obat"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return
          const result = deleteMedicine(deleting.id)
          toast(result.message, result.ok ? 'success' : 'error')
          setDeleting(null)
        }}
      />
    </div>
  )
}

interface MedicineFormProps {
  initial: Medicine | null
  onCancel: () => void
  onSave: (input: MedicineInput) => Result
  onSuccess: (message: string) => void
}

function MedicineForm({ initial, onCancel, onSave, onSuccess }: MedicineFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [unit, setUnit] = useState(initial?.unit ?? 'Tablet')
  const [stock, setStock] = useState(initial ? String(initial.stock) : '')
  const [minStock, setMinStock] = useState(initial ? String(initial.minStock) : '2')
  const [price, setPrice] = useState(
    initial && initial.price !== null ? String(initial.price) : '',
  )
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const stockNumber = Number(stock.replace(',', '.'))
    const minStockNumber = Number(minStock.replace(',', '.'))
    const priceNumber = price.trim() === '' ? null : Number(price.replace(',', '.'))
    if (!Number.isFinite(stockNumber) || stockNumber < 0) {
      setError('Stok awal harus angka 0 atau lebih.')
      return
    }
    if (!Number.isFinite(minStockNumber) || minStockNumber < 0) {
      setError('Stok minimum harus angka 0 atau lebih.')
      return
    }
    if (priceNumber !== null && (!Number.isFinite(priceNumber) || priceNumber < 0)) {
      setError('Harga harus angka 0 atau lebih, atau dibiarkan kosong.')
      return
    }
    setError('')
    const result = onSave({
      name,
      unit,
      stock: stockNumber,
      minStock: minStockNumber,
      price: priceNumber,
    })
    if (!result.ok) {
      setError(result.message)
      return
    }
    onSuccess(result.message)
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <div className="span-2">
        <Field label="Nama obat" required>
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Paracetamol"
            required
            autoFocus
          />
        </Field>
      </div>

      <Field label="Satuan" required hint="Bisa ketik sendiri bila berbeda.">
        <input
          className="input"
          list="unit-options"
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          required
        />
      </Field>
      <datalist id="unit-options">
        {UNIT_SUGGESTIONS.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>

      <Field
        label={initial ? 'Stok saat ini' : 'Stok awal'}
        required
        hint={
          initial
            ? 'Ubah untuk menyesuaikan stok fisik (stok opname).'
            : 'Jumlah yang tersedia saat obat dicatat.'
        }
      >
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={stock}
          onChange={(event) => setStock(event.target.value)}
          required
        />
      </Field>

      <Field label="Stok minimum" required hint="Batas peringatan stok menipis.">
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={minStock}
          onChange={(event) => setMinStock(event.target.value)}
          required
        />
      </Field>

      <Field label="Harga satuan" hint="Opsional, dipakai untuk total struk pembelian.">
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          placeholder="Kosongkan bila belum tahu"
        />
      </Field>

      {error && <p className="form-error span-2">{error}</p>}

      <div className="modal-inline-foot span-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn btn-primary">
          {initial ? 'Simpan perubahan' : 'Tambah obat'}
        </button>
      </div>
    </form>
  )
}
