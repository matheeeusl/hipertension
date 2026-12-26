import { createClient } from '@supabase/supabase-js';
import { connectionFetch } from './connection';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { global: { fetch: connectionFetch } }
);

export default supabase;
