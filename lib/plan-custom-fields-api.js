import {NextResponse} from 'next/server.js';
export async function planCustomFieldsApi(request,user,sql){
 const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
 if(!['admin','manager','superadmin'].includes(user.role))return reply({error:'Access denied'},403);
 if(user.role==='manager'&&!user.location_id)return reply({error:'Assigned location required'},403);
 const body=request.method==='POST'?await request.json():{},query=new URL(request.url).searchParams;
 const adminId=user.role==='superadmin'?Number(body.adminId??query.get('adminId')):user.role==='manager'?user.created_by:user.id;
 if(!Number.isInteger(adminId)||adminId<1)return reply({error:'Select an organization'},400);
 if(request.method==='GET')return reply(await sql`SELECT id,label FROM plan_custom_fields WHERE admin_id=${adminId} ORDER BY id`);
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 if(user.role==='manager')return reply({error:'Only an organization admin can create fields'},403);
 const label=typeof body.label==='string'?body.label.trim():'';if(!label||label.length>60)return reply({error:'Enter a field name up to 60 characters'},400);
 const [field]=await sql`INSERT INTO plan_custom_fields(admin_id,label) SELECT id,${label} FROM users WHERE id=${adminId} AND role='admin' AND archived_at IS NULL AND (SELECT count(*) FROM plan_custom_fields WHERE admin_id=${adminId})<20 ON CONFLICT(admin_id,lower(label)) DO UPDATE SET label=plan_custom_fields.label RETURNING id,label`;
 return field?reply(field,201):reply({error:'Field limit reached or organization unavailable'},409);
}
