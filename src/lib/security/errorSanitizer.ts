const SENSITIVE_PATTERN =
  /(bearer\s+[a-z0-9._-]+|sk-[a-z0-9]{10,}|aiza[a-z0-9_-]{10,}|postgres:\/\/[^\s]+|eyj[a-z0-9_-]+\.[a-z0-9._-]+)/gi;

const INTERNAL_SQL_PATTERN =
  /(duplicate key value violates|violates row-level security|relation\s+"[^"]+"\s+does not exist|column\s+"[^"]+"\s+of relation|syntax error at or near|pg_catalog|stack trace)/i;

/**
 * Strips credentials, bearer tokens, connection strings, and internal SQL error
 * specifics before displaying an error message to end users.
 */
export function sanitizePublicErrorMessage(
  err: unknown,
  fallback = 'An unexpected request error occurred. Please try again.'
): string {
  const raw =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : err && typeof err === 'object' && typeof (err as { message?: unknown }).message === 'string'
          ? (err as { message: string }).message
          : '';

  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (SENSITIVE_PATTERN.test(trimmed)) {
    return fallback;
  }

  if (/violates row-level security/i.test(trimmed)) {
    return 'Access denied: you do not have permission to access or modify that resource.';
  }

  if (/duplicate key value/i.test(trimmed)) {
    return 'A record with that identifier or name already exists.';
  }

  if (INTERNAL_SQL_PATTERN.test(trimmed)) {
    return fallback;
  }

  return trimmed.slice(0, 260);
}
