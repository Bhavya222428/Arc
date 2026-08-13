import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type FutureLetter = {
  id: string
  user_id: string
  sender_name: string | null
  title: string
  content: string
  recipient_email: string
  recipient_label: string
  unlock_date: string
  unlock_time: string | null
  is_unlocked: boolean
  photo_url: string | null
  voice_url: string | null
  letter_type: string
  created_at: string
}

