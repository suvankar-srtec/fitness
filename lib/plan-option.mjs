import {planCategory} from './plans.mjs';
const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
export function planOptionLabel(plan){
 const parts=[planCategory(plan),plan.name];
 if(plan.amount!=null)parts.push(currency.format(Number(plan.amount)));
 return parts.join(' / ');
}
