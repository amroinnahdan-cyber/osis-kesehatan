import type { AppState, Medicine, Patient, Purchase, PurchaseItem, Usage } from '../types'

export type BackupParseResult = { ok: true; state: AppState } | { ok: false; message: string }

class InvalidBackup extends Error {}

function invalid(message: string): never {
  throw new InvalidBackup(message)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) invalid(`${label} tidak dikenali.`)
  return value
}

// Daftar yang tidak ada dianggap kosong, bukan rusak.
function list(value: unknown, label: string): unknown[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) invalid(`${label} tidak dikenali.`)
  return value
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function requireText(value: unknown, label: string, field: string): string {
  const result = text(value)
  if (!result) invalid(`${label} belum punya ${field}.`)
  return result
}

function quantity(value: unknown, label: string, min: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    invalid(`${label} harus angka ${min} atau lebih.`)
  }
  const result = Math.floor(value)
  if (result < min) invalid(`${label} harus angka ${min} atau lebih.`)
  return result
}

function optionalQuantity(value: unknown, label: string): number {
  return value === undefined || value === null ? 0 : quantity(value, label, 0)
}

function money(value: unknown, label: string): number | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    invalid(`${label} harus angka atau dikosongkan.`)
  }
  return Math.max(0, Math.round(value))
}

function readMedicine(value: unknown, index: number): Medicine {
  const item = object(value, `Obat ke-${index}`)
  const name = requireText(item.name, `Obat ke-${index}`, 'nama')
  const label = `Obat "${name}"`
  return {
    id: requireText(item.id, label, 'ID'),
    name,
    unit: text(item.unit) || 'Tablet',
    stock: quantity(item.stock, `Stok ${label}`, 0),
    minStock: optionalQuantity(item.minStock, `Stok minimum ${label}`),
    price: money(item.price, `Harga ${label}`),
    createdAt: text(item.createdAt),
  }
}

function readPatient(value: unknown, index: number): Patient {
  const item = object(value, `Orang sakit ke-${index}`)
  const name = requireText(item.name, `Orang sakit ke-${index}`, 'nama')
  const label = `Orang sakit "${name}"`
  const status = item.status
  if (status !== 'aktif' && status !== 'sembuh') {
    invalid(`Status orang sakit ke-${index} harus "aktif" atau "sembuh".`)
  }
  return {
    id: requireText(item.id, label, 'ID'),
    name,
    className: text(item.className) || '—',
    complaint: text(item.complaint) || '—',
    startedAt: text(item.startedAt),
    status,
    recoveredAt: status === 'sembuh' ? text(item.recoveredAt) || null : null,
    note: text(item.note),
  }
}

function readUsage(value: unknown, index: number): Usage {
  const item = object(value, `Pemakaian ke-${index}`)
  return {
    id: requireText(item.id, `Pemakaian ke-${index}`, 'ID'),
    patientId: requireText(item.patientId, `Pemakaian ke-${index}`, 'ID orang sakit'),
    medicineId: requireText(item.medicineId, `Pemakaian ke-${index}`, 'ID obat'),
    qty: quantity(item.qty, `Jumlah pemakaian ke-${index}`, 1),
    date: text(item.date),
    note: text(item.note),
  }
}

function readPurchaseItem(value: unknown, purchase: string, index: number): PurchaseItem {
  const label = `${purchase}, obat ke-${index}`
  const item = object(value, label)
  return {
    medicineId: requireText(item.medicineId, label, 'ID obat'),
    qty: quantity(item.qty, `Jumlah ${label}`, 1),
    unitPrice: optionalQuantity(item.unitPrice, `Harga ${label}`),
  }
}

function readPurchase(value: unknown, index: number): Purchase {
  const item = object(value, `Struk ke-${index}`)
  const at = `Struk ke-${index}`
  const items = list(item.items, `Daftar obat ${at}`).map((entry, itemIndex) =>
    readPurchaseItem(entry, at, itemIndex + 1),
  )
  if (items.length === 0) invalid(`${at} tidak berisi obat.`)
  return {
    id: requireText(item.id, at, 'ID'),
    code: requireText(item.code, at, 'kode'),
    date: text(item.date),
    supplier: text(item.supplier) || '—',
    items,
    note: text(item.note),
    // Jalur foto struk ikut disimpan supaya tidak hilang setelah cadangan dipulihkan.
    receiptPath: text(item.receiptPath) || null,
  }
}

// ID harus unik supaya suntingan per ID tidak mengenai dua data sekaligus.
function checkIds(label: string, items: { id: string }[]): void {
  const ids = new Set<string>()
  for (const item of items) {
    if (ids.has(item.id)) invalid(`Daftar ${label} punya ID ganda.`)
    ids.add(item.id)
  }
}

// Pemakaian dan struk harus menunjuk obat/orang sakit yang ikut di file, kalau tidak
// riwayat tidak bisa dibatalkan atau menampilkan nama yang benar setelah dipulihkan.
function checkBackup(state: AppState): void {
  checkIds('obat', state.medicines)
  checkIds('orang sakit', state.patients)
  checkIds('pemakaian', state.usages)
  checkIds('struk', state.purchases)

  const medicineIds = new Set(state.medicines.map((medicine) => medicine.id))
  const patientIds = new Set(state.patients.map((patient) => patient.id))

  for (const usage of state.usages) {
    if (!patientIds.has(usage.patientId)) {
      invalid('Ada pemakaian yang merujuk ke orang sakit yang tidak ada di file.')
    }
    if (!medicineIds.has(usage.medicineId)) {
      invalid('Ada pemakaian yang merujuk ke obat yang tidak ada di file.')
    }
  }

  for (const purchase of state.purchases) {
    const missing = purchase.items.some((item) => !medicineIds.has(item.medicineId))
    if (missing) invalid(`Struk ${purchase.code} berisi obat yang tidak ada di daftar obat.`)
  }
}

export function buildBackup(state: AppState): string {
  return JSON.stringify(state, null, 2)
}

export function parseBackup(raw: string): BackupParseResult {
  // Notepad di Windows menambahkan BOM di awal file; itu bukan JSON yang salah.
  const body = raw.replace(/^\uFEFF/, '').trim()
  if (!body) return { ok: false, message: 'File cadangan kosong.' }

  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return {
      ok: false,
      message: 'File tidak berisi JSON yang valid. Pastikan file utuh dan tidak diubah.',
    }
  }

  if (!isRecord(parsed)) {
    return { ok: false, message: 'Isi file tidak dikenali sebagai data cadangan aplikasi ini.' }
  }
  if (parsed.version !== 1) {
    return {
      ok: false,
      message: 'File ini bukan file cadangan aplikasi ini. Pilih file dari halaman Cadangan data.',
    }
  }

  try {
    const state: AppState = {
      version: 1,
      medicines: list(parsed.medicines, 'Daftar obat').map(readMedicine),
      patients: list(parsed.patients, 'Daftar orang sakit').map(readPatient),
      usages: list(parsed.usages, 'Daftar pemakaian').map(readUsage),
      purchases: list(parsed.purchases, 'Daftar struk').map(readPurchase),
    }
    checkBackup(state)
    return { ok: true, state }
  } catch (error) {
    if (error instanceof InvalidBackup) {
      return { ok: false, message: `Data cadangan tidak sesuai: ${error.message}` }
    }
    return { ok: false, message: 'Data cadangan tidak bisa dibaca.' }
  }
}
