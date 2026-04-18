'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { User, CreditCard, Phone, Save } from 'lucide-react'

interface ProfileForm {
  name: string
  ic_number: string
  bank_name: string
  bank_account: string
  emergency_contact: string
}

export default function DriverProfilePage() {
  const supabase = createClient()
  const [form, setForm] = useState<ProfileForm>({
    name: '',
    ic_number: '',
    bank_name: '',
    bank_account: '',
    emergency_contact: '',
  })
  const [loginId, setLoginId] = useState('')
  const [salary, setSalary] = useState<number | null>(null)
  const [globalSalary, setGlobalSalary] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single()

      if (profile) {
        setForm({
          name: profile.name ?? '',
          ic_number: profile.ic_number ?? '',
          bank_name: profile.bank_name ?? '',
          bank_account: profile.bank_account ?? '',
          emergency_contact: profile.emergency_contact ?? '',
        })
        setLoginId(profile.phone ?? '')
        setSalary(profile.salary)
      }

      const { data: setting } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'base_salary')
        .single()

      setGlobalSalary(setting?.value ?? '')
      setLoading(false)
    }
    load()
  }, [supabase])

  async function save() {
    setError('')
    setSuccess(false)
    if (!form.name.trim()) return setError('Name is required.')
    setSaving(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error: err } = await supabase
      .from('users')
      .update({
        name: form.name.trim(),
        ic_number: form.ic_number.trim() || null,
        bank_name: form.bank_name.trim() || null,
        bank_account: form.bank_account.trim() || null,
        emergency_contact: form.emergency_contact.trim() || null,
      })
      .eq('id', user.id)

    if (err) setError('Failed to save. Please try again.')
    else setSuccess(true)
    setSaving(false)
  }

  const displaySalary = salary != null
    ? `RM ${salary.toFixed(2)}`
    : globalSalary
      ? `RM ${parseFloat(globalSalary).toFixed(2)} (company default)`
      : '—'

  if (loading) return <div className="p-6 text-gray-400 text-sm">Loading…</div>

  return (
    <div className="p-4 space-y-4 max-w-lg mx-auto">
      <h1 className="text-xl font-bold text-gray-900">My Profile</h1>

      {/* Read-only info */}
      <Card>
        <div className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Account Info</h2>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Login ID</span>
            <span className="font-mono font-medium text-gray-800">{loginId}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Monthly Salary</span>
            <span className="font-medium text-gray-800">{displaySalary}</span>
          </div>
        </div>
      </Card>

      {/* Editable fields */}
      <Card>
        <div className="p-4 space-y-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-2">
            <User className="w-4 h-4" /> Personal Details
          </h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">IC / Passport Number</label>
            <input
              type="text"
              value={form.ic_number}
              onChange={e => setForm(f => ({ ...f, ic_number: e.target.value }))}
              placeholder="e.g. 900101-14-1234"
              className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Contact</label>
            <input
              type="text"
              value={form.emergency_contact}
              onChange={e => setForm(f => ({ ...f, emergency_contact: e.target.value }))}
              placeholder="e.g. Siti – 012-3456789"
              className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </Card>

      <Card>
        <div className="p-4 space-y-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-2">
            <CreditCard className="w-4 h-4" /> Bank Details
          </h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name</label>
            <input
              type="text"
              value={form.bank_name}
              onChange={e => setForm(f => ({ ...f, bank_name: e.target.value }))}
              placeholder="e.g. Maybank"
              className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
            <input
              type="text"
              value={form.bank_account}
              onChange={e => setForm(f => ({ ...f, bank_account: e.target.value }))}
              placeholder="e.g. 1234 5678 9012"
              className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </Card>

      {error && <p className="text-red-600 text-sm">{error}</p>}
      {success && <p className="text-green-600 text-sm">Profile saved successfully.</p>}

      <Button onClick={save} loading={saving} className="w-full">
        <Save className="w-4 h-4" /> Save Profile
      </Button>
    </div>
  )
}
