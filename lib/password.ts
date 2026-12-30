// New passwords (sign-up, changing your password, device recovery, admin resets) need at least
// MIN_PASSWORD characters. Logging in doesn't check this, so older shorter passwords still work.
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 72;
export const passwordProblem = (password: string) =>
  password.length < MIN_PASSWORD ? `Use a password with at least ${MIN_PASSWORD} characters.`
    : password.length > MAX_PASSWORD ? `Use a password with at most ${MAX_PASSWORD} characters.`
    : "";
