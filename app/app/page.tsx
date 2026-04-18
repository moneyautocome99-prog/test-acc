'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatRM } from '@/lib/payroll'
import type { Attendance, AppUser } from '@/lib/types/database'
import { MapPin, Clock, TrendingUp, Calendar } from 'lucide-react'
import { format } from 'date-fns'

export default function DriverHome() {
  const supabase = createClient()
  const [user, setUser] = useState<AppUser | null>(null)
  const [today, setToday] = useState<Attendance | null>(null)
  const [loading, setLoading] = useState(false)
  const [gpsError, setGpsError] = useState('')
  const [monthStats, setMonthStats] = useState({ days: 0, otHours: 0, allowances: 0 })

  const todayStr = format(new Date(), 'yyyy-MM-dd')

  const loadData = useCallback(async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser) return

    const { data: profile } = await supabase.from('users').select('*').eq('id', authUser.id).single()
    setUser(profile)

    const { data: att } = await supabase
      .from('attendance')
      .select('*')
      .eq('user_id', authUser.id)
      .eq('date', todayStr)
      .maybeSingle()
    setToday(att)

    const monthStart = format(new Date(), 'yyyy-MM') + '-01'
    const { data: attRows } = await supabase
      .from('attendance')
      .select('ot_hours')
      .eq('user_id', authUser.id)
      .gte('date', monthStart)
      .lte('date', todayStr)
    const days = attRows?.filter(r => r.ot_hours !== null).length ?? 0
    const otHours = attRows?.reduce((s, r) => s + (r.ot_hours ?? 0), 0) ?? 0

    const { data: claims } = await supabase
      .from('allowance_claims')
      .select('amount')
      .eq('user_id', authUser.id)
      .eq('status', 'approved')
      .gte('date', monthStart)
    const allowances = claims?.reduce((s, c) => s + c.amount, 0) ?? 0

    setMonthStats({ days, otHours, allowances })
  }, [supabase, todayStr])

  useEffect(() => { loadData() }, [loadData])

  async function getGPS(): Promise<{ lat: number; lng: number } | null> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGpsError('GPS not supported on this device.')
        resolve(null)
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {
          setGpsError('Could not get location. Please allow location access.')
          resolve(null)
        },
        { timeout: 10000 }
      )
    })
  }

  async function handleClockIn() {
    setGpsError('')
    setLoading(true)
    const gps = await getGPS()
    if (!gps) { setLoading(false); return }

    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser) { setLoading(false); return }

    const now = new Date().toISOString()
    const { error } = await supabase.from('attendance').upsert({
      user_id: authUser.id,
      date: todayStr,
      clock_in_at: now,
      clock_in_lat: gps.lat,
      clock_in_lng: gps.lng,
    })
    if (!error) await loadData()
    setLoading(false)
  }

  async function handleClockOut() {
    setGpsError('')
    setLoading(true)
    const gps = await getGPS()
    if (!gps || !today) { setLoading(false); return }

    const now = new Date().toISOString()
    const { error } = await supabase.from('attendance').update({
      clock_out_at: now,
      clock_out_lat: gps.lat,
      clock_out_lng: gps.lng,
    }).eq('id', today.id)
    if (!error) await loadData()
    setLoading(false)
  }

  const isClockedIn = !!today?.clock_in_at
  const isClockedOut = !!today?.clock_out_at
  const workedHours = today?.regular_hours !== null && today?.regular_hours !== undefined
    ? (today.regular_hours + (today.ot_hours ?? 0)).toFixed(1)
    : null

  return (
    <div className="px-4 py-5 space-y-4 max-w-md mx-auto">
      <div>
        <p className="text-gray-500 text-sm">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
        <h1 className="text-xl font-bold text-gray-900">Good {greeting()}, {user?.name?.split(' ')[0] ?? 'Driver'}</h1>
      </div>

      {/* Clock in/out card */}
      <Card>
        <CardContent className="flex flex-col items-center py-8 gap-4">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center text-3xl font-bold ${
            isClockedOut ? 'bg-gray-100 text-gray-400' :
            isClockedIn ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
          }`}>
            <Clock className="w-9 h-9" />
          </div>

          {today?.clock_in_at && (
            <div className="text-center">
              <p className="text-sm text-gray-500">Clocked in at <span className="font-semibold text-gray-800">{format(new Date(today.clock_in_at), 'h:mm a')}</span></p>
              {today.clock_out_at && (
                <p className="text-sm text-gray-500">Clocked out at <span className="font-semibold text-gray-800">{format(new Date(today.clock_out_at), 'h:mm a')}</span></p>
              )}
              {workedHours && <p className="text-sm text-gray-500 mt-1">Total: <span className="font-semibold">{workedHours} hrs</span>{(today.ot_hours ?? 0) > 0 ? ` (${today.ot_hours?.toFixed(1)} OT)` : ''}</p>}
            </div>
          )}

          {gpsError && <p className="text-red-500 text-xs text-center">{gpsError}</p>}

          {!isClockedIn ? (
            <Button onClick={handleClockIn} loading={loading} size="xl" className="w-full max-w-xs">
              <MapPin className="w-5 h-5" /> Clock In
            </Button>
          ) : !isClockedOut ? (
            <Button onClick={handleClockOut} loading={loading} variant="danger" size="xl" className="w-full max-w-xs">
              Clock Out
            </Button>
          ) : (
            <p className="text-green-700 font-semibold text-sm">✓ Shift complete</p>
          )}
        </CardContent>
      </Card>

      {/* This month summary */}
      <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">This month</h2>
      <div className="grid grid-cols-3 gap-3">
        <StatCard icon={<Calendar className="w-4 h-4 text-blue-500" />} label="Days worked" value={String(monthStats.days)} />
        <StatCard icon={<TrendingUp className="w-4 h-4 text-orange-500" />} label="OT hours" value={monthStats.otHours.toFixed(1)} />
        <StatCard icon={<span className="text-green-600 text-sm font-bold">RM</span>} label="Allowances" value={formatRM(monthStats.allowances).replace('RM ', '')} />
      </div>
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <Card>
      <CardContent className="py-3 px-3 flex flex-col gap-1">
        <div className="flex items-center gap-1">{icon}</div>
        <p className="text-lg font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </CardContent>
    </Card>
  )
}

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'evening'
}
