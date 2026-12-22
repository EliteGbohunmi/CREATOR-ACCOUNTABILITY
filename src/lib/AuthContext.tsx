import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { subscribeToPush } from './pushNotifications'
import type { User } from '@supabase/supabase-js'

interface AuthContextType {
  user: User | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signOut: async () => {}
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null
      setUser(user)
      if (user) {
        console.log('🔔 Calling subscribeToPush for user:', user.id)
        subscribeToPush(user.id)
      }
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null
      setUser(user)
      if (user) {
        subscribeToPush(user.id)

        // If the user arrived via an invite link and just confirmed their email,
        // send them back to the challenge they were trying to join.
        if (event === 'SIGNED_IN') {
          const redirect = localStorage.getItem('post_auth_redirect')
          if (redirect) {
            localStorage.removeItem('post_auth_redirect')
            window.location.replace(redirect)
          }
        }
      }
      setLoading(false)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {!loading && children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)