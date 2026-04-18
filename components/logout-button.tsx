'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { LogOut } from 'lucide-react'

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <button
      onClick={handleLogout}
      className={className ?? 'flex items-center gap-2 text-sm text-gray-500 hover:text-red-600 transition-colors'}
    >
      <LogOut className="w-4 h-4" />
      Logout
    </button>
  )
}
