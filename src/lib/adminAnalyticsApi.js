import { supabase } from './supabase'

// Aggregated funnel counts for the admin analytics screen. The RPC is
// admin-guarded server-side.
export async function getAnalyticsFunnel(
  days = 30
) {
  const { data, error } = await supabase.rpc(
    'get_analytics_funnel',
    { p_days: days }
  )

  if (error) {
    throw error
  }

  return (data ?? []).map((row) => ({
    eventName: row.event_name,
    count: Number(row.count || 0),
    users: Number(row.users || 0),
  }))
}

export async function runAnalyticsCleanup(
  days = 180
) {
  const { data, error } = await supabase.rpc(
    'cleanup_analytics_events',
    { p_days: days }
  )

  if (error) {
    throw error
  }

  return Number(data ?? 0)
}
