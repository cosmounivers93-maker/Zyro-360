// Explicit opt-in for this incident, plus live individual grants.
export function advancedTheftAccess(owner,id,alert,inCircle,entitled){
  const allowed=Boolean(owner&&id!==owner.id&&inCircle&&entitled&&
    owner.pickRemoteEnabled===true&&alert?.active===true&&alert.kind==='pickpocket'&&
    alert.userId===owner.id&&alert.advancedProtection===true&&alert.recipients?.includes(id));
  const legacy=owner?.pickRemoteContacts||[];
  return {ring:allowed&&(owner.pickRemoteRingContacts??legacy).includes(id),
          lock:allowed&&(owner.pickRemoteLockContacts??legacy).includes(id)};
}
