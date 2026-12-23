import {emailConfiguration,normalizeEmail} from './email-otp.mjs';
import {memberWelcomeContent,memberWebsiteUrl} from './member-welcome-email.mjs';
import {sendGatePassToWhatsApp,whatsappConfiguration} from './whatsapp-cloud.mjs';
import {normalizeWhatsAppPhone} from './whatsapp.mjs';
export const DELIVERY_CHANNELS=['whatsapp','email','both'];
export function deliveryError(channel,member){
 if(!DELIVERY_CHANNELS.includes(channel))return 'Choose WhatsApp, Email or Both';
 if(channel!=='email'&&!normalizeWhatsAppPhone(member.phone))return 'Add a valid member phone number for WhatsApp delivery';
 if(channel!=='whatsapp'){try{if(!normalizeEmail(member.email))return 'Add the member email address for email delivery';}catch{return 'Add a valid member email address';}}
 return null;
}
export function deliverySetupError(channel){
 if(channel!=='email'&&!whatsappConfiguration())return 'WhatsApp delivery is not configured on the server';
 if(channel!=='whatsapp'&&!emailConfiguration())return 'Email delivery is not configured on the server';
 if(!memberWebsiteUrl())return 'Configure APP_URL with the public member website';
 return null;
}
export async function sendCardEmail(member,image,requestKey,{configuration=emailConfiguration(),fetcher=fetch}={}){
 const recipient=normalizeEmail(member.email);if(!recipient||!configuration)throw Object.assign(new Error('Email delivery is not configured'),{code:'NOT_CONFIGURED'});
 const website=memberWebsiteUrl(member.website_url);if(!website)throw Object.assign(new Error('Configure APP_URL with the public member website'),{code:'CONFIGURATION'});
 let response;try{response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+configuration.token,'Content-Type':'application/json','Idempotency-Key':'member-card-'+member.id+'-'+requestKey},body:JSON.stringify({from:configuration.from,to:[recipient],subject:'Your '+(member.gym_name||'membership')+' Digital ID card',...memberWelcomeContent(member,website),attachments:[{filename:member.public_id+'-gate-pass.png',content:Buffer.from(image).toString('base64')}]}),signal:AbortSignal.timeout(55000)});}catch{throw Object.assign(new Error('Email delivery status is unknown'),{code:'DELIVERY_UNKNOWN'});}
 if(!response.ok)throw Object.assign(new Error('Email provider rejected the card'),{code:response.status>=500||response.status===429?'DELIVERY_UNKNOWN':'EMAIL_REJECTED'});
 let sent;try{sent=await response.json();}catch{throw Object.assign(new Error('Email delivery status is unknown'),{code:'DELIVERY_UNKNOWN'});}if(!sent.id)throw Object.assign(new Error('Email delivery status is unknown'),{code:'DELIVERY_UNKNOWN'});return {accepted:true,messageId:sent.id};
}
export async function deliverSelectedCard(sql,user,member,token,body,options){
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}}),channel=body.deliveryChannel,error=deliveryError(channel,member);if(error)return reply({error},400);
 const whatsapp=options.configuration??whatsappConfiguration(),email=options.emailConfiguration??emailConfiguration();
 if(channel!=='email'&&!whatsapp)return reply({error:'WhatsApp delivery is not configured on the server'},503);
 if(channel!=='whatsapp'&&!email)return reply({error:'Email delivery is not configured on the server'},503);
 member.website_url=memberWebsiteUrl(whatsapp?.publicUrl||process.env.APP_URL);if(!member.website_url)return reply({error:'Configure APP_URL with the public member website'},503);
 const key=channel+'-'+body.requestKey;
 const [claimed]=await sql`INSERT INTO whatsapp_gate_pass_messages(member_id,requested_by,request_key,status) VALUES(${member.id},${user.id},${key},'sending') ON CONFLICT(requested_by,request_key) DO NOTHING RETURNING id`;
 if(!claimed){const [prior]=await sql`SELECT member_id,status,message_id FROM whatsapp_gate_pass_messages WHERE requested_by=${user.id} AND request_key=${key}`;if(prior?.member_id===member.id&&prior.status==='accepted'){try{return reply(JSON.parse(prior.message_id));}catch{}}return reply({error:'This delivery is already recorded. Check its status before sending again.'},409);}
 const result={accepted:false,partial:false,channels:{}};
 try{const image=await options.render(member,token);const selected=channel==='both'?['whatsapp','email']:[channel];await Promise.all(selected.map(async name=>{try{const sent=name==='whatsapp'?await (options.sendWhatsApp||sendGatePassToWhatsApp)(member,image,{configuration:whatsapp}):await (options.sendEmail||sendCardEmail)(member,image,key,{configuration:email});if(!sent?.messageId)throw Object.assign(new Error('Delivery status is unknown'),{code:'DELIVERY_UNKNOWN'});result.channels[name]={accepted:true,messageId:String(sent.messageId)};}catch(e){result.channels[name]={accepted:false,status:['EMAIL_REJECTED','UPLOAD_REJECTED','MESSAGE_REJECTED','INVALID_PHONE','NOT_CONFIGURED','CONFIGURATION'].includes(e.code)?'failed':'unknown',error:e.message};}}));const outcomes=Object.values(result.channels);result.accepted=outcomes.every(r=>r.accepted);result.partial=!result.accepted&&outcomes.some(r=>r.accepted);
 }catch{result.error='Unable to prepare the QR card';}
 if(!result.accepted&&!result.partial&&!result.error)result.error='Delivery failed. Check the provider status before sending again';
 const status=result.accepted||result.partial?'accepted':Object.values(result.channels).some(r=>r.status==='unknown')?'unknown':'failed';await sql`UPDATE whatsapp_gate_pass_messages SET status=${status},message_id=${JSON.stringify(result)} WHERE id=${claimed.id}`;return reply(result,result.accepted||result.partial?200:502);
}
