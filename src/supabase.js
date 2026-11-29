import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const terhubung = Boolean(url && key)
export const supabase = terhubung ? createClient(url, key) : null
