import {createClient} from '@supabase/supabase-js';
// Both values are public by design; row-level security protects the data.
export const sb=createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL||'https://sjticlnzxhymltpsnwrt.supabase.co',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'sb_publishable_IAX2ZXTZgrC6lxFfC3MujA_JtDsBDlN');
export const money=(n:number,c='INR')=>new Intl.NumberFormat('en-IN',{style:'currency',currency:c}).format(n);
