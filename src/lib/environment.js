const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY

export const environment = {
  appName: 'InternNext',
  mode: import.meta.env.MODE,
  isDevelopment: import.meta.env.DEV,
  isProduction: import.meta.env.PROD,
  supabaseUrl:
    import.meta.env.VITE_SUPABASE_URL,
  supabaseKey,
}

export function validateEnvironment() {
  const missingVariables = []

  if (!environment.supabaseUrl) {
    missingVariables.push(
      'VITE_SUPABASE_URL'
    )
  }

  if (!environment.supabaseKey) {
    missingVariables.push(
      'VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY'
    )
  }

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing environment variables: ${missingVariables.join(', ')}`
    )
  }

  return true
}
