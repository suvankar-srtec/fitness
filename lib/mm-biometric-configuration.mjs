import {parseEnv} from 'node:util';
import {randomBytes} from 'node:crypto';

export const mmOrigin='https://mm.digigraptek.com';
export const mmReceiverDirectory='/var/lib/fitness-mm-adms';
export const mmReceiverPort='8082';
const validKey=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function exactOrigin(value){
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash?url.origin:null;}catch{return null;}
}
function update(text,values){
 const names=Object.keys(values),lines=text.split(/\r?\n/).filter(line=>!names.some(name=>new RegExp('^\\s*'+name+'\\s*=').test(line)));
 return lines.join('\n').trimEnd()+'\n'+Object.entries(values).map(([name,value])=>name+'='+value).join('\n')+'\n';
}
export function prepareMmBiometricConfiguration({websiteText,receiverText=null,encryptedBackups=0,keyFactory=()=>randomBytes(32).toString('hex')}){
 const website=parseEnv(websiteText),receiver=receiverText===null?{}:parseEnv(receiverText);
 if(exactOrigin(website.APP_URL)!==mmOrigin)throw Error('MM_WEBSITE_ORIGIN_MISMATCH');
 if(website.BIOMETRIC_APP_ORIGIN&&exactOrigin(website.BIOMETRIC_APP_ORIGIN)!==mmOrigin)throw Error('MM_BIOMETRIC_ORIGIN_MISMATCH');
 if(!Number.isSafeInteger(encryptedBackups)||encryptedBackups<0)throw Error('MM_BACKUP_COUNT_INVALID');
 if(receiverText!==null&&(exactOrigin(receiver.ADMS_APP_ORIGIN)!==mmOrigin||receiver.ADMS_DATA_DIR!==mmReceiverDirectory||receiver.PORT!==mmReceiverPort||!validKey(receiver.BIOMETRIC_WAKE_TOKEN)))throw Error('MM_RECEIVER_CONFIGURATION_MISMATCH');
 for(const value of [website.BIOMETRIC_WAKE_TOKEN,website.BIOMETRIC_BACKUP_KEY])if(value&&!validKey(value))throw Error('MM_EXISTING_KEY_INVALID');
 if(website.BIOMETRIC_WAKE_TOKEN&&receiver.BIOMETRIC_WAKE_TOKEN&&website.BIOMETRIC_WAKE_TOKEN!==receiver.BIOMETRIC_WAKE_TOKEN)throw Error('MM_WAKE_TOKEN_MISMATCH');
 if(!website.BIOMETRIC_BACKUP_KEY&&encryptedBackups>0)throw Error('MM_EXISTING_BACKUP_KEY_REQUIRED');
 const wake=website.BIOMETRIC_WAKE_TOKEN||receiver.BIOMETRIC_WAKE_TOKEN||keyFactory();
 const backup=website.BIOMETRIC_BACKUP_KEY||keyFactory();
 if(!validKey(wake)||!validKey(backup)||wake===backup)throw Error('MM_GENERATED_KEY_INVALID');
 return {
  websiteText:update(websiteText,{BIOMETRIC_APP_ORIGIN:mmOrigin,BIOMETRIC_WAKE_URL:'wss://mm.digigraptek.com/restoration-wake',BIOMETRIC_WAKE_TOKEN:wake,BIOMETRIC_BACKUP_KEY:backup}),
  receiverText:update(receiverText||'',{PORT:mmReceiverPort,ADMS_APP_ORIGIN:mmOrigin,ADMS_CLOUD_CONFIGS:receiver.ADMS_CLOUD_CONFIGS||'[]',ADMS_DATA_DIR:mmReceiverDirectory,BIOMETRIC_WAKE_TOKEN:wake})
 };
}
