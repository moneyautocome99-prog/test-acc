'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AppUser } from '@/lib/types/database'
import { format } from 'date-fns'
import { UserPlus, UserX, Pencil, X } from 'lucide-react'

interface EditForm {
  name: string
  salary: string
  ic_number: string
  bank_name: string
  bank_account: string
  emergency_contact: string
}

export default function BossDrivers() {
  const supabase = createClient()
  const [drivers, setDrivers] = useState<AppUser[]>([])
  const [loading, setLoading] = useState(true)

  // Add driver modal
  const [showAdd, setShowAdd] = useState(false)
  const [addForm, setAddForm] = useState({ name: '', loginId: '', password: '' })
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')

  // Edit driver modal
  const [editDriver, setEditDriver] = useState<AppUser | null>(null)
  const [editForm, setEditForm] = useState<EditForm>({ name: '', salary: '', ic_number: '', bank_name: '', bank_account: '', emergency_contact: '' })
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase.from('users').select('*').eq('role', 'driver').order('name')
    setDrivers(data ?? [])
    setLoading(false)
  }, [supabase])

  useEffect(() => { load() }, [load])

  async function addDriver() {
    setAddError('')
    if (!addForm.name.trim()) return setAddError('Name is required.')
    if (!addForm.loginId.trim()) return setAddError('Login ID is required.')
    if (!addForm.password || addForm.password.length < 6) return setAddError('Password must be at least 6 characters.')

    setAdding(true)
    const res = await fetch('/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: addForm.name.trim(), loginId: addForm.loginId.trim().toLowerCase(), password: addForm.password }),
    })
    const json = await res.json()
    if (!res.ok) {
      setAddError(json.error ?? 'Failed to add driver.')
    } else {
      setShowAdd(false)
      setAddForm({ name: '', loginId: '', password: '' })
      await load()
    }
    setAdding(false)
  }

  function openEdit(driver: AppUser) {
    setEditDriver(driver)
    setEditForm({
      name: driver.name ?? '',
      salary: driver.salary != null ? String(driver.salary) : '',
      ic_number: driver.ic_number ?? '',
      bank_name: driver.bank_name ?? '',
      bank_account: driver.bank_account ?? '',
      emergency_contact: driver.emergency_contact ?? '',
    })
    setEditError('')
  }

  async function saveEdit() {
    if (!editDriver) return
    setEditError('')
    if (!editForm.name.trim()) return setEditError('Name is required.')
    if (editForm.salary && isNaN(parseFloat(editForm.salary))) return setEditError('Salary must be a number.')

    setSaving(true)
    const { error } = await supabase.from('users').update({
      name: editForm.name.trim(),
      salary: editForm.salary.trim() ? parseFloat(editForm.salary) : null,
      ic_number: editForm.ic_number.trim() || null,
      bank_name: editForm.bank_name.trim() || null,
      bank_account: editForm.bank_account.trim() || null,
      emergency_contact: editForm.emergency_contact.trim() || null,
    }).eq('id', editDriver.id)

    if (error) setEditError('Failed to save.')
    else {
      setEditDriver(null)
      await load()
    }
    setSaving(false)
  }

  async function toggleActive(driver: AppUser) {
    await supabase.from('users').update({ is_active: !driver.is_active }).eq('id', driver.id)
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Drivers</h1>
          <p className="text-sm text-gray-500">{drivers.filter(d => d.is_active).length} active drivers</p>
        </div>
        <Button size="sm" onClick={() => setShowAdd(true)}>
          <UserPlus className="w-4 h-4" /> Add driver
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-5 py-2 text-left font-medium">Name</th>
                <th className="px-5 py-2 text-left font-medium">Login ID</th>
                <th className="px-5 py-2 text-left font-medium">Salary</th>
                <th className="px-5 py-2 text-left font-medium">Joined</th>
                <th className="px-5 py-2 text-left font-medium">Status</th>
                <th className="px-5 py-2 text-left font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">Loading…</td></tr>
              ) : drivers.map(d => (
                <tr key={d.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-900">{d.name}</td>
                  <td className="px-5 py-3 text-gray-600 font-mono text-xs">{d.phone}</td>
                  <td className="px-5 py-3 text-gray-600">
                    {d.salary != null ? `RM ${d.salary.toFixed(2)}` : <span className="text-gray-400 text-xs">Default</span>}
                  </td>
                  <td className="px-5 py-3 text-gray-500">{format(new Date(d.created_at), 'd MMM yyyy')}</td>
                  <td className="px-5 py-3">
                    <Badge variant={d.is_active ? 'green' : 'gray'}>{d.is_active ? 'Active' : 'Inactive'}</Badge>
                  </td>
                  <td className="px-5 py-3 flex items-center gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(d)}>
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleActive(d)}>
                      <UserX className="w-3.5 h-3.5" />
                      {d.is_active ? 'Deactivate' : 'Reactivate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Driver Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Add new driver</h2>
              <button onClick={() => setShowAdd(false)}><X className="w-4 h-4 text-gray-400" /></button>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full name <span className="text-red-500">*</span></label>
              <input type="text" value={addForm.name} onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Ahmad bin Razak"
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Login ID <span className="text-red-500">*</span></label>
              <input type="text" value={addForm.loginId} onChange={e => setAddForm(f => ({ ...f, loginId: e.target.value }))}
                placeholder="e.g. D001 or AHMAD" autoCapitalize="none"
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              <p className="text-xs text-gray-400 mt-1">Driver uses this ID to log in.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password <span className="text-red-500">*</span></label>
              <input type="password" value={addForm.password} onChange={e => setAddForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Min. 6 characters"
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            {addError && <p className="text-red-600 text-sm">{addError}</p>}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setShowAdd(false)} className="flex-1">Cancel</Button>
              <Button onClick={addDriver} loading={adding} className="flex-1">Add driver</Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Driver Modal */}
      {editDriver && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4 overflow-y-auto py-8">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Edit — {editDriver.name}</h2>
              <button onClick={() => setEditDriver(null)}><X className="w-4 h-4 text-gray-400" /></button>
            </div>

            <p className="text-xs text-gray-400">Login ID: <span className="font-mono">{editDriver.phone}</span></p>

            <div className="border-t pt-3 space-y-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Personal</p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name <span className="text-red-500">*</span></label>
                <input type="text" value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                  className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">IC / Passport Number</label>
                <input type="text" value={editForm.ic_number} onChange={e => setEditForm(f => ({ ...f, ic_number: e.target.value }))}
                  placeholder="e.g. 900101-14-1234"
                  className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Contact</label>
                <input type="text" value={editForm.emergency_contact} onChange={e => setEditForm(f => ({ ...f, emergency_contact: e.target.value }))}
                  placeholder="e.g. Siti – 012-3456789"
                  className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
            </div>

            <div className="border-t pt-3 space-y-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Payroll</p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Monthly Salary (RM)</label>
                <input type="number" min="0" step="0.01" value={editForm.salary} onChange={e => setEditForm(f => ({ ...f, salary: e.target.value }))}
                  placeholder="Leave blank to use company default"
                  className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                <p className="text-xs text-gray-400 mt-1">Leave blank to use the default salary in Settings.</p>
              </div>
            </div>

            <div className="border-t pt-3 space-y-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Bank</p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name</label>
                <input type="text" value={editForm.bank_name} onChange={e => setEditForm(f => ({ ...f, bank_name: e.target.value }))}
                  placeholder="e.g. Maybank"
                  className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
                <input type="text" value={editForm.bank_account} onChange={e => setEditForm(f => ({ ...f, bank_account: e.target.value }))}
                  placeholder="e.g. 1234 5678 9012"
                  className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
            </div>

            {editError && <p className="text-red-600 text-sm">{editError}</p>}
            <div className="flex gap-2 pt-1">
              <Button variant="secondary" onClick={() => setEditDriver(null)} className="flex-1">Cancel</Button>
              <Button onClick={saveEdit} loading={saving} className="flex-1">Save</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
