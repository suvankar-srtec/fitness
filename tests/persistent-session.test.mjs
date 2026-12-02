import test from 'node:test';
import assert from 'node:assert/strict';
import {NextResponse} from 'next/server.js';
import {keepSessionCookie,SESSION_COOKIE_SECONDS} from '../lib/session-cookie.mjs';
import {readFile} from 'node:fs/promises';
test('persistent session cookie is private and renewed only on successful authorization',()=>{const r=keepSessionCookie(NextResponse.json({ok:true}),'opaque-token');assert.match(r.headers.get('set-cookie'),/HttpOnly/);assert.match(r.headers.get('set-cookie'),/SameSite=strict/i);assert.match(r.headers.get('set-cookie'),new RegExp('Max-Age='+SESSION_COOKIE_SECONDS));const denied=keepSessionCookie(NextResponse.json({error:'disabled'},{status:403}),'opaque-token');assert.equal(denied.headers.get('set-cookie'),null);});
test('all login paths create nonexpiring server sessions while normal authorization remains fresh',async()=>{for(const path of ['lib/login-api.js','lib/member-auth.js']){const source=await readFile(path,'utf8');assert.match(source,/'infinity'::timestamptz/);assert.doesNotMatch(source,/8 hours|28800/);assert.match(source,/gym_subscription_active/);assert.match(source,/password_ready/);}const records=await readFile('lib/session-records.mjs','utf8');assert.match(records,/s.expires_at>NOW\(\)/);assert.match(records,/s.phone=m.phone/);});
