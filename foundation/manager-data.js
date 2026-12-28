export const isManager=id=>/^manager-[a-f0-9-]{36}$/.test(id);
export function managerContacts(rows,emails,allowPair=false){
 const contacts={};
 for(const row of rows){
  if(!isManager(row.user))continue;
  const email=emails[row.user]?.trim().toLowerCase();
  if(!row.manager?.trim())throw Error('Enter the manager’s name on '+row.name+'.');
  if(!email&&allowPair)continue;
  if(!email||email.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email)||email.split('@').length!==2)
   throw Error('Enter a valid sign-in email for '+row.manager+'.');
  if(contacts[email])throw Error('Use a different email for each game manager.');
  contacts[email]=row.user;
 }
 return contacts;
}
export function managerRoute(hash){
 const parts=hash.match(/^#manager=([A-Za-z0-9]{20})\/([A-Za-z0-9]{20})\/(manager-[a-f0-9-]{36})$/);
 return parts?.slice(1);
}
