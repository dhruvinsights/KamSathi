/** Salted scrypt hashes for the offline demo PIN login. PINs are never stored in plain text. */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SEP = '$';

export function hashPin(pin) {
  const salt = randomBytes(16);
  return ['scrypt', salt.toString('base64url'), scryptSync(String(pin), salt, 32).toString('base64url')].join(SEP);
}

export function verifyPin(pin, stored) {
  if (!stored || !stored.startsWith(`scrypt${SEP}`)) return false;
  const [, salt, hash] = stored.split(SEP);
  const expected = Buffer.from(hash, 'base64url');
  const actual = scryptSync(String(pin), Buffer.from(salt, 'base64url'), expected.length);
  return timingSafeEqual(actual, expected);
}
