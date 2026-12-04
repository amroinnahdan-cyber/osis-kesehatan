export const UNIT_SUGGESTIONS = ['Tablet', 'Kapsul', 'Botol', 'Sachet', 'Tube']

export interface Medicine {
  id: string
  name: string
  unit: string
  stock: number
  minStock: number
  price: number | null
  createdAt: string
}

export type PatientStatus = 'aktif' | 'sembuh'

export interface Patient {
  id: string
  name: string
  className: string
  complaint: string
  startedAt: string
  status: PatientStatus
  recoveredAt: string | null
  note: string
}

export interface Usage {
  id: string
  patientId: string
  medicineId: string
  qty: number
  date: string
  note: string
}

export interface PurchaseItem {
  medicineId: string
  qty: number
  unitPrice: number
}

export interface Purchase {
  id: string
  code: string
  date: string
  supplier: string
  items: PurchaseItem[]
  note: string
}

export interface AppState {
  version: 1
  medicines: Medicine[]
  patients: Patient[]
  usages: Usage[]
  purchases: Purchase[]
}

export type PageKey = 'ringkasan' | 'obat' | 'pasien' | 'pemakaian' | 'struk' | 'cadangan'

export type Intent =
  | { kind: 'new-medicine' }
  | { kind: 'new-patient' }
  | { kind: 'new-purchase'; medicineId?: string }
  | { kind: 'give'; patientId: string }

export interface Result {
  ok: boolean
  message: string
}
