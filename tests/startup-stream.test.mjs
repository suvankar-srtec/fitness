import test from 'node:test';import assert from 'node:assert/strict';import {NextRequest} from 'next/server.js';
import {startupApi} from '../lib/startup-api.js';import {readStartup} from '../lib/startup-client.mjs';
const staff={id:8,role:'admin',public_id:'admin-test',name:'Test',account_enabled:true,password_ready:true,subscription_active:true,password:'PRIVATE'};
const req=token=>new NextRequest('https://test/api/startup',{headers:token?{cookie:'session='+token}:{}});
const workspace={members:[],accounts:[],plans:[]};
test('startup streams the public profile before workspace finishes using one session lookup',async()=>{
 let queries=0,release;const blocked=new Promise(resolve=>release=resolve);const sql=async strings=>{queries++;if(strings.join('?').includes('WITH member_rows AS')){await blocked;return [workspace];}return [staff];};
 const response=await startupApi(req('session'),sql),reader=response.body.getReader();const first=JSON.parse(new TextDecoder().decode((await reader.read()).value));assert.equal(first.type,'profile');assert.equal(first.data.role,'admin');assert.equal(JSON.stringify(first).includes('PRIVATE'),false);assert.equal(queries,2);
 release();const second=JSON.parse(new TextDecoder().decode((await reader.read()).value));assert.equal(second.type,'workspace');assert.deepEqual(second.data.members,[]);assert.equal((await reader.read()).done,true);assert.equal(queries,2);assert.match(response.headers.get('cache-control'),/no-store/);
});
test('member and employee startup only reads their profile and never a management workspace',async()=>{
 for(const role of ['member','supervisor']){let queries=0;const user=role==='member'?{id:21,name:'Member',public_id:'ME-01',admin_id:8,status:'Active',valid_from:'2020-01-01',valid_to:'2099-01-01',subscription_active:true}: {...staff,role,employee_role_name:'Trainer'};
 const response=await startupApi(req(role==='member'?'m.session':'staff-session'),async()=>{queries++;return [user];});const lines=(await response.text()).trim().split('\n').map(JSON.parse);assert.equal(lines.length,1);assert.equal(lines[0].data.role,role);assert.equal(queries,1);}
});
test('startup retains account, session, subscription, membership and assigned-branch restrictions',async()=>{
 for(const [user,token,status] of [[null,'session',401],[{...staff,account_enabled:false},'session',401],[{...staff,password_ready:false},'session',401],[{...staff,subscription_active:false},'session',403],[{...staff,role:'manager',location_id:null},'session',403],[{...staff,role:'superadmin',public_id:'other'},'session',401],[{id:21,status:'Active',valid_from:'2020-01-01',valid_to:'2020-01-02'},'m.session',403]]){
 let queries=0;const response=await startupApi(req(token),async()=>{queries++;return user?[user]:[];});assert.equal(response.status,status);assert.equal(queries,1);assert.match(response.headers.get('cache-control'),/no-store/);}
 const response=await startupApi(req(null),()=>{throw Error('Unexpected DB read');});assert.equal(response.status,401);
});
test('manager startup workspace is scoped to stored organization and branch',async()=>{
 const calls=[];const response=await startupApi(req('session'),async(strings,...values)=>{const text=strings.join('?');calls.push({text,values});return text.includes('WITH member_rows AS')?[workspace]:[{...staff,id:20,role:'manager',created_by:8,location_id:3}];});await response.text();assert.equal(calls.length,2);assert.match(calls[1].text,/m.location_id=/);assert.ok(calls[1].values.includes(8));assert.ok(calls[1].values.includes(3));
});
test('startup client renders identity before workspace, parsing split UTF-8 stream chunks',async()=>{
 const encoder=new TextEncoder(),payload=encoder.encode(JSON.stringify({type:'profile',data:{id:8,name:'Renée',role:'admin'}})+'\n'+JSON.stringify({type:'workspace',data:{members:[]}})+'\n');let callbacks=0;
 const result=await readStartup(profile=>{callbacks++;assert.equal(profile.name,'Renée');},{fetcher:async()=>new Response(new ReadableStream({start(c){for(let n=0;n<payload.length;n+=3)c.enqueue(payload.slice(n,n+3));c.close();}}))});assert.equal(callbacks,1);assert.deepEqual(result.workspace,{members:[]});
});
test('workspace errors are explicit after the profile instead of restarting authentication',async()=>{
 let queries=0,shown=false;const response=await startupApi(req('session'),async strings=>{queries++;if(strings.join('?').includes('WITH member_rows AS'))throw Error('offline');return [staff];});await assert.rejects(readStartup(()=>shown=true,{fetcher:async()=>response}),error=>error.status===503);assert.equal(shown,true);assert.equal(queries,2);
});

