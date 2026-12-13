export function getAuthErrorMessage(error: { code?: string } | null | undefined) {
  switch (error?.code) {
    case 'invalid_credentials': return 'E-Mail-Adresse oder Passwort ist falsch.';
    case 'email_not_confirmed': return 'Bitte bestätige zuerst deine E-Mail-Adresse.';
    case 'user_already_exists': return 'Für diese E-Mail-Adresse besteht bereits ein Konto.';
    case 'weak_password': return 'Das Passwort ist zu schwach. Bitte wähle ein stärkeres Passwort.';
    case 'over_request_rate_limit': return 'Zu viele Versuche. Bitte warte kurz und versuche es erneut.';
    default: return 'Das hat leider nicht funktioniert. Bitte versuche es erneut.';
  }
}
