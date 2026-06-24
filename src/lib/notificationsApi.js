import { supabase } from './supabase';

export const NOTIFICATIONS_CHANGED_EVENT =
  'internnext:notifications-changed';

export function notifyNotificationStateChanged() {
  if (typeof window === 'undefined') {
    return;
  }

  window.dispatchEvent(
    new CustomEvent(
      NOTIFICATIONS_CHANGED_EVENT
    )
  );
}

async function getCurrentUserId() {
  const response =
    await supabase.auth.getUser();

  const user =
    response.data?.user ?? null;

  if (response.error) {
    throw response.error;
  }

  if (!user) {
    throw new Error(
      'You must sign in to view notifications.'
    );
  }

  return user.id;
}

export async function getNotifications({
  limit = 50,
  unreadOnly = false,
} = {}) {
  const userId =
    await getCurrentUserId();

  let query = supabase
    .from('notifications')
    .select(
      `
        id,
        user_id,
        title,
        message,
        link,
        read_at,
        created_at
      `
    )
    .eq('user_id', userId)
    .order('created_at', {
      ascending: false,
    })
    .limit(limit);

  if (unreadOnly) {
    query = query.is(
      'read_at',
      null
    );
  }

  const response =
    await query;

  if (response.error) {
    throw response.error;
  }

  return response.data ?? [];
}

export async function getUnreadNotificationCount() {
  const userId =
    await getCurrentUserId();

  const response =
    await supabase
      .from('notifications')
      .select('id', {
        count: 'exact',
        head: true,
      })
      .eq('user_id', userId)
      .is('read_at', null);

  if (response.error) {
    throw response.error;
  }

  return response.count ?? 0;
}

export async function markNotificationRead(
  notificationId
) {
  if (!notificationId) {
    throw new Error(
      'Notification ID is required.'
    );
  }

  const userId =
    await getCurrentUserId();

  const response =
    await supabase
      .from('notifications')
      .update({
        read_at:
          new Date().toISOString(),
      })
      .eq('id', notificationId)
      .eq('user_id', userId)
      .select(
        `
          id,
          read_at
        `
      )
      .maybeSingle();

  if (response.error) {
    throw response.error;
  }

  if (!response.data) {
    throw new Error(
      'Notification not found.'
    );
  }

  notifyNotificationStateChanged();

  return response.data;
}

export async function markAllNotificationsRead() {
  const userId =
    await getCurrentUserId();

  const response =
    await supabase
      .from('notifications')
      .update({
        read_at:
          new Date().toISOString(),
      })
      .eq('user_id', userId)
      .is('read_at', null)
      .select('id');

  if (response.error) {
    throw response.error;
  }

  notifyNotificationStateChanged();

  return response.data ?? [];
}

export async function deleteNotification(
  notificationId
) {
  if (!notificationId) {
    throw new Error(
      'Notification ID is required.'
    );
  }

  const userId =
    await getCurrentUserId();

  const response =
    await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId)
      .eq('user_id', userId);

  if (response.error) {
    throw response.error;
  }

  notifyNotificationStateChanged();

  return true;
}

export async function subscribeToNotifications(
  onChange
) {
  const userId =
    await getCurrentUserId();

  const uniqueId =
    String(Date.now()) +
    '-' +
    Math.random()
      .toString(36)
      .slice(2);

  const channel =
    supabase.channel(
      'notifications-' +
        userId +
        '-' +
        uniqueId
    );

  const handlePayload = (
    payload
  ) => {
    if (
      typeof onChange ===
      'function'
    ) {
      onChange(payload);
    }

    notifyNotificationStateChanged();
  };

  channel.on(
    'postgres_changes',
    {
      event: 'INSERT',
      schema: 'public',
      table: 'notifications',
      filter:
        'user_id=eq.' +
        userId,
    },
    handlePayload
  );

  channel.on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'notifications',
      filter:
        'user_id=eq.' +
        userId,
    },
    handlePayload
  );

  channel.on(
    'postgres_changes',
    {
      event: 'DELETE',
      schema: 'public',
      table: 'notifications',
      filter:
        'user_id=eq.' +
        userId,
    },
    handlePayload
  );

  channel.subscribe(
    function handleStatus(
      status,
      error
    ) {
      if (error) {
        console.error(
          'Notification realtime error:',
          error
        );
      }

      if (
        status ===
        'CHANNEL_ERROR'
      ) {
        console.error(
          'Notification channel failed.'
        );
      }
    }
  );

  let removed = false;

  return async function unsubscribe() {
    if (removed) {
      return;
    }

    removed = true;

    try {
      await supabase.removeChannel(
        channel
      );
    } catch (error) {
      console.error(
        'Unable to remove notification channel:',
        error
      );
    }
  };
}