'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AppUser } from '@/lib/types/database'
import { format } from 'date-fns'
import { UserPlus, UserX } from 'lucide-react'

export default function BossDrivers() {
  const supabase = createClient()
  const [drivers, setDrivers] = useState<AppUser[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase.from('users').select('*').eq('role', 'driver').order('name')
    setDrivers(data ?? [])
    setLoading(false)
  }, [supabase])

  useEffect(() => { load() }, [load])

  async function addDriver() {
    setError('')
    if (!form.name.trim() || !form.phone.trim()) return setError('Name and phone are required.')
    setAdding(true)

    const normalised = form.phone.startsWith('+') ? form.phone : `+60${form.phone.replace(/^0/, '')}`

    // Check if phone already exists
    const { data: existing } = await supabase.from('users').select('id').eq('phone', normalised).maybeSingle()
    if (existing) {
      setError('A driver with this phone number already exists.')
      setAdding(false)
      return
    }

    const res = await fetch('/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.name.trim(), phone: normalised }),
    })
    const json = await res.json()

    if (!res.ok) {
      setError(json.error ?? 'Failed to add driver.')
    } else {
      setShowAdd(false)
      setForm({ name: '', phone: '' })
      await load()
    }
    setAdding(false)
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
                <th className="px-5 py-2 text-left font-medium">Phone</th>
                <th className="px-5 py-2 text-left font-medium">Joined</th>
                <th className="px-5 py-2 text-left font-medium">Status</th>
                <th className="px-5 py-2 text-left font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-400">Loading…</td></tr>
              ) : drivers.map(d => (
                <tr key={d.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-900">{d.name}</td>
                  <td className="px-5 py-3 text-gray-600 font-mono text-xs">{d.phone}</td>
                  <td className="px-5 py-3 text-gray-500">{format(new Date(d.created_at), 'd MMM yyyy')}</td>
                  <td className="px-5 py-3">
                    <Badge variant={d.is_active ? 'green' : 'gray'}>{d.is_active ? 'Active' : 'Inactive'}</Badge>
                  </td>
                  <td className="px-5 py-3">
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

      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">Add new driver</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full name <span className="text-red-500">*</span></label>
              <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Ahmad bin Razak"
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone number <span className="text-red-500">*</span></label>
              <div className="flex">
                <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">+60</span>
                <input type="tel" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="11-23456789"
                  className="flex-1 block w-full rounded-r-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
            </div>
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <p className="text-xs text-gray-400">The driver will log in using this phone number + OTP on their first visit.</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setShowAdd(false)} className="flex-1">Cancel</Button>
              <Button onClick={addDriver} loading={adding} className="flex-1">Add driver</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
