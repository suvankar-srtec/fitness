import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLocationName,resolveGymLocation,locationChoices,DEFAULT_BRANCH_NAME} from '../lib/gym-locations.mjs';
test('location names normalize spaces and reject empty or invalid values',()=>{
 assert.equal(normalizeLocationName('  Salt   Lake  '),'Salt Lake');
 for(const value of ['',null,'  ','x'.repeat(121),'bad\u0000name'])assert.equal(normalizeLocationName(value),null);
});
test('location IDs are resolved only within the selected gym',async()=>{
 let parameters;
 const sql=async(_strings,...values)=>{parameters=values;return [];};
 await assert.rejects(resolveGymLocation(sql,17,{locationId:42}),/INVALID_GYM_LOCATION/);
 assert.deepEqual(parameters,[42,17]);
});

test('Main location is a retired placeholder and cannot be typed back into choices',async()=>{for(const value of ['Main location',' MAIN LOCATION ','Main   location'])assert.equal(normalizeLocationName(value),null);const sql=async()=>[{id:1,name:'Main location',admin_id:17}];await assert.rejects(resolveGymLocation(sql,17,{locationId:1}),/INVALID_GYM_LOCATION/);await assert.rejects(resolveGymLocation(sql,17,{locationName:'Main location'}),/GYM_LOCATION_REQUIRED/);});
test('typed locations are normalized and saved for reuse under the selected gym',async()=>{let parameters;const sql=async(strings,...values)=>{if(strings.join(' ').includes('SELECT id,name,admin_id'))return [];assert.match(strings.join(' '),/INSERT INTO gym_locations/);parameters=values;return [{id:7,name:values[0],admin_id:values[1]}];};const row=await resolveGymLocation(sql,17,{locationName:'  Salt   Lake  '});assert.deepEqual(parameters,['Salt Lake',17]);assert.deepEqual(row,{id:7,name:'Salt Lake',admin_id:17});});

test('reusing a typed existing branch does not run an insert or consume another branch slot',async()=>{
 const saved={id:8,name:'Salt Lake',admin_id:17};const calls=[];
 const sql=async(strings,...values)=>{calls.push(strings.join(' '));assert.deepEqual(values,[17,'Salt Lake']);return [saved];};
 assert.deepEqual(await resolveGymLocation(sql,17,{locationName:' Salt  Lake '}),saved);
 assert.equal(calls.length,1);assert.doesNotMatch(calls[0],/INSERT/);
});
test('empty branch choices offer a virtual default without writing on GET',()=>{
 assert.deepEqual(locationChoices([]),[{id:null,name:DEFAULT_BRANCH_NAME,isDefault:true}]);
 assert.equal(locationChoices([{id:2,name:'Main location'}])[0].isDefault,true);
 const rows=[{id:7,name:'Dum Dum'}];assert.deepEqual(locationChoices(rows),rows);
});
test('an organization without branches creates the default on first save',async()=>{
 const calls=[];const sql=async(strings,...values)=>{const query=strings.join(' ');calls.push({query,values});return query.includes('INSERT')?[{id:7,name:DEFAULT_BRANCH_NAME,admin_id:17}]:[];};
 assert.equal((await resolveGymLocation(sql,17,{})).name,DEFAULT_BRANCH_NAME);
 assert.deepEqual(calls.at(-1).values,[DEFAULT_BRANCH_NAME,17]);
});
test('default branch is reused and blank location cannot select an arbitrary existing branch',async()=>{
 const saved={id:9,name:DEFAULT_BRANCH_NAME,admin_id:17};assert.deepEqual(await resolveGymLocation(async()=>[saved],17,{}),saved);
 await assert.rejects(resolveGymLocation(async()=>[{id:7,name:'Other branch',admin_id:17}],17,{}),/GYM_LOCATION_REQUIRED/);
});
test('retired placeholder is restored in place instead of consuming another branch',async()=>{
 const calls=[];const sql=async(strings,...values)=>{const query=strings.join(' ');calls.push(query);if(query.includes('UPDATE')){assert.deepEqual(values,[DEFAULT_BRANCH_NAME,4,17]);return [{id:4,name:DEFAULT_BRANCH_NAME,admin_id:17}];}return [{id:4,name:'Main location',admin_id:17}];};
 assert.equal((await resolveGymLocation(sql,17,{})).id,4);assert.ok(calls.some(query=>query.includes('UPDATE')));assert.ok(calls.every(query=>!query.includes('INSERT')));
});
