import {neon} from '@neondatabase/serverless';
import {ensurePlanDiscountSchema} from './plan-discount-schema.mjs';
if(!process.env.DATABASE_URL)process.loadEnvFile('.env.local');
await ensurePlanDiscountSchema(neon(process.env.DATABASE_URL));
console.log('Plan discount column ready; existing payments preserved.');
