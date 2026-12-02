import {neon} from '@neondatabase/serverless';
import {ensurePhoneAuthSchema} from './phone-auth-schema.mjs';
if(!process.env.DATABASE_URL)process.loadEnvFile('.env.local');
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
await ensurePhoneAuthSchema(neon(process.env.DATABASE_URL));
console.log('Shared-contact schema migrated. Accounts, passwords and sessions preserved.');
