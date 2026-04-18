'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

type Step = 'phone' | 'otp'

export default function LoginPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const supabase = createClient()

  async function sendOTP() {
    setError('')
    if (!phone.trim()) return setError('Enter your phone number.')

    // Normalise: ensure +60 prefix for Malaysia
    const normalised = phone.startsWith('+') ? phone : `+60${phone.replace(/^0/, '')}`
    setLoading(true)
    const { error: err } = await supabase.auth.signInWithOtp({ phone: normalised })
    setLoading(false)
    if (err) return setError(err.message)
    setPhone(normalised)
    setStep('otp')
  }

  async function verifyOTP() {
    setError('')
    setLoading(true)
    const { data, error: err } = await supabase.auth.verifyOtp({
      phone,
      token: otp,
      type: 'sms',
    })
    if (err) {
      setLoading(false)
      return setError(err.message)
    }

    if (data.user) {
      const { data: profile } = await supabase
        .from('users')
        .select('role')
        .eq('id', data.user.id)
        .single()

      router.push(profile?.role === 'boss' ? '/boss' : '/app')
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo / branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
            <svg viewBox="0 0 24 24" fill="none" className="w-9 h-9 text-white" stroke="currentColor" strokeWidth={2}>
              <path d="M9 17H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v3" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M13 21l2-2 4 4" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M13 17v4" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M17 13v4" strokeLinecap="round" strokeLinejoin="round"/>
              <rect x="13" y="13" width="8" height="8" rx="1" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">FleetHR</h1>
          <p className="text-gray-500 text-sm mt-1">Driver Payroll & Attendance</p>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
          {step === 'phone' ? (
            <>
              <h2 className="text-lg font-semibold text-gray-900 mb-1">Sign in</h2>
              <p className="text-sm text-gray-500 mb-5">Enter your phone number to receive a verification code.</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone number</label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                      +60
                    </span>
                    <input
                      type="tel"
                      value={phone.startsWith('+60') ? phone.slice(3) : phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="11-23456789"
                      className="flex-1 block w-full rounded-r-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      onKeyDown={(e) => e.key === 'Enter' && sendOTP()}
                    />
                  </div>
                </div>
                {error && <p className="text-red-600 text-sm">{error}</p>}
                <Button onClick={sendOTP} loading={loading} className="w-full" size="lg">
                  Send verification code
                </Button>
              </div>
            </>
          ) : (
            <>
              <button onClick={() => setStep('phone')} className="flex items-center gap-1 text-sm text-blue-600 mb-4 hover:underline">
                ← Back
              </button>
              <h2 className="text-lg font-semibold text-gray-900 mb-1">Enter code</h2>
              <p className="text-sm text-gray-500 mb-5">We sent a 6-digit code to <span className="font-medium">{phone}</span>.</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Verification code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-center text-2xl tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    onKeyDown={(e) => e.key === 'Enter' && verifyOTP()}
                  />
                </div>
                {error && <p className="text-red-600 text-sm">{error}</p>}
                <Button onClick={verifyOTP} loading={loading} className="w-full" size="lg">
                  Verify & sign in
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
