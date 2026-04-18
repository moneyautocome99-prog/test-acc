'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AllowanceClaim, AllowanceType } from '@/lib/types/database'
import { formatRM } from '@/lib/payroll'
import { format, startOfMonth } from 'date-fns'
import { Plus } from 'lucide-react'

const ALLOWANCE_LABELS: Record<AllowanceType, string> = {
  meal: 'Meal',
  transport: 'Transport / Petrol',
  overnight: 'Overnight / Outstation',
  adhoc: 'Ad-hoc',
}

export default function DriverAllowances() {
  const supabase = createClient()
  const [claims, setClaims] = useState<AllowanceClaim[]>([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ type: 'meal' as AllowanceType, date: format(new Date(), 'yyyy-MM-dd'), amount: '', description: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
    const { data } = await supabase
      .from('allowance_claims')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', monthStart)
      .order('created_at', { ascending: false })
    setClaims(data ?? [])
  }, [supabase])

  useEffect(() => { load() }, [load])

  async function submit() {
    setError('')
    const amt = parseFloat(form.amount)
    if (isNaN(amt) || amt <= 0) return setError('Enter a valid amount.')
    setSubmitting(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSubmitting(false); return }

    const { error: err } = await supabase.from('allowance_claims').insert({
      user_id: user.id,
      date: form.date,
      type: form.type,
      amount: amt,
      description: form.description || null,
    })
    setSubmitting(false)
    if (err) return setError(err.message)
    setShowForm(false)
    setForm({ type: 'meal', date: format(new Date(), 'yyyy-MM-dd'), amount: '', description: '' })
    await load()
  }

  const total = claims.filter(c => c.status === 'approved').reduce((s, c) => s + c.amount, 0)
  const pending = claims.filter(c => c.status === 'pending').reduce((s, c) => s + c.amount, 0)

  return (
    <div className="px-4 py-5 space-y-4 max-w-md mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Allowances</h1>
          <p className="text-sm text-gray-500">{format(new Date(), 'MMMM yyyy')}</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4" /> New claim
        </Button>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-3">
        <Card><CardContent className="py-3 px-4">
          <p className="text-xs text-gray-500 mb-1">Approved</p>
          <p className="text-lg font-bold text-green-700">{formatRM(total)}</p>
        </CardContent></Card>
        <Card><CardContent className="py-3 px-4">
          <p className="text-xs text-gray-500 mb-1">Pending</p>
          <p className="text-lg font-bold text-yellow-700">{formatRM(pending)}</p>
        </CardContent></Card>
      </div>

      {claims.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No claims this month. Tap &quot;New claim&quot; to add one.</p>}

      <div className="space-y-2">
        {claims.map(c => (
          <Card key={c.id}>
            <CardContent className="py-3 px-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-gray-800 text-sm">{ALLOWANCE_LABELS[c.type]}</p>
                  <p className="text-xs text-gray-500">{format(new Date(c.date), 'd MMM yyyy')} · {c.description || '—'}</p>
                  {c.reject_reason && <p className="text-xs text-red-500 mt-0.5">Reason: {c.reject_reason}</p>}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-semibold text-gray-800 text-sm">{formatRM(c.amount)}</p>
                  <StatusBadge status={c.status} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* New claim modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-end z-50">
          <div className="bg-white rounded-t-2xl w-full max-w-md mx-auto p-5 space-y-4 pb-8">
            <h2 className="font-semibold text-gray-900">New allowance claim</h2>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
              <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as AllowanceType }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                {(Object.entries(ALLOWANCE_LABELS) as [AllowanceType, string][]).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
              <input type="date" value={form.date} max={format(new Date(), 'yyyy-MM-dd')}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount (RM) <span className="text-red-500">*</span></label>
              <input type="number" inputMode="decimal" value={form.amount} min="0.01" step="0.01"
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                placeholder="0.00"
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
              <input type="text" value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="e.g. Lunch on delivery run"
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>

            {error && <p className="text-red-600 text-sm">{error}</p>}

            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setShowForm(false)} className="flex-1">Cancel</Button>
              <Button onClick={submit} loading={submitting} className="flex-1">Submit claim</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'approved') return <Badge variant="green">Approved</Badge>
  if (status === 'pending') return <Badge variant="yellow">Pending</Badge>
  return <Badge variant="red">Rejected</Badge>
}
