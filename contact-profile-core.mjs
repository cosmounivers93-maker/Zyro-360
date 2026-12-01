// Contact blocks are per-account and apply to one-to-one messages and personal invitations.
// Group chats, safety sharing and administrator privileges are deliberately independent.
export function blockedBy(owner,peerId){
 return Array.isArray(owner?.contactBlockedIds)&&owner.contactBlockedIds.includes(peerId);
}
export function privateContactBlocked(a,b){
 return !!a&&!!b&&(blockedBy(a,b.id)||blockedBy(b,a.id));
}
export function updateContactBlock(owner,peerId,enabled){
 const ids=new Set(Array.isArray(owner.contactBlockedIds)?owner.contactBlockedIds:[]);
 if(enabled){if(!ids.has(peerId)&&ids.size>=200)throw Error('Limite contatti bloccati raggiunto.');ids.add(peerId);}
 else ids.delete(peerId);
 owner.contactBlockedIds=[...ids];
 return enabled;
}
export function contactProfile(user,isAdmin,blocked){
 return {id:user.id,name:user.name,avatar:user.avatar||null,isAdmin:!!isAdmin,blocked:!!blocked};
}
