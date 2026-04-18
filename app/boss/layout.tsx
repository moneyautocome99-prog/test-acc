import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Users, CheckSquare, ClipboardList, DollarSign, Settings, LayoutDashboard } from 'lucide-react'
import { LogoutButton } from '@/components/logout-button'

export default async function BossLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('name, role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'boss') redirect('/app')

  const nav = [
    { href: '/boss', icon: LayoutDashboard, label: 'Attendance' },
    { href: '/boss/claims', icon: CheckSquare, label: 'Claims' },
    { href: '/boss/corrections', icon: ClipboardList, label: 'Corrections' },
    { href: '/boss/payroll', icon: DollarSign, label: 'Payroll' },
    { href: '/boss/drivers', icon: Users, label: 'Drivers' },
    { href: '/boss/settings', icon: Settings, label: 'Settings' },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar (desktop) + top bar (mobile) */}
      <div className="flex h-screen overflow-hidden">
        {/* Sidebar */}
        <aside className="hidden md:flex flex-col w-56 bg-white border-r border-gray-200 shrink-0">
          <div className="px-5 py-5 border-b border-gray-100">
            <p className="font-bold text-blue-600 text-lg">FleetHR</p>
            <p className="text-xs text-gray-500 mt-0.5">Boss Dashboard</p>
          </div>
          <nav className="flex-1 px-3 py-4 space-y-1">
            {nav.map(({ href, icon: Icon, label }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-blue-50 hover:text-blue-700 transition-colors"
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Link>
            ))}
          </nav>
          <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-gray-400 truncate">{profile?.name}</span>
            <LogoutButton className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 transition-colors ml-2 shrink-0" />
          </div>
        </aside>

        {/* Main area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Mobile top bar */}
          <header className="md:hidden bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
            <span className="font-bold text-blue-600">FleetHR</span>
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-600">{profile?.name}</span>
              <LogoutButton />
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6">{children}</main>

          {/* Mobile bottom nav */}
          <nav className="md:hidden bg-white border-t border-gray-200 flex">
            {nav.slice(0, 5).map(({ href, icon: Icon, label }) => (
              <Link
                key={href}
                href={href}
                className="flex-1 flex flex-col items-center py-2 text-gray-500 hover:text-blue-600 text-xs gap-1"
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}
