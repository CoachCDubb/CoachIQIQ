export const pilot={
 apiKey:'AIzaSyCDfZUk4e1RqAZh9vgdkK_0nfDDYqORX_0',
 authDomain:'coachiq-development-c5e14.firebaseapp.com',
 projectId:'coachiq-development-c5e14',
 storageBucket:'coachiq-development-c5e14.firebasestorage.app',
 messagingSenderId:'365699223725',
 appId:'1:365699223725:web:6c661352dd49ddf77db624'
};

export function checkProject(project){
 if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project||'')||project===pilot.projectId||project.startsWith('demo-'))
  throw Error('Specify a separate production project ID.');
}
export function productionConfig(project,config){
 checkProject(project);
 const keys=[...Object.keys(pilot),'measurementId','databaseURL'];
 if(!config||Object.keys(config).some(k=>!keys.includes(k)||typeof config[k]!=='string'))
  throw Error('Use only the public Firebase Web app configuration.');
 const {projectId,authDomain,appId,apiKey,messagingSenderId}=config;
 if(projectId!==project||authDomain!==project+'.firebaseapp.com'||!/^\d+$/.test(messagingSenderId)||
   !/^1:\d+:web:[a-f0-9]+$/.test(appId)||appId.split(':')[1]!==messagingSenderId||
   !/^AIza[\w-]{35}$/.test(apiKey)||apiKey===pilot.apiKey||messagingSenderId===pilot.messagingSenderId)
  throw Error('Check the production Web app, sender, project and default auth domain.');
 return {projectId,authDomain,appId,apiKey,messagingSenderId};
}
