export function loginIdentifier(value){
 const identifier=String(value||'').trim();
 if(identifier.includes('@'))return {email:identifier.toLowerCase()};
 if(/^[+\d ()-]+$/.test(identifier))return {phone:identifier,country:'IN'};
 return {userId:identifier};
}
