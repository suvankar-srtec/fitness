'use client';
import {Children,isValidElement,useEffect,useRef,useState} from 'react';
import styles from './MessagePopup.module.css';
import {digigraptekSupport,isSubscriptionNotice} from '../../lib/subscription-notice.mjs';
import {isTransientConnectionMessage} from '../../lib/recovery-utils.mjs';
import {isSilentCancellation} from '../../lib/silent-notices.mjs';
const eventName='gym-message';
export function showMessage(message,options={}){if(!message||isSilentCancellation(message))return;if(isTransientConnectionMessage(String(message))){window.dispatchEvent(new Event('gym-connection-issue'));return;}window.dispatchEvent(new CustomEvent(eventName,{detail:{message:String(message),code:options.code,organizationName:options.organizationName}}));}
export function confirmMessage(message){return new Promise(resolve=>window.dispatchEvent(new CustomEvent(eventName,{detail:{message,resolve}})));}
function textContent(value){return Children.toArray(value).map(child=>isValidElement(child)?textContent(child.props.children):String(child)).join(' ').trim();}
export function MessageNotice({children}){
 const message=textContent(children);
 useEffect(()=>{if(message&&!isSilentCancellation(message)){if(isTransientConnectionMessage(message))window.dispatchEvent(new Event('gym-connection-issue'));else window.dispatchEvent(new CustomEvent(eventName,{detail:{message,content:children}}));}},[message]);
 return isTransientConnectionMessage(message)?<p role="status">Reconnecting. Your data will update automatically.</p>:null;
}
export default function MessagePopup(){
 const [messages,setMessages]=useState([]);
 const dialog=useRef(null),returnFocus=useRef(null);
 const active=messages[0];
 const subscription=!active?.resolve&&isSubscriptionNotice(active?.message,active?.code);
 useEffect(()=>{
  const enqueue=event=>{const item=event.detail;if(!item?.message||!item.resolve&&isSilentCancellation(item))return;if(!item.resolve&&isTransientConnectionMessage(String(item.message))){window.dispatchEvent(new Event('gym-connection-issue'));return;}setMessages(previous=>{const existing=!item.resolve&&previous.find(entry=>entry.message===item.message&&(!entry.organizationName||!item.organizationName||entry.organizationName===item.organizationName));if(!existing)return [...previous,item];if(item.organizationName&&!existing.organizationName)return previous.map(entry=>entry===existing?{...entry,organizationName:item.organizationName}:entry);return previous;});};
  let validating=false;
  const invalid=event=>{event.preventDefault();if(validating)return;validating=true;queueMicrotask(()=>{validating=false;});const input=event.target;window.dispatchEvent(new CustomEvent(eventName,{detail:{message:input.validationMessage,target:input}}));};
  window.addEventListener(eventName,enqueue);document.addEventListener('invalid',invalid,true);
  return()=>{window.removeEventListener(eventName,enqueue);document.removeEventListener('invalid',invalid,true);};
 },[]);
 useEffect(()=>{if(active&&!dialog.current.open){returnFocus.current=document.activeElement;dialog.current.showModal();}else if(!active&&dialog.current.open){dialog.current.close();returnFocus.current?.focus?.();}},[active]);
 function dismiss(confirmed=false){active?.resolve?.(confirmed);if(active?.target)returnFocus.current=active.target;setMessages(previous=>previous.slice(1));}
 return <dialog ref={dialog} className={styles.popup+(subscription?' '+styles.subscription:'')} aria-labelledby="app-message-title" aria-describedby="app-message-body" onCancel={event=>{event.preventDefault();dismiss();}}>{subscription?<><div className={styles.subscriptionHero}><span aria-hidden="true">Oops!</span><button type="button" className={styles.subscriptionClose} aria-label="Close message" onClick={()=>dismiss()}>&times;</button></div><div className={styles.subscriptionContent}>{active?.organizationName&&<p className={styles.subscriptionCompany}>{active.organizationName}</p>}<h2 id="app-message-title">Subscription has expired</h2><p id="app-message-body">Please contact <strong>Digigraptek</strong> to renew your subscription.</p><div className={styles.supportContacts}><a href={'tel:'+digigraptekSupport.phone} aria-label={'Call Digigraptek at '+digigraptekSupport.phoneLabel}>{digigraptekSupport.phoneLabel}</a><a href={'mailto:'+digigraptekSupport.email}>{digigraptekSupport.email}</a></div><button type="button" className={styles.subscriptionDone} onClick={()=>dismiss()} autoFocus>OK, got it</button></div></>:<><header><span className={styles.icon} aria-hidden="true">i</span><h2 id="app-message-title">{active?.resolve?'Confirm action':'Message'}</h2><button type="button" className={styles.close} aria-label="Close message" onClick={()=>dismiss()}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div id="app-message-body" className={styles.body}>{active?.content||active?.message}</div><footer>{active?.resolve&&<button type="button" className={styles.cancel} onClick={()=>dismiss()}>Cancel</button>}<button type="button" onClick={()=>dismiss(true)} autoFocus>{active?.resolve?'Confirm':'OK'}</button></footer></>}</dialog>;
}
