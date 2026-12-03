export const DEFAULT_BRANCH_NAME='Default branch';
export function locationChoices(rows){const valid=rows.filter(row=>normalizeLocationName(row.name));return valid.length?valid:[{id:null,name:DEFAULT_BRANCH_NAME,isDefault:true}];}
export function normalizeLocationName(value){
 if(typeof value!=='string'||/[\u0000-\u001f\u007f]/.test(value))return null;
 const name=value.trim().replace(/\s+/g,' ');
 return name&&name.length<=120&&name.toLowerCase()!=='main location'?name:null;
}
export async function resolveGymLocation(sql,adminId,data={}){
 if(data.locationId!==undefined&&data.locationId!==null&&data.locationId!==''){
  const id=Number(data.locationId);
  if(!Number.isInteger(id)||id<1||id>2147483647)throw Error('INVALID_GYM_LOCATION');
  const [location]=await sql`SELECT id,name,admin_id FROM gym_locations WHERE id=${id} AND admin_id=${adminId}`;
  if(!location||!normalizeLocationName(location.name))throw Error('INVALID_GYM_LOCATION');
  return location;
 }
 let name=normalizeLocationName(data.locationName);
 if(!name&&data.locationName!=null&&data.locationName!=='')throw Error('GYM_LOCATION_REQUIRED');
 if(!name||name.toLowerCase()===DEFAULT_BRANCH_NAME.toLowerCase()){
  const rows=await sql`SELECT id,name,admin_id FROM gym_locations WHERE admin_id=${adminId} ORDER BY id`;
  const existing=rows.find(row=>row.name.toLowerCase()===DEFAULT_BRANCH_NAME.toLowerCase());
  if(existing)return existing;
  const valid=rows.filter(row=>normalizeLocationName(row.name));
  if(!valid.length){
   const retired=rows.find(row=>row.name.trim().toLowerCase()==='main location');
   if(retired){const [restored]=await sql`UPDATE gym_locations SET name=${DEFAULT_BRANCH_NAME} WHERE id=${retired.id} AND admin_id=${adminId} RETURNING id,name,admin_id`;if(!restored)throw Error('INVALID_GYM_LOCATION');return restored;}
   name=DEFAULT_BRANCH_NAME;
  }else if(!name)throw Error('GYM_LOCATION_REQUIRED');
 }else{
  const [existing]=await sql`SELECT id,name,admin_id FROM gym_locations WHERE admin_id=${adminId} AND lower(name)=lower(${name})`;
  if(existing)return existing;
 }
 const [location]=await sql`INSERT INTO gym_locations(admin_id,name) SELECT id,${name} FROM users WHERE id=${adminId} AND role='admin' ON CONFLICT(admin_id,lower(name)) DO UPDATE SET name=gym_locations.name RETURNING id,name,admin_id`;
 if(!location)throw Error('INVALID_GYM_LOCATION');
 return location;
}
