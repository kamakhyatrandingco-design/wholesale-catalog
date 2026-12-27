#!/usr/bin/env node
/**
 * Generate a salted scrypt password hash for ADMIN_PASSWORD_HASH.
 * Usage: npm run hash-password -- "YourStrongPasswordHere"
 */
import crypto from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 10) {
  console.error('Usage: npm run hash-password -- "<password of at least 10 characters>"');
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, 64);
console.log(`${salt.toString('hex')}:${hash.toString('hex')}`);
