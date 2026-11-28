import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://tylvvlzyqiafqgptqxdr.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_ca-QGdbxhUFSFdB6sLrXpA_jaAeat99';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
