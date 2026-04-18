'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { TimeCorrection } from '@/lib/types/database'
import { format } from 'date-fns'
import { CheckCircle, XCircle } from 'lucide-react'

type CorrectionRow = TimeCorrection & {
  driver_name: string
  original_clock_in: string | null
  original_clock_out: string | null
}

export default function BossCorrections() {
  const supabase = createClient()
  const [rows, setRows] = useState<CorrectionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data: corrections } = await supabase
      .from('time_corrections')
      .select('*')
      .order('created_at', { ascending: false })

    if (!corrections) { setLoading(false); return }

    const userIds = [...new Set(corrections.map(c => c.user_id))]
    const attIds = [...new Set(corrections.map(c => c.attendance_id))]

    const [usersRes, attRes] = await Promise.all([
      supabase.from('users').select('id, name').in('id', userIds),
      supabase.from('attendance').select('id, clock_in_at, clock_out_at').in('id', attIds),
    ])

    const nameMap: Record<string, string> = {}
    usersRes.data?.forEach(u => { nameMap[u.id] = u.name })

    const attMap: Record<string, { clock_in_at: string | null; clock_out_at: string | null }> = {}
    attRes.data?.forEach(a => { attMap[a.id] = { clock_in_at: a.clock_in_at, clock_out_at: a.clock_out_at } })

    setRows(corrections.map(c => ({
      ...c,
      driver_name: nameMap[c.user_id] ?? 'Unknown',
      original_clock_in: attMap[c.attendance_id]?.clock_in_at ?? null,
      original_clock_out: attMap[c.attendance_id]?.clock_out_at ?? null,
    })))
    setLoading(false)
  }, [supabase])

  useEffect(() => { load() }, [load])

  async function approve(correction: CorrectionRow) {
    setProcessing(correction.id)
    const { data: { user } } = await supabase.auth.getUser()

    // Update the attendance record with corrected times
    type AttUpdate = { clock_in_at?: string; clock_out_at?: string }
    const updates: AttUpdate = {}
    if (correction.requested_clock_in) updates.clock_in_at = correction.requested_clock_in
    if (correction.requested_clock_out) updates.clock_out_at = correction.requested_clock_out
    await supabase.from('attendance').update(updates).eq('id', correction.attendance_id)

    // Mark correction approved
    await supabase.from('time_corrections').update({
      status: 'approved',
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', correction.id)

    await load()
    setProcessing(null)
  }

  async function reject(id: string) {
    setProcessing(id)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('time_corrections').update({
      status: 'rejected',
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', id)
    await load()
    setProcessing(null)
  }

  const pending = rows.filter(r => r.status === 'pending')

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Time Corrections</h1>
        <p className="text-sm text-gray-500">{pending.length} pending request{pending.length !== 1 ? 's' : ''}</p>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-5 py-2 text-left font-medium">Driver</th>
                <th className="px-5 py-2 text-left font-medium">Date</th>
                <th className="px-5 py-2 text-left font-medium">Original</th>
                <th className="px-5 py-2 text-left font-medium">Requested</th>
                <th className="px-5 py-2 text-left font-medium">Reason</th>
                <th className="px-5 py-2 text-left font-medium">Status</th>
                <th className="px-5 py-2 text-left font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">No correction requests.</td></tr>
              ) : rows.map(r => (
                <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-900">{r.driver_name}</td>
                  <td className="px-5 py-3 text-gray-600">
                    {format(new Date(r.created_at), 'd MMM')}
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs">
                    <span className="block">{r.original_clock_in ? format(new Date(r.original_clock_in), 'h:mm a') : '—'}</span>
                    <span className="block">{r.original_clock_out ? format(new Date(r.original_clock_out), 'h:mm a') : '—'}</span>
                  </td>
                  <td className="px-5 py-3 text-gray-800 text-xs font-medium">
                    <span className="block">{r.requested_clock_in ? format(new Date(r.requested_clock_in), 'h:mm a') : '—'}</span>
                    <span className="block">{r.requested_clock_out ? format(new Date(r.requested_clock_out), 'h:mm a') : '—'}</span>
                  </td>
                  <td className="px-5 py-3 text-gray-500 max-w-xs">
                    <p className="line-clamp-2">{r.reason}</p>
                  </td>
                  <td className="px-5 py-3">
                    {r.status === 'pending' && <Badge variant="yellow">Pending</Badge>}
                    {r.status === 'approved' && <Badge variant="green">Approved</Badge>}
                    {r.status === 'rejected' && <Badge variant="red">Rejected</Badge>}
                  </td>
                  <td className="px-5 py-3">
                    {r.status === 'pending' && (
                      <div className="flex gap-1">
                        <Button size="sm" variant="success" loading={processing === r.id} onClick={() => approve(r)}>
                          <CheckCircle className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="danger" loading={processing === r.id} onClick={() => reject(r.id)}>
                          <XCircle className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
