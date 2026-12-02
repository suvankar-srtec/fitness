// Browsers cap persistent cookies; renew on authenticated workspace/profile reads.
export const SESSION_COOKIE_SECONDS=400*24*60*60;
export function keepSessionCookie(response,token){
 if(token&&response.ok)response.cookies.set('session',token,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:SESSION_COOKIE_SECONDS});
 return response;
}
