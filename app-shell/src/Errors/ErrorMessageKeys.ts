import { isAuthError, isBookingError } from '@fixzeo/api-client';

/** Translation key for any error thrown by the auth client. */
export function getAuthErrorMessageKey(error: unknown) {
  if (!isAuthError(error)) return 'common.errors.generic' as const;
  switch (error.code) {
    case 'invalid_phone':
      return 'auth.phone.invalid' as const;
    case 'invalid_otp':
      return 'auth.otp.invalid' as const;
    case 'otp_expired':
      return 'auth.otp.expired' as const;
    case 'too_many_attempts':
      return 'auth.otp.tooMany' as const;
    case 'sms_failed':
      return 'auth.otp.smsFailed' as const;
    case 'network':
      return 'common.errors.network' as const;
    case 'not_configured':
      return 'common.errors.notConfigured' as const;
    default:
      return 'common.errors.generic' as const;
  }
}

/** Translation key for any error from the booking client. */
export function getBookingErrorMessageKey(error: unknown) {
  if (!isBookingError(error)) return 'common.errors.generic' as const;
  switch (error.code) {
    case 'network':
      return 'common.errors.network' as const;
    case 'not_configured':
      return 'common.errors.notConfigured' as const;
    case 'unknown':
    case 'not_found':
      return 'common.errors.generic' as const;
    default:
      return `book.errors.${error.code}` as const;
  }
}
