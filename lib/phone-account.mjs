import {normalizeEmail} from './email-otp.mjs';
import {loginPhone,validAuthToken} from './phone-auth.mjs';
import {tokenHash} from './password.mjs';

// Shared contacts require an exact public ID. Never return
// account existence or account type to the unauthenticated browser.
export async function resolvePhoneAccount(action,body,sql){
 if(action==='login'||action==='otp-request'){
  if(action==='login'&&typeof body.userId==='string'&&body.userId.trim().toLowerCase()==='sp00')return 'staff';
  const phone=loginPhone(body.phone,body.country);
  if(!phone)return 'staff';
  const accounts=body.userId?await sql`SELECT r.source_table FROM account_phone_registry r LEFT JOIN users u ON r.source_table='users' AND r.record_id=u.id LEFT JOIN members m ON r.source_table='members' AND r.record_id=m.id WHERE r.phone=${phone} AND lower(COALESCE(u.public_id,m.public_id))=${String(body.userId).trim().toLowerCase()} LIMIT 2`:await sql`SELECT source_table FROM account_phone_registry WHERE phone=${phone} LIMIT 2`;
  if(accounts.length>1)return 'ambiguous';
  const account=accounts.length===1?accounts[0]:null;
  return account?.source_table==='members'?'member':'staff';
 }
 if(validAuthToken(body.challengeId)){
  const [challenge]=await sql`SELECT challenge_hash FROM member_otp_challenges WHERE challenge_hash=${tokenHash(body.challengeId)}`;
  if(challenge)return 'member';
 }
 return 'staff';
}

export async function resolveEmailOtpAccount(body,sql){
 const email=normalizeEmail(body.email);if(!email)return null;
 const rows=await sql`SELECT r.phone,r.source_table,u.public_id FROM account_phone_registry r JOIN users u ON r.source_table='users' AND r.record_id=u.id WHERE lower(trim(u.email))=${email} AND (${!body.userId} OR lower(u.public_id)=${String(body.userId||'').trim().toLowerCase()}) AND gym_account_enabled(u.id) AND (u.role IN ('admin','manager','supervisor') OR u.role='superadmin' AND u.public_id='sp00') UNION ALL SELECT r.phone,r.source_table,m.public_id FROM account_phone_registry r JOIN members m ON r.source_table='members' AND r.record_id=m.id WHERE lower(trim(m.email))=${email} AND (${!body.userId} OR lower(m.public_id)=${String(body.userId||'').trim().toLowerCase()}) AND gym_member_account_enabled(m.id) LIMIT 2`;
 return rows.length>1?{ambiguous:true}:rows[0]||null;
}