test('native startup emits dashboard activity without waiting for workspace and reuses the verified session',async()=>{
 let authReads=0,release;const blocked=new Promise(resolve=>release=resolve);const request=new NextRequest('https://test/api/startup?native=1&adminId=999&locationId=999',{headers:{cookie:'session=staff-session'}});
 const sql=async(strings,...values)=>{const query=strings.join('?');assert.equal(values.includes(999),false);if(query.includes('JOIN sessions')){authReads++;return [{...staff,role:'manager',created_by:8,location_id:3}];}if(query.includes('WITH member_rows AS')){await blocked;return [workspace];}assert.ok(values.includes(8));assert.ok(values.includes(3));if(query.includes('count(*) FILTER'))return [{present:1,absent:2}];return [];};
 const response=await startupApi(request,sql),reader=response.body.getReader(),decoder=new TextDecoder();const first=JSON.parse(decoder.decode((await reader.read()).value));assert.equal(first.type,'profile');const second=JSON.parse(decoder.decode((await reader.read()).value));assert.equal(second.type,'activity');assert.equal(second.data.summary.present,1);assert.equal(authReads,1);release();const third=JSON.parse(decoder.decode((await reader.read()).value));assert.equal(third.type,'workspace');assert.equal((await reader.read()).done,true);assert.match(response.headers.get('cache-control'),/no-transform/);assert.equal(response.headers.get('x-accel-buffering'),'no');
});
test('native startup never starts dashboard reads for a revoked session',async()=>{let calls=0;const response=await startupApi(new NextRequest('https://test/api/startup?native=1',{headers:{cookie:'session=revoked'}}),async()=>{calls++;return [];});assert.equal(response.status,401);assert.equal(calls,1);});

test('expired startup preserves the verified organization for its support popup',async()=>{const old=globalThis.window,events=[];globalThis.window={dispatchEvent:e=>events.push(e)};try{await assert.rejects(readStartup(()=>{throw Error('Unexpected login');},{fetcher:async()=>Response.json({error:'Subscription has expired.',code:'SUBSCRIPTION_EXPIRED',organizationName:'Fit Fusion'},{status:403})}),error=>error.organizationName==='Fit Fusion'&&error.status===403);assert.equal(events.filter(e=>e.type==='gym-message')[0].detail.organizationName,'Fit Fusion');}finally{if(old===undefined)delete globalThis.window;else globalThis.window=old;}});

test('interrupted startup recovers its verified workspace with a safe GET',async()=>{
 const calls=[],profile={id:1,role:'admin'},data={members:[{id:2}],plans:[]};const fetcher=async(url,options)=>{calls.push({url,method:options.method||'GET'});if(url==='/api/startup')return new Response(JSON.stringify({type:'profile',data:profile})+'\n'+JSON.stringify({type:'error',status:503,error:'Temporary workspace failure'})+'\n');assert.equal(url,'/api/workspace');return Response.json(data);};
 const result=await readStartup(()=>{}, {fetcher});assert.deepEqual(result,{profile,workspace:data});assert.deepEqual(calls,[{url:'/api/startup',method:'GET'},{url:'/api/workspace',method:'GET'}]);
});
test('startup access denials never trigger a workspace fallback',async()=>{
 let calls=0;await assert.rejects(readStartup(()=>{},{fetcher:async()=>{calls++;return Response.json({error:'Access denied'},{status:403});}}),e=>e.status===403);assert.equal(calls,1);
});
