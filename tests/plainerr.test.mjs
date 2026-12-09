// Unit tests for js/plainerr.js (cv-03 R9, s1-0.99.5): errors are said in plain English with a next step.
import { plainError } from '../js/plainerr.js';
let pass = 0, fail = 0;
const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
const P = (o) => plainError(o);
const raw = (s) => /HTTP \d|GET |POST |NotAllowedError|popup_closed|Failed to fetch|invalid_grant/.test(s);

t('401 asks to sign in again', /sign-in has run out/.test(P({ status: 401, message: 'HTTP 401 GET files/x — {}' }).text));
t('403 drive full', /Drive is full/.test(P({ status: 403, message: 'HTTP 403 POST v3/files — storageQuotaExceeded' }).text));
t('403 rate limit', /short pause/.test(P({ status: 403, message: 'HTTP 403 GET v3/files — userRateLimitExceeded' }).text));
t('403 other', /Google refused this/.test(P({ status: 403, message: 'HTTP 403 GET v3/files — forbidden' }).text));
t('404', /could not find a file/.test(P({ status: 404, message: 'HTTP 404 GET v3/files — notFound' }).text));
t('429 and 500 are "busy"', /busy right now/.test(P({ status: 429, message: 'HTTP 429' }).text) && /busy right now/.test(P({ status: 503, message: 'HTTP 503' }).text));
t('timeout', /too long/.test(P({ status: 0, message: 'Timed out after 30 s' }).text));
t('no network', /No connection to Google/.test(P({ status: 0, message: 'Network error: Failed to fetch' }).text));
t('400 generic', /did not accept/.test(P({ status: 400, message: 'HTTP 400 POST x — bad' }).text));
t('popup closed', /not finished/.test(P({ message: 'Sign-in window problem: popup_closed' }).text));
t('popup blocked', /blocked the Google window/.test(P({ message: 'popup_failed_to_open' }).text));
t('invalid grant', /did not work/.test(P({ message: 'invalid_grant: Token has been expired' }).text));
t('camera blocked', /camera is blocked/.test(P({ name: 'NotAllowedError', message: 'Permission denied' }).text));
t('camera missing', /No camera/.test(P({ name: 'NotFoundError', message: 'Requested device not found' }).text));
t('camera busy', /busy in another app/.test(P({ name: 'NotReadableError', message: 'Could not start video source' }).text));
t('no raw code in any plain text', [401, 403, 404, 429, 500, 400].every(st => !raw(P({ status: st, message: `HTTP ${st} GET a/b — x` }).text)));
t('detail keeps the technical text', P({ status: 404, message: 'HTTP 404 GET v3/files — notFound' }).detail.includes('HTTP 404'));
t('unknown error passes through unchanged', P({ message: 'Something odd' }).text === 'Something odd' && P({ message: 'Something odd' }).detail === '');
t('works on a plain string', P('boom').text === 'boom');
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
