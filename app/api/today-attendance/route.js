import {NextResponse} from 'next/server';
import {database} from '../../../lib/db';
import {todayAttendanceReadApi} from '../../../lib/today-attendance-read-api.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request){const started=performance.now();let status=503;try{const response=await todayAttendanceReadApi(request,database());status=response.status;return response;}catch(error){console.error('Attendance read failed',{name:error.name,code:error.code});return NextResponse.json({error:'Unable to load attendance. Please retry.'},{status:503,headers:{'Cache-Control':'no-store'}});}finally{console.info('FITNESS_API_LATENCY '+JSON.stringify({action:'today-attendance',method:'GET',status,durationMs:Math.round(performance.now()-started)}));}}
