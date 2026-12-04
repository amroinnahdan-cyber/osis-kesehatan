import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { useStore } from '../lib/store'
import { purchaseTotal, rupiah, stockStatus, todayISO, usageTotalQty } from '../lib/format'
import { parseBackup } from '../lib/backup'
import type { AppState } from '../types'
import { Confirm, Icon, useToast } from '../components/ui'

interface PendingFile {
  name: string
  raw: string
  state: AppState
}

function describe(state: AppState): string {
  return `${state.medicines.length} obat, ${state.patients.length} orang sakit, ${state.usages.length} pemakaian, dan ${state.purchases.length} struk`
}

export function Backup() {
  const { state, exportData, importData } = useStore()
  const toast = useToast()
  const [pending, setPending] = useState<PendingFile | null>(null)
  const [error, setError] = useState('')

  function handleExport() {
    const text = exportData()
    const blob = new Blob([text], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cadangan-osis-kesehatan-${todayISO()}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Cadangan data diunduh sebagai file JSON.')
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!file) return
    setError('')
    let raw: string
    try {
      raw = await file.text()
    } catch {
      setError('File tidak bisa dibaca. Coba pilih file lain.')
      return
    }
    const parsed = parseBackup(raw)
    if (!parsed.ok) {
      setPending(null)
      setError(parsed.message)
      return
    }
    setPending({ name: file.name, raw, state: parsed.state })
  }

  const activePatients = state.patients.filter((patient) => patient.status === 'aktif').length
  const lowStock = state.medicines.filter((medicine) => stockStatus(medicine) !== 'aman').length
  const spend = state.purchases.reduce((sum, purchase) => sum + purchaseTotal(purchase), 0)
  const given = usageTotalQty(state.usages)
  const isEmpty =
    state.medicines.length === 0 &&
    state.patients.length === 0 &&
    state.usages.length === 0 &&
    state.purchases.length === 0

  const rows = [
    {
      label: 'Jenis obat',
      note: lowStock === 0 ? 'Semua stok masih aman' : `${lowStock} obat perlu tambah stok`,
      value: `${state.medicines.length} jenis`,
    },
    {
      label: 'Orang sakit',
      note: `${activePatients} masih aktif`,
      value: `${state.patients.length} orang`,
    },
    {
      label: 'Pemakaian obat',
      note: `${given} obat keluar`,
      value: `${state.usages.length} catatan`,
    },
    {
      label: 'Struk pembelian',
      note: `${rupiah(spend)} total belanja`,
      value: `${state.purchases.length} struk`,
    },
  ]

  return (
    <div className="page">
      <div className="grid-panels">
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Cadangkan data</h2>
            <span className="panel-note">file JSON</span>
          </div>
          <div className="panel-body">
            <p className="muted-text">
              Unduh semua data divisi — obat, orang sakit, pemakaian, dan struk — menjadi satu file
              JSON. Simpan file itu di tempat aman, misalnya Google Drive atau flashdisk.
            </p>
            <div className="panel-actions">
              <button type="button" className="btn btn-primary" onClick={handleExport}>
                <Icon name="download" size={15} /> Unduh file cadangan
              </button>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Pulihkan data</h2>
            <span className="panel-note">mengganti data</span>
          </div>
          <div className="panel-body">
            <p className="muted-text">
              Pilih file cadangan yang pernah diunduh dari aplikasi ini. Isi file akan menggantikan
              seluruh data sekarang setelah kamu setujui.
            </p>
            <label className="field backup-file">
              <span className="field-label">File cadangan (.json)</span>
              <input
                className="input"
                type="file"
                accept="application/json,.json"
                aria-label="Pilih file cadangan"
                onChange={(event) => void handleFile(event)}
              />
            </label>
            {error && <p className="form-error backup-error">{error}</p>}
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Isi data saat ini</h2>
          <span className="panel-note">yang ikut dicadangkan</span>
        </div>
        <div className="panel-body">
          {isEmpty ? (
            <p className="muted-text">Belum ada data untuk dicadangkan.</p>
          ) : (
            <ul className="list">
              {rows.map((row) => (
                <li className="list-row" key={row.label}>
                  <div className="list-main">
                    <strong>{row.label}</strong>
                    <span>{row.note}</span>
                  </div>
                  <div className="list-actions">
                    <span className="cell-strong">{row.value}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Confirm
        open={pending !== null}
        title="Pulihkan data?"
        message={
          pending
            ? `File "${pending.name}" berisi ${describe(pending.state)}. Seluruh data sekarang akan diganti dengan isi file dan tidak bisa dikembalikan, kecuali kamu punya file cadangannya.`
            : ''
        }
        confirmLabel="Pulihkan"
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return
          const result = importData(pending.raw)
          toast(result.message, result.ok ? 'success' : 'error')
          if (!result.ok) setError(result.message)
          setPending(null)
        }}
      />
    </div>
  )
}
