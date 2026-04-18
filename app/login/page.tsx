'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

export default function LoginPage() {
  const router = useRouter()
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const supabase = createClient()

  async function signIn() {
    setError('')
    if (!loginId.trim()) return setError('Enter your Login ID.')
    if (!password.trim()) return setError('Enter your password.')

    setLoading(true)

    // IDs are stored as email: {loginId}@fleet.local internally
    const email = `${loginId.trim().toLowerCase()}@fleet.local`

    const { data, error: err } = await supabase.auth.signInWithPassword({ email, password })

    if (err) {
      setLoading(false)
      return setError('Incorrect Login ID or password.')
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
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Sign in</h2>
          <p className="text-sm text-gray-500 mb-5">Enter your Login ID and password.</p>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Login ID</label>
              <input
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. D001 or AHMAD"
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                onKeyDown={(e) => e.key === 'Enter' && signIn()}
                autoCapitalize="none"
                autoCorrect="off"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                onKeyDown={(e) => e.key === 'Enter' && signIn()}
              />
            </div>
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <Button onClick={signIn} loading={loading} className="w-full" size="lg">
              Sign in
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
