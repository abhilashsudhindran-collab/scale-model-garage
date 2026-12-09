// Plain-English wording for errors (cv-03 R9, s1-0.99.5): what happened and what to do next, never a raw code.
// The technical detail is kept for the small grey line and the console.
export function plainError(e) {
  const status = Number(e?.status) || 0, name = String(e?.name || ''), msg = String(e?.message || e || ''), raw = String(e?.detail || msg);
  const has = (re) => re.test(`${name} ${msg} ${raw}`);
  let text;
  // Camera
  if (has(/NotAllowedError|PermissionDenied|Permission denied/i)) text = 'The camera is blocked. Allow the camera for this site in Chrome (padlock, then Permissions) and try again.';
  else if (has(/NotFoundError|DevicesNotFound|Requested device not found/i)) text = 'No camera was found on this phone.';
  else if (has(/NotReadableError|TrackStartError|Could not start video/i)) text = 'The camera is busy in another app. Close that app and try again.';
  // Google sign-in
  else if (has(/popup_closed|access_denied/i)) text = 'Sign-in was not finished. Tap Sign in and choose your Google account.';
  else if (has(/popup_failed_to_open/i)) text = 'Chrome blocked the Google window. Allow pop-ups for this site and try again.';
  else if (has(/Sign-in window problem|invalid_grant|invalid_client|unauthorized_client/i)) text = 'Google sign-in did not work. Try Sign in again.';
  // Google Drive and Sheets
  else if (status === 401) text = 'Google sign-in has run out. Tap Sync to sign in again.';
  else if (status === 403 && has(/storageQuotaExceeded|quota.*(drive|storage)|storage quota/i)) text = 'Your Google Drive is full. Free some space in Drive, then sync again.';
  else if (status === 403 && has(/rateLimit|userRateLimit|too many requests/i)) text = 'Google is asking for a short pause. It will try again by itself.';
  else if (status === 403) text = 'Google refused this. Sign in again in Settings; if it keeps happening, check that you allowed access to Drive.';
  else if (status === 404) text = 'Google could not find a file it expected. It may have been moved or deleted in Drive.';
  else if (status === 408 || status === 429 || status >= 500) text = 'Google is busy right now. It will try again by itself.';
  else if (status === 0 && has(/Timed out/i)) text = 'Google took too long to answer. It will try again.';
  else if (status === 0 && has(/Network error|Failed to fetch|Could not load Google sign-in/i)) text = 'No connection to Google. Your cars are safe on this phone and will sync later.';
  else if (status >= 400) text = 'Google did not accept this request. Try again in a minute.';
  else text = '';
  return { text: text || msg, detail: text && raw && raw !== text ? raw : '' };
}
