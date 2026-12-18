const fs=require('node:fs'),path=require('node:path');
const config=JSON.parse(fs.readFileSync(path.join(__dirname,'firebase-web-config.json'),'utf8'));
const keys=['VITE_FIREBASE_API_KEY','VITE_FIREBASE_AUTH_DOMAIN','VITE_FIREBASE_PROJECT_ID','VITE_FIREBASE_STORAGE_BUCKET','VITE_FIREBASE_MESSAGING_SENDER_ID','VITE_FIREBASE_APP_ID','VITE_CALENDAR_ORIGINS'];
if(config.VITE_FIREBASE_PROJECT_ID!=='workflow-arangement'||keys.slice(0,6).some(key=>!config[key])||Object.entries(config).some(([key,value])=>!keys.includes(key)||typeof value!=='string'||/[\r\n]/.test(value)))throw new Error('Unexpected public Firebase web config.');
fs.writeFileSync(path.join(__dirname,'../.env.local'),keys.filter(key=>Object.hasOwn(config,key)).map(key=>key+'='+config[key]).join('\n')+'\n');
console.log('Prepared ignored .env.local from public browser identifiers; no server credential required.');
