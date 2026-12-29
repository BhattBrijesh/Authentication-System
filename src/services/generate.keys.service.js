// generate-keys.js
// Run this ONCE: node generate-keys.js
// It creates the RSA keypair AND prints env-ready strings.

const { generateKeyPairSync } = require('crypto');
const fs = require('fs');
const path = require('path');

const keysDir = path.join(__dirname, 'keys');
if (!fs.existsSync(keysDir)) fs.mkdirSync(keysDir);

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

fs.writeFileSync(path.join(keysDir, 'private.pem'), privateKey);
fs.writeFileSync(path.join(keysDir, 'public.pem'), publicKey);

console.log('Keys written to ./keys/private.pem and ./keys/public.pem\n');

console.log('---- paste into AuthSystem .env ----');
console.log('JWT_PRIVATE_KEY=' + privateKey.replace(/\n/g, '\\n'));
console.log('JWT_PUBLIC_KEY=' + publicKey.replace(/\n/g, '\\n') + '\n');

console.log('---- paste into every OTHER service .env (public key only) ----');
console.log('JWT_PUBLIC_KEY=' + publicKey.replace(/\n/g, '\\n'));
