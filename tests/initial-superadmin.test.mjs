import test from 'node:test';
import assert from 'node:assert/strict';
import {ensureInitialSuperadmin} from '../lib/initial-superadmin.mjs';
import {verifyPassword} from '../lib/password.mjs';

test('database setup leaves the existing superadmin password untouched',async()=>{
 let calls=0;await ensureInitialSuperadmin(async()=>{calls++;return [{id:1}];});assert.equal(calls,1);
});
test('a fresh database requires an explicitly supplied private password',async()=>{
 let calls=0;await assert.rejects(ensureInitialSuperadmin(async()=>{calls++;return [];},''),/INITIAL_SUPERADMIN_PASSWORD/);assert.equal(calls,1);
});
test('new superadmin bootstrap stores only a salted hash and never updates accounts',async()=>{
 let calls=0;await ensureInitialSuperadmin(async(parts,...values)=>{
  if(++calls===1)return [];
  assert.match(parts.join('?'),/INSERT INTO users/);assert.doesNotMatch(parts.join('?'),/DO UPDATE/);
  assert.notEqual(values[0],'synthetic-bootstrap-fixture');assert.equal(await verifyPassword('synthetic-bootstrap-fixture',values[0]),true);return [];
 },'synthetic-bootstrap-fixture');assert.equal(calls,2);
});
