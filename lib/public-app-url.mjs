export const VPS_APP_URL='https://mm.digigraptek.com/';
// Retired deployment URLs must never be sent in account or QR messages.
export function publicAppUrl(base){
 try{
  const url=new URL(base||VPS_APP_URL);
  if(url.protocol!=='https:'||url.username||url.password||['localhost','127.0.0.1','[::1]'].includes(url.hostname))return null;
  if(url.hostname==='vercel.app'||url.hostname.endsWith('.vercel.app'))return VPS_APP_URL;
  return url.origin+'/';
 }catch{return null;}
}
