import { spawn } from 'node:child_process';
const child=spawn(process.execPath,['--import',new URL('./services.mjs',import.meta.url).href,'node_modules/next/dist/bin/next','dev','--hostname','localhost','--port','3100'],{
  stdio:'inherit',
  env:{...process.env,NODE_ENV:'development',BOOKMARK_E2E:'1',NEXT_TELEMETRY_DISABLED:'1',
    DATABASE_URL:'postgresql://fixture:fixture@bookmark-e2e.invalid/fixture',APP_URL:'http://localhost:3100',
    X_CLIENT_ID:'fixture',X_CLIENT_SECRET:'fixture',X_CALLBACK_URL:'http://localhost:3100/auth/callback',
    OWNER_X_USER_ID:'123',TOKEN_ENCRYPTION_KEY:'a'.repeat(64),LLM_API_KEY:'fixture',CRON_SECRET:'b'.repeat(32),BACKGROUND_ENABLED:'false',
  },
});
child.on('exit',code=>{process.exitCode=code??1;});
for(const signal of ['SIGTERM','SIGINT']) process.on(signal,()=>{child.kill(signal);});
