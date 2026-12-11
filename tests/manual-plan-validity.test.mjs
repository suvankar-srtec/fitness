import test from 'node:test';
import assert from 'node:assert/strict';
import {planDayCount,planDateEnd,validatePlanValidity,changePlanValidity} from '../lib/manual-plan-validity.mjs';
import {priceMemberPlans} from '../lib/member-plan-items.mjs';
const plan={id:1,name:'Annual',amount:'12000.00',duration_days:365};
const row={planId:1,discountAmount:0,manualValidity:true,durationDays:30,validFrom:'2026-12-10',validTo:'2027-01-08'};
test('manual duration uses inclusive dates and handles leap years',()=>{assert.equal(planDateEnd('2026-12-10',30),'2027-01-08');assert.equal(planDayCount('2026-12-10','2027-01-08'),30);assert.equal(planDateEnd('2028-02-28',3),'2028-03-01');});
test('editing each field keeps duration and both dates consistent',()=>{
 assert.deepEqual(changePlanValidity(row,'durationDays','45'),{durationDays:'45',validFrom:'2026-12-10',validTo:'2027-01-23',manualValidity:true});
 assert.equal(changePlanValidity(row,'validFrom','2026-12-20').validTo,'2027-01-18');
 assert.equal(changePlanValidity(row,'validTo','2027-02-07').durationDays,60);
});
test('invalid, reversed or inconsistent manual validity is rejected',()=>{for(const change of [{durationDays:0},{durationDays:1.5},{durationDays:36501},{validFrom:'bad'},{validTo:'2026-12-01'},{validTo:'2027-01-09'}])assert.ok(validatePlanValidity({...row,...change}).error);});
test('manual member dates override defaults without changing catalog price or catalog duration',async()=>{
 const result=await priceMemberPlans(async()=>[plan],7,[{...row,amount:1}],{primaryId:1});assert.equal(result.planNetTotal,'12000.00');assert.equal(result.validFrom,row.validFrom);assert.equal(result.validTo,row.validTo);assert.equal(result.planItems[0].durationDays,30);assert.equal(result.planItems[0].catalogDurationDays,365);assert.equal(plan.duration_days,365);
});
test('manual edits replace saved dates and custom rows preserve separately entered validity',async()=>{
 const custom={custom:true,customId:'manual-custom',name:'Yoga',amount:'500',discountAmount:0,manualValidity:true,durationDays:10,validFrom:'2026-12-01',validTo:'2026-12-10'};
 const result=await priceMemberPlans(async()=>[plan],7,[row,custom],{primaryId:1,existing:[{planId:1,validFrom:'2026-01-01',validTo:'2026-12-31'}]});assert.equal(result.validFrom,'2026-12-01');assert.equal(result.validTo,row.validTo);assert.equal(result.planItems[0].validFrom,row.validFrom);assert.equal(result.planItems[1].durationDays,10);assert.equal(result.planItems[1].durationMonths,undefined);
 const invalid=await priceMemberPlans(async()=>[plan],7,[{...row,validTo:'2027-01-09'}],{primaryId:1});assert.ok(invalid.error);
});

test('a catalog plan without duration uses the manually selected membership dates',async()=>{const result=await priceMemberPlans(async()=>[{...plan,duration_days:null}],7,[row],{primaryId:1});assert.equal(result.error,undefined);assert.equal(result.planItems[0].durationDays,30);assert.equal(result.validFrom,row.validFrom);assert.equal(result.validTo,row.validTo);assert.equal(result.planNetTotal,'12000.00');});
