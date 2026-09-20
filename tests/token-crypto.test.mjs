import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {encryptToken,decryptToken} from '../lib/token-crypto.ts';
test('Google refresh tokens are encrypted and bound to the authenticated user',()=>{
 const key=randomBytes(32).toString('hex');const token='test-refresh-token';
 const encrypted=encryptToken(token,key,'user-a');
 assert.ok(!encrypted.includes(token));assert.equal(decryptToken(encrypted,key,'user-a'),token);
 assert.notEqual(encryptToken(token,key,'user-a'),encrypted);
 assert.throws(()=>decryptToken(encrypted,key,'user-b'));
 assert.throws(()=>decryptToken(encrypted,randomBytes(32).toString('hex'),'user-a'));
 const parts=encrypted.split('.');parts[2]=Buffer.from('tampered').toString('base64url');assert.throws(()=>decryptToken(parts.join('.'),key,'user-a'));
 assert.throws(()=>encryptToken(token,'invalid-key','user-a'));
});
