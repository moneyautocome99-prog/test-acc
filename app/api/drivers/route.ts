import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/types/database'

export async function POST(req: NextRequest) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single()
  if (profile?.role !== 'boss') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { name, loginId, password } = body as Record<string, unknown>
  if (typeof name !== 'string' || typeof loginId !== 'string' || typeof password !== 'string') {
    return NextResponse.json({ error: 'Name, Login ID and password required' }, { status: 400 })
  }
  if (name.trim().length < 2 || name.trim().length > 100) {
    return NextResponse.json({ error: 'Name must be 2–100 characters' }, { status: 400 })
  }
  if (!/^[a-z0-9_-]+$/i.test(loginId.trim())) {
    return NextResponse.json({ error: 'Login ID may only contain letters, numbers, - and _' }, { status: 400 })
  }
  if (loginId.trim().length < 2 || loginId.trim().length > 30) {
    return NextResponse.json({ error: 'Login ID must be 2–30 characters' }, { status: 400 })
  }
  if (password.length < 6) {
    return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
  }

  const normalizedId = loginId.trim().toLowerCase()
  const email = `${normalizedId}@fleet.local`

  const admin = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  // Check for existing login ID
  const { data: existing } = await admin.from('users').select('id').eq('phone', normalizedId).maybeSingle()
  if (existing) return NextResponse.json({ error: 'Login ID already taken' }, { status: 409 })

  // Create auth user with email
  const { data: authData, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (authErr || !authData.user) {
    console.error('Auth user creation failed:', authErr?.message)
    return NextResponse.json({ error: 'Failed to create driver account' }, { status: 500 })
  }

  // Insert into public.users — store loginId in the phone field
  const { error: insertErr } = await admin.from('users').insert({
    id: authData.user.id,
    phone: normalizedId,   // reusing phone column to store login ID
    name: name.trim(),
    role: 'driver',
    is_active: true,
  })

  if (insertErr) {
    await admin.auth.admin.deleteUser(authData.user.id)
    console.error('Driver insert failed:', insertErr.message)
    return NextResponse.json({ error: 'Failed to save driver profile' }, { status: 500 })
  }

  return NextResponse.json({ success: true, id: authData.user.id })
}
