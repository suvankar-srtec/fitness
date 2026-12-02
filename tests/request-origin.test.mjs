import test from 'node:test';import assert from 'node:assert/strict';import {sameRequestOrigin} from '../lib/request-origin.mjs';
test('browser origin uses the public host when Next reconstructs an internal URL',()=>{assert.equal(sameRequestOrigin(new Request('http://localhost:3011/api/logout',{headers:{Origin:'http://127.0.0.1:3011',Host:'127.0.0.1:3011'}})),true);assert.equal(sameRequestOrigin(new Request('https://gym.example/api/logout',{headers:{Origin:'https://attacker.example',Host:'gym.example'}})),false);assert.equal(sameRequestOrigin(new Request('https://gym.example/api/logout',{headers:{Origin:'null',Host:'gym.example'}})),false);});

test('HTTPS VPS proxy preserves same-site mutations and rejects foreign browser origins',()=>{
 const request=origin=>new Request('http://127.0.0.1:3037/api/video-upload',{headers:{origin,host:'mm.digigraptek.com','x-forwarded-proto':'https'}});
 assert.equal(sameRequestOrigin(request('https://mm.digigraptek.com')),true);
 assert.equal(sameRequestOrigin(request('https://attacker.example')),false);
 assert.equal(sameRequestOrigin(request('https://mm.digigraptek.com.attacker.example')),false);
});