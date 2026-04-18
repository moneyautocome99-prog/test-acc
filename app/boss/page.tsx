'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AppUser, Attendance } from '@/lib/types/database'
import { format } from 'date-fns'
import { MapPin } from 'lucide-react'

type DriverRow = AppUser & { attendance: Attendance | null }

export default function BossAttendance() {
  const supabase = createClient()
  const [drivers, setDrivers] = useState<DriverRow[]>([])
  const [loading, setLoading] = useState(true)
  const [overriding, setOverriding] = useState<string | null>(null)

  const todayStr = format(new Date(), 'yyyy-MM-dd')

  const load = useCallback(async () => {
    const { data: users } = await supabase
      .from('users')
      .select('*')
      .eq('role', 'driver')
      .eq('is_active', true)
      .order('name')

    if (!users) { setLoading(false); return }

    const { data: att } = await supabase
      .from('attendance')
      .select('*')
      .in('user_id', users.map(u => u.id))
      .eq('date', todayStr)

    const attMap: Record<string, Attendance> = {}
    att?.forEach(a => { attMap[a.user_id] = a })

    setDrivers(users.map(u => ({ ...u, attendance: attMap[u.id] ?? null })))
    setLoading(false)
  }, [supabase, todayStr])

  useEffect(() => {
    load()
    // Realtime subscription for live updates
    const channel = supabase
      .channel('attendance-today')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, () => { load() })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [load, supabase])

  async function manualClockIn(userId: string) {
    setOverriding(userId)
    const now = new Date().toISOString()
    await supabase.from('attendance').upsert({
      user_id: userId,
      date: todayStr,
      clock_in_at: now,
    })
    await load()
    setOverriding(null)
  }

  async function manualClockOut(attId: string, userId: string) {
    setOverriding(userId)
    const now = new Date().toISOString()
    await supabase.from('attendance').update({ clock_out_at: now }).eq('id', attId)
    await load()
    setOverriding(null)
  }

  const summary = {
    total: drivers.length,
    in: drivers.filter(d => d.attendance?.clock_in_at && !d.attendance?.clock_out_at).length,
    out: drivers.filter(d => d.attendance?.clock_out_at).length,
    absent: drivers.filter(d => !d.attendance?.clock_in_at).length,
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Today&apos;s Attendance</h1>
        <p className="text-sm text-gray-500">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
      </div>

      {/* Summary chips */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Total drivers', value: summary.total, color: 'text-gray-800' },
          { label: 'Currently in', value: summary.in, color: 'text-green-700' },
          { label: 'Clocked out', value: summary.out, color: 'text-gray-500' },
          { label: 'Not in yet', value: summary.absent, color: 'text-yellow-600' },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="py-3 px-4">
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Driver table */}
      <Card>
        <CardHeader><CardTitle>All Drivers</CardTitle></CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-5 py-2 text-left font-medium">Driver</th>
                <th className="px-5 py-2 text-left font-medium">Status</th>
                <th className="px-5 py-2 text-left font-medium">Clock in</th>
                <th className="px-5 py-2 text-left font-medium">Clock out</th>
                <th className="px-5 py-2 text-left font-medium">Hours</th>
                <th className="px-5 py-2 text-left font-medium">Location</th>
                <th className="px-5 py-2 text-left font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">Loading…</td></tr>
              ) : drivers.map(d => {
                const att = d.attendance
                const statusVariant: 'green' | 'yellow' | 'gray' =
                  att?.clock_out_at ? 'gray' :
                  att?.clock_in_at ? 'green' : 'yellow'
                const statusLabel =
                  att?.clock_out_at ? 'Clocked out' :
                  att?.clock_in_at ? 'In' : 'Not in'

                const totalHours = att?.regular_hours !== null && att?.regular_hours !== undefined
                  ? ((att.regular_hours) + (att.ot_hours ?? 0)).toFixed(1)
                  : '—'

                return (
                  <tr key={d.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium text-gray-900">{d.name}</td>
                    <td className="px-5 py-3"><Badge variant={statusVariant}>{statusLabel}</Badge></td>
                    <td className="px-5 py-3 text-gray-600">{att?.clock_in_at ? format(new Date(att.clock_in_at), 'h:mm a') : '—'}</td>
                    <td className="px-5 py-3 text-gray-600">{att?.clock_out_at ? format(new Date(att.clock_out_at), 'h:mm a') : '—'}</td>
                    <td className="px-5 py-3 text-gray-600">
                      {totalHours}{att && (att.ot_hours ?? 0) > 0 ? <span className="text-orange-500 ml-1 text-xs">+{att.ot_hours}OT</span> : null}
                    </td>
                    <td className="px-5 py-3">
                      {att?.clock_in_lat ? (
                        <a
                          href={`https://maps.google.com?q=${att.clock_in_lat},${att.clock_in_lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline text-xs"
                        >
                          <MapPin className="w-3 h-3" /> View
                        </a>
                      ) : '—'}
                    </td>
                    <td className="px-5 py-3">
                      {!att?.clock_in_at ? (
                        <Button size="sm" variant="secondary" onClick={() => manualClockIn(d.id)} loading={overriding === d.id}>
                          Clock in
                        </Button>
                      ) : !att?.clock_out_at ? (
                        <Button size="sm" variant="ghost" onClick={() => manualClockOut(att.id, d.id)} loading={overriding === d.id}>
                          Clock out
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
