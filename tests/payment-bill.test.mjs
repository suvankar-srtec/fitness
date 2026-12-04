import test from 'node:test';import assert from 'node:assert/strict';import {paymentBillHtml} from '../lib/payment-bill.mjs';
const data={gym:{name:'Fit & Gym',address:'Main Road',phone:'+911234567890'},member:{name:'<script>alert(1)</script>',memberId:'mem01'},memberships:[{id:2,due:'500',valid_from:'2026-11-01',valid_to:'2026-12-01'}],payments:[{id:7,assignment_id:2,plan_name:'Gold',paid_on:'2026-11-10',method:'Cash',amount:'1500'}],orders:[{id:7,paid_at:'2026-11-10T10:00:00Z',method:'Online',amount:600,items:[{name:'Protein',price:300,quantity:2}]},{id:8,paid_at:null}]};
test('membership challan preserves transaction values and escapes customer content',()=>{const html=paymentBillHtml(data,'membership-7');assert.doesNotMatch(html,/PAY[0-9]+/);assert.match(html,/10-11-2026/);assert.match(html,/Fit &amp; Gym/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(html,/Membership balance/);assert.match(html,/Cash/);});
test('supplement receipt uses paid order line items and rejects unpaid or unknown records',()=>{const html=paymentBillHtml(data,'supplement-7');assert.match(html,/INV-S000007/);assert.match(html,/Protein/);assert.match(html,/>2<\/td>/);assert.match(html,/Online/);assert.doesNotMatch(html,/Membership balance/);assert.throws(()=>paymentBillHtml(data,'supplement-8'));assert.throws(()=>paymentBillHtml(data,'membership-99'));});

test('gym documents use saved gym contact and logo with email only in header',()=>{const html=paymentBillHtml({...data,gym:{name:'Gym',phone:'+919876543210',email:'office@example.com',logo:'data:image/png;base64,abc'}},'membership-7');assert.match(html,/Email: office@example.com/);assert.match(html,/class="gym-logo"/);assert.doesNotMatch(html,/<footer>.*Email:/);assert.match(html,/Payment Invoice/);assert.doesNotMatch(html,/CHALLAN|challan/);});

test('plan renewal bills show the purchased number of days and the saved plan price',()=>{
 const membership={...data.memberships[0],amount:800,paid:800,due:0,plan_items:[{name:'Monthly',amount:800,discountAmount:0,durationDays:30,validFrom:'2027-01-03',validTo:'2027-02-01'}]};
 const html=paymentBillHtml({...data,memberships:[membership],payments:[{...data.payments[0],amount:800}]},'membership-7');
 assert.match(html,/Duration: 30 days/);assert.match(html,/800\.00/);assert.doesNotMatch(html,/3 months/);
});
