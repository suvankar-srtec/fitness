import {renewalDates} from './advance-renewal.mjs';
import {NextResponse} from 'next/server.js';
const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function commerceApi(action,req,u,sql){
 const member=u.role==='member',staff=['admin','manager','superadmin'].includes(u.role);
 if(!member&&!staff)return reply({error:'Access denied'},403);
 const gym=member?u.admin_id:u.role==='manager'?u.created_by:u.id,branch=u.role==='manager'?u.location_id:null;
 if(action==='supplement-image'){
  if(req.method!=='GET')return reply({error:'Method not allowed'},405);
  const [p]=await sql`SELECT image FROM gym_supplements WHERE id=${Number(new URL(req.url).searchParams.get('id'))||0} AND admin_id=${gym} AND NOT archived`;
  return p?.image?new Response(Buffer.from(p.image,'base64'),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'}}):reply({error:'Image not found'},404);
 }
 if(action==='payment-info'){

  if(req.method!=='GET')return reply({error:'Method not allowed'},405);
  const id=member?u.id:Number(new URL(req.url).searchParams.get('memberId'));
  if(!Number.isInteger(id)||id<1)return reply({error:'Select member'},400);
  const [target]=await sql`SELECT m.name,m.phone,m.public_id AS "memberId",g.gym_name,g.gym_address,g.gym_phone,g.gym_website,g.gym_gst_number,g.gym_gst_rate,g.gym_logo,g.email AS gym_email,p.name AS renewal_plan,p.amount AS renewal_amount,p.duration_days AS renewal_days,to_char(m.valid_to,'YYYY-MM-DD') AS renewal_end,
   COALESCE((SELECT jsonb_agg(x ORDER BY x.id DESC) FROM (SELECT id,plan_name,amount,paid,amount-paid AS due,valid_from,valid_to,duration_months,trainer_included,renewal_kind,addon_name,addon_amount,discount_amount,custom_fields,plan_items FROM membership_assignments WHERE member_id=m.id) x),'[]'::jsonb) AS memberships,
   COALESCE((SELECT jsonb_agg(x ORDER BY x.id DESC) FROM (SELECT pay.id,pay.assignment_id,pay.amount,pay.method,to_char(pay.paid_on,'YYYY-MM-DD') AS paid_on,a.plan_name FROM membership_payments pay JOIN membership_assignments a ON a.id=pay.assignment_id WHERE a.member_id=m.id) x),'[]'::jsonb) AS payments,
   COALESCE((SELECT jsonb_agg(x ORDER BY x.id DESC) FROM (SELECT id,items,amount,method,paid_at,created_at FROM supplement_orders WHERE member_id=m.id) x),'[]'::jsonb) AS orders,
   COALESCE((SELECT jsonb_agg(x) FROM (SELECT c.product_id,c.quantity,sp.name,sp.price FROM supplement_cart c JOIN gym_supplements sp ON sp.id=c.product_id WHERE c.member_id=m.id AND sp.admin_id=m.admin_id AND NOT sp.archived) x),'[]'::jsonb) AS cart
   FROM members m JOIN users g ON g.id=m.admin_id LEFT JOIN plans p ON p.id=m.plan_id AND NOT p.archived
   WHERE m.id=${id} AND (${u.role}='superadmin' OR m.admin_id=${gym}) AND (${!branch} OR m.location_id=${branch})`;
  if(!target)return reply({error:'Member not found'},404);
  return reply({member:{name:target.name,phone:target.phone,memberId:target.memberId},gym:{name:target.gym_name,address:target.gym_address,phone:target.gym_phone,website:target.gym_website,logo:target.gym_logo,email:target.gym_email,gstNumber:target.gym_gst_number,gstRate:Number(target.gym_gst_rate||0)},memberships:target.memberships||[],payments:target.payments||[],orders:target.orders||[],cart:target.cart||[],renewal:target.renewal_plan&&Number(target.renewal_amount)>0?{plan:target.renewal_plan,amount:target.renewal_amount,...renewalDates(target.renewal_end,target.renewal_days)}:null});
 }
 if(action==='product-inventory'){
  if(!['admin','manager'].includes(u.role))return reply({error:'Access denied'},403);
  if(req.method!=='POST')return reply({error:'Method not allowed'},405);
  const b=await req.json(),quantity=Number(b.quantity),id=Number(b.productId);
  if(!Number.isInteger(quantity)||quantity<1||quantity>1000000||!Number.isInteger(id)||id<1)return reply({error:'Enter a valid stock quantity'},400);
  const [,rows]=await sql.transaction([sql`SELECT pg_advisory_xact_lock(9358,${gym})`,sql`UPDATE gym_supplements SET stock=COALESCE(stock,0)+${quantity} WHERE id=${id} AND admin_id=${gym} AND NOT archived RETURNING id,stock`]);
  return rows.length?reply(rows[0]):reply({error:'Product not found'},404);
 }
 if(action==='supplements'){
  if(req.method==='GET')return reply(await sql`SELECT id,name,description,price,stock,CASE WHEN image IS NOT NULL THEN '/api/supplement-image?id='||id||'&v='||md5(COALESCE(image,'')) ELSE NULL END AS "imageUrl" FROM gym_supplements WHERE admin_id=${gym} AND NOT archived ORDER BY id DESC`);
  if(!['admin','manager'].includes(u.role))return reply({error:'Access denied'},403);
  const b=await req.json();
  if(['POST','PATCH'].includes(req.method)){
   if(req.method==='PATCH'&&(!Number.isInteger(b.id)||b.id<1))return reply({error:'Invalid product'},400);
   const price=Number(b.price);if(typeof b.name!=='string'||!b.name.trim()||b.name.length>100||!Number.isFinite(price)||price<=0||price>99999999||typeof b.description!=='string'||b.description.length>1000)return reply({error:'Enter a name, description and valid price'},400);
   const stock=Number(b.stock??0);if(req.method==='POST'&&(!Number.isInteger(stock)||stock<0||stock>1000000))return reply({error:'Enter a valid opening stock'},400);
   let image=null;try{image=await (await import('./member-picture.mjs')).normalizeMemberPicture(b.image);}catch{return reply({error:'Choose a valid JPG, PNG or WebP image up to 2 MB'},400);}
   if(req.method==='PATCH'){const [row]=await sql`UPDATE gym_supplements SET name=${b.name.trim()},description=${b.description},price=${price.toFixed(2)},image=CASE WHEN ${b.image!==undefined} THEN ${image}::text ELSE image END WHERE id=${b.id} AND admin_id=${gym} AND NOT archived RETURNING id`;return row?reply(row):reply({error:'Product not found'},404);}
   const [row]=await sql`INSERT INTO gym_supplements(admin_id,name,description,price,stock,image) VALUES(${gym},${b.name.trim()},${b.description},${price.toFixed(2)},${stock},${image}) RETURNING id`;return reply(row,201);
  }
  if(req.method==='DELETE'){const rows=await sql`UPDATE gym_supplements SET archived=TRUE WHERE id=${Number(b.id)||0} AND admin_id=${gym} RETURNING id`;return rows.length?reply({ok:true}):reply({error:'Product not found'},404);}
 }
 if(action==='supplement-cart'&&(member||['admin','manager'].includes(u.role))){
  if(req.method==='GET'){
   const id=member?u.id:Number(new URL(req.url).searchParams.get('memberId'));
   if(!Number.isInteger(id)||id<1)return reply({error:'Select a member'},400);
   const [target]=await sql`SELECT id FROM members WHERE id=${id} AND admin_id=${gym} AND (${!branch} OR location_id=${branch}) AND archived_at IS NULL`;
   if(!target)return reply({error:'Member not found'},404);
   return reply(await sql`SELECT c.product_id,c.quantity,p.name,p.price FROM supplement_cart c JOIN gym_supplements p ON p.id=c.product_id WHERE c.member_id=${id} AND p.admin_id=${gym} AND NOT p.archived ORDER BY p.name,c.product_id`);
  }

  if(req.method!=='POST')return reply({error:'Method not allowed'},405);
  const b=await req.json(),quantity=Number(b.quantity),id=Number(b.productId),cartMemberId=member?u.id:Number(b.memberId);
  if(!Number.isInteger(cartMemberId)||cartMemberId<1)return reply({error:'Select a member'},400);
  if(!member){const [target]=await sql`SELECT id FROM members WHERE id=${cartMemberId} AND admin_id=${gym} AND (${!branch} OR location_id=${branch}) AND archived_at IS NULL`;if(!target)return reply({error:'Member not found'},404);}
  if(!Number.isInteger(quantity)||quantity<0||quantity>99||!Number.isInteger(id))return reply({error:'Invalid quantity'},400);
  if(quantity===0){await sql`DELETE FROM supplement_cart WHERE member_id=${cartMemberId} AND product_id=${id}`;return reply({ok:true});}
  const rows=await sql`INSERT INTO supplement_cart(member_id,product_id,quantity) SELECT ${cartMemberId},id,${quantity} FROM gym_supplements WHERE id=${id} AND admin_id=${gym} AND NOT archived AND (stock IS NULL OR stock>=${quantity}) ON CONFLICT(member_id,product_id) DO UPDATE SET quantity=excluded.quantity RETURNING product_id`;
  return rows.length?reply({ok:true}):reply({error:'Product unavailable'},404);
 }
 if(action==='supplement-orders'){
  if(req.method==='GET'&&staff)return reply(await sql`SELECT o.*,m.name,m.public_id AS "memberId" FROM supplement_orders o JOIN members m ON m.id=o.member_id WHERE (${u.role}='superadmin' OR o.admin_id=${gym}) AND (${!branch} OR m.location_id=${branch}) ORDER BY o.id DESC`);
  if(req.method==='POST'&&(member||['admin','manager'].includes(u.role))){
   const b=await req.json(),cartMemberId=member?u.id:Number(b.memberId);
   if(!Number.isInteger(cartMemberId)||cartMemberId<1)return reply({error:'Select a member'},400);
   if(!member){const [target]=await sql`SELECT id FROM members WHERE id=${cartMemberId} AND admin_id=${gym} AND (${!branch} OR location_id=${branch}) AND archived_at IS NULL`;if(!target)return reply({error:'Member not found'},404);}if(typeof b.requestKey!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(b.requestKey))return reply({error:'Invalid request'},400);
   if(!member&&!['Cash','Online'].includes(b.method))return reply({error:'Select Cash or Online for the full purchase amount'},400);
   const [,rows]=await sql.transaction([sql`SELECT pg_advisory_xact_lock(9357,${cartMemberId}),pg_advisory_xact_lock(9358,${gym})`,sql`WITH contents AS (SELECT c.product_id,c.quantity,p.name,p.price,p.stock FROM supplement_cart c JOIN gym_supplements p ON p.id=c.product_id WHERE c.member_id=${cartMemberId} AND p.admin_id=${gym} AND NOT p.archived), added AS (INSERT INTO supplement_orders(member_id,admin_id,items,amount,request_key,method,paid_at,paid_by) SELECT ${cartMemberId},${gym},jsonb_agg(jsonb_build_object('productId',product_id,'name',name,'quantity',quantity,'price',price)),sum(quantity*price),${b.requestKey},${member?null:b.method},CASE WHEN ${!member} THEN now() ELSE NULL END,${member?null:u.id}::integer FROM contents HAVING count(*)>0 AND bool_and(stock IS NULL OR stock>=quantity) AND NOT EXISTS(SELECT 1 FROM supplement_orders WHERE member_id=${cartMemberId} AND request_key=${b.requestKey}) ON CONFLICT DO NOTHING RETURNING id), deducted AS (UPDATE gym_supplements p SET stock=p.stock-c.quantity FROM contents c WHERE p.id=c.product_id AND p.stock IS NOT NULL AND EXISTS(SELECT 1 FROM added) RETURNING p.id), cleared AS (DELETE FROM supplement_cart WHERE member_id=${cartMemberId} AND EXISTS(SELECT 1 FROM added)) SELECT id FROM added UNION ALL SELECT id FROM supplement_orders WHERE member_id=${cartMemberId} AND request_key=${b.requestKey}`]);
   return rows.length?reply(rows[0],201):reply({error:'Cart is empty or requested stock is unavailable'},400);
  }
  if(req.method==='PATCH'&&['admin','manager'].includes(u.role)){
   const b=await req.json();if(!['Cash','Online'].includes(b.method))return reply({error:'Select Cash or Online'},400);
   const rows=await sql`UPDATE supplement_orders o SET method=${b.method},paid_at=now(),paid_by=${u.id} FROM members m WHERE o.id=${Number(b.id)||0} AND o.member_id=m.id AND o.admin_id=${gym} AND (${!branch} OR m.location_id=${branch}) AND o.paid_at IS NULL RETURNING o.id`;
   return rows.length?reply({ok:true}):reply({error:'Order unavailable or already paid'},409);
  }
 }
 return reply({error:'Method not allowed'},405);
}
