import {neon} from '@neondatabase/serverless';
if(!process.env.DATABASE_URL)process.loadEnvFile('.env.local');
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
const sql=neon(process.env.DATABASE_URL);
await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS organization_access jsonb`;
console.log('Organization role and feature settings installed. Existing accounts retain their current access.');
