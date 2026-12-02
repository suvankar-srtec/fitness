// Run inside the web container. Secrets stay in its environment, not argv.
if(!process.env.CRON_SECRET)throw Error('CRON_SECRET is required for renewal reminders');
const response=await fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/renewal-reminders',{
 headers:{authorization:'Bearer '+process.env.CRON_SECRET},
 signal:AbortSignal.timeout(290000),
});
if(!response.ok)throw Error('Renewal reminder job failed with HTTP '+response.status);
const result=await response.json();
console.log(JSON.stringify({sent:result.sent,unconfirmed:result.unconfirmed}));
