import test from 'node:test';
import assert from 'node:assert/strict';
import {publicAppUrl,VPS_APP_URL} from '../lib/public-app-url.mjs';
import {whatsappConfiguration,gatePassTemplate} from '../lib/whatsapp-cloud.mjs';
import {sendWapMonkeyGatePass,sendWapMonkeyInvitation} from '../lib/wapmonkey.mjs';
import {sendMemberWelcomeEmail} from '../lib/member-welcome-email.mjs';
const oldUrl='https://fitness-eight-lovat.vercel.app/';
const member={id:91,public_id:'ME-TEST-01',name:'Test member',phone:'+919876543210',email:'member@example.test',gym_name:'Organization',plan:'Gold',status:'Active',valid_from:'2026-01-01',valid_to:'2099-12-31',website_url:oldUrl};
const configuration={provider:'wapmonkey',token:'test',deviceToken:'device',publicUrl:oldUrl};
test('retired Vercel and preview addresses resolve to the VPS without weakening HTTPS validation',()=>{
 for(const value of [undefined,'',oldUrl,'https://fitness-preview.vercel.app/path'])assert.equal(publicAppUrl(value),VPS_APP_URL);
 for(const value of ['http://example.com','https://user:secret@example.com','https://localhost','invalid'])assert.equal(publicAppUrl(value),null);
 assert.equal(publicAppUrl('https://members.example.com/path'),'https://members.example.com/');
 assert.equal(whatsappConfiguration({WAPMONKEY_API_KEY:'test',WAPMONKEY_DEVICE_TOKEN:'device',APP_URL:oldUrl}).publicUrl,VPS_APP_URL);
});
test('WhatsApp QR text and signed attachment both use the VPS even with old configuration',async()=>{
 await sendWapMonkeyGatePass(member,{configuration,fetcher:async(url,options)=>{
  const body=JSON.parse(options.body);assert.ok(body.message.includes(VPS_APP_URL));assert.ok(!body.message.includes('vercel.app'));assert.equal(new URL(body.media[0].url).origin,new URL(VPS_APP_URL).origin);assert.ok(new URL(body.media[0].url).searchParams.get('signature'));return Response.json({message_id:'test'});
 }});
});
test('staff WhatsApp setup invitations and Meta templates use the VPS',async()=>{
 await sendWapMonkeyInvitation(member,{configuration,fetcher:async(url,options)=>{
  const body=JSON.parse(options.body);assert.ok(body.message.endsWith(VPS_APP_URL));assert.ok(!body.message.includes('setup=1'));assert.ok(!body.message.includes('vercel.app'));return Response.json({message_id:'test'});
 }});
 const text=gatePassTemplate(member,'media',{template:'test',language:'en'}).template.components[1].parameters[6].text;
 assert.ok(text.includes(VPS_APP_URL));assert.ok(!text.includes('vercel.app'));
});
test('QR welcome email text and HTML replace retired deployment URLs',async()=>{
 await sendMemberWelcomeEmail(async()=>[{member_id:member.id}],member,Buffer.from('mock image'),{configuration:{token:'test',from:'sender@example.test'},fetcher:async(url,options)=>{
  const body=JSON.parse(options.body);assert.ok(body.text.includes(VPS_APP_URL));assert.ok(body.html.includes(VPS_APP_URL));assert.ok(!body.text.includes('vercel.app'));assert.ok(!body.html.includes('vercel.app'));return Response.json({id:'email-test'});
 }});
});
