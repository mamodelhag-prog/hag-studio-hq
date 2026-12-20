import { randomBytes, pbkdf2Sync } from 'node:crypto';
const password = process.argv[2];
if (!password || password.length < 12) {
  console.error('Usage: node scripts/create-password-hash.mjs "A-strong-password-12+"');
  process.exit(1);
}
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, 210000, 32, 'sha256');
const enc = b => b.toString('base64url');
console.log(`${enc(salt)}:${enc(hash)}`);
