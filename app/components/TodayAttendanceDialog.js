'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {requestApi} from '../../lib/api-client.mjs';
import {isSilentCancellation} from '../../lib/silent-notices.mjs';

const time=value=>value?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}).format(new Date(value)):'-';
const columns=['ID','Name','Phone','Email','Location','Status','First in','Last out'];

export default function TodayAttendanceDialog({status,onClose}){
 const dialog=useRef(null),[sheet,setSheet]=useState(status),[data,setData]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{const element=dialog.current,previous=document.activeElement;element.showModal();return()=>{element.close();previous?.focus?.();};},[]);
 useEffect(()=>{
  let active=true;const controller=new AbortController();setData(null);setError('');
  requestApi('today-attendance?status='+sheet,'GET',undefined,{signal:controller.signal,silent:true})
   .then(value=>{if(active)setData(value);})
   .catch(e=>{if(active&&!isSilentCancellation(e))setError(e.message);});
  return()=>{active=false;controller.abort();};
 },[sheet,retry]);
 const current=data?.status===sheet?data:null;
 return createPortal(
  <dialog ref={dialog} className="today-attendance-dialog" aria-labelledby="today-attendance-title" onCancel={e=>{e.preventDefault();onClose();}}>
   <header><div><h2 id="today-attendance-title">Attendance today</h2><p>{current?.date||'Today'} · {sheet} members{current?' · '+current.count+' records':''}</p></div><button type="button" className="secondary" aria-label="Close attendance list" onClick={onClose}>Close</button></header>
   {error&&<p role="alert">{error} <button type="button" className="secondary" onClick={()=>setRetry(v=>v+1)}>Retry</button></p>}
   <div className="attendance-sheet-scroll" tabIndex={0} role="region" aria-label={sheet+' attendance sheet'} aria-busy={!current&&!error}>
    <table className="attendance-sheet"><caption className="attendance-sheet-caption">{sheet} members today</caption><thead>
     <tr className="attendance-sheet-letters" aria-hidden="true"><th>#</th>{columns.map((column,index)=><th key={column}>{String.fromCharCode(65+index)}</th>)}</tr>
     <tr><th scope="col">No.</th>{columns.map(column=><th scope="col" key={column}>{column}</th>)}</tr>
    </thead><tbody>
     {current?.members.map((member,index)=><tr key={member.id}><th scope="row">{index+1}</th><td>{member.memberId}</td><td>{member.name}</td><td>{member.phone||'-'}</td><td>{member.email||'-'}</td><td>{member.location||'Unassigned'}</td><td><span className="attendance-sheet-status" data-status={sheet}>{sheet}</span></td><td>{time(member.firstIn)}</td><td>{time(member.lastOut)}</td></tr>)}
     {!current&&!error&&<tr><td colSpan={9} className="attendance-sheet-message" role="status">Loading members...</td></tr>}
     {current&&!current.members.length&&<tr><td colSpan={9} className="attendance-sheet-message">No {sheet.toLowerCase()} members today.</td></tr>}
    </tbody></table>
   </div>
   <footer className="attendance-sheet-footer"><div className="attendance-sheet-tabs" role="group" aria-label="Attendance sheets">{['Present','Absent'].map(value=><button type="button" key={value} aria-pressed={sheet===value} onClick={()=>{setData(null);setSheet(value);}}>{value}</button>)}</div><span>{current?current.count+' records':'Attendance register'}</span></footer>
  </dialog>,document.body);
}
