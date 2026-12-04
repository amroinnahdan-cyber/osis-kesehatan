import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import type {
  AppState,
  Medicine,
  Patient,
  Purchase,
  PurchaseItem,
  Result,
  Usage,
} from '../types'
import { monthOf, todayISO } from './format'
import { buildBackup, parseBackup } from './backup'
import { supabase, supabaseConfigured } from './supabase'
import {
  fetchState,
  removeReceiptFile,
  signedReceiptUrl,
  uploadReceiptFile,
  removeMedicineRow,
  removePatientRow,
  removePurchaseRow,
  removeUsageRow,
  replaceAll,
  saveMedicine,
  savePatient,
  savePurchase,
  saveUsage,
  setStock,
} from './remote'

export interface MedicineInput {
  name: string
  unit: string
  stock: number
  minStock: number
  price: number | null
}

export interface PatientInput {
  name: string
  className: string
  complaint: string
  startedAt: string
  note: string
}

export interface VisitInput {
  name: string
  className: string
  complaint: string
  startedAt: string
  medicineId?: string
  qty?: number
  date?: string
  note?: string
}

export interface GiveInput {
  patientId: string
  medicineId: string
  qty: number
  date: string
  note: string
}

export interface PurchaseInput {
  date: string
  supplier: string
  note: string
  items: PurchaseItem[]
  receiptPath?: string | null
}

interface StoreValue {
  state: AppState
  configured: boolean
  loading: boolean
  session: Session | null
  syncError: string | null
  signIn: (email: string, password: string) => Promise<Result>
  signOut: () => Promise<void>
  reload: () => Promise<void>
  exportData: () => string
  importData: (raw: string) => Result
  addMedicine: (input: MedicineInput) => Result
  updateMedicine: (id: string, input: MedicineInput) => Result
  deleteMedicine: (id: string) => Result
  addPatient: (input: PatientInput) => Result
  addVisit: (input: VisitInput) => Result
  updatePatient: (id: string, input: PatientInput) => Result
  deletePatient: (id: string) => Result
  recoverPatient: (id: string) => Result
  giveMedicine: (input: GiveInput) => Result
  cancelUsage: (id: string) => Result
  addPurchase: (input: PurchaseInput) => Result
  deletePurchase: (id: string) => Result
  uploadReceipt: (file: File) => Promise<Result & { path?: string }>
  discardReceipt: (path: string) => void
  receiptUrl: (path: string) => Promise<string | null>
}

const StoreContext = createContext<StoreValue | null>(null)

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore harus dipakai di dalam StoreProvider')
  return value
}

function emptyState(): AppState {
  return { version: 1, medicines: [], patients: [], usages: [], purchases: [] }
}

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function ok(message: string): Result {
  return { ok: true, message }
}

function fail(message: string): Result {
  return { ok: false, message }
}

function toInt(value: number): number | null {
  if (!Number.isFinite(value)) return null
  return Math.floor(value)
}

function cleanPrice(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null
  return Math.max(0, Math.round(value))
}

function nextCode(purchases: Purchase[], date: string): string {
  const stamp = monthOf(date).replace('-', '')
  const used = new Set(
    purchases
      .filter((purchase) => monthOf(purchase.date).replace('-', '') === stamp)
      .map((purchase) => purchase.code),
  )
  let number = 1
  while (used.has(`STR-${stamp}-${String(number).padStart(3, '0')}`)) {
    number += 1
  }
  return `STR-${stamp}-${String(number).padStart(3, '0')}`
}

function loginMessage(message: string): string {
  const text = message.toLowerCase()
  if (text.includes('invalid login credentials')) return 'Email atau kata sandi salah.'
  if (text.includes('email not confirmed')) return 'Email belum dikonfirmasi. Hubungi admin data.'
  if (text.includes('too many requests') || text.includes('rate limit')) {
    return 'Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi.'
  }
  if (text.includes('failed to fetch') || text.includes('network')) {
    return 'Tidak bisa menghubungi server. Periksa koneksi internet.'
  }
  return message
}

function saveErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'tidak diketahui'
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(supabaseConfigured)
  const [syncError, setSyncError] = useState<string | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  // Satu penulisan yang gagal tidak boleh diam: pesannya muncul di banner aplikasi.
  const run = useCallback((work: () => Promise<unknown>, action: string) => {
    work()
      .then(() => setSyncError(null))
      .catch((error: unknown) => {
        setSyncError(`${action} gagal disimpan ke server: ${saveErrorMessage(error)}`)
      })
  }, [])

  const loadFromServer = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    try {
      const next = await fetchState()
      setState(next)
      setSyncError(null)
    } catch (error) {
      setSyncError(`Data gagal dimuat dari server: ${saveErrorMessage(error)}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session) {
      setState(emptyState())
      setLoading(false)
      return
    }
    void loadFromServer()
  }, [session, loadFromServer])

  const signIn = useCallback(async (email: string, password: string): Promise<Result> => {
    if (!supabase) return fail('Supabase belum dikonfigurasi.')
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) return fail(loginMessage(error.message))
    return ok('Berhasil masuk.')
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setState(emptyState())
    setSyncError(null)
  }, [])

  const reload = useCallback(async () => {
    await loadFromServer()
  }, [loadFromServer])

  const addMedicine = useCallback(
    (input: MedicineInput): Result => {
      const name = input.name.trim()
      if (!name) return fail('Nama obat wajib diisi.')
      const stock = toInt(input.stock)
      const minStock = toInt(input.minStock)
      if (stock === null || minStock === null || stock < 0 || minStock < 0) {
        return fail('Stok dan stok minimum harus angka 0 atau lebih.')
      }
      const medicine: Medicine = {
        id: uid(),
        name,
        unit: input.unit.trim() || 'Tablet',
        stock,
        minStock,
        price: cleanPrice(input.price),
        createdAt: todayISO(),
      }
      setState((prev) => ({ ...prev, medicines: [...prev.medicines, medicine] }))
      run(() => saveMedicine(medicine), `Obat "${name}"`)
      return ok(`Obat "${name}" ditambahkan.`)
    },
    [run],
  )

  const updateMedicine = useCallback(
    (id: string, input: MedicineInput): Result => {
      const current = stateRef.current.medicines.find((medicine) => medicine.id === id)
      if (!current) return fail('Obat tidak ditemukan.')
      const name = input.name.trim()
      if (!name) return fail('Nama obat wajib diisi.')
      const stock = toInt(input.stock)
      const minStock = toInt(input.minStock)
      if (stock === null || minStock === null || stock < 0 || minStock < 0) {
        return fail('Stok dan stok minimum harus angka 0 atau lebih.')
      }
      const unit = input.unit.trim() || current.unit
      const next: Medicine = {
        ...current,
        name,
        unit,
        stock,
        minStock,
        price: cleanPrice(input.price),
      }
      setState((prev) => ({
        ...prev,
        medicines: prev.medicines.map((medicine) => (medicine.id === id ? next : medicine)),
      }))
      run(() => saveMedicine(next), `Perubahan obat "${name}"`)
      return ok(`Obat "${name}" diperbarui.`)
    },
    [run],
  )

  const deleteMedicine = useCallback(
    (id: string): Result => {
      const medicine = stateRef.current.medicines.find((item) => item.id === id)
      if (!medicine) return fail('Obat tidak ditemukan.')
      const hasHistory =
        stateRef.current.usages.some((usage) => usage.medicineId === id) ||
        stateRef.current.purchases.some((purchase) =>
          purchase.items.some((item) => item.medicineId === id),
        )
      if (hasHistory) {
        return fail('Obat ini sudah punya riwayat. Kosongkan stoknya saja, jangan dihapus.')
      }
      setState((prev) => ({
        ...prev,
        medicines: prev.medicines.filter((item) => item.id !== id),
      }))
      run(() => removeMedicineRow(id), `Penghapusan obat "${medicine.name}"`)
      return ok(`Obat "${medicine.name}" dihapus.`)
    },
    [run],
  )

  const addPatient = useCallback(
    (input: PatientInput): Result => {
      const name = input.name.trim()
      if (!name) return fail('Nama orang sakit wajib diisi.')
      const patient: Patient = {
        id: uid(),
        name,
        className: input.className.trim() || '—',
        complaint: input.complaint.trim() || '—',
        startedAt: input.startedAt || todayISO(),
        status: 'aktif',
        recoveredAt: null,
        note: input.note.trim(),
      }
      setState((prev) => ({ ...prev, patients: [patient, ...prev.patients] }))
      run(() => savePatient(patient), `Pencatatan ${name}`)
      return ok(`${name} dicatat sebagai orang sakit.`)
    },
    [run],
  )

  // Kunjungan baru: satu pasien dan satu pemakaian obat disimpan sekaligus supaya
  // stok dan riwayat tidak pernah terpisah.
  const addVisit = useCallback(
    (input: VisitInput): Result => {
      const name = input.name.trim()
      if (!name) return fail('Nama orang sakit wajib diisi.')
      const patient: Patient = {
        id: uid(),
        name,
        className: input.className.trim() || '—',
        complaint: input.complaint.trim() || '—',
        startedAt: input.startedAt || todayISO(),
        status: 'aktif',
        recoveredAt: null,
        note: '',
      }
      const medicine = input.medicineId
        ? (stateRef.current.medicines.find((item) => item.id === input.medicineId) ?? null)
        : null
      if (input.medicineId && !medicine) return fail('Obat tidak ditemukan.')

      let usage: Usage | null = null
      let nextStock = 0
      if (medicine) {
        const qty = toInt(input.qty ?? 0)
        if (qty === null || qty <= 0) return fail('Jumlah obat harus lebih dari 0.')
        if (qty > medicine.stock) {
          return fail(`Stok ${medicine.name} tinggal ${medicine.stock} ${medicine.unit}. Tidak cukup.`)
        }
        usage = {
          id: uid(),
          patientId: patient.id,
          medicineId: medicine.id,
          qty,
          date: input.date || todayISO(),
          note: (input.note ?? '').trim(),
        }
        nextStock = medicine.stock - qty
      }

      setState((prev) => ({
        ...prev,
        patients: [patient, ...prev.patients],
        usages: usage ? [usage, ...prev.usages] : prev.usages,
        medicines: medicine
          ? prev.medicines.map((item) =>
              item.id === medicine.id ? { ...item, stock: nextStock } : item,
            )
          : prev.medicines,
      }))

      const givenUsage = usage
      run(async () => {
        await savePatient(patient)
        if (givenUsage && medicine) {
          await saveUsage(givenUsage)
          await setStock(medicine.id, nextStock)
        }
      }, givenUsage ? `Kunjungan ${patient.name}` : `Pencatatan ${patient.name}`)

      return givenUsage && medicine
        ? ok(
            `${patient.name} dicatat, ${givenUsage.qty} ${medicine.unit} ${medicine.name} diberikan.`,
          )
        : ok(`${patient.name} dicatat.`)
    },
    [run],
  )

  const updatePatient = useCallback(
    (id: string, input: PatientInput): Result => {
      const current = stateRef.current.patients.find((patient) => patient.id === id)
      if (!current) return fail('Data orang sakit tidak ditemukan.')
      const name = input.name.trim()
      if (!name) return fail('Nama orang sakit wajib diisi.')
      const next: Patient = {
        ...current,
        name,
        className: input.className.trim() || '—',
        complaint: input.complaint.trim() || '—',
        startedAt: input.startedAt || current.startedAt,
        note: input.note.trim(),
      }
      setState((prev) => ({
        ...prev,
        patients: prev.patients.map((patient) => (patient.id === id ? next : patient)),
      }))
      run(() => savePatient(next), `Perubahan data ${name}`)
      return ok(`Data ${name} diperbarui.`)
    },
    [run],
  )

  const deletePatient = useCallback(
    (id: string): Result => {
      const patient = stateRef.current.patients.find((item) => item.id === id)
      if (!patient) return fail('Data orang sakit tidak ditemukan.')
      if (stateRef.current.usages.some((usage) => usage.patientId === id)) {
        return fail('Orang ini sudah punya riwayat obat. Tandai sembuh saja, jangan dihapus.')
      }
      setState((prev) => ({
        ...prev,
        patients: prev.patients.filter((item) => item.id !== id),
      }))
      run(() => removePatientRow(id), `Penghapusan data ${patient.name}`)
      return ok(`${patient.name} dihapus dari daftar.`)
    },
    [run],
  )

  const recoverPatient = useCallback(
    (id: string): Result => {
      const patient = stateRef.current.patients.find((item) => item.id === id)
      if (!patient) return fail('Data orang sakit tidak ditemukan.')
      if (patient.status === 'sembuh') return fail(`${patient.name} sudah ditandai sembuh.`)
      const next: Patient = { ...patient, status: 'sembuh', recoveredAt: todayISO() }
      setState((prev) => ({
        ...prev,
        patients: prev.patients.map((item) => (item.id === id ? next : item)),
      }))
      run(() => savePatient(next), `Status sembuh ${patient.name}`)
      return ok(`${patient.name} ditandai sembuh.`)
    },
    [run],
  )

  const giveMedicine = useCallback(
    (input: GiveInput): Result => {
      const patient = stateRef.current.patients.find((item) => item.id === input.patientId)
      const medicine = stateRef.current.medicines.find((item) => item.id === input.medicineId)
      if (!patient) return fail('Data orang sakit tidak ditemukan.')
      if (!medicine) return fail('Obat tidak ditemukan.')
      if (patient.status !== 'aktif') {
        return fail(
          `${patient.name} sudah sembuh. Tandai aktif kembali dulu bila masih perlu obat.`,
        )
      }
      const qty = toInt(input.qty)
      if (qty === null || qty <= 0) return fail('Jumlah obat harus lebih dari 0.')
      if (qty > medicine.stock) {
        return fail(`Stok ${medicine.name} tinggal ${medicine.stock} ${medicine.unit}. Tidak cukup.`)
      }
      const usage: Usage = {
        id: uid(),
        patientId: patient.id,
        medicineId: medicine.id,
        qty,
        date: input.date || todayISO(),
        note: input.note.trim(),
      }
      const nextStock = medicine.stock - qty
      setState((prev) => ({
        ...prev,
        usages: [usage, ...prev.usages],
        medicines: prev.medicines.map((item) =>
          item.id === medicine.id ? { ...item, stock: nextStock } : item,
        ),
      }))
      run(async () => {
        await saveUsage(usage)
        await setStock(medicine.id, nextStock)
      }, `Pemberian ${medicine.name} ke ${patient.name}`)
      return ok(`${qty} ${medicine.unit} ${medicine.name} diberikan ke ${patient.name}.`)
    },
    [run],
  )

  const cancelUsage = useCallback(
    (id: string): Result => {
      const usage = stateRef.current.usages.find((item) => item.id === id)
      if (!usage) return fail('Catatan pemakaian tidak ditemukan.')
      const medicine = stateRef.current.medicines.find((item) => item.id === usage.medicineId)
      if (!medicine) return fail('Obat untuk catatan ini sudah tidak ada.')
      const nextStock = medicine.stock + usage.qty
      setState((prev) => ({
        ...prev,
        usages: prev.usages.filter((item) => item.id !== id),
        medicines: prev.medicines.map((item) =>
          item.id === medicine.id ? { ...item, stock: nextStock } : item,
        ),
      }))
      run(async () => {
        await removeUsageRow(id)
        await setStock(medicine.id, nextStock)
      }, 'Pembatalan pemakaian')
      return ok('Pemakaian dibatalkan, stok dikembalikan.')
    },
    [run],
  )

  const addPurchase = useCallback(
    (input: PurchaseInput): Result => {
      const date = input.date || todayISO()
      const items = input.items
        .filter((item) => Boolean(item.medicineId))
        .map((item) => ({
          medicineId: item.medicineId,
          qty: toInt(item.qty) ?? 0,
          unitPrice: Math.max(0, Math.round(Number(item.unitPrice) || 0)),
        }))
        .filter((item) => item.qty > 0)
      if (items.length === 0) {
        return fail('Tambahkan minimal satu obat dengan jumlah lebih dari 0.')
      }
      for (const item of items) {
        if (!stateRef.current.medicines.some((medicine) => medicine.id === item.medicineId)) {
          return fail('Ada obat yang tidak ditemukan di daftar obat.')
        }
      }
      const purchase: Purchase = {
        id: uid(),
        code: nextCode(stateRef.current.purchases, date),
        date,
        supplier: input.supplier.trim() || '—',
        items,
        note: input.note.trim(),
        receiptPath: input.receiptPath ?? null,
      }
      const additions = new Map<string, number>()
      for (const item of items) {
        additions.set(item.medicineId, (additions.get(item.medicineId) ?? 0) + item.qty)
      }
      const nextStock = new Map<string, number>()
      setState((prev) => ({
        ...prev,
        purchases: [purchase, ...prev.purchases],
        medicines: prev.medicines.map((medicine) => {
          const addition = additions.get(medicine.id)
          if (!addition) return medicine
          const stock = medicine.stock + addition
          nextStock.set(medicine.id, stock)
          return { ...medicine, stock }
        }),
      }))
      run(async () => {
        await savePurchase(purchase)
        for (const [medicineId, stock] of nextStock) {
          await setStock(medicineId, stock)
        }
      }, `Struk ${purchase.code}`)
      return ok(`Struk ${purchase.code} tersimpan, stok obat bertambah.`)
    },
    [run],
  )

  const deletePurchase = useCallback(
    (id: string): Result => {
      const purchase = stateRef.current.purchases.find((item) => item.id === id)
      if (!purchase) return fail('Struk tidak ditemukan.')
      const totals = new Map<string, number>()
      for (const item of purchase.items) {
        totals.set(item.medicineId, (totals.get(item.medicineId) ?? 0) + item.qty)
      }
      for (const [medicineId, qty] of totals) {
        const medicine = stateRef.current.medicines.find((item) => item.id === medicineId)
        if (!medicine) return fail('Ada obat di struk ini yang sudah tidak ada di daftar obat.')
        if (medicine.stock < qty) {
          return fail(
            `Stok ${medicine.name} tinggal ${medicine.stock}, tidak cukup untuk membatalkan struk. Kurangi pemakaian obat itu dulu.`,
          )
        }
      }
      const nextStock = new Map<string, number>()
      setState((prev) => ({
        ...prev,
        purchases: prev.purchases.filter((item) => item.id !== id),
        medicines: prev.medicines.map((medicine) => {
          const qty = totals.get(medicine.id)
          if (!qty) return medicine
          const stock = medicine.stock - qty
          nextStock.set(medicine.id, stock)
          return { ...medicine, stock }
        }),
      }))
      run(async () => {
        await removePurchaseRow(id)
        if (purchase.receiptPath) {
          try {
            await removeReceiptFile(purchase.receiptPath)
          } catch {
            // Foto yang gagal dihapus tidak boleh membatalkan penghapusan struknya.
          }
        }
        for (const [medicineId, stock] of nextStock) {
          await setStock(medicineId, stock)
        }
      }, `Penghapusan struk ${purchase.code}`)
      return ok(`Struk ${purchase.code} dihapus, stok obat dikembalikan.`)
    },
    [run],
  )

  const uploadReceipt = useCallback(
    async (file: File): Promise<Result & { path?: string }> => {
      try {
        const path = await uploadReceiptFile(file)
        return { ...ok('Foto struk terunggah.'), path }
      } catch (error) {
        return fail(error instanceof Error ? error.message : 'Foto struk gagal diunggah.')
      }
    },
    [],
  )

  const discardReceipt = useCallback((path: string) => {
    void removeReceiptFile(path).catch(() => undefined)
  }, [])

  const receiptUrl = useCallback(async (path: string): Promise<string | null> => {
    try {
      return await signedReceiptUrl(path)
    } catch {
      return null
    }
  }, [])

  const exportData = useCallback((): string => buildBackup(stateRef.current), [])

  const importData = useCallback(
    (raw: string): Result => {
      const parsed = parseBackup(raw)
      if (!parsed.ok) return fail(parsed.message)
      setState(parsed.state)
      const { medicines, patients, usages, purchases } = parsed.state
      run(() => replaceAll(parsed.state), 'Pemulihan data cadangan')
      return ok(
        `Data dipulihkan: ${medicines.length} obat, ${patients.length} orang sakit, ${usages.length} pemakaian, dan ${purchases.length} struk.`,
      )
    },
    [run],
  )

  const value: StoreValue = {
    state,
    configured: supabaseConfigured,
    loading,
    session,
    syncError,
    signIn,
    signOut,
    reload,
    exportData,
    importData,
    addMedicine,
    updateMedicine,
    deleteMedicine,
    addPatient,
    addVisit,
    updatePatient,
    deletePatient,
    recoverPatient,
    giveMedicine,
    cancelUsage,
    addPurchase,
    deletePurchase,
    uploadReceipt,
    discardReceipt,
    receiptUrl,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
