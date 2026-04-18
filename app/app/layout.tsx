import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Home, ListChecks, Clock, Receipt, UserCircle } from 'lucide-react'
import { LogoutButton } from '@/components/logout-button'

export default async function DriverLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('name, role')
    .eq('id', user.id)
    .single()

  if (profile?.role === 'boss') redirect('/boss')

  const nav = [
    { href: '/app', icon: Home, label: 'Home' },
    { href: '/app/attendance', icon: Clock, label: 'Attendance' },
    { href: '/app/allowances', icon: Receipt, label: 'Allowances' },
    { href: '/app/payslip', icon: ListChecks, label: 'Payslip' },
    { href: '/app/profile', icon: UserCircle, label: 'Profile' },
  ]

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top bar */}
      <header className="bg-blue-600 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <span className="font-semibold text-sm">FleetHR</span>
        <div className="flex items-center gap-3">
          <span className="text-sm opacity-90">{profile?.name ?? 'Driver'}</span>
          <LogoutButton className="flex items-center gap-1 text-xs text-white/70 hover:text-white transition-colors" />
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 pb-20">{children}</main>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex">
        {nav.map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            className="flex-1 flex flex-col items-center py-2 text-gray-500 hover:text-blue-600 transition-colors text-xs gap-1"
          >
            <Icon className="w-5 h-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
