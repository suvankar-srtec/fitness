import {hashPassword} from './password.mjs';

export async function ensureInitialSuperadmin(sql,initialPassword){
 const [existing]=await sql`SELECT id FROM users WHERE public_id='sp00' AND role='superadmin' LIMIT 1`;
 if(existing)return;
 if(typeof initialPassword!=='string'||!initialPassword)throw Error('Set INITIAL_SUPERADMIN_PASSWORD privately before initializing a new database.');
 const password=await hashPassword(initialPassword);
 await sql`INSERT INTO users(public_id,name,password,role,gym_name,created_by) VALUES('sp00','Main Superadmin',${password},'superadmin',NULL,NULL) ON CONFLICT(public_id) DO NOTHING`;
}
