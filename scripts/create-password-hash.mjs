import { randomBytes, pbkdf2Sync } from 'node:crypto';

if (!process.stdin.isTTY) {
  console.error('Run this script in an interactive terminal so the password can be entered without echo.');
  process.exit(1);
}

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    let value = '';
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\\u0003') {
          stdin.setRawMode(false);
          stdin.pause();
          process.stdout.write('\\n');
          reject(new Error('Cancelled.'));
          return;
        }
        if (char === '\\r' || char === '\\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\\n');
          resolve(value);
          return;
        }
        if (char === '\\u007f' || char === '\\b') {
          value = value.slice(0, -1);
          continue;
        }
        if (char >= ' ') value += char;
      }
    };
    stdin.on('data', onData);
  });
}

try {
  const password = await readHidden('CEO password (minimum 12 characters): ');
  if (password.length < 12) {
    console.error('Password must be at least 12 characters.');
    process.exit(1);
  }
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, 210000, 32, 'sha256');
  const enc = (bytes) => bytes.toString('base64url');
  console.log('CEO_PASSWORD_HASH=' + enc(salt) + ':' + enc(hash));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
