import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEnv} from 'node:util';
import {prepareMmBiometricConfiguration} from '../lib/mm-biometric-configuration.mjs';
const website='APP_URL=https://mm.digigraptek.com\nDATABASE_URL=synthetic-private-database\nRESEND_API_KEY=synthetic-delivery-fixture\n';
const prepare=values=>{let count=0;return prepareMmBiometricConfiguration({websiteText:website,keyFactory:()=> (++count===1?'a':'b').repeat(64),...values});};
test('new MM configuration has independent keys, keeps QR database settings, and starts an empty receiver',()=>{
 const result=prepare({}),web=parseEnv(result.websiteText),receiver=parseEnv(result.receiverText);
 assert.equal(web.DATABASE_URL,'synthetic-private-database');assert.equal(web.RESEND_API_KEY,'synthetic-delivery-fixture');
 assert.equal(web.BIOMETRIC_APP_ORIGIN,'https://mm.digigraptek.com');assert.equal(web.BIOMETRIC_WAKE_URL,'wss://mm.digigraptek.com/restoration-wake');
 assert.equal(web.BIOMETRIC_WAKE_TOKEN,receiver.BIOMETRIC_WAKE_TOKEN);assert.notEqual(web.BIOMETRIC_BACKUP_KEY,web.BIOMETRIC_WAKE_TOKEN);
 assert.equal(receiver.PORT,'8082');assert.equal(receiver.ADMS_CLOUD_CONFIGS,'[]');assert.equal(receiver.ADMS_DATA_DIR,'/var/lib/fitness-mm-adms');
 assert.doesNotMatch(result.websiteText+result.receiverText,/biometric\.digigraptek\.com/);
});
test('repeating MM setup retains encryption and authentication keys',()=>{
 const first=prepare({});const again=prepare({websiteText:first.websiteText,receiverText:first.receiverText,encryptedBackups:4,keyFactory:()=>{throw Error('Must not rotate existing keys');}});
 assert.deepEqual(again,first);
});
test('existing encrypted data cannot be assigned a replacement key',()=>{
 assert.throws(()=>prepare({encryptedBackups:1}),/EXISTING_BACKUP_KEY_REQUIRED/);
});
test('another site or receiver configuration cannot be repointed implicitly',()=>{
 assert.throws(()=>prepare({websiteText:website.replace('mm.digigraptek.com','biometric.digigraptek.com')}),/WEBSITE_ORIGIN_MISMATCH/);
 const first=prepare({});assert.throws(()=>prepare({receiverText:first.receiverText.replace('https://mm.digigraptek.com','https://biometric.digigraptek.com')}),/RECEIVER_CONFIGURATION_MISMATCH/);
 assert.throws(()=>prepare({websiteText:first.websiteText.replace('a'.repeat(64),'c'.repeat(64)),receiverText:first.receiverText}),/WAKE_TOKEN_MISMATCH/);
});
test('existing receiver connection records are retained during a matching setup',()=>{
 const first=prepare({});const data='[{"serial":"TEST","url":"https://mm.digigraptek.com/api/biometric-sync","token":"synthetic-fixture"}]';
 const result=prepare({websiteText:first.websiteText,receiverText:first.receiverText.replace('ADMS_CLOUD_CONFIGS=[]','ADMS_CLOUD_CONFIGS='+data)});
 assert.equal(parseEnv(result.receiverText).ADMS_CLOUD_CONFIGS,data);
});
