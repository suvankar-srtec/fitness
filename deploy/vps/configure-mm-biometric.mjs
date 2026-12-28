import {readFileSync,existsSync,mkdirSync,readdirSync,copyFileSync,writeFileSync,renameSync,chmodSync,constants} from 'node:fs';
import {resolve,join} from 'node:path';
import {parseEnv} from 'node:util';
import {randomUUID} from 'node:crypto';
import net from 'node:net';
import {neon} from '@neondatabase/serverless';
import {prepareMmBiometricConfiguration,mmReceiverDirectory,mmReceiverPort} from '../../lib/mm-biometric-configuration.mjs';

const root='/var/www/fitness-biometric-stage',receiverFile='/etc/fitness-mm-adms.env';
async function main(){
 if(process.platform!=='linux'||process.getuid()!==0||resolve(process.cwd())!==root)throw Error('MM_EXPECTED_ROOT_STAGING_DIRECTORY');
 process.umask(0o077);
 const websiteFile=join(root,'.env.local'),websiteText=readFileSync(websiteFile,'utf8'),settings=parseEnv(websiteText);
 if(!settings.DATABASE_URL)throw Error('MM_EXISTING_DATABASE_URL_REQUIRED');
 if(!existsSync(receiverFile)){
  if(existsSync(mmReceiverDirectory)&&readdirSync(mmReceiverDirectory).length)throw Error('MM_EXISTING_RECEIVER_DATA_REQUIRES_REVIEW');
  await new Promise((resolve,reject)=>{const server=net.createServer();server.once('error',()=>reject(Error('MM_PORT_8082_NOT_AVAILABLE')));server.listen(Number(mmReceiverPort),'0.0.0.0',()=>server.close(resolve));});
 }
 const sql=neon(settings.DATABASE_URL);
 const [state]=await sql`SELECT count(*)::integer AS count FROM biometric_template_backups`;
 const next=prepareMmBiometricConfiguration({websiteText,receiverText:existsSync(receiverFile)?readFileSync(receiverFile,'utf8'):null,encryptedBackups:state.count});
 const backupDirectory='/var/backups/fitness',stamp=Date.now()+'-'+randomUUID();
 mkdirSync(backupDirectory,{recursive:true,mode:0o700});
 copyFileSync(websiteFile,join(backupDirectory,'mm-website-before-'+stamp+'.env'),constants.COPYFILE_EXCL);
 const save=(file,text)=>{const temporary=file+'.tmp-'+randomUUID();writeFileSync(temporary,text,{mode:0o600,flag:'wx'});renameSync(temporary,file);chmodSync(file,0o600);};
 save(receiverFile,next.receiverText);
 save(websiteFile,next.websiteText);
 save(join(root,'.next/standalone/.env.local'),next.websiteText);
 save(join(backupDirectory,'mm-biometric-website-'+stamp+'.env'),next.websiteText);
 console.log({configured:true,website:'https://mm.digigraptek.com',receiverPort:Number(mmReceiverPort),receiverEnvironment:receiverFile,privateConfigurationBackupSaved:true,existingBiometricProjectChanged:false});
}
main().catch(error=>{console.error('MM setup stopped',{code:/^MM_[A-Z0-9_]+$/.test(error.message)?error.message:'MM_SETUP_FAILED'});process.exitCode=1;});
