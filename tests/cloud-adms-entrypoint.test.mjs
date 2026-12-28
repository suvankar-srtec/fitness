import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import net from 'node:net';
import {once} from 'node:events';
import {isCloudReceiverEntrypoint} from '../deploy/cloud-adms/start.mjs';

const url=new URL('../deploy/cloud-adms/start.mjs',import.meta.url),script=fileURLToPath(url);
test('direct execution and the PM2 application path start only the receiver entrypoint',()=>{
 assert.equal(isCloudReceiverEntrypoint(url.href,{argvPath:script,pmExecPath:undefined}),true);
 assert.equal(isCloudReceiverEntrypoint(url.href,{argvPath:join(tmpdir(),'ProcessContainerFork.js'),pmExecPath:script}),true);
 assert.equal(isCloudReceiverEntrypoint(url.href,{argvPath:join(tmpdir(),'another-app.mjs'),pmExecPath:join(tmpdir(),'another-app.mjs')}),false);
});

test('a PM2-style ESM container actually opens the configured receiver port',{timeout:15000},async()=>{
 const directory=mkdtempSync(join(tmpdir(),'adms-pm2-entry-')),probe=net.createServer();
 probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const code=`process.argv[1]=${JSON.stringify(join(directory,'ProcessContainerFork.js'))};process.env.pm_exec_path=${JSON.stringify(script)};globalThis.fetch=async()=>Response.json({devices:[]});await import(${JSON.stringify(url.href)});`;
 const child=spawn(process.execPath,['--input-type=module','-e',code],{windowsHide:true,env:{...process.env,PORT:String(port),ADMS_APP_ORIGIN:'https://mm.test',ADMS_CLOUD_CONFIGS:'[]',ADMS_MANAGED_SERIALS:'[]',ADMS_RESTORE_TEST:'',ADMS_DATA_DIR:directory,BIOMETRIC_WAKE_TOKEN:'b'.repeat(64)},stdio:['ignore','ignore','pipe']});
 const exited=once(child,'exit');
 let stderr='';child.stderr.on('data',data=>{stderr+=data.toString();});
 try{
  let health;
  for(let i=0;i<100&&!health;i++){
   if(child.exitCode!==null)throw Error('Receiver exited before opening its port: '+stderr);
   try{const response=await fetch('http://127.0.0.1:'+port+'/readyz',{signal:AbortSignal.timeout(300)});if(response.ok)health=await response.json();}catch{}
   if(!health)await new Promise(resolve=>setTimeout(resolve,30));
  }
  assert.deepEqual(health,{ok:true,mode:'cloud-registry'});
 }finally{
  child.kill('SIGTERM');
  const timer=setTimeout(()=>child.kill('SIGKILL'),2000);await exited;clearTimeout(timer);
  rmSync(directory,{recursive:true,force:true});
 }
});
