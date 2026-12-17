import {normalizeWhatsAppPhone} from './whatsapp.mjs';
import {validDate,memberToday} from './members.mjs';
export async function ensureLeadSchema(sql){await sql`CREATE TABLE IF NOT EXISTS gym_leads(id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,admin_id INTEGER NOT NULL REFERENCES users(id),member_id INTEGER UNIQUE REFERENCES members(id),name TEXT NOT NULL,phone TEXT NOT NULL DEFAULT '',gender TEXT NOT NULL DEFAULT 'Other',dob DATE,description TEXT NOT NULL DEFAULT '',created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;await sql`ALTER TABLE gym_leads ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT ''`;await sql`ALTER TABLE gym_leads ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ`;await sql`ALTER TABLE gym_leads ADD COLUMN IF NOT EXISTS location_id INTEGER REFERENCES gym_locations(id)`;await sql`UPDATE gym_leads l SET location_id=m.location_id FROM members m WHERE l.member_id=m.id AND l.location_id IS NULL AND m.location_id IS NOT NULL`;await sql`CREATE INDEX IF NOT EXISTS gym_leads_admin ON gym_leads(admin_id,id DESC)`;}
export async function ensureFollowupSchema(sql){await sql`CREATE TABLE IF NOT EXISTS lead_followups(id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,lead_id INTEGER NOT NULL REFERENCES gym_leads(id),follow_up_date DATE NOT NULL,description TEXT NOT NULL,created_by INTEGER NOT NULL REFERENCES users(id),created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;await sql`CREATE TABLE IF NOT EXISTS lead_followup_edits(id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,followup_id INTEGER NOT NULL REFERENCES lead_followups(id),description TEXT NOT NULL,edited_by INTEGER NOT NULL REFERENCES users(id),edited_at TIMESTAMPTZ NOT NULL DEFAULT now())`;await sql`CREATE INDEX IF NOT EXISTS lead_followups_lead ON lead_followups(lead_id,id DESC)`;}
export function validateLead(b){
 const name=b.name??'',rawPhone=b.phone??'',gender=b.gender??'',description=b.description??'',address=b.address??'';
 if(typeof name!=='string'||name.length>100)return {error:'Name must be up to 100 characters'};
 if(typeof rawPhone!=='string')return {error:'Enter a valid phone number or leave it blank'};
 const phone=rawPhone.trim()?normalizeWhatsAppPhone(rawPhone,b.country):'';
 if(phone===null)return {error:'Enter a valid phone number or leave it blank'};
 if(gender&&!['Male','Female','Other'].includes(gender))return {error:'Select a valid gender or leave it blank'};
 if(b.dob&&(!validDate(b.dob)||b.dob>memberToday()))return {error:'Select a valid date of birth'};
 if(typeof address!=='string'||address.length>2000)return {error:'Address must be up to 2000 characters'};
 if(typeof description!=='string'||description.length>2000)return {error:'Description must be up to 2000 characters'};
 return {name:name.trim(),phone,gender,dob:b.dob||null,description:description.trim(),address:address.trim()};
}
