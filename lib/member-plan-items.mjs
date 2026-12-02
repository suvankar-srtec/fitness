import {planDiscount} from './plan-discount.mjs';
import {memberToday,membershipEndDate} from './members.mjs';
export async function priceMemberPlans(sql,adminId,items,{primaryId,existing=[]}={}){
 if(!Array.isArray(items)||!items.length||items.length>20)return {error:'Select between one and twenty plans'};
 const ids=items.map(row=>Number(row?.planId));if(ids.some(id=>!Number.isInteger(id)||id<1)||new Set(ids).size!==ids.length||Number(primaryId)!==ids[0])return {error:'Select a different available plan in each row'};
 const catalog=await sql`SELECT id,name,amount,duration_days,archived FROM plans WHERE admin_id=${adminId} AND id=ANY(${ids}::integer[])`;
 const rows=[];for(const [index,input] of items.entries()){const plan=catalog.find(p=>Number(p.id)===Number(input.planId)),old=existing.find(p=>Number(p.planId)===Number(input.planId));if(!plan||plan.amount==null||plan.archived&&!old||!Number.isInteger(Number(plan.duration_days))||Number(plan.duration_days)<1)return {error:'Select an available plan with a valid duration'};const price=planDiscount(plan.amount,input.discountAmount??0);if(!price)return {error:'Each discount must be between zero and its plan amount'};const dates=old||(index===0?existing[0]:null),from=dates?.validFrom||memberToday(),to=dates?.validTo||membershipEndDate(from,plan.duration_days);rows.push({planId:Number(plan.id),name:plan.name,amount:String(plan.amount),discountAmount:price.discount,netAmount:price.net,durationDays:Number(plan.duration_days),validFrom:from,validTo:to});}
 const cents=value=>BigInt(String(value).replace('.',''));const total=key=>{const n=rows.reduce((sum,row)=>sum+cents(Number(row[key]).toFixed(2)),0n);return String(n/100n)+'.'+String(n%100n).padStart(2,'0');};
 if(Number(total('netAmount'))>9999999999.99||Number(total('discountAmount'))>9999999999.99)return {error:'Combined plan amount is too large'};
 return {planItems:rows,planNetTotal:total('netAmount'),discountTotal:total('discountAmount'),validFrom:rows.map(r=>r.validFrom).sort()[0],validTo:rows.map(r=>r.validTo).sort().at(-1)};
}
