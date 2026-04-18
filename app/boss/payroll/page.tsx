'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { calculatePayroll, formatRM } from '@/lib/payroll'
import type { AppUser, PayrollRecord } from '@/lib/types/database'
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns'
import { Download, Lock, ChevronDown, ChevronUp } from 'lucide-react'

interface DriverPayroll {
  driver: AppUser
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
  recordId: string | null
}

export default function BossPayroll() {
  const supabase = createClient()
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'))
  const [rows, setRows] = useState<DriverPayroll[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [finalizing, setFinalizing] = useState(false)
  const [settings, setSettings] = useState({ base_salary: 2000, ot_multiplier: 1.5, working_days: 26, standard_hours: 8 })

  const load = useCallback(async () => {
    setLoading(true)
    const monthStart = format(startOfMonth(new Date(month + '-01')), 'yyyy-MM-dd')
    const monthEnd = format(endOfMonth(new Date(month + '-01')), 'yyyy-MM-dd')

    const [driversRes, settingsRes] = await Promise.all([
      supabase.from('users').select('*').eq('role', 'driver').eq('is_active', true).order('name'),
      supabase.from('app_settings').select('key, value'),
    ])

    const s: Record<string, number> = {}
    settingsRes.data?.forEach(row => { s[row.key] = parseFloat(row.value) })
    const cfg = {
      base_salary: s.base_salary ?? 2000,
      ot_multiplier: s.ot_multiplier ?? 1.5,
      working_days: s.working_days ?? 26,
      standard_hours: s.standard_hours ?? 8,
    }
    setSettings(cfg)

    const drivers = driversRes.data ?? []
    if (!drivers.length) { setRows([]); setLoading(false); return }

    const driverIds = drivers.map(d => d.id)

    const [attRes, claimsRes, payrollRes] = await Promise.all([
      supabase.from('attendance').select('user_id, regular_hours, ot_hours').in('user_id', driverIds).gte('date', monthStart).lte('date', monthEnd),
      supabase.from('allowance_claims').select('user_id, amount').in('user_id', driverIds).eq('status', 'approved').gte('date', monthStart).lte('date', monthEnd),
      supabase.from('payroll_records').select('*').in('user_id', driverIds).eq('month', month),
    ])

    const attByDriver: Record<string, { days: number; otHours: number }> = {}
    attRes.data?.forEach(a => {
      if (!attByDriver[a.user_id]) attByDriver[a.user_id] = { days: 0, otHours: 0 }
      if (a.regular_hours !== null) attByDriver[a.user_id].days++
      attByDriver[a.user_id].otHours += a.ot_hours ?? 0
    })

    const allowByDriver: Record<string, number> = {}
    claimsRes.data?.forEach(c => {
      allowByDriver[c.user_id] = (allowByDriver[c.user_id] ?? 0) + c.amount
    })

    const payrollMap: Record<string, PayrollRecord> = {}
    payrollRes.data?.forEach(p => { payrollMap[p.user_id] = p })

    const result: DriverPayroll[] = drivers.map(driver => {
      const existing = payrollMap[driver.id]
      if (existing) {
        return {
          driver,
          daysWorked: attByDriver[driver.id]?.days ?? 0,
          otHours: attByDriver[driver.id]?.otHours ?? 0,
          baseSalary: existing.base_salary,
          otPay: existing.ot_pay,
          totalAllowances: existing.total_allowances,
          grossPay: existing.gross_pay,
          epfEmployee: existing.epf_employee,
          epfEmployer: existing.epf_employer,
          socsoEmployee: existing.socso_employee,
          socsoEmployer: existing.socso_employer,
          netPay: existing.net_pay,
          isFinalized: existing.status === 'finalized',
          recordId: existing.id,
        }
      }

      const otHours = attByDriver[driver.id]?.otHours ?? 0
      const days = attByDriver[driver.id]?.days ?? 0
      const allowances = allowByDriver[driver.id] ?? 0
      const calc = calculatePayroll({
        baseSalary: cfg.base_salary,
        otHours,
        approvedAllowances: allowances,
        otMultiplier: cfg.ot_multiplier,
        workingDays: cfg.working_days,
        hoursPerDay: cfg.standard_hours,
      })

      return {
        driver,
        daysWorked: days,
        otHours,
        ...calc,
        isFinalized: false,
        recordId: null,
      }
    })

    setRows(result)
    setLoading(false)
  }, [supabase, month])

  useEffect(() => { load() }, [load])

  async function finalizeMonth() {
    setFinalizing(true)
    const { data: { user } } = await supabase.auth.getUser()

    for (const row of rows) {
      if (row.isFinalized) continue
      await supabase.from('payroll_records').upsert({
        user_id: row.driver.id,
        month,
        base_salary: row.baseSalary,
        ot_pay: row.otPay,
        total_allowances: row.totalAllowances,
        gross_pay: row.grossPay,
        epf_employee: row.epfEmployee,
        epf_employer: row.epfEmployer,
        socso_employee: row.socsoEmployee,
        socso_employer: row.socsoEmployer,
        net_pay: row.netPay,
        status: 'finalized',
        finalized_at: new Date().toISOString(),
        finalized_by: user?.id,
      }, { onConflict: 'user_id,month' })
    }

    await load()
    setFinalizing(false)
  }

  function exportCSV() {
    const headers = ['Name', 'Days', 'OT Hrs', 'Base Salary', 'OT Pay', 'Allowances', 'Gross Pay', 'EPF (ee)', 'SOCSO (ee)', 'Net Pay']
    const csvRows = rows.map(r => [
      r.driver.name,
      r.daysWorked,
      r.otHours.toFixed(2),
      r.baseSalary.toFixed(2),
      r.otPay.toFixed(2),
      r.totalAllowances.toFixed(2),
      r.grossPay.toFixed(2),
      r.epfEmployee.toFixed(2),
      r.socsoEmployee.toFixed(2),
      r.netPay.toFixed(2),
    ])
    const csv = [headers, ...csvRows].map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `payroll-${month}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const totals = {
    gross: rows.reduce((s, r) => s + r.grossPay, 0),
    net: rows.reduce((s, r) => s + r.netPay, 0),
    epfEmployer: rows.reduce((s, r) => s + r.epfEmployer, 0),
    socsoEmployer: rows.reduce((s, r) => s + r.socsoEmployer, 0),
  }

  const allFinalized = rows.length > 0 && rows.every(r => r.isFinalized)
  const monthOptions = Array.from({ length: 12 }, (_, i) => {
    const d = subMonths(new Date(), i)
    return { value: format(d, 'yyyy-MM'), label: format(d, 'MMMM yyyy') }
  })

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payroll</h1>
          <p className="text-sm text-gray-500">Base salary: {formatRM(settings.base_salary)} · OT: {settings.ot_multiplier}×</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select value={month} onChange={e => setMonth(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            {monthOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <Button variant="secondary" size="sm" onClick={exportCSV} disabled={loading}>
            <Download className="w-4 h-4" /> Export CSV
          </Button>
          {!allFinalized && (
            <Button variant="success" size="sm" onClick={finalizeMonth} loading={finalizing} disabled={loading}>
              <Lock className="w-4 h-4" /> Finalize month
            </Button>
          )}
          {allFinalized && <Badge variant="green">Month finalised</Badge>}
        </div>
      </div>

      {/* Totals summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total gross', value: formatRM(totals.gross) },
          { label: 'Total net pay', value: formatRM(totals.net) },
          { label: 'EPF employer cost', value: formatRM(totals.epfEmployer) },
          { label: 'SOCSO employer cost', value: formatRM(totals.socsoEmployer) },
        ].map(s => (
          <Card key={s.label}>
            <div className="px-4 py-3">
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{s.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-4 py-2 text-left font-medium">Driver</th>
                <th className="px-4 py-2 text-right font-medium">Days</th>
                <th className="px-4 py-2 text-right font-medium">OT hrs</th>
                <th className="px-4 py-2 text-right font-medium">Base</th>
                <th className="px-4 py-2 text-right font-medium">OT pay</th>
                <th className="px-4 py-2 text-right font-medium">Allow.</th>
                <th className="px-4 py-2 text-right font-medium">Gross</th>
                <th className="px-4 py-2 text-right font-medium">EPF</th>
                <th className="px-4 py-2 text-right font-medium">SOCSO</th>
                <th className="px-4 py-2 text-right font-medium font-bold">Net Pay</th>
                <th className="px-4 py-2 text-left font-medium">Status</th>
                <th className="px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={12} className="px-5 py-8 text-center text-gray-400">Loading…</td></tr>
              ) : rows.map(r => (
                <>
                  <tr key={r.driver.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{r.driver.name}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{r.daysWorked}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{r.otHours.toFixed(1)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{formatRM(r.baseSalary)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{formatRM(r.otPay)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{formatRM(r.totalAllowances)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-800">{formatRM(r.grossPay)}</td>
                    <td className="px-4 py-3 text-right text-red-500">- {formatRM(r.epfEmployee)}</td>
                    <td className="px-4 py-3 text-right text-red-500">- {formatRM(r.socsoEmployee)}</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-700">{formatRM(r.netPay)}</td>
                    <td className="px-4 py-3">
                      {r.isFinalized ? <Badge variant="green">Finalised</Badge> : <Badge variant="yellow">Draft</Badge>}
                    </td>
                    <td className="px-2 py-3">
                      <button onClick={() => setExpanded(expanded === r.driver.id ? null : r.driver.id)} className="text-gray-400 hover:text-gray-600">
                        {expanded === r.driver.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                  {expanded === r.driver.id && (
                    <tr key={`${r.driver.id}-exp`} className="bg-blue-50">
                      <td colSpan={12} className="px-6 py-3 text-xs text-gray-600">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div><span className="text-gray-400">EPF employer:</span> {formatRM(r.epfEmployer)}</div>
                          <div><span className="text-gray-400">SOCSO employer:</span> {formatRM(r.socsoEmployer)}</div>
                          <div><span className="text-gray-400">Total cost to company:</span> {formatRM(r.grossPay + r.epfEmployer + r.socsoEmployer)}</div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
