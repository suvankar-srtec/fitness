import {validatePlanValidity} from './manual-plan-validity.mjs';
import {planDiscount} from './plan-discount.mjs';
import {memberToday,membershipEndDate,validDate} from './members.mjs';
export const CUSTOM_PLAN_MONTHS=Object.freeze([1,3,6,12]);
export function customPlanEndDate(from,months){
 if(!validDate(from)||!CUSTOM_PLAN_MONTHS.includes(Number(months)))return '';
 const date=new Date(from+'T00:00:00Z'),day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+Number(months));const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();date.setUTCDate(Math.min(day,last));date.setUTCDate(date.getUTCDate()-1);return date.toISOString().slice(0,10);
}
export async function priceMemberPlans(sql,adminId,items,{primaryId,existing=[]}={}){
 if(!Array.isArray(items)||!items.length||items.length>20)return {error:'Select between one and twenty plans'};
 if(items[0]?.custom===true||Number(primaryId)!==Number(items[0]?.planId))return {error:'Select an available primary plan'};
 const ids=items.filter(row=>row?.custom!==true).map(row=>Number(row?.planId));if(ids.some(id=>!Number.isInteger(id)||id<1)||new Set(ids).size!==ids.length)return {error:'Select a different available plan in each catalog row'};
 const customIds=items.filter(row=>row?.custom===true).map(row=>row.customId);if(customIds.some(id=>typeof id!=='string'||! /^[a-zA-Z0-9-]{1,80}$/.test(id))||new Set(customIds).size!==customIds.length)return {error:'Reopen the custom plan rows and try again'};
 const catalog=await sql`SELECT id,name,amount,duration_days,archived FROM plans WHERE admin_id=${adminId} AND id=ANY(${ids}::integer[])`;
 const rows=[];for(const [index,input] of items.entries()){
  if(input.custom===true){
   const name=typeof input.name==='string'?input.name.trim():'',months=input.manualValidity===true?1:Number(input.durationMonths),price=planDiscount(input.amount,input.discountAmount??0);if(!name||name.length>100||!CUSTOM_PLAN_MONTHS.includes(months)||!price)return {error:'Enter a custom plan name, valid amount and discount, and select 1, 3, 6 or 12 months'};
   const old=existing.slice(1).find(row=>row.customId===input.customId||!row.custom&&input.customId==='legacy-'+row.planId),from=old?.validFrom||memberToday(),to=old&&Number(old.durationMonths||(old.durationDays>=360?12:old.durationDays>=180?6:old.durationDays>=90?3:1))===months?old.validTo:customPlanEndDate(from,months),days=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
   rows.push({custom:true,customId:input.customId,planId:null,name,amount:Number(input.amount).toFixed(2),discountAmount:price.discount,netAmount:price.net,durationMonths:months,durationDays:days,validFrom:from,validTo:to});continue;
  }
  const plan=catalog.find(p=>Number(p.id)===Number(input.planId)),old=existing.find(p=>!p.custom&&Number(p.planId)===Number(input.planId));if(!plan||plan.amount==null||plan.archived&&!old||input.manualValidity!==true&&(!Number.isInteger(Number(plan.duration_days))||Number(plan.duration_days)<1))return {error:'Select an available plan with a valid duration'};const price=planDiscount(plan.amount,input.discountAmount??0);if(!price)return {error:'Each discount must be between zero and its plan amount'};const dates=old||(index===0?existing[0]:null),from=dates?.validFrom||memberToday(),to=input.manualValidity===true?input.validTo:dates?.validTo||membershipEndDate(from,plan.duration_days);rows.push({planId:Number(plan.id),name:plan.name,amount:String(plan.amount),discountAmount:price.discount,netAmount:price.net,durationDays:Number(plan.duration_days),validFrom:from,validTo:to});
 }
 for(const [index,input] of items.entries())if(input.manualValidity===true){const validity=validatePlanValidity(input);if(validity.error)return validity;Object.assign(rows[index],validity,{manualValidity:true});if(!rows[index].custom)rows[index].catalogDurationDays=catalog.find(plan=>Number(plan.id)===rows[index].planId).duration_days==null?null:Number(catalog.find(plan=>Number(plan.id)===rows[index].planId).duration_days);delete rows[index].durationMonths;}
 const cents=value=>BigInt(String(value).replace('.',''));const total=key=>{const n=rows.reduce((sum,row)=>sum+cents(Number(row[key]).toFixed(2)),0n);return String(n/100n)+'.'+String(n%100n).padStart(2,'0');};
 if(Number(total('netAmount'))>9999999999.99||Number(total('discountAmount'))>9999999999.99)return {error:'Combined plan amount is too large'};
 return {planItems:rows,planNetTotal:total('netAmount'),discountTotal:total('discountAmount'),validFrom:rows.map(r=>r.validFrom).sort()[0],validTo:rows.map(r=>r.validTo).sort().at(-1)};
}
