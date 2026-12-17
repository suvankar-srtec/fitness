export const LEAD_HEADERS=['Name','Number','Gender','Date of Birth','Last Description','Location','Address'];
async function workbook(){const module=await import('exceljs');return new (module.default||module).Workbook();}
function text(cell){
 const value=cell.value;
 if(value===null||value===undefined)return '';
 if(value instanceof Date)return value.toISOString().slice(0,10);
 if(typeof value==='object'){
  if('formula' in value||'sharedFormula' in value)throw Error('Formulas are not supported. Paste cell values only.');
  if(typeof value.text==='string')return value.text.trim();
  if(Array.isArray(value.richText))return value.richText.map(part=>part.text||'').join('').trim();
  throw Error('Unsupported cell value. Paste cell values only.');
 }
 return String(value).trim();
}
export function normalizeLeadDate(value){
 if(!value)return '';
 if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const match=/^(\d{2})[- /](\d{2})[- /](\d{4})$/.exec(value);
 if(match)return `${match[3]}-${match[2]}-${match[1]}`;
 throw Error('Use DD-MM-YYYY for Date of Birth');
}
export async function readLeadExcel(buffer){
 const book=await workbook();await book.xlsx.load(buffer);
 const sheet=book.getWorksheet('Leads')||book.worksheets[0];
 if(!sheet)throw Error('The workbook has no lead sheet');

 const aliases={name:['name','company name'],phone:['number','phone no','phone','phone number'],gender:['gender'],dob:['date of birth','dob'],description:['last description','description','remarks'],location:['location','gym location'],client:['client name'],address:['address']};
 const key=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 let columns={},headerRow=0;
 for(let i=1;i<=Math.min(10,sheet.rowCount);i++){
  const found={};sheet.getRow(i).eachCell((cell,index)=>{const label=key(text(cell));for(const [field,names] of Object.entries(aliases))if(names.includes(label))found[field]=index;});
  if(Object.keys(found).length){columns=found;headerRow=i;break;}
 }
 if(!headerRow)throw Error('No lead columns found. Use the Sample Excel headers or company contact headers.');
 const rows=[];
 for(let i=headerRow+1;i<=sheet.rowCount;i++){
  const row=sheet.getRow(i),get=field=>columns[field]?text(row.getCell(columns[field])):'';
  try{
   const name=get('name'),phone=get('phone'),gender=get('gender'),dob=get('dob'),location=get('location'),client=get('client'),address=get('address'),notes=get('description');
   if(![name,phone,gender,dob,location,client,address,notes].some(Boolean))continue;
   const description=[client?'Client: '+client:'',notes].filter(Boolean).join('\n');
   rows.push({name,phone,gender:gender?gender[0].toUpperCase()+gender.slice(1).toLowerCase():'',dob:normalizeLeadDate(dob),description,location,address,country:'IN'});
  }catch(error){throw Error(`Row ${i}: ${error.message}`);}
 }
 if(rows.length>200)throw Error('Upload up to 200 leads at a time');
 if(!rows.length)throw Error('Add lead details below the headers before uploading');
 return rows;
}
export async function createLeadExcel(rows=[]){
 const book=await workbook(),sheet=book.addWorksheet('Leads',{views:[{state:'frozen',ySplit:1}]});
 sheet.columns=LEAD_HEADERS.map((header,index)=>({header,key:String(index),width:[26,23,14,20,45,25,45][index]}));
 sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
 sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1763C5'}};
 sheet.getRow(1).height=25;
 for(const lead of rows)sheet.addRow([lead.name,lead.phone,lead.gender,lead.dob?lead.dob.split('-').reverse().join('-'):'',lead.last_description??lead.description??'',lead.location_name||'',lead.address||'']);
 sheet.getColumn(2).numFmt='@';sheet.getColumn(4).numFmt='@';
 sheet.autoFilter='A1:G1';
 if(!rows.length){const notes=book.addWorksheet('Instructions');notes.getColumn(1).width=100;[
 'Fill any columns in the Leads sheet. Company contact sheets are also supported.',
 'All lead fields are optional. Fill any available details. Blank rows are ignored.',
 'If provided, use a valid phone number, Male/Female/Other, and DD-MM-YYYY for Date of Birth.',
 'Location must match an existing location. Managers may import only to their assigned location.',
 'Up to 200 leads per upload. Exact duplicate active leads are skipped. Invalid rows prevent the whole import.',
 'Example: Sample Lead | +919876543210 | Male | 01-01-2000 | Interested in joining | Your existing location'
 ].forEach(value=>notes.addRow([value]));}
 return book.xlsx.writeBuffer();
}
export async function downloadLeadExcel(rows,filename='Leads.xlsx'){
 const buffer=await createLeadExcel(rows),url=URL.createObjectURL(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
