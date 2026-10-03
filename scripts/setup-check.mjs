import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
const required=['DATABASE_URL','APP_URL','X_CLIENT_ID','X_CLIENT_SECRET','X_CALLBACK_URL','OWNER_X_USER_ID','TOKEN_ENCRYPTION_KEY','LLM_API_KEY','CRON_SECRET'];
let valid=true;
for(const name of required) {
  const value=process.env[name];
  const ok=!!value && !value.startsWith('your_');
  console.log(`${name}: ${ok?'present':'missing'}`); if(!ok) valid=false;
}
if(process.env.TOKEN_ENCRYPTION_KEY && !/^[a-fA-F0-9]{64}$/.test(process.env.TOKEN_ENCRYPTION_KEY)) { console.error('Encryption key must contain 64 hexadecimal characters.'); valid=false; }
if(process.env.OWNER_X_USER_ID && !/^\d+$/.test(process.env.OWNER_X_USER_ID)) { console.error('Owner account ID must contain digits only.'); valid=false; }
if(process.env.CRON_SECRET && process.env.CRON_SECRET.length<32) { console.error('Scheduling secret must have at least 32 characters.'); valid=false; }
try {
  if(new URL('/auth/callback',process.env.APP_URL).href!==process.env.X_CALLBACK_URL) { console.error('Callback must match APP_URL + /auth/callback.'); valid=false; }
} catch { console.error('Application URL is not configured correctly.'); valid=false; }
console.log('No credentials were displayed. This check does not contact any service.');
process.exitCode=valid?0:1;
