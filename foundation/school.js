import {execFileSync} from 'node:child_process';
import {productionConfig,checkProject} from './release.js';

function firebase(project,command,...args){
 try{
  const raw=execFileSync('./node_modules/.bin/firebase',[command,...args,'--project',project,'--non-interactive','--json'],{
   encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000
  });
  const reply=JSON.parse(raw);
  if(reply.status==='success')return reply.result;
 }catch{}
 throw Error('Could not read '+command+' for '+project+'. Check the Cloud Shell account, project ID, Web app and default database. No deployment attempted.');
}

export function schoolConfig(project,read=firebase){
 checkProject(project);
 const app=read(project,'apps:sdkconfig','WEB')?.sdkConfig;
 if(!app)throw Error('Register one Web app in Project settings.');
 // Firebase can return optional service fields. Only copy the Web fields we use.
 const {apiKey,authDomain,projectId,appId,messagingSenderId}=app;
 const config=productionConfig(project,{apiKey,authDomain,projectId,appId,messagingSenderId});
 const db=read(project,'firestore:databases:get','(default)');
 if(db?.name!=='projects/'+project+'/databases/(default)'||db.type!=='FIRESTORE_NATIVE'||!db.locationId)
  throw Error('Expected the school project’s default Firestore Native database. Check the selected project and database mode.');
 return {config,location:db.locationId};
}
