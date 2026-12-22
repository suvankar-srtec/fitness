import {NextResponse} from 'next/server.js';
export async function deleteMember(request,user,sql){
 const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
 if(!['admin','manager'].includes(user.role))return reply({error:'Organization staff access required'},403);
 const gym=user.role==='manager'?user.created_by:user.id,branch=user.role==='manager'?user.location_id:null;
 if(user.role==='manager'&&(!gym||!branch))return reply({error:'Assigned location required'},403);
 const body=await request.json();if(!Number.isInteger(body.id)||body.id<1)return reply({error:'Invalid member'},400);
 // The member update trigger revokes sessions and OTPs; do not delete them again in this statement.
 const [removed]=await sql`UPDATE members SET archived_at=NOW(),status='Inactive' WHERE id=${body.id} AND admin_id=${gym} AND archived_at IS NULL AND (${!branch} OR location_id=${branch}) RETURNING id`;
 return removed?reply({ok:true}):reply({error:'Member not found'},404);
}
