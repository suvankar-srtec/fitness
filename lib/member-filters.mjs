export function matchesMemberGender(member,selected=[]){return selected.length===0||selected.some(gender=>gender.toLowerCase()===String(member.gender||'').trim().toLowerCase());}
