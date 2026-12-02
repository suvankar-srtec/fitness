'use client';
import {MessageNotice,showMessage} from './MessagePopup';

import {useEffect,useRef,useState} from 'react';
import PhoneInput from './PhoneInput';
import {requestApi} from '../../lib/api-client.mjs';
import {normalizeWhatsAppPhone} from '../../lib/whatsapp.mjs';
function Secret({name,placeholder,autoComplete='new-password'}){const [visible,setVisible]=useState(false);return <div className="password-field"><input name={name} aria-label={placeholder} placeholder={placeholder} type={visible?'text':'password'} autoComplete={autoComplete} required/><button type="button" className="password-toggle" aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} onClick={()=>setVisible(!visible)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{visible&&<path d="m3 3 18 18"/>}</svg></button></div>;}
export default function LoginPanel({onSignIn,error,onClearError,busy:signingIn}){
 const inFlight=useRef(false);
 const [nativeApp,setNativeApp]=useState(false);
 useEffect(()=>{setNativeApp(navigator.userAgent.includes('MembershipAndroid/')||navigator.userAgent.includes('MembershipIOS/'));},[]);
 const [channel,setChannel]=useState('whatsapp'),[mode,setMode]=useState('login'),[root,setRoot]=useState(false),[phone,setPhone]=useState(null),[challenge,setChallenge]=useState(null),[resetToken,setResetToken]=useState(null),[localError,setLocalError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[cooldown,setCooldown]=useState(0);
 useEffect(()=>{if(new URLSearchParams(window.location.search).get('setup')==='1')setMode('setup');},[]);
 useEffect(()=>{if(!cooldown)return;const timer=setTimeout(()=>setCooldown(value=>Math.max(0,value-1)),1000);return()=>clearTimeout(timer);},[cooldown]);
 function change(next){setMode(next);setLocalError('');setNotice('');setChallenge(null);setResetToken(null);onClearError?.();}
 async function requestCode(data){const result=await requestApi('otp-request','POST',data);setPhone(data);setChallenge(result.challengeId);setMode('otp');setCooldown(result.resendAfter||60);setNotice(result.message||'');}
 async function submit(event){event.preventDefault();if(inFlight.current)return;inFlight.current=true;const data=Object.fromEntries(new FormData(event.currentTarget));setLocalError('');setNotice('');onClearError?.();setBusy(true);try{
  if(mode==='login'){if(!root)setPhone({phone:data.phone,country:data.country});await onSignIn(data);}
  else if(mode==='setup')await requestCode({...data,channel});
  else if(mode==='otp'){const result=await requestApi('otp-verify','POST',{challengeId:challenge,code:data.code});setResetToken(result.resetToken);setMode('password');}
  else{await requestApi('otp-set-password','POST',{challengeId:challenge,resetToken,password:data.password,confirmPassword:data.confirmPassword});setMode('login');setChallenge(null);setResetToken(null);setNotice('Password saved. Sign in with your mobile number or User ID.');}
 }catch(error){if(['MEMBERSHIP_EXPIRED','MEMBER_INACTIVE','SUBSCRIPTION_EXPIRED'].includes(error.code)){showMessage(error.message);setLocalError('');return;}setLocalError(error.message);if(error.code==='ACCOUNT_SELECTION_REQUIRED')setRoot(true);if(error.code==='PASSWORD_SETUP_REQUIRED'){setRoot(false);setMode('setup');}}finally{inFlight.current=false;setBusy(false);}}
 async function resend(){if(inFlight.current)return;inFlight.current=true;setBusy(true);setLocalError('');try{await requestCode({...phone,challengeId:challenge});}catch(error){setLocalError(error.message);}finally{inFlight.current=false;setBusy(false);}}
 const disabled=busy||signingIn;
 return <div className={'login-page'+(nativeApp?' native-login-page':'')+(mode!=='login'?' verification-page':'')}><div className="login-ambient" aria-hidden="true"/><section data-card-surface="" className="login-panel"><header className="login-panel-header"><h1 className="system-title"><span>Membership Management</span><span>System</span></h1></header><form key={mode+String(root)} className={'login-form phone-login-form '+(mode!=='login'?'verification-form':'')} onSubmit={submit}>
 {mode!=='login'&&<div className="verification-symbol" aria-hidden="true"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></div>}{mode==='setup'&&<div className="verification-tabs" role="group" aria-label="OTP delivery">{[['whatsapp','Phone'],['email','Email']].map(([value,label])=><button key={value} type="button" aria-pressed={channel===value} onClick={()=>{setChannel(value);setLocalError('');}}><span aria-hidden="true">{channel===value?'✓':value==='email'?'@':'☎'}</span>{label}</button>)}</div>}{mode!=='login'&&<h2>{mode==='setup'?'Set your password':mode==='otp'?(channel==='email'?'Email verification':'WhatsApp verification'):'Choose your password'}</h2>}
 {mode==='login'&&<div className="login-methods" role="group" aria-label="Login method">{[[false,'Mobile number'],[true,'User ID']].map(([value,label])=><button key={label} type="button" aria-pressed={root===value} disabled={disabled} onClick={()=>{setRoot(value);change('login');}}>{label}</button>)}</div>}
 {(mode==='setup'&&channel==='whatsapp'||mode==='login')&&(root&&mode==='login'?<input name="userId" placeholder="User ID" aria-label="User ID" autoComplete="username" required/>:<PhoneInput key={mode+String(root)} id="loginPhone" placeholder="Mobile number" defaultValue={phone?normalizeWhatsAppPhone(phone.phone,phone.country)||'':''}/>)}
 {mode==='setup'&&<input name="userId" placeholder="User ID (required for shared phone or email)" aria-label="User ID for password recovery" autoComplete="username"/>}
 {mode==='setup'&&channel==='email'&&<input type="email" name="email" aria-label="Registered email address" placeholder="Registered email address" autoComplete="email" required maxLength={254}/>}

 {mode==='login'&&<Secret name="password" placeholder="Password" autoComplete="current-password"/>}
 {mode==='otp'&&<input className="verification-code" name="code" aria-label="Verification code" placeholder="Six-digit OTP" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required autoFocus/>}
 {mode==='password'&&<><Secret name="password" placeholder="New password"/><Secret name="confirmPassword" placeholder="Confirm password"/></>}
 {(localError||error)&&<MessageNotice>{localError||error}</MessageNotice>}{notice&&<MessageNotice>{notice}</MessageNotice>}
 <button className="login-submit" disabled={disabled}>{disabled?'Please wait...':mode==='login'?'Sign in':mode==='setup'?(channel==='email'?'Send Email OTP':'Send WhatsApp OTP'):mode==='otp'?'Verify OTP':'Save password'}</button>
 {mode==='login'?<div className="login-links"><button type="button" disabled={disabled} onClick={()=>change('setup')}>{root?'Forgot password?':'Set / reset password'}</button></div>:<div className="login-links">{mode==='otp'&&<button type="button" onClick={resend} disabled={disabled||cooldown>0}>{cooldown?'Resend OTP in '+cooldown+'s':'Resend OTP'}</button>}<button type="button" disabled={disabled} onClick={()=>change('login')}>Back to login</button></div>}
 </form></section><footer className="login-footer"><span>Version 1.0.0</span><span>Powered by Digigraptek</span></footer></div>;
}
