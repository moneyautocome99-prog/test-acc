'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Attendance, TimeCorrection } from '@/lib/types/database'
import { format, startOfMonth } from 'date-fns'

type AttendanceWithCorrection = Attendance & { correction?: TimeCorrection }

export default function DriverAttendance() {
  const supabase = createClient()
  const [rows, setRows] = useState<AttendanceWithCorrection[]>([])
  const [selected, setSelected] = useState<AttendanceWithCorrection | null>(null)
  const [correctionForm, setCorrectionForm] = useState({ reason: '', clockIn: '', clockOut: '' })
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
    const today = format(new Date(), 'yyyy-MM-dd')

    const { data: att } = await supabase
      .from('attendance')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', monthStart)
      .lte('date', today)
      .order('date', { ascending: false })

    if (!att) return

    const attIds = att.map(a => a.id)
    const { data: corrections } = await supabase
      .from('time_corrections')
      .select('*')
      .in('attendance_id', attIds)
      .order('created_at', { ascending: false })

    const corrMap: Record<string, TimeCorrection> = {}
    corrections?.forEach(c => { corrMap[c.attendance_id] = c })

    setRows(att.map(a => ({ ...a, correction: corrMap[a.id] })))
  }, [supabase])

  useEffect(() => { load() }, [load])

  async function submitCorrection() {
    if (!selected || !correctionForm.reason) return
    setSubmitting(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSubmitting(false); return }

    await supabase.from('time_corrections').insert({
      attendance_id: selected.id,
      user_id: user.id,
      reason: correctionForm.reason,
      requested_clock_in: correctionForm.clockIn ? new Date(correctionForm.clockIn).toISOString() : null,
      requested_clock_out: correctionForm.clockOut ? new Date(correctionForm.clockOut).toISOString() : null,
    })
    setSubmitting(false)
    setSelected(null)
    setSuccess(true)
    setTimeout(() => setSuccess(false), 3000)
    await load()
  }

  return (
    <div className="px-4 py-5 space-y-4 max-w-md mx-auto">
      <h1 className="text-xl font-bold text-gray-900">My Attendance</h1>
      <p className="text-sm text-gray-500">{format(new Date(), 'MMMM yyyy')}</p>

      {success && <div className="bg-green-50 border border-green-200 text-green-800 text-sm rounded-lg px-4 py-3">Correction request submitted!</div>}

      {rows.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No attendance records this month.</p>}

      <div className="space-y-2">
        {rows.map(row => (
          <Card key={row.id}>
            <CardContent className="py-3 px-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-800 text-sm">{format(new Date(row.date), 'EEE, d MMM')}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {row.clock_in_at ? format(new Date(row.clock_in_at), 'h:mm a') : '—'}
                    {' → '}
                    {row.clock_out_at ? format(new Date(row.clock_out_at), 'h:mm a') : 'Not clocked out'}
                  </p>
                  {row.regular_hours !== null && (
                    <p className="text-xs text-gray-500">
                      {row.regular_hours}h regular
                      {(row.ot_hours ?? 0) > 0 ? ` + ${row.ot_hours}h OT` : ''}
                    </p>
                  )}
                  {row.correction && (
                    <CorrectionBadge status={row.correction.status} />
                  )}
                </div>
                {!row.correction && (
                  <Button variant="ghost" size="sm" onClick={() => {
                    setSelected(row)
                    setCorrectionForm({
                      reason: '',
                      clockIn: row.clock_in_at ? row.clock_in_at.slice(0, 16) : '',
                      clockOut: row.clock_out_at ? row.clock_out_at.slice(0, 16) : '',
                    })
                  }}>
                    Request fix
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Correction modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-end z-50">
          <div className="bg-white rounded-t-2xl w-full max-w-md mx-auto p-5 space-y-4 pb-8">
            <h2 className="font-semibold text-gray-900">Request time correction</h2>
            <p className="text-sm text-gray-500">{format(new Date(selected.date), 'EEEE, d MMMM yyyy')}</p>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Corrected clock-in time</label>
              <input type="datetime-local" value={correctionForm.clockIn}
                onChange={e => setCorrectionForm(f => ({ ...f, clockIn: e.target.value }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Corrected clock-out time</label>
              <input type="datetime-local" value={correctionForm.clockOut}
                onChange={e => setCorrectionForm(f => ({ ...f, clockOut: e.target.value }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Reason <span className="text-red-500">*</span></label>
              <textarea value={correctionForm.reason}
                onChange={e => setCorrectionForm(f => ({ ...f, reason: e.target.value }))}
                placeholder="Explain why the times need to be corrected…"
                rows={3}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none" />
            </div>

            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)} className="flex-1">Cancel</Button>
              <Button onClick={submitCorrection} loading={submitting} className="flex-1" disabled={!correctionForm.reason}>Submit</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CorrectionBadge({ status }: { status: string }) {
  if (status === 'pending') return <Badge variant="yellow" className="mt-1">Correction pending</Badge>
  if (status === 'approved') return <Badge variant="green" className="mt-1">Correction approved</Badge>
  return <Badge variant="red" className="mt-1">Correction rejected</Badge>
}
