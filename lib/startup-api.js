import {adminRecentActivity} from './admin-recent-activity.js';
import {keepSessionCookie} from './session-cookie.mjs';
import {NextResponse} from 'next/server.js';
import {resolveSessionAccess} from './session-read-api.js';
import {workspaceApi} from './workspace-api.js';
export async function startupApi(request,sql){
 const started=performance.now(),session=await resolveSessionAccess(request,sql);
 if(session.error){const {status,...body}=session;return NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});}
 const native=new URL(request.url).searchParams.get('native')==='1';
 const {user,profile}=session,encoder=new TextEncoder();let cancelled=false;
 const stream=new ReadableStream({
  async start(controller){
   const emit=message=>{if(!cancelled)controller.enqueue(encoder.encode(JSON.stringify(message)+'\n'));};
   emit({type:'profile',data:profile});
   try{
    const reads=[];
    if(['admin','manager','superadmin'].includes(user.role))reads.push((async()=>{
     try{const response=await workspaceApi(request,user,sql),data=await response.json();emit(response.ok?{type:'workspace',data}:{type:'error',resource:'workspace',error:data.error,status:response.status,code:data.code});}
     catch{emit({type:'error',resource:'workspace',error:'Unable to load workspace data. Please retry.',status:503});}
    })());
    if(native&&['admin','manager'].includes(user.role))reads.push((async()=>{
     try{const response=await adminRecentActivity(request,user,sql),data=await response.json();emit(response.ok?{type:'activity',data}:{type:'error',resource:'activity',error:data.error,status:response.status,code:data.code});}
     catch{emit({type:'error',resource:'activity',error:'Unable to load dashboard activity. Please retry.',status:503});}
    })());
    await Promise.all(reads);
   }
   finally{if(!cancelled)controller.close();}
  },cancel(){cancelled=true;}
 });
 return keepSessionCookie(new NextResponse(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no','Server-Timing':'session;dur='+(performance.now()-started).toFixed(1)}}),request.cookies.get('session')?.value);
}
