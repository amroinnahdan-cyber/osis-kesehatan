import type { PatientStatus, AppState, Medicine, Patient, Purchase, Usage } from '../types'
import { supabase } from './supabase'

function client() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase
}

interface MedicineRow {
  id: string
  name: string
  unit: string
  stock: number
  min_stock: number
  price: number | null
  created_at: string | null
}

interface PatientRow {
  id: string
  name: string
  class_name: string | null
  complaint: string | null
  started_at: string | null
  status: PatientStatus
  recovered_at: string | null
  note: string | null
}

interface UsageRow {
  id: string
  patient_id: string
  medicine_id: string
  qty: number
  date: string | null
  note: string | null
}

interface PurchaseRow {
  id: string
  code: string
  date: string | null
  supplier: string | null
  items: Purchase['items']
  note: string | null
  receipt_path?: string | null
}

async function selectAll<T>(table: string): Promise<T[]> {
  const { data, error } = await client().from(table).select('*')
  if (error) throw new Error(error.message)
  return (data ?? []) as T[]
}

function toMedicine(row: MedicineRow): Medicine {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    stock: row.stock,
    minStock: row.min_stock,
    price: row.price,
    createdAt: row.created_at ?? '',
  }
}

function toPatient(row: PatientRow): Patient {
  return {
    id: row.id,
    name: row.name,
    className: row.class_name ?? '—',
    complaint: row.complaint ?? '—',
    startedAt: row.started_at ?? '',
    status: row.status,
    recoveredAt: row.recovered_at,
    note: row.note ?? '',
  }
}

function toUsage(row: UsageRow): Usage {
  return {
    id: row.id,
    patientId: row.patient_id,
    medicineId: row.medicine_id,
    qty: row.qty,
    date: row.date ?? '',
    note: row.note ?? '',
  }
}

function toPurchase(row: PurchaseRow): Purchase {
  return {
    id: row.id,
    code: row.code,
    date: row.date ?? '',
    supplier: row.supplier ?? '—',
    items: Array.isArray(row.items) ? row.items : [],
    note: row.note ?? '',
    receiptPath: row.receipt_path ?? null,
  }
}

export async function fetchState(): Promise<AppState> {
  const [medicines, patients, usages, purchases] = await Promise.all([
    selectAll<MedicineRow>('medicines'),
    selectAll<PatientRow>('patients'),
    selectAll<UsageRow>('usages'),
    selectAll<PurchaseRow>('purchases'),
  ])
  return {
    version: 1,
    medicines: medicines.map(toMedicine),
    patients: patients.map(toPatient),
    usages: usages.map(toUsage),
    purchases: purchases.map(toPurchase),
  }
}

function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

export async function saveMedicine(medicine: Medicine): Promise<void> {
  const { error } = await client()
    .from('medicines')
    .upsert({
      id: medicine.id,
      name: medicine.name,
      unit: medicine.unit,
      stock: medicine.stock,
      min_stock: medicine.minStock,
      price: medicine.price,
      created_at: medicine.createdAt || null,
    })
  check(error)
}

export async function removeMedicineRow(id: string): Promise<void> {
  const { error } = await client().from('medicines').delete().eq('id', id)
  check(error)
}

export async function setStock(id: string, stock: number): Promise<void> {
  const { error } = await client().from('medicines').update({ stock }).eq('id', id)
  check(error)
}

export async function savePatient(patient: Patient): Promise<void> {
  const { error } = await client()
    .from('patients')
    .upsert({
      id: patient.id,
      name: patient.name,
      class_name: patient.className,
      complaint: patient.complaint,
      started_at: patient.startedAt || null,
      status: patient.status,
      recovered_at: patient.recoveredAt,
      note: patient.note,
    })
  check(error)
}

export async function removePatientRow(id: string): Promise<void> {
  const { error } = await client().from('patients').delete().eq('id', id)
  check(error)
}

export async function saveUsage(usage: Usage): Promise<void> {
  const { error } = await client()
    .from('usages')
    .insert({
      id: usage.id,
      patient_id: usage.patientId,
      medicine_id: usage.medicineId,
      qty: usage.qty,
      date: usage.date || null,
      note: usage.note,
    })
  check(error)
}

export async function removeUsageRow(id: string): Promise<void> {
  const { error } = await client().from('usages').delete().eq('id', id)
  check(error)
}

export async function savePurchase(purchase: Purchase): Promise<void> {
  const payload: Record<string, unknown> = {
    id: purchase.id,
    code: purchase.code,
    date: purchase.date || null,
    supplier: purchase.supplier,
    items: purchase.items,
    note: purchase.note,
  }
  // Kolom receipt_path hanya dikirim bila ada isinya, supaya struk tanpa foto tetap
  // bisa disimpan walaupun migrasi foto belum dijalankan di database.
  if (purchase.receiptPath) payload.receipt_path = purchase.receiptPath
  const { error } = await client().from('purchases').upsert(payload)
  check(error)
}

export const RECEIPT_BUCKET = 'struk'

function receiptError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('bucket not found')) {
    return 'Penyimpanan foto struk belum disiapkan. Jalankan supabase/foto-struk.sql di SQL Editor Supabase.'
  }
  if (lower.includes('maximum allowed size')) return 'Ukuran gambar melebihi batas penyimpanan Supabase.'
  return message
}

export async function uploadReceiptFile(file: File): Promise<string> {
  const extension =
    (file.name.split('.').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const folder = new Date().toISOString().slice(0, 7)
  const path = `${folder}/${crypto.randomUUID()}.${extension}`
  const { error } = await client()
    .storage.from(RECEIPT_BUCKET)
    .upload(path, file, { contentType: file.type || 'image/jpeg', upsert: false })
  if (error) throw new Error(receiptError(error.message))
  return path
}

export async function removeReceiptFile(path: string): Promise<void> {
  const { error } = await client().storage.from(RECEIPT_BUCKET).remove([path])
  if (error) throw new Error(error.message)
}

export async function signedReceiptUrl(path: string): Promise<string> {
  const { data, error } = await client().storage.from(RECEIPT_BUCKET).createSignedUrl(path, 600)
  if (error) throw new Error(error.message)
  if (!data?.signedUrl) throw new Error('Tautan foto struk tidak tersedia.')
  return data.signedUrl
}

export async function removePurchaseRow(id: string): Promise<void> {
  const { error } = await client().from('purchases').delete().eq('id', id)
  check(error)
}

// Pemulihan cadangan mengganti seluruh isi tabel, jadi urutannya mengikuti relasi.
export async function replaceAll(state: AppState): Promise<void> {
  const db = client()
  for (const table of ['usages', 'purchases', 'patients', 'medicines']) {
    const { error } = await db.from(table).delete().not('id', 'is', null)
    check(error)
  }
  for (const medicine of state.medicines) await saveMedicine(medicine)
  for (const patient of state.patients) await savePatient(patient)
  for (const usage of state.usages) await saveUsage(usage)
  for (const purchase of state.purchases) await savePurchase(purchase)
}
