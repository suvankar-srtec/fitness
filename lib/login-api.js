import {subscriptionDenial} from './subscription-notice.mjs';
import {organizationRoleError} from './organization-access.mjs';
import {keepSessionCookie} from './session-cookie.mjs';
import {NextResponse} from 'next/server.js';
import {randomBytes} from 'node:crypto';
import {loginPhone} from './phone-auth.mjs';
import {verifyPassword,tokenHash} from './password.mjs';
import {sessionProfile} from './session-profile.mjs';
import {isMainSuperadmin} from './user-permissions.mjs';
import {normalizeLocationName} from './gym-locations.mjs';
import {memberProfile,memberAccessError} from './member-access.mjs';
import {withAuditActor} from './audit-database.mjs';

// One lookup/rate-limit round trip, then one authenticated session transaction.
export async function loginApi(request,sql,{memberOnly=false}={}){
 const started=performance.now(),timings=[];
 const reply=(body,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store','Server-Timing':[...timings,'total;dur='+(performance.now()-started).toFixed(1)].join(', ')}});
 const fail=(error,status,code)=>reply({error,...(code?{code}:{})},status);
 const body=await request.json();
 if(typeof body.password!=='string'||!body.password)return fail('Enter your login details and password',400);
 const userId=typeof body.userId==='string'?body.userId.trim():'',email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
 let root=userId.toLowerCase()==='sp00';const phone=userId||email?null:loginPhone(body.phone,body.country);
 if(email&&(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))return fail('Enter a valid email address',400);
 if(userId&&email)return fail('Choose one login method',400);
 if(userId&&!/^[a-zA-Z0-9-]{1,100}$/.test(userId))return fail('Enter a valid User ID',400);
 if(!userId&&!email&&!phone)return fail('Enter a valid mobile number',400);
 const key=tokenHash(userId?'id:'+userId.toLowerCase():email?'email:'+email:phone),lookupStarted=performance.now();
 const [lookup]=await sql`WITH rate AS (
  INSERT INTO login_attempts(key,attempts) VALUES(${key},1)
  ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN login_attempts.started_at<NOW()-INTERVAL '10 minutes' THEN 1 ELSE login_attempts.attempts+1 END,started_at=CASE WHEN login_attempts.started_at<NOW()-INTERVAL '10 minutes' THEN NOW() ELSE login_attempts.started_at END RETURNING attempts
 ), account AS (SELECT source_table,record_id FROM account_phone_registry WHERE phone=${phone}::text AND ${!email} UNION ALL SELECT 'users',id FROM users WHERE ${!!email} AND lower(trim(email))=${email} AND archived_at IS NULL UNION ALL SELECT 'members',id FROM members WHERE ${!!email} AND lower(trim(email))=${email} AND archived_at IS NULL)
 SELECT rate.attempts,(SELECT count(*)::integer FROM account) AS account_count,
 (SELECT to_jsonb(u)||jsonb_build_object('organization_access',CASE WHEN u.role='admin' THEN to_jsonb(u)->'organization_access' ELSE to_jsonb(g)->'organization_access' END,'employee_role_name',(SELECT name FROM employee_roles er WHERE er.id=u.employee_role_id AND er.admin_id=u.created_by),'subscription_active',gym_subscription_active(CASE WHEN u.role='admin' THEN u.id ELSE u.created_by END),'account_enabled',gym_account_enabled(u.id),'gym_logo',CASE WHEN u.role IN ('manager','supervisor') THEN g.gym_logo ELSE u.gym_logo END,'gym_name',CASE WHEN u.role IN ('manager','supervisor') THEN COALESCE(NULLIF(g.gym_name,''),g.name) ELSE u.gym_name END,'location_name',l.name,'owner_gym_phone',COALESCE(NULLIF(g.gym_phone,''),g.phone),'gym_email',g.email,'owner_gym_website',g.gym_website)
  FROM users u LEFT JOIN users g ON g.id=u.created_by AND g.role='admin' LEFT JOIN gym_locations l ON l.id=u.location_id
  WHERE (${root} AND u.public_id='sp00' AND u.role='superadmin') OR (${!root} AND (u.role IN ('admin','manager','supervisor') OR (${!!email} AND u.role='superadmin' AND u.public_id='sp00')) AND ((${!!userId} AND lower(u.public_id)=${userId.toLowerCase()}) OR (${!userId} AND (SELECT count(*) FROM account)=1 AND ((${!!email} AND lower(trim(u.email))=${email}) OR (${!email} AND u.phone=${phone}::text)) AND EXISTS(SELECT 1 FROM account a WHERE a.source_table='users' AND a.record_id=u.id))))) AS staff,
 (SELECT to_jsonb(m)||jsonb_build_object('organization_access',to_jsonb(g)->'organization_access','subscription_active',gym_subscription_active(m.admin_id),'valid_from',to_char(m.valid_from,'YYYY-MM-DD'),'valid_to',to_char(m.valid_to,'YYYY-MM-DD'),'gym_name',g.gym_name,'gym_logo',g.gym_logo,'gym_phone',COALESCE(NULLIF(g.gym_phone,''),g.phone),'gym_archived',g.archived_at)
  FROM members m JOIN users g ON g.id=m.admin_id WHERE ${!root} AND ((${!!userId} AND lower(m.public_id)=${userId.toLowerCase()}) OR (${!userId} AND (SELECT count(*) FROM account)=1 AND ((${!!email} AND lower(trim(m.email))=${email}) OR (${!email} AND m.phone=${phone}::text)) AND EXISTS(SELECT 1 FROM account a WHERE a.source_table='members' AND a.record_id=m.id)))) AS member
 FROM rate`;
 timings.push('lookup;dur='+(performance.now()-lookupStarted).toFixed(1));
 if(!lookup||lookup.attempts>30)return fail('Too many attempts. Try again in 10 minutes.',429);
 if(!userId&&lookup.account_count>1)return fail(email?'This email is linked to multiple accounts. Sign in with your User ID.':'This number is linked to multiple accounts. Sign in with your User ID.',409,'ACCOUNT_SELECTION_REQUIRED');
 const member=!!lookup.member,user=lookup.member||lookup.staff;
 if(email&&user&&!member&&isMainSuperadmin({role:user.role,userId:user.public_id}))root=true;
 if(!user||memberOnly&&!member||!member&&!user.account_enabled)return fail('Invalid login details or password',401);
 if(!root&&!user.password_ready)return fail('Verify your WhatsApp number and set your password first.',403,'PASSWORD_SETUP_REQUIRED');
 const passwordStarted=performance.now();
 if(!user.password||root&&!isMainSuperadmin({role:user.role,userId:user.public_id})||!await verifyPassword(body.password,user.password))return fail('Invalid mobile number or password',401);
 if(!root&&user.subscription_active===false)return reply(subscriptionDenial(user),403);
 const roleDenied=organizationRoleError({...user,role:member?'member':user.role});if(roleDenied)return reply(roleDenied,403);
 timings.push('password;dur='+(performance.now()-passwordStarted).toFixed(1));
 if(member){const denied=memberAccessError(user);if(denied)return reply(denied,403);}
 else if(['manager','supervisor'].includes(user.role)&&(!user.created_by||!user.location_id||!normalizeLocationName(user.location_name)||!user.gym_name))return fail('Ask your organization admin to assign your organization and location',403);
 const token=(member?'m.':'')+randomBytes(32).toString('hex'),sessionStarted=performance.now();
 const audited=withAuditActor(sql,{...user,role:member?'member':user.role});
 const [,inserted]=await audited.transaction([
  audited`DELETE FROM login_attempts WHERE key=${key}`,
  member?audited`INSERT INTO member_sessions(token_hash,user_id,phone,expires_at) SELECT ${tokenHash(token)},id,phone,'infinity'::timestamptz FROM members WHERE id=${user.id} AND phone=${user.phone} AND password=${user.password} AND password_ready=TRUE AND gym_member_enabled(id) AND gym_subscription_active(admin_id) RETURNING user_id`:
  audited`INSERT INTO sessions(token_hash,user_id,expires_at) SELECT ${tokenHash(token)},id,'infinity'::timestamptz FROM users WHERE id=${user.id} AND role=${user.role} AND password=${user.password} AND (${root} OR phone=${user.phone}::text AND password_ready=TRUE) AND created_by IS NOT DISTINCT FROM ${user.created_by||null}::integer AND location_id IS NOT DISTINCT FROM ${user.location_id||null}::integer AND gym_account_enabled(id) AND (${root} OR gym_subscription_active(CASE WHEN role='admin' THEN id ELSE created_by END)) RETURNING user_id`
 ]);
 if(!inserted.length)return fail('Account changed. Please sign in again.',403);
 timings.push('session;dur='+(performance.now()-sessionStarted).toFixed(1));
 const result=reply(member?memberProfile(user):sessionProfile(user));
 return keepSessionCookie(result,token);
}
