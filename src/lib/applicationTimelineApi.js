import { supabase } from './supabase'
import { buildTimeline } from './applicationStatusRules'

// Returns the student-safe lifecycle timeline for one application, oldest
// first. Row-level security restricts application_events to the owning
// student, the owning employer, and admins, and the events table only holds
// status data, so no internal employer notes can ever be exposed here.
export async function getApplicationTimeline(
  applicationId
) {
  if (!applicationId) {
    throw new Error('Application ID is required.')
  }

  const { data, error } = await supabase
    .from('application_events')
    .select(
      'id, event_type, from_status, to_status, created_at'
    )
    .eq('application_id', applicationId)
    .order('created_at', { ascending: true })

  if (error) {
    throw error
  }

  return buildTimeline(data ?? [])
}
