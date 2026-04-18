'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AllowanceClaim } from '@/lib/types/database'
import { formatRM } from '@/lib/payroll'
import { format, startOfMonth } from 'date-fns'
import { CheckCircle, XCircle } from 'lucide-react'

type ClaimRow = AllowanceClaim & { driver_name: string }

const ALLOWANCE_LABELS: Record<string, string> = {
  meal: 'Meal', transport: 'Transport / Petrol', overnight: 'Overnight', adhoc: 'Ad-hoc',
}

export default function BossClaims() {
  const supabase = createClient()
  const [tab, setTab] = useState<'pending' | 'all'>('pending')
  const [claims, setClaims] = useState<ClaimRow[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [rejectModal, setRejectModal] = useState<ClaimRow | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')

    const { data: claimsData } = await supabase
      .from('allowance_claims')
      .select('*')
      .gte('date', monthStart)
      .order('created_at', { ascending: false })

    if (!claimsData) { setLoading(false); return }

    const userIds = [...new Set(claimsData.map(c => c.user_id))]
    const { data: users } = await supabase.from('users').select('id, name').in('id', userIds)
    const nameMap: Record<string, string> = {}
    users?.forEach(u => { nameMap[u.id] = u.name })

    setClaims(claimsData.map(c => ({ ...c, driver_name: nameMap[c.user_id] ?? 'Unknown' })))
    setLoading(false)
  }, [supabase])

  useEffect(() => { load() }, [load])

  async function approve(id: string) {
    setProcessing(id)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('allowance_claims').update({
      status: 'approved',
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', id)
    await load()
    setProcessing(null)
  }

  async function reject(id: string, reason: string) {
    setProcessing(id)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('allowance_claims').update({
      status: 'rejected',
      reject_reason: reason || null,
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', id)
    setRejectModal(null)
    setRejectReason('')
    await load()
    setProcessing(null)
  }

  async function approveAll() {
    const pending = claims.filter(c => c.status === 'pending')
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('allowance_claims').update({
      status: 'approved',
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).in('id', pending.map(c => c.id))
    await load()
  }

  const filtered = tab === 'pending' ? claims.filter(c => c.status === 'pending') : claims
  const pendingCount = claims.filter(c => c.status === 'pending').length

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Allowance Claims</h1>
          <p className="text-sm text-gray-500">{format(new Date(), 'MMMM yyyy')}</p>
        </div>
        {tab === 'pending' && pendingCount > 1 && (
          <Button variant="success" size="sm" onClick={approveAll}>
            <CheckCircle className="w-4 h-4" /> Approve all ({pendingCount})
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {(['pending', 'all'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${tab === t ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
            {t === 'pending' ? `Pending${pendingCount > 0 ? ` (${pendingCount})` : ''}` : 'All'}
          </button>
        ))}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-5 py-2 text-left font-medium">Driver</th>
                <th className="px-5 py-2 text-left font-medium">Date</th>
                <th className="px-5 py-2 text-left font-medium">Type</th>
                <th className="px-5 py-2 text-left font-medium">Amount</th>
                <th className="px-5 py-2 text-left font-medium">Notes</th>
                <th className="px-5 py-2 text-left font-medium">Status</th>
                <th className="px-5 py-2 text-left font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">Loading…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">No {tab === 'pending' ? 'pending ' : ''}claims.</td></tr>
              ) : filtered.map(c => (
                <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-900">{c.driver_name}</td>
                  <td className="px-5 py-3 text-gray-600">{format(new Date(c.date), 'd MMM')}</td>
                  <td className="px-5 py-3 text-gray-600">{ALLOWANCE_LABELS[c.type] ?? c.type}</td>
                  <td className="px-5 py-3 font-semibold text-gray-900">{formatRM(c.amount)}</td>
                  <td className="px-5 py-3 text-gray-500 max-w-xs truncate">{c.description || '—'}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-5 py-3">
                    {c.status === 'pending' && (
                      <div className="flex gap-1">
                        <Button size="sm" variant="success" loading={processing === c.id} onClick={() => approve(c.id)}>
                          <CheckCircle className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="danger" loading={processing === c.id} onClick={() => setRejectModal(c)}>
                          <XCircle className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                    {c.status === 'rejected' && c.reject_reason && (
                      <span className="text-xs text-gray-400">{c.reject_reason}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">Reject claim</h2>
            <p className="text-sm text-gray-600">{rejectModal.driver_name} — {ALLOWANCE_LABELS[rejectModal.type]} — {formatRM(rejectModal.amount)}</p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Reason (optional)</label>
              <input type="text" value={rejectReason} onChange={e => setRejectReason(e.target.value)}
                placeholder="e.g. Duplicate claim"
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setRejectModal(null)} className="flex-1">Cancel</Button>
              <Button variant="danger" onClick={() => reject(rejectModal.id, rejectReason)} loading={processing === rejectModal.id} className="flex-1">Reject</Button>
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
