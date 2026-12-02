export function planDiscount(amount,value=0){
 const cents=v=>{const text=String(v??0).trim();if(!/^\d{1,10}(\.\d{1,2})?$/.test(text))return null;const [a,b='']=text.split('.');return BigInt(a)*100n+BigInt(b.padEnd(2,'0'));};
 const base=cents(amount),discount=cents(value);if(base===null||discount===null||discount>base)return null;
 const format=n=>String(n/100n)+'.'+String(n%100n).padStart(2,'0');return {discount:format(discount),net:format(base-discount)};
}
