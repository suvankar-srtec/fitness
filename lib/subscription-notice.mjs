export const digigraptekSupport={phone:'+919230965297',phoneLabel:'+91 92309 65297',email:'info@digigraptek.com'};
export const subscriptionExpiredMessage='Subscription has expired. Please contact Digigraptek. Phone: '+digigraptekSupport.phoneLabel+'. Email: '+digigraptekSupport.email+'.';
export function isSubscriptionNotice(message,code){return ['SUBSCRIPTION_EXPIRED','GYM_SUBSCRIPTION_INACTIVE'].includes(code)||/\b(?:organization )?subscription (?:is not active|has expired|expired)\b/i.test(String(message||''));}
