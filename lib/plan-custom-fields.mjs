export async function customPlanValues(sql,adminId,values){
 if(values===undefined)return undefined;
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length>20)throw Error('INVALID_PLAN_FIELDS');
 const fields=await sql`SELECT id,label FROM plan_custom_fields WHERE admin_id=${adminId} ORDER BY id`;
 const known=new Set(fields.map(f=>String(f.id)));if(Object.keys(values).some(id=>!known.has(id)))throw Error('INVALID_PLAN_FIELDS');
 return fields.map(f=>{const value=values[f.id]??'';if(typeof value!=='string'||value.length>300)throw Error('INVALID_PLAN_FIELDS');return {id:f.id,label:f.label,value:value.trim()};}).filter(f=>f.value);
}
