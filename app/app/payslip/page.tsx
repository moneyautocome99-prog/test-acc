'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatRM, calculatePayroll } from '@/lib/payroll'
import { format, startOfMonth } from 'date-fns'

interface PayslipData {
  driverName: string
  month: string
  daysWorked: number
  otHours: number
  baseSalary: number
  otPay: number
  totalAllowances: number
  grossPay: number
  epfEmployee: number
  epfEmployer: number
  socsoEmployee: number
  socsoEmployer: number
  netPay: number
  isFinalized: boolean
}

export default function DriverPayslip() {
  const supabase = createClient()
  const [data, setData] = useState<PayslipData | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const month = format(new Date(), 'yyyy-MM')
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
    const today = format(new Date(), 'yyyy-MM-dd')

    const [profileRes, settingsRes, attRes, claimsRes, payrollRes] = await Promise.all([
      supabase.from('users').select('name').eq('id', user.id).single(),
      supabase.from('app_settings').select('key, value'),
      supabase.from('attendance').select('regular_hours, ot_hours').eq('user_id', user.id).gte('date', monthStart).lte('date', today),
      supabase.from('allowance_claims').select('amount').eq('user_id', user.id).eq('status', 'approved').gte('date', monthStart),
      supabase.from('payroll_records').select('*').eq('user_id', user.id).eq('month', month).maybeSingle(),
    ])

    const settings: Record<string, number> = {}
    settingsRes.data?.forEach(s => { settings[s.key] = parseFloat(s.value) })

    const baseSalary = settings.base_salary ?? 2000
    const otMultiplier = settings.ot_multiplier ?? 1.5
    const workingDays = settings.working_days ?? 26
    const hoursPerDay = settings.standard_hours ?? 8

    if (payrollRes.data) {
      // Use finalized record
      const r = payrollRes.data
      setData({
        driverName: profileRes.data?.name ?? '',
        month,
        daysWorked: attRes.data?.filter(a => a.regular_hours !== null).length ?? 0,
        otHours: r.ot_pay / (baseSalary / workingDays / hoursPerDay * otMultiplier),
        baseSalary: r.base_salary,
        otPay: r.ot_pay,
        totalAllowances: r.total_allowances,
        grossPay: r.gross_pay,
        epfEmployee: r.epf_employee,
        epfEmployer: r.epf_employer,
        socsoEmployee: r.socso_employee,
        socsoEmployer: r.socso_employer,
        netPay: r.net_pay,
        isFinalized: r.status === 'finalized',
      })
    } else {
      // Calculate live estimate
      const otHours = attRes.data?.reduce((s, a) => s + (a.ot_hours ?? 0), 0) ?? 0
      const daysWorked = attRes.data?.filter(a => a.regular_hours !== null).length ?? 0
      const approvedAllowances = claimsRes.data?.reduce((s, c) => s + c.amount, 0) ?? 0

      const result = calculatePayroll({ baseSalary, otHours, approvedAllowances, otMultiplier, workingDays, hoursPerDay })

      setData({
        driverName: profileRes.data?.name ?? '',
        month,
        daysWorked,
        otHours,
        ...result,
        isFinalized: false,
      })
    }
    setLoading(false)
  }, [supabase])

  useEffect(() => { load() }, [load])

  if (loading) return <div className="px-4 py-12 text-center text-gray-400">Loading payslip…</div>
  if (!data) return null

  return (
    <div className="px-4 py-5 space-y-4 max-w-md mx-auto">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Payslip</h1>
          <p className="text-sm text-gray-500">{format(new Date(data.month + '-01'), 'MMMM yyyy')}</p>
        </div>
        {!data.isFinalized && (
          <span className="bg-yellow-50 border border-yellow-200 text-yellow-700 text-xs font-medium px-2 py-1 rounded-lg">Estimated</span>
        )}
        {data.isFinalized && (
          <span className="bg-green-50 border border-green-200 text-green-700 text-xs font-medium px-2 py-1 rounded-lg">✓ Finalised</span>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle>{data.driverName}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Row label="Days worked" value={String(data.daysWorked)} />
          <Row label="OT hours" value={data.otHours.toFixed(2)} />
          <div className="border-t border-gray-100 pt-3 space-y-3">
            <Row label="Base salary" value={formatRM(data.baseSalary)} />
            <Row label="OT pay" value={formatRM(data.otPay)} />
            <Row label="Allowances" value={formatRM(data.totalAllowances)} />
            <Row label="Gross pay" value={formatRM(data.grossPay)} bold />
          </div>
          <div className="border-t border-gray-100 pt-3 space-y-3">
            <Row label="EPF (employee 11%)" value={`- ${formatRM(data.epfEmployee)}`} negative />
            <Row label="SOCSO (employee)" value={`- ${formatRM(data.socsoEmployee)}`} negative />
          </div>
          <div className="border-t-2 border-gray-300 pt-3">
            <Row label="NET PAY" value={formatRM(data.netPay)} bold large />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="py-3">
          <p className="text-xs text-gray-400 leading-relaxed">
            EPF employer contribution: {formatRM(data.epfEmployer)} · SOCSO employer: {formatRM(data.socsoEmployer)}.
            {!data.isFinalized && ' This is an estimate — amounts will be confirmed when your boss finalises the month.'}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function Row({ label, value, bold, negative, large }: { label: string; value: string; bold?: boolean; negative?: boolean; large?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className={`text-sm ${bold ? 'font-semibold text-gray-900' : 'text-gray-600'} ${large ? 'text-base' : ''}`}>{label}</span>
      <span className={`text-sm font-medium tabular-nums ${negative ? 'text-red-600' : 'text-gray-900'} ${bold ? 'font-bold' : ''} ${large ? 'text-lg' : ''}`}>{value}</span>
    </div>
  )
}
