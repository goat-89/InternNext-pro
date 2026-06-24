import {
createClient,
} from '@supabase/supabase-js';

const supabaseUrl =
import.meta.env
.VITE_SUPABASE_URL;

const supabaseKey =
import.meta.env
.VITE_SUPABASE_PUBLISHABLE_KEY ||
import.meta.env
.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
throw new Error(
'Missing VITE_SUPABASE_URL in the project root .env file.'
);
}

if (!supabaseKey) {
throw new Error(
'Missing VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY in the project root .env file.'
);
}

const GLOBAL_CLIENT_KEY =
'**internnext_supabase_client**';

function createSupabaseClient() {
return createClient(
supabaseUrl,
supabaseKey,
{
auth: {
persistSession: true,
autoRefreshToken: true,
detectSessionInUrl: true,
flowType: 'pkce',
},
}
);
}

export const supabase =
globalThis[
GLOBAL_CLIENT_KEY
] ||
createSupabaseClient();

if (import.meta.env.DEV) {
globalThis[
GLOBAL_CLIENT_KEY
] = supabase;
}
