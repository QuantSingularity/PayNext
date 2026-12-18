// Input rules that mirror what the PayNext backend enforces, so users see the
// problem on the form instead of as a failed request.

const EMAIL_PATTERN = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
// Same rule as PasswordValidator in the common backend module.
const PASSWORD_PATTERN =
  /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=])(?=\S+$).{8,20}$/;
const PHONE_PATTERN = /^\+?[1-9]\d{1,14}$/;

export const PASSWORD_HINT =
  "8-20 characters with a digit, a lower-case letter, an upper-case letter and one of @#$%^&+=";

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value);
}

export function isValidPassword(value: string): boolean {
  return PASSWORD_PATTERN.test(value);
}

/** Usernames are used to sign in and as payment recipients, so no spaces. */
export function isValidUsername(value: string): boolean {
  return /^\S{3,50}$/.test(value);
}

/** Removes separators the way the backend does before validating a phone number. */
export function normalizePhone(value: string): string {
  return value.replace(/[^+0-9]/g, "");
}

export function isValidPhone(value: string): boolean {
  return PHONE_PATTERN.test(normalizePhone(value));
}
