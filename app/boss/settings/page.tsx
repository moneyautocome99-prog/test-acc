'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { formatRM, calculatePayroll } from '@/lib/payroll'

interface Settings {
  base_salary: string
  ot_multiplier: string
  working_days: string
  standard_hours: string
}

export default function BossSettings() {
  const supabase = createClient()
  const [settings, setSettings] = useState<Settings>({
    base_salary: '2000',
    ot_multiplier: '1.5',
    working_days: '26',
    standard_hours: '8',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('app_settings').select('key, value')
    if (!data) return
    const s: Partial<Settings> = {}
    data.forEach(row => {
      if (row.key in settings) s[row.key as keyof Settings] = row.value
    })
    setSettings(prev => ({ ...prev, ...s }))
  }, [supabase])

  useEffect(() => { load() }, [load])

  async function save() {
    setSaving(true)
    const upserts = (Object.entries(settings) as [string, string][]).map(([key, value]) => ({ key, value }))
    await supabase.from('app_settings').upsert(upserts)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const preview = calculatePayroll({
    baseSalary: parseFloat(settings.base_salary) || 0,
    otHours: 10,
    approvedAllowances: 200,
    otMultiplier: parseFloat(settings.ot_multiplier) || 1.5,
    workingDays: parseInt(settings.working_days) || 26,
    hoursPerDay: parseInt(settings.standard_hours) || 8,
  })

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500">Configure pay rules for all drivers</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Pay Structure</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Base salary (RM / month)</label>
              <input type="number" value={settings.base_salary} min="0" step="50"
                onChange={e => setSettings(s => ({ ...s, base_salary: e.target.value }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">OT multiplier</label>
              <select value={settings.ot_multiplier} onChange={e => setSettings(s => ({ ...s, ot_multiplier: e.target.value }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                <option value="1.5">1.5× (standard)</option>
                <option value="2.0">2.0× (double time)</option>
                <option value="1.0">1.0× (same rate)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Working days / month</label>
              <input type="number" value={settings.working_days} min="20" max="31" step="1"
                onChange={e => setSettings(s => ({ ...s, working_days: e.target.value }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              <p className="text-xs text-gray-400 mt-1">Used to compute hourly rate. Malaysian standard: 26</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Standard hours / day</label>
              <input type="number" value={settings.standard_hours} min="6" max="12" step="1"
                onChange={e => setSettings(s => ({ ...s, standard_hours: e.target.value }))}
                className="block w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              <p className="text-xs text-gray-400 mt-1">OT kicks in after this many hours per day</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live preview */}
      <Card>
        <CardHeader><CardTitle>Pay preview (example: 10 OT hrs + RM200 allowances)</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            {[
              ['Base salary', formatRM(preview.baseSalary)],
              ['OT pay (10 hrs)', formatRM(preview.otPay)],
              ['Allowances', formatRM(preview.totalAllowances)],
              ['Gross pay', formatRM(preview.grossPay)],
              ['EPF (employee)', `- ${formatRM(preview.epfEmployee)}`],
              ['SOCSO (employee)', `- ${formatRM(preview.socsoEmployee)}`],
              ['Net pay', formatRM(preview.netPay)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between col-span-1 py-1 border-b border-gray-50">
                <span className="text-gray-600">{label}</span>
                <span className="font-medium text-gray-900">{value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={save} loading={saving} size="lg">Save settings</Button>
        {saved && <span className="text-green-600 text-sm font-medium">✓ Saved</span>}
      </div>

      <Card>
        <CardHeader><CardTitle>Statutory Deductions (Malaysian)</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm text-gray-600">
            <p>These rates are fixed by Malaysian law and applied automatically:</p>
            <div className="grid grid-cols-2 gap-4 mt-3">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="font-medium text-gray-800 mb-1">EPF</p>
                <p>Employee: 11% of base salary</p>
                <p>Employer: 13% (≤RM5,000) / 12% (above)</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="font-medium text-gray-800 mb-1">SOCSO</p>
                <p>Per statutory wage table</p>
                <p>Capped at RM4,000 wage bracket</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
