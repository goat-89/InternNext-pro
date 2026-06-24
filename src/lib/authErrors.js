export function getAuthErrorMessage(error) {
  const message = error?.message?.toLowerCase() || ''

  if (message.includes('invalid login credentials')) {
    return 'The email or password is incorrect.'
  }

  if (message.includes('email not confirmed')) {
    return 'Please verify your email before signing in.'
  }

  if (message.includes('user already registered')) {
    return 'An account already exists with this email.'
  }

  if (message.includes('password should be')) {
    return 'Use a stronger password with at least 8 characters.'
  }

  if (message.includes('rate limit')) {
    return 'Too many attempts. Please wait before trying again.'
  }

  if (message.includes('network')) {
    return 'Network error. Check your internet connection.'
  }

  return error?.message || 'Something went wrong.'
}