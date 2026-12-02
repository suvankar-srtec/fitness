// Expected navigation cancellations are control flow, never user-facing errors.
export function isSilentCancellation(value){
 if(value&&typeof value==='object'){if(value.code==='REQUEST_CANCELLED')return true;if(value.status||value.code)return false;if(value.name==='AbortError')return true;value=value.message;}
 if(typeof value!=='string')return false;
 const text=value.trim().replace(/^Error:\s*/i,'').replace(/\s+/g,' ');
 return /^(?:Screen changed|Request cancel(?:led|ed)|This operation was aborted|The operation was aborted|The user aborted a request|signal is aborted without reason)[.!]?(?: Retry)?$/i.test(text);
}
