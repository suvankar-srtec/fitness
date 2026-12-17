import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {createLeadExcel,readLeadExcel,LEAD_HEADERS} from '../lib/lead-excel.mjs';
import {importLeads} from '../lib/lead-import.mjs';
const lead={name:'Sample Lead',phone:'+919876543210',gender:'Male',dob:'2000-01-02',description:'Trial requested',address:'Sample street',location_name:'North'};
test('Excel export preserves international phone, dates and notes on import',async()=>{
 const rows=await readLeadExcel(await createLeadExcel([lead]));
 assert.deepEqual(rows,[{name:lead.name,phone:lead.phone,gender:'Male',dob:'2000-01-02',description:lead.description,location:'North',address:lead.address,country:'IN'}]);
});
test('sample workbook has headers and no fake leads',async()=>{
 const book=new ExcelJS.Workbook();await book.xlsx.load(await createLeadExcel());
 assert.deepEqual(book.getWorksheet('Leads').getRow(1).values.slice(1),LEAD_HEADERS);
 await assert.rejects(async()=>readLeadExcel(await book.xlsx.writeBuffer()),/Add lead details/);
});
async function awaitBuffer(book){return book.xlsx.writeBuffer();}
test('Excel import permits optional columns but rejects formulas',async()=>{
 const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Leads');sheet.addRow(['Name']);
 await assert.rejects(async()=>readLeadExcel(await book.xlsx.writeBuffer()),/Add lead details/);
 sheet.getRow(1).values=LEAD_HEADERS;sheet.addRow([{formula:'1+1'},lead.phone,'Male','','','']);
 await assert.rejects(async()=>readLeadExcel(await book.xlsx.writeBuffer()),/Formulas/);
});
function mockSql(){const queries=[];let writes=0;const sql=(parts,...values)=>{const query={text:parts.join('?'),values};queries.push(query);return query.text.startsWith('SELECT id,name')?Promise.resolve([{id:3,name:'North'},{id:4,name:'South'}]):query;};sql.transaction=async items=>{writes++;return items.map((item,index)=>index===items.length-1?[{id:1}]:[]);};return {sql,queries,get writes(){return writes;}};}
const row={...lead,location:'North'};
test('manager import inherits gym and enforces assigned location before writes',async()=>{
 const mock=mockSql(),user={id:9,role:'manager',created_by:7,location_id:3};
 assert.equal((await importLeads({rows:[{...row,location:'South'}]},user,mock.sql)).status,400);
 assert.equal(mock.writes,0);
 const result=await importLeads({rows:[row]},user,mock.sql);assert.equal(result.imported,1);
 const insert=mock.queries.find(q=>q.text.includes('INSERT INTO'));assert.equal(insert.values[0],7);assert.equal(JSON.parse(insert.values[1])[0].location_id,3);
});
test('exact duplicate rows are skipped and invalid rows reject the complete batch',async()=>{
 const mock=mockSql(),user={id:7,role:'admin'};
 const result=await importLeads({rows:[row,row]},user,mock.sql);assert.equal(result.status,201);assert.equal(result.skipped,1);
 assert.equal((await importLeads({rows:[row,{...row,phone:'bad'}]},user,mock.sql)).status,400);assert.equal(mock.writes,1);
});
test('nonstaff imports are denied without database access',async()=>{
 assert.equal((await importLeads({rows:[row]},{role:'member'},()=>{throw Error('Unexpected database access');})).status,403);
});


test('company workbook supports title rows, linked phones and optional contact details',async()=>{
 const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Sheet1');sheet.addRow([]);sheet.addRow(['SL.NO','COMPANY NAME','CLIENT NAME','PHONE .NO','ADDRESS','remarks']);
 sheet.addRow([1,'Sample Gym','Sample Contact',{text:'98765 43210',hyperlink:'https://example.test'},'Sample address','Asked for details']);sheet.addRow([2,'Phone missing','','','','']);sheet.addRow([3]);
 const rows=await readLeadExcel(await book.xlsx.writeBuffer());assert.equal(rows.length,2);assert.equal(rows[0].phone,'98765 43210');assert.equal(rows[0].description,'Client: Sample Contact\nAsked for details');assert.equal(rows[0].address,'Sample address');assert.equal(rows[1].phone,'');assert.equal(rows[1].gender,'');
});
test('leads with blank phones and separate branches sharing a phone are preserved',async()=>{
 const mock=mockSql();const result=await importLeads({rows:[{name:'First'},{name:'Second'},{...row,name:'Branch A'},{...row,name:'Branch B'}]},{id:7,role:'admin'},mock.sql);assert.equal(result.status,201);
 const query=mock.queries.find(q=>q.text.includes('INSERT INTO'));const entries=JSON.parse(query.values[1]);assert.equal(entries.length,4);assert.equal(entries.filter(r=>r.phone==='').length,2);assert.match(query.text,/existing.name=r.name/);assert.match(query.text,/existing.admin_id=/);
});
