import {installTransit2222} from './navigation-transit-2222.mjs';
import {decodeChatMedia,mediaPublic,consumeOnce} from './chat-media-core.mjs';
import {installWeather} from './weather-free.mjs';
import {ownerNetworkAreas} from './admin-network-area.mjs';
import {speedKmh,step as speedAlertStep,receivedSpeedPermission} from './ultra-live-speed.mjs';
import {batteryFor, validBattery, validPlacePoint, placeTransition} from './family-presence-core.mjs';
import {createHttpCalls} from './http-voice-calls.mjs';
import {advancedTheftAccess} from './pick-advanced-access.mjs';
import {notificationProfile,callPushPayload,eventPushPayload2156} from './notification-channels.mjs';
import {blockedBy,privateContactBlocked,updateContactBlock,contactProfile} from './contact-profile-core.mjs';
import express from 'express';
import {journeyFixTime2160,journeyProgress2160,appendJourneyFix2160} from './journey-progress-2160.mjs';
import {installRecovery2140,recoveryEntitled} from './recovery-2140.mjs';
import {installAnnouncements2147} from './announcements-2147.mjs';
import {createGoogleFlow} from './google-auth-flow.mjs';
import {installReportMessaging} from './report-messaging.mjs';
import {installPrioritySupport} from './priority-support.mjs';
import {eraseAccount} from './account-deletion.mjs';
import {normalizeChatView,summarizeChat,chatPage} from './chat-view-core.mjs';
import {PlayBilling,PlayRepository,GooglePlayApi,createTokenCipher,accountId,PACKAGE} from './play-billing.mjs';
import {isIP} from 'node:net';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import webpush from 'web-push';
import pg from 'pg';
import firebaseAdmin from 'firebase-admin';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(process.env.DATA_DIR || path.join(root, 'data'));
fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
const dbPath = path.join(dataDir, 'zyro360.json');
const initial = { registrationIpBans: {}, users: {}, circles: {}, memberships: [], invites: {}, sessions: {}, alerts: {}, messages: {}, chatViews: {}, journeys: {}, checkins: {} };

// Firebase Admin is server-only. Add FIREBASE_SERVICE_ACCOUNT_JSON as a secret
// on Render; never upload its JSON key, private_key or access tokens to GitHub.
let fcmReady = false;
const fcmSecret = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
if (fcmSecret) {
  const serviceAccount = JSON.parse(fcmSecret);
  if (serviceAccount.project_id !== 'zyro-360') {
    throw new Error('Firebase service account belongs to the wrong project.');
  }
  firebaseAdmin.initializeApp({
    credential:firebaseAdmin.credential.cert(serviceAccount)
  });
  fcmReady = true;
}
// V15.5: PostgreSQL is the authoritative store. The previous local JSON file was
// TEMPORARY on free Render and MUST NOT be mistaken for a durable database.
// This bridge uses one JSONB snapshot for compatibility with existing features;
// move to relational tables and proper transaction-level concurrency before scaling.
let db = structuredClone(initial);
let pgPool = null;
let playBilling=null;
const billingReady=()=>playBilling?.ready===true;
const deletingAccounts=new Set();
const paidReceipt=user=>user?playBilling?.entitlement(user.id):null;
const premiumExpiry=user=>Math.max(Number(user?.premiumUntil||0),paidReceipt(user)?.expiresAt||0)||null;
let persistenceQueue = Promise.resolve();
let persistenceFailure = null;
let storageKind = 'temporary';
const PG_SQL = 'INSERT INTO zyro360_state (id, payload, updated_at) VALUES (1, $1::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET payload=EXCLUDED.payload, updated_at=NOW()';
async function initializeStorage() {
  const url = String(process.env.DATABASE_URL || '').trim();
  if (url) {
    if (!/^postgres(?:ql)?:\/\//i.test(url)) throw new Error('DATABASE_URL deve essere un indirizzo PostgreSQL valido.');
    pgPool = new pg.Pool({ connectionString:url, max:3, connectionTimeoutMillis:12000, idleTimeoutMillis:30000 });
    pgPool.on('error',err=>console.error('[ZYRO storage] Connessione inattiva:',err.message));
    await pgPool.query('CREATE TABLE IF NOT EXISTS zyro360_state (id INTEGER PRIMARY KEY CHECK (id=1), payload JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
    const result = await pgPool.query('SELECT payload FROM zyro360_state WHERE id=1');
    if (result.rowCount) {
      const saved = result.rows[0].payload;
      if (!saved || typeof saved !== 'object' || Array.isArray(saved) || !saved.users || !saved.sessions) {
        throw new Error('Il database contiene un archivio ZYRO non valido: avvio bloccato per proteggere i profili.');
      }
      db = { ...initial, ...saved };
      console.log(`[ZYRO storage] PostgreSQL: ${Object.keys(db.users).length} profili recuperati.`);
    } else {
      // IMPORTANT: The first deploy cannot read the PREVIOUS instance's
      // ephemeral filesystem. Never promise to recover its users automatically.
      db = structuredClone(initial);
      await pgPool.query(PG_SQL,[JSON.stringify(db)]);
      console.warn('[ZYRO storage] Database PostgreSQL nuovo. I vecchi profili su disco temporaneo NON sono stati migrati.');
    }
    storageKind = 'postgres';
  } else {
    if (process.env.ZYRO_REQUIRE_PERSISTENT_DB === 'true') {
      throw new Error('Archivio persistente obbligatorio: configura DATABASE_URL prima del deploy.');
    }
    try { db = { ...initial, ...JSON.parse(fs.readFileSync(dbPath, 'utf8')) }; }
    catch (err) { if (err.code !== 'ENOENT') throw err; db = structuredClone(initial); }
    console.warn('[ZYRO storage] MODALITÀ TEMPORANEA: account e chat possono sparire a ogni deploy/riavvio.');
  }
  db.journeys ||= {}; db.checkins ||= {}; db.modeDismissals ||= {}; db.adminAudit ||= []; db.userReports ||= []; db.profileInvites ||= {};
  db.pickRemoteCommands ||= {}; db.pickRemoteAudit ||= [];
  // Retire owner-only emergency location; preserve ordinary SOS and circle permissions.
  let retiredAdminGpsChanged=false;
  for (const user of Object.values(db.users||{})) {
    for (const field of ['emergencyCenterConsent','adminEmergencyLastAuditAt']) {
      if (Object.hasOwn(user,field)) { delete user[field]; retiredAdminGpsChanged=true; }
    }
  }
  for (const alert of Object.values(db.alerts||{})) {
    for (const field of ['adminEmergencyConsent','adminLastPosition','adminLastPositionSavedAt','adminLastAddress']) {
      if (Object.hasOwn(alert,field)) { delete alert[field]; retiredAdminGpsChanged=true; }
    }
  }
  let archiveMigrated=false;
  for(const report of db.userReports){
    if(['reviewed','dismissed'].includes(report.status)&&!report.adminArchivedAt){
      report.adminArchivedAt=report.reviewedAt||report.at||Date.now();archiveMigrated=true;
    }
  }
  if (retiredAdminGpsChanged||archiveMigrated) save();
}
// Admin identity is pinned by a server-side user ID, never by a browser flag or email address.
const ADMIN_ID = String(process.env.ZYRO_ADMIN_USER_ID || '').trim();
// Browser microphone tracks cannot survive a backend restart; do not claim audio is live.
for (const alert of Object.values(db.alerts)) alert.hasAudio = false;
let locations = new Map();
const sockets = new Map();
const throttle = new Map();
const PORT = Number(process.env.PORT || 3000);
const prod = process.env.NODE_ENV === 'production';
const SESSION_MAX_AGE = 30 * 24 * 3600 * 1000;
const MAX_USER_CIRCLES = 12;
const MAX_GROUP_MEMBERS = 20;
const circleCapacity = circle => circle?.kind === 'direct' ? 2 : MAX_GROUP_MEMBERS;
const hash = v => crypto.createHash('sha256').update(v).digest('hex');
// The public address starts with the registration name, never a fixed ZYRO prefix.
// The opaque hash protects internal IDs; registration slugs are stable for new accounts.
const profileSlug = name => String(name||'Utente').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,20)||'UTENTE';
const publicProfileId = value => {
  const u = typeof value === 'object' ? value : db.users[value];
  const id = u?.id || value;
  return (u?.profileNamePrefix || profileSlug(u?.name)) + '-' +
    hash('zyro-profile-public-v1:'+id).slice(0,16).toUpperCase();
};
// Previous addresses remain accepted for existing contacts/invites during migration.
const legacyProfileId = id => 'ZYRO-' + hash('zyro-profile-public-v1:'+id).slice(0,16).toUpperCase();
const token = (n = 24) => crypto.randomBytes(n).toString('base64url');
const now = () => Date.now();
// Only a verified, server-side purchase may set premiumUntil. Never trust premium=true from a browser.
// Google Play receipts are verified by the backend; client flags cannot grant access.
// Entitlements are server-owned. Subscription verification will set plan + expiry.
const premiumPlan = user => {
 if(isOwner(user)||user?.premiumGiftLifetime===true)return 'family';
 const receipt=paidReceipt(user);
 const legacy=Number(user?.premiumUntil||0)>now()?(user.premiumPlan==='family'?'family':'personal'):'free';
 if(receipt?.plan==='family'||legacy==='family')return 'family';
 return receipt?.plan||legacy;
};
const premiumActive = user => premiumPlan(user)!=='free';
// Transitional unified entitlement: an ACTIVE verified subscription unlocks all features.
// The new Google Play product/price migration is deliberately a separate final step.
const familyActive = user => premiumActive(user);
const energyShareEntitled = user => Boolean(user && !user.bannedAt && (isOwner(user) || paidReceipt(user) || Number(user.premiumUntil||0)>now()));
const planFeatures = user => ({energyShare:energyShareEntitled(user),sos:premiumActive(user),pickpocket:premiumActive(user),pickAdvanced:premiumActive(user),remoteControl:familyActive(user),sosAudio:familyActive(user),journey:familyActive(user),checkin:familyActive(user)});
const isOwner = user => Boolean(ADMIN_ID && user && user.id === ADMIN_ID && !user.bannedAt);
const isAdmin = user => Boolean(user && !user.bannedAt && (isOwner(user) || (ADMIN_ID && user.adminDelegated === true)));
const adminRole = user => isOwner(user) ? 'owner' : isAdmin(user) ? 'delegate' : 'user';
const adminIds = () => Object.values(db.users).filter(isAdmin).map(u=>u.id);
const banNotice = 'A causa di una violazione delle norme e delle politiche di utilizzo, risulta che tu abbia utilizzato in modo scorretto ZYRO 360. Il tuo account è stato sospeso. Se ritieni si tratti di un errore, contatta l’assistenza tramite i recapiti dell’informativa privacy.';
const allowedRecipients = (userId, ids) => Array.isArray(ids) && ids.length <= 60 && ids.every(x => typeof x==='string' && x.length < 100) ? [...new Set(ids)].filter(x=>x!==userId && sharedCircle(userId,x)) : null;
function validCoords(point){const lat=Number(point?.lat),lon=Number(point?.lon),accuracy=Number(point?.accuracy||0);return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180&&Number.isFinite(accuracy)&&accuracy>=0&&accuracy<=100000?{lat,lon,accuracy,updatedAt:now()}:null;}
function metersBetween(a,b){const r=Math.PI/180,phi=(b.lat-a.lat)*r,l=(b.lon-a.lon)*r;const q=Math.sin(phi/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(l/2)**2;return 12742000*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));}
// A selected contact receives an invitation, not automatic live-route access.
function journeyDecision(j,viewer){return j?.responseBy?.[viewer] || 'pending';}
function journeyAccepted2115(j){return (j.recipients||[]).filter(id=>db.users[j.userId]&&db.users[id]&&!db.users[id].bannedAt&&sharedCircle(j.userId,id)&&!privateContactBlocked(db.users[j.userId],db.users[id])&&journeyDecision(j,id)==='accepted');}
function notifyJourneyProgress2116(j,owner,arrived){
 const title=arrived?'Destinazione raggiunta · Zyro 360':'Quasi a destinazione · Zyro 360';
 const targets=journeyAccepted2115(j),name=cleanText(owner.name,36);
 void sendEventPush([owner.id],title,arrived?(j.arrivalSource==='gps'?'Destinazione raggiunta automaticamente tramite GPS.':'Hai raggiunto la destinazione.'):'Hai quasi raggiunto la destinazione.','journey').catch(e=>console.warn('[journey owner push]',e.message));
 if(targets.length)void sendEventPush(targets,title,name+(arrived?' è arrivato a destinazione.':' ha quasi raggiunto la destinazione.'),'journey',owner).catch(e=>console.warn('[journey recipient push]',e.message));
}
function journeyAccessFor(ownerId,viewer){
 const j=db.journeys[ownerId];
 return !!j && ['active','late'].includes(j.status) && (j.recipients||[]).includes(viewer) &&
   journeyDecision(j,viewer)==='accepted' && !!db.users[ownerId]?.sharing && sharedCircle(ownerId,viewer);
}
const journeySamples2160=new Map();
function readJourneyProgress2160(j){const entry=journeySamples2160.get(j.userId);return entry?.id===j.id?journeyProgress2160(entry.samples,j.progressStartMeters,j.transportMode,now()):null;}
function recordJourneyProgress2160(j,t,left,accuracy){let entry=journeySamples2160.get(j.userId);if(entry?.id!==j.id)entry={id:j.id,samples:[]};entry.samples=appendJourneyFix2160(entry.samples,{t,left,accuracy});journeySamples2160.set(j.userId,entry);}
// Drop transient distance samples for inactive/stale trips, without retaining location history.
setInterval(()=>{for(const [id,e] of journeySamples2160){const j=db.journeys[id];if(!j||j.id!==e.id||!['active','late'].includes(j.status)||!db.users[id]?.sharing||now()-(e.samples.at(-1)?.t||0)>120000)journeySamples2160.delete(id);}},60000).unref();
const journeyModes2159=new Set(['foot','car','bike','bus','train','plane']);
const journeyMode2159=j=>journeyModes2159.has(j?.transportMode)?j.transportMode:null;
const publicJourney = (j,viewer) => {
 if(!j)return null;
 const owner=j.userId===viewer;
 if(!owner && (!(j.recipients||[]).includes(viewer)||!db.users[j.userId]||!db.users[viewer]||!sharedCircle(j.userId,viewer)||privateContactBlocked(db.users[j.userId],db.users[viewer])))return null;
 const response=owner?'owner':journeyDecision(j,viewer);
 if(response==='declined')return null;
 const active=['active','late'].includes(j.status);
 const visible=owner||(response==='accepted'&&active);
 const gps=locations.get(j.userId);
 return {id:j.id,userId:j.userId,name:db.users[j.userId]?.name||'Contatto',
  destination:j.destination,dueAt:Number.isFinite(j.dueAt)?j.dueAt:null,startedAt:j.startedAt,status:j.status,chatInvite:!owner&&(j.chatInviteRecipients||[]).includes(viewer),
  autoSosTriggeredAt:j.autoSosTriggeredAt||null,
  autoSosPushAccepted:owner?(j.autoSosPushAccepted??null):undefined,
  arrivedAt:j.arrivedAt||null,approachingAt:visible?j.approachingAt||null:null,autoArrival:!!j.autoArrival,response,
  transportMode:journeyMode2159(j),
  arrivalSource:j.status==='arrived'?(j.arrivalSource||null):null,
  liveProgress:visible&&active&&db.users[j.userId]?.sharing?readJourneyProgress2160(j):null,
  progressStartMeters:visible&&active&&db.users[j.userId]?.sharing&&Number.isFinite(j.progressStartMeters)?j.progressStartMeters:null,
  destinationPoint:visible?(j.destinationPoint||null):null,
  currentPoint:visible && active && db.users[j.userId]?.sharing && gps &&
    now()-gps.updatedAt<120000 ? {lat:gps.lat,lon:gps.lon,accuracy:gps.accuracy,updatedAt:gps.updatedAt}:null,
  responseCounts:owner?{accepted:journeyAccepted2115(j).length,
   pending:(j.recipients||[]).filter(id=>journeyDecision(j,id)==='pending').length,
   declined:(j.recipients||[]).filter(id=>journeyDecision(j,id)==='declined').length}:undefined};
};
// 2125: recipient consent precedes activation; old already-running check-ins keep their authorized recipients.
const checkinDecision2125=(c,id)=>c.responseBy?(c.responseBy[id]||'pending'):'accepted';
const checkinPeer2125=(c,id)=>!!db.users[c.userId]&&!db.users[c.userId].bannedAt&&!!db.users[id]&&!db.users[id].bannedAt&&sharedCircle(c.userId,id)&&!privateContactBlocked(db.users[c.userId],db.users[id])&&(db.users[c.userId].sosRecipients||[]).includes(id);
const publicCheckin = (c,viewer) => c && (c.userId===viewer || ((c.recipients||[]).includes(viewer)&&checkinPeer2125(c,viewer))) ? {id:c.id,userId:c.userId,name:db.users[c.userId]?.name||'Contatto',dueAt:c.dueAt,status:c.status,minutes:c.minutes||null,requestExpiresAt:c.requestExpiresAt||null,response:c.userId===viewer?undefined:checkinDecision2125(c,viewer),responseCounts:c.userId===viewer?{accepted:(c.recipients||[]).filter(id=>checkinDecision2125(c,id)==='accepted').length,pending:(c.recipients||[]).filter(id=>checkinDecision2125(c,id)==='pending').length}:undefined,completedAt:c.completedAt||null,autoSosTriggeredAt:c.autoSosTriggeredAt||null} : null;

const cleanText = (s, max = 60) => String(s || '').trim().replace(/[\u0000-\u001F\u007F<>]/g, '').slice(0, max);
const publicUser = u => ({ id: u.id, profileId:publicProfileId(u), name: u.name, avatar: u.avatar || null });
function save() {
  if (persistenceFailure) throw new Error('Database temporaneamente indisponibile: modifica non confermata.');
  const snapshot = JSON.stringify(db);
  if (pgPool) {
    // Serialized, immutable snapshots avoid out-of-order writes. Each successful
    // mutating HTTP response waits for all queued writes before acknowledging.
    persistenceQueue = persistenceQueue.then(()=>pgPool.query(PG_SQL,[snapshot]));
    persistenceQueue.catch(err=>{
      persistenceFailure=err;
      console.error('[ZYRO storage] Salvataggio PostgreSQL fallito:',err.message);
    });
    return;
  }
  const tmp = `${dbPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp,snapshot,{mode:0o600});
  fs.renameSync(tmp,dbPath);
}

function passwordHash(p, salt) { return crypto.scryptSync(p, salt, 64).toString('hex'); }
function verifyPassword(p, u) { const stored = Buffer.from(u.passwordHash, 'hex'); const calc = Buffer.from(passwordHash(p, u.salt), 'hex'); return stored.length === calc.length && crypto.timingSafeEqual(stored, calc); }
// PIN is a second knowledge secret, not a second factor. Never log or expose it.
const pinFeature=()=>process.env.ZYRO_ACCOUNT_PIN_ENABLED==='true';
// Separate rollout switch: only the configured Creator is challenged during pilot.
const pinCreatorPilot=()=>process.env.ZYRO_ACCOUNT_PIN_CREATOR_PILOT==='true';
const pinRequired=u=>pinFeature()||!!u?.pinHash||(pinCreatorPilot()&&isOwner(u));
const pinConfigured=()=>typeof process.env.ZYRO_PIN_PEPPER==='string'&&Buffer.from(process.env.ZYRO_PIN_PEPPER,'base64').length>=32;
const validPin=p=>typeof p==='string'&&/^[0-9]{4}$/.test(p);
function pinDigest(pin,salt){
 const key=Buffer.from(process.env.ZYRO_PIN_PEPPER,'base64');
 const secret=crypto.createHmac('sha256',key).update('zyro-account-pin-v1:'+pin).digest();
 return crypto.scryptSync(secret,salt,32);
}
function setAccountPin(u,pin){
 u.pinSalt=token(16);u.pinHash=pinDigest(pin,u.pinSalt).toString('hex');
 delete u.pinFailures;delete u.pinLockedUntil;
}
function pinCheck(req,res,u,pin){
 if(!pinConfigured()){res.status(503).json({error:'Verifica di sicurezza temporaneamente non disponibile.'});return false;}
 if(Number(u.pinLockedUntil||0)>now()){res.status(429).json({error:'Troppi tentativi PIN. Riprova tra 15 minuti.'});return false;}
 if(!validPin(pin)){res.status(400).json({error:'Inserisci un PIN di 4 cifre.'});return false;}
 const stored=Buffer.from(u.pinHash||'','hex');
 const calc=pinDigest(pin,u.pinSalt||'invalid');
 if(stored.length!==calc.length||!crypto.timingSafeEqual(stored,calc)){
  u.pinFailures=Number(u.pinFailures||0)+1;
  if(u.pinFailures>=5){u.pinLockedUntil=now()+15*60000;u.pinFailures=0;}
  save();res.status(401).json({error:'PIN non corretto.'});return false;
 }
 delete u.pinFailures;delete u.pinLockedUntil;save();return true;
}
function revokeCredentialSessions(u){
 for(const [k,v] of Object.entries(db.sessions))if(v.userId===u.id)delete db.sessions[k];
 u.fcmTokens=[];for(const ws of connections(u.id))ws.terminate();
}
function getCookie(req, key) { const raw = req.headers.cookie || ''; const part = raw.split(';').map(x => x.trim()).find(x => x.startsWith(`${key}=`)); return part ? decodeURIComponent(part.slice(key.length + 1)) : null; }
function auth(req) { const sid = getCookie(req, 'cs_session'); const s = sid && db.sessions[hash(sid)]; return s && s.expiresAt > now() && !deletingAccounts.has(s.userId) ? db.users[s.userId] : null; }
function setCookie(res, sid) { res.cookie('cs_session', sid, { httpOnly: true, secure: prod, sameSite: 'lax', path: '/', maxAge: SESSION_MAX_AGE }); }
function loginUser(res, id) { const account=db.users[id]; if(account&&!account.profileNamePrefix)account.profileNamePrefix=profileSlug(account.name); const sid = token(32); db.sessions[hash(sid)] = { userId: id, expiresAt: now() + SESSION_MAX_AGE }; setCookie(res, sid); save(); }
function memberIds(circleId) { return db.memberships.filter(m => m.circleId === circleId).map(m => m.userId); }
function userCircles(id) { return db.memberships.filter(m => m.userId === id).map(m => db.circles[m.circleId]).filter(Boolean); }
function sharedCircle(a, b) { return a === b || userCircles(a).some(c => memberIds(c.id).includes(b)); }
/** On disconnect, revoke ALL old relationship grants, including pending commands. */
function pruneDisconnectedPermissions(){
 for(const owner of Object.values(db.users))owner.speedGrants=speedGrants(owner);
  const keys=['gpsRecipients','sosRecipients','sosAudioRecipients','pickRemoteContacts',
    'pickRemoteRingContacts','pickRemoteLockContacts'];
  for(const owner of Object.values(db.users)){
    for(const key of keys)if(Array.isArray(owner[key]))
      owner[key]=owner[key].filter(id=>id!==owner.id&&sharedCircle(owner.id,id));
    if(owner.batterySharing){
      owner.batterySharing.recipients=(owner.batterySharing.recipients||[]).filter(id=>canPresenceContact(owner.id,id));
      if(!owner.batterySharing.recipients.length){owner.batterySharing.enabled=false;batteryReadings.delete(owner.id);}
    }
    if(owner.crashSettings)owner.crashSettings.recipients=(owner.crashSettings.recipients||[]).filter(id=>canPresenceContact(owner.id,id));
    for(const place of owner.savedArrivalPlaces||[]){
      place.recipients=(place.recipients||[]).filter(id=>canPresenceContact(owner.id,id));
      for(const id of Object.keys(place.shareRequests||{}))if(!place.recipients.includes(id))delete place.shareRequests[id];
      if(!place.recipients.length){place.enabled=false;place.armed=false;place.insideConfirmed=false;}
    }
    if(!(owner.pickRemoteRingContacts??owner.pickRemoteContacts??[]).length &&
       !(owner.pickRemoteLockContacts??owner.pickRemoteContacts??[]).length)
      owner.pickRemoteEnabled=false;
  }
  for(const alert of Object.values(db.alerts))
    if(Array.isArray(alert.recipients))
      alert.recipients=alert.recipients.filter(id=>sharedCircle(alert.userId,id));
  for(const [owner,cmd] of Object.entries(db.pickRemoteCommands||{}))
    if(!db.users[owner]||!db.users[cmd.by]||!sharedCircle(owner,cmd.by)||
       !db.users[owner]?.pickRemoteEnabled ||
       !(db.users[owner]?.pickRemoteContacts||[]).includes(cmd.by))
      delete db.pickRemoteCommands[owner];
}
function remoteAccessFor(owner,id,alert){
  return advancedTheftAccess(owner,id,alert,Boolean(owner&&sharedCircle(owner.id,id)),Boolean(owner&&familyActive(owner)));
}
function sosAudioAccessFor(owner,id){
  return !!owner&&id!==owner.id&&sharedCircle(owner.id,id)&&
    owner.sosAudioConsent===true&&familyActive(owner)&&
    Array.isArray(owner.sosAudioRecipients)&&owner.sosAudioRecipients.includes(id)&&
    (owner.sosRecipients||[]).includes(id);
}
// For legacy profiles, preserve previous all-circle-sharing until their owner
// explicitly customizes contact access. New profiles start with an empty list.
function gpsRecipientsFor(owner) {
  if (Array.isArray(owner.gpsRecipients)) return owner.gpsRecipients.filter(id => id!==owner.id && sharedCircle(owner.id,id));
  // Older profiles keep existing circle GPS access, but joining a chat-only
  // group must never silently start sharing location with new members.
  const legacy=new Set();
  for(const c of userCircles(owner.id).filter(c=>c.kind!=='chat'))
    for(const id of memberIds(c.id))if(id!==owner.id)legacy.add(id);
  return [...legacy];
}
function mayViewSharedGps(owner, viewerId) {
  return !!owner?.sharing && gpsRecipientsFor(owner).includes(viewerId);
}
const speedReadings=new Map(),speedAlerts=new Map();
function speedGrants(u){return Object.fromEntries(Object.entries(u.speedGrants||{}).filter(([id])=>canPresenceContact(u.id,id)&&gpsRecipientsFor(u).includes(id)));}
function speedPermissionFor(u,id){return receivedSpeedPermission(speedGrants(u)[id],!!premiumActive(u)&&canPresenceContact(u.id,id),mayViewSharedGps(u,id));}
function speedAllowed(u,id){return speedPermissionFor(u,id).speedAuthorized;}
function contactSpeed(u,id){const r=speedReadings.get(u.id);return speedAllowed(u,id)&&r&&now()-r.at<=15000?r.kmh:null;}
function recordSpeed(u,body,accuracy,at){
 const grants=speedGrants(u);if(!u.sharing||!premiumActive(u)||!Object.keys(grants).length){speedReadings.delete(u.id);speedAlerts.delete(u.id);return;}
 const kmh=speedKmh(body.speedMps,accuracy);speedReadings.set(u.id,{kmh,at});const states=speedAlerts.get(u.id)||new Map();speedAlerts.set(u.id,states);
 for(const id of states.keys())if(!Object.hasOwn(grants,id)||!speedAllowed(u,id))states.delete(id);
 for(const [id,g] of Object.entries(grants)){if(!speedAllowed(u,id)||!Number.isInteger(g.threshold)){states.delete(id);continue;}const n=speedAlertStep(states.get(id),kmh,g.threshold,at);states.set(id,n);if(n.notify)void sendEventPush([id],'Ultra Live Speed • Zyro 360',cleanText(u.name,36)+' ha superato i '+g.threshold+' km/h. Velocità rilevata: '+kmh+' km/h.','general',u).catch(err=>console.warn('[speed push]',err.message));}
}
function connections(id) { return sockets.get(id) || new Set(); }
function online(id) { return connections(id).size > 0; }
function currentAlert(id) { return Object.values(db.alerts).find(a => a.userId === id && a.active) || null; }
function canSeeAlert(viewerId, alert) {
  if (!alert || !sharedCircle(viewerId, alert.userId)) return false;
  return viewerId === alert.userId || (Array.isArray(alert.recipients) && alert.recipients.includes(viewerId));
}
function alertAudience(alert) {
  if (alert.kind === 'pickpocket') return new Set([alert.userId, ...(alert.recipients || []).filter(id => sharedCircle(id, alert.userId))]);
  return new Set([alert.userId, ...(alert.recipients || []).filter(id => sharedCircle(id, alert.userId))]);
}

function activeRecipients(id) { const recipients = new Set([id]); for (const c of userCircles(id)) for (const member of memberIds(c.id)) recipients.add(member); return recipients; }
function stateFor(id) {
  const me = db.users[id];
  if (!me) return null;
  const circles = userCircles(id).map(c => ({
    id: c.id, name: c.name, kind: c.kind === 'chat' ? 'chat' : c.kind === 'direct' ? 'direct' : 'group', memberLimit:circleCapacity(c), ownerId: c.ownerId, mine: c.ownerId === id,
    members: memberIds(c.id).filter(x => db.users[x]).map(x => {
      const u = db.users[x]; const alert = currentAlert(x);
      const visibleAlert = alert && canSeeAlert(id,alert) ? alert : null;
      const emergencyShare = !!(visibleAlert?.recipients?.includes(id));
      const shared = Boolean(mayViewSharedGps(u,id) || journeyAccessFor(u.id,id) || (visibleAlert?.kind === 'pickpocket' && emergencyShare));
      const location = (shared || emergencyShare) && locations.has(x) ? locations.get(x) : null;
      const membership = db.memberships.find(m => m.circleId === c.id && m.userId === x);
      return { ...publicUser(u), battery:readContactBattery(u,id), ...speedPermissionFor(u,id), speedKmh:contactSpeed(u,id), invitedByMe: membership?.invitedBy === id, joinedAt:membership?.joinedAt||null, online: online(x), sharing: shared, location, sos: visibleAlert ? { id: alert.id, startedAt: alert.startedAt, hasAudio: !!alert.hasAudio && sosAudioAccessFor(u,id), kind: alert.kind || 'sos' } : null };
    })
  }));
  const alerts = Object.values(db.alerts).filter(a => a.active && canSeeAlert(id, a)).map(a => ({
    id: a.id, userId: a.userId, name: db.users[a.userId]?.name || 'Contatto',
    startedAt: a.startedAt, kind: a.kind || 'sos',
    hasAudio:Boolean(a.hasAudio) && (a.userId===id || sosAudioAccessFor(db.users[a.userId],id)),
    remoteActions:remoteAccessFor(db.users[a.userId],id,a),
    remoteActionsAuthorized:Object.values(remoteAccessFor(db.users[a.userId],id,a)).some(Boolean),
    address:a.address||null, location: (mayViewSharedGps(db.users[a.userId],id) || a.recipients?.includes(id)) ? (locations.get(a.userId)||null) : null
  })).sort((a,b) => b.startedAt - a.startedAt);
  const myInvites = Object.values(db.profileInvites||{}).filter(inv => inv && inv.expiresAt>now() && (inv.to===id || inv.from===id)).map(inv=>({
    id:inv.id, circleId:inv.circleId, circleName:db.circles[inv.circleId]?.name||(inv.kind==='direct'?'Collegamento privato':'Cerchia'), circleKind:inv.kind==='direct'||db.circles[inv.circleId]?.kind==='direct'?'direct':'group',
    status:inv.status, expiresAt:inv.expiresAt, createdAt:inv.createdAt,
    direction:inv.to===id?'received':'sent',joinRequest:inv.joinRequest===true,
    peerName:db.users[inv.to===id?inv.from:inv.to]?.name||'Utente'
  })).filter(inv=>inv.status==='pending'||inv.direction==='sent').sort((a,b)=>b.createdAt-a.createdAt).slice(0,60);
  return { me: { ...publicUser(me), email: me.email, sharing: !!me.sharing, sos: currentAlert(id)?.id || null, alertKind: currentAlert(id)?.kind || null, theftShare: !!(currentAlert(id)?.kind==='pickpocket' && currentAlert(id)?.recipients?.length), theftDelivery:currentAlert(id)?.kind==='pickpocket'?{recipients:currentAlert(id).recipients.length,push:currentAlert(id).pushResult||null}:null, sosRecipients: (me.sosRecipients || []).filter(x => sharedCircle(id,x)),
  sosAudioRecipients:(me.sosAudioRecipients||[]).filter(x=>sharedCircle(id,x)),
  pickRemoteContacts:familyActive(me)?(me.pickRemoteContacts||[]).filter(x=>sharedCircle(id,x)):[],
  pickRemoteRingContacts:familyActive(me)?(me.pickRemoteRingContacts??me.pickRemoteContacts??[]).filter(x=>sharedCircle(id,x)):[],
  pickRemoteLockContacts:familyActive(me)?(me.pickRemoteLockContacts??me.pickRemoteContacts??[]).filter(x=>sharedCircle(id,x)):[],
  sosAudioConsent:familyActive(me)&&me.sosAudioConsent===true,premiumPlan:premiumPlan(me),features:planFeatures(me), gpsRecipients:gpsRecipientsFor(me), speedGrants:speedGrants(me), premiumActive:premiumActive(me), creatorPremium:isOwner(me), accountPinConfigured:!!me.pinHash, googleLinked:!!me.googleSub, nameChangedAt:me.nameChangedAt||0, subscriptionThanksPending:paidReceipt(me)&&me.subscriptionThanksPending?{id:me.subscriptionThanksPending.id}:null, firstRegistrationTourPending:me.firstRegistrationTourPending===true, premiumGiftLifetime:me.premiumGiftLifetime===true, premiumUntil:premiumExpiry(me), isAdmin:isAdmin(me), isOwner:isOwner(me), adminRole:adminRole(me), journey:publicJourney(db.journeys[id],id), checkin:publicCheckin(db.checkins[id],id) }, presenceAvailable:presenceEnabled(), circles, profileInvites:myInvites, alerts, journeys:Object.values(db.journeys).filter(j=>j.status==='requested'||j.status==='active'||j.status==='late'||(j.arrivedAt||j.endedAt)>now()-24*3600*1000).map(j=>publicJourney(j,id)).filter(j=>j&&!db.modeDismissals?.[id]?.journeys?.[j.id]), checkins:Object.values(db.checkins).filter(c=>c.status==='requested'||c.status==='pending'||c.status==='late'||c.completedAt>now()-24*3600*1000).map(c=>publicCheckin(c,id)).filter(c=>c&&!db.modeDismissals?.[id]?.checkins?.[c.id]), billingReady:billingReady(), persistentStorage:storageKind==='postgres', pushEnabled: !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) || fcmReady, vapidPublicKey: process.env.VAPID_PUBLIC_KEY || null };
}
function sendSocket(ws, msg) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); }
function pushState(id) { const clients=connections(id); if(![...clients].some(ws=>ws.readyState===WebSocket.OPEN))return; const payload = { type: 'state', data: stateFor(id) }; for (const ws of clients) sendSocket(ws, payload); }
function refreshRelated(id) { for (const userId of activeRecipients(id)) pushState(userId); }
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('Permissions-Policy', 'geolocation=(self), microphone=(self), camera=(self)');
  // ZYRO MAP V14 uses a single MapLibre engine, CDN assets and OpenFreeMap tiles.
  // In production, pin/vendor SDK assets and audit Content Security Policy.
  res.set('Content-Security-Policy', "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: blob: https://tiles.openfreemap.org; connect-src 'self' https://tiles.openfreemap.org ws: wss:; worker-src 'self' blob:; font-src 'self' data: https://tiles.openfreemap.org; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  res.set('Cache-Control', req.path.startsWith('/api/') ? 'no-store' : 'no-cache');
  next();
});
const chatMediaJson=express.json({limit:'1500kb'}),defaultJson=express.json({limit:'350kb'});
app.use((req,res,next)=>req.method==='POST'&&/^\/api\/chat\/(direct|circle)\/[^/]+$/.test(req.path)?chatMediaJson(req,res,next):defaultJson(req,res,next));
// Do not claim a successful profile/chat/admin mutation before PostgreSQL confirms the write.
app.use((req,res,next)=>{
  if (!pgPool || !['POST','PUT','PATCH','DELETE'].includes(req.method)) return next();
  const originalSend=res.send.bind(res);
  res.send=function(body){
    res.send=originalSend;
    if (res.statusCode>=400) return originalSend(body);
    void persistenceQueue.then(()=>{
      if (!res.writableEnded) originalSend(body);
    },(err)=>{
      console.error('[ZYRO storage] Risposta bloccata:',err.message);
      if (res.writableEnded) return;
      res.removeHeader('Set-Cookie');
      res.removeHeader('ETag');
      res.status(503).type('json');
      originalSend(JSON.stringify({error:'Database non disponibile: modifica NON confermata. Riprova più tardi.'}));
      // An in-memory state with uncommitted changes must not be served again.
      setTimeout(()=>process.exit(1),100).unref();
    });
    return res;
  };
  next();
});
// Requests altering private information must originate from this origin (CSRF protection).
app.use('/api', (req, res, next) => {
  if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  const expected = `${req.protocol}://${req.get('host')}`;
  if (origin && origin !== expected) return res.status(403).json({ error: 'Origine non autorizzata.' });
  if (!origin && req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site'])) return res.status(403).json({ error: 'Richiesta non autorizzata.' });
  next();
});
const rateCounters = new Map();
function limit(req, res, next) {
  const k = `${req.ip}:${req.path}`;
  const curr = rateCounters.get(k) || { n: 0, until: now()+10*60*1000 };
  if (curr.until < now()) { curr.n = 0; curr.until = now()+10*60*1000; }
  curr.n++; rateCounters.set(k, curr);
  if (curr.n > 25) return res.status(429).json({error:'Troppi tentativi. Riprova più tardi.'});
  next();
}
function requireAuth(req, res, next) {
  req.user=auth(req);
  if (!req.user) return res.status(401).json({error:'Accedi per continuare.'});
  if (req.user.bannedAt) return res.status(403).json({error:banNotice,banned:true});
  // Refresh once after ~7 days of activity. A valid device stays signed in
  // for up to 30 days since its most recent renewal, not forever.
  const sid=getCookie(req,'cs_session'), session=sid && db.sessions[hash(sid)];
  if (session && session.expiresAt-now() < 23*86400*1000) {
    session.expiresAt=now()+SESSION_MAX_AGE;
    setCookie(res,sid);
    save();
  }
  next();
}
function requireAdmin(req,res,next){if(!isAdmin(req.user))return res.status(403).json({error:'Accesso riservato all’amministratore.'});next();}
function requireOwner(req,res,next){if(!isOwner(req.user))return res.status(403).json({error:'Operazione riservata esclusivamente al creatore.'});next();}
function adminPassword(req,res){if(!String(req.body?.password||'') || !verifyPassword(String(req.body.password),req.user)){res.status(403).json({error:'Conferma con la password del tuo account amministratore.'});return false;}return true;}
function recordAction(kind,actor,target,detail=''){db.adminAudit.push({id:token(8),kind,by:actor,for:target,detail,at:now()});if(db.adminAudit.length>500)db.adminAudit.splice(0,db.adminAudit.length-500);}
// Public address validation; never label an internal proxy as a visitor IP.
function normalizedClientIp(value){
 let ip=String(value||'').trim().toLowerCase();if(ip.startsWith('::ffff:')&&isIP(ip.slice(7))===4)ip=ip.slice(7);
 if(!isIP(ip))return null;
 if(isIP(ip)===6){
  const canonical=new URL(`http://[${ip}]/`).hostname.slice(1,-1).toLowerCase();
  const mapped=/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(canonical);
  if(mapped){const hi=parseInt(mapped[1],16),lo=parseInt(mapped[2],16);return [hi>>8,hi&255,lo>>8,lo&255].join('.');}
  return canonical;
 }
 return ip;
}
function publicClientIp(value){
 const ip=normalizedClientIp(value);if(!ip)return null;
 if(isIP(ip)===4){
  const [a,b,c]=ip.split('.').map(Number);
  if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19)||a===192&&b===0||a===198&&b===51&&c===100||a===203&&b===0&&c===113)return null;
  return ip;
 }
 if(!/^[23][0-9a-f]{3}:/.test(ip)||ip.startsWith('2001:db8:')||ip.startsWith('2001:2:'))return null;
 return ip;
}
function visitorIp(req){
 const peer=normalizedClientIp(req.socket?.remoteAddress);
 if(process.env.RENDER==='true'){
  // Render public ingress is Cloudflare + internal load balancers. Trust only
  // that deployment path, not arbitrary client-supplied X-Forwarded-For values.
  // Render may use public-address load balancers; the earlier private-only
  // check discarded legitimate ingress. Require Render's request marker as
  // well as Cloudflare's marker when accepting a public proxy peer.
  const renderIngress=typeof req.headers['rndr-id']==='string'&&req.headers['rndr-id'].length>0;
  if(!peer||typeof req.headers['cf-ray']!=='string'||(publicClientIp(peer)&&!renderIngress))return null;
  const cf=publicClientIp(req.headers['cf-connecting-ip']);
  // Cloudflare Pseudo IPv4 can preserve the original visitor IPv6 here.
  if(cf)return cf;
  const raw=normalizedClientIp(req.headers['cf-connecting-ip']);
  if(raw&&isIP(raw)===4&&Number(raw.split('.')[0])>=240)return publicClientIp(req.headers['cf-connecting-ipv6']);
  // Render documents X-Forwarded-For for public ingress. Accept its single
  // public entry only when both ingress markers are present; reject ambiguous
  // chains rather than trusting a client-controlled leftmost value.
  const forwarded=req.headers['x-forwarded-for'];
  if(renderIngress&&typeof forwarded==='string'&&!forwarded.includes(','))return publicClientIp(forwarded);
  return null;
 }
 // Outside Render ignore forwarded headers. Direct public connections only.
 return publicClientIp(peer);
}
function allowRegistrationIp(req,res){
 const ip=visitorIp(req), bans=db.registrationIpBans||{};
 if(!ip&&Object.keys(bans).length){console.warn('[ZYRO registration] denied: IP unavailable while bans active');res.status(503).json({error:'Impossibile verificare la connessione. Riprova più tardi.'});return false;}
 if(ip&&Object.hasOwn(bans,ip)){console.info('[ZYRO registration] denied: blocked IP');res.status(403).json({error:'Registrazione bloccata: indirizzo IP non autorizzato. Contatta l’assistenza Zyro 360.',code:'REGISTRATION_IP_BLOCKED'});return false;}
 req.verifiedRegistrationIp=ip;
 return true;
}
function notifyAdminUsers(){
 for(const id of adminIds())for(const ws of connections(id))sendSocket(ws,{type:'admin-users-changed'});
}
function deviceForRequest(req){
 const value=req.body?.device;
 const native=value && value.source==='android-app' && value.platform==='Android';
 const ua=String(req.headers['user-agent']||'');
 const platform=native?'Android':/Android/i.test(ua)?'Android':/iPhone|iPad/i.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/Macintosh/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'Non disponibile';
 const safe=x=>typeof x==='string'?cleanText(x,80):'';
 return {platform,manufacturer:native?safe(value.manufacturer):'',model:native?safe(value.model):'',osVersion:native?safe(value.osVersion):'',source:native?'android-app':'browser',at:now()};
}
function auditLogin(req,user){
 user.lastLoginIp=visitorIp(req);user.lastLoginAt=now();user.lastDevice=deviceForRequest(req);
}

app.get('/api/health', (_, res) => {
  res.set('Cache-Control','no-store');
  res.json({ok:true,persistentStorage:storageKind==='postgres',
    firebaseConfigured:fcmReady,billingReady:billingReady()});
});
// Live tiles requested only by logged-in users. A modest in-memory cache protects the community tile service.
// For a public production launch replace this best-effort upstream with a contracted map provider.
const mapTileCache = new Map();
const tileRequests = new Map();
app.get('/api/map-tile/:z/:x/:y.png', requireAuth, async (req,res) => {
  const z=Number(req.params.z), x=Number(req.params.x), y=Number(req.params.y);
  if (![z,x,y].every(Number.isInteger) || z<0 || z>18 || x<0 || y<0 || x>=2**z || y>=2**z) return res.sendStatus(400);
  const id=req.user.id, minute=Math.floor(now()/60000), counter=tileRequests.get(id);
  if(counter?.minute===minute && counter.n>=200) return res.sendStatus(429);
  tileRequests.set(id,{minute,n:(counter?.minute===minute?counter.n:0)+1});
  const key=`${z}/${x}/${y}`, cached=mapTileCache.get(key);
  if (cached && cached.expires>now()) {res.set('Content-Type','image/png');res.set('Cache-Control','private, max-age=604800');return res.send(cached.bytes);}
  try {
    const upstream=await fetch(`https://tile.openstreetmap.org/${key}.png`, {
      headers:{'User-Agent':'ZYRO360/0.4 (https://zyro-360.onrender.com; support via GitHub project Zyro-360)', 'Referer':'https://zyro-360.onrender.com/'},
      signal:AbortSignal.timeout(9000)
    });
    if(!upstream.ok || !upstream.headers.get('content-type')?.includes('image/')) throw Error('Upstream tiles not available');
    const bytes=Buffer.from(await upstream.arrayBuffer());
    if(bytes.length<100 || bytes.length>600000) throw Error('Invalid tile');
    if(mapTileCache.size>400)mapTileCache.delete(mapTileCache.keys().next().value);
    mapTileCache.set(key,{bytes,expires:now()+604800000});
    res.set('Content-Type','image/png');res.set('Cache-Control','private, max-age=604800');res.send(bytes);
  } catch {res.status(502).json({error:'Mappa temporaneamente non raggiungibile.'});}
});

function reservedRegistrationEmail(value){
 const local=String(value??'').trim().split('@',1)[0].normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 return /^(zyro|domino)/.test(local);
}
// Google login is deliberately disabled until real OAuth credentials and PIN pepper are configured.
const googleFlow=createGoogleFlow({config:()=>({enabled:process.env.ZYRO_GOOGLE_AUTH_ENABLED==='true'&&pinConfigured(),clientId:process.env.ZYRO_GOOGLE_CLIENT_ID,clientSecret:process.env.ZYRO_GOOGLE_CLIENT_SECRET})});
app.get('/api/auth/google/config',(req,res)=>res.set('Cache-Control','no-store').json({enabled:googleFlow.configured()}));
app.post('/api/auth/google/start',limit,(req,res)=>{
 if(!googleFlow.configured())return res.status(503).json({error:'Accesso Google non ancora configurato.'});
 const mode=req.body?.mode,u=auth(req);
 if(!['access','link'].includes(mode))return res.status(400).json({error:'Richiesta non valida.'});
 if(mode==='link'&&(!u||u.bannedAt||u.googleSub))return res.status(403).json({error:'Accedi al tuo account per collegare Google.'});
 if(mode==='access'&&u)return res.status(409).json({error:'Esci dall’account prima di accedere con Google.'});
 // For existing accounts, linking requires password AND the current PIN (or PIN setup on older accounts).
 if(mode==='link'){
  if(typeof req.body.password!=='string'||req.body.password.length>128||!verifyPassword(req.body.password,u))return res.status(401).json({error:'Password non corretta.'});
  if(u.pinHash){if(!pinCheck(req,res,u,req.body.pin))return;}
  else if(!validPin(req.body.pin)||req.body.pin!==req.body.pinConfirm)return res.status(400).json({error:'Scegli e conferma un PIN di 4 cifre.'});
 }
 try{
  const result=googleFlow.begin(mode,mode==='link'?u.id:null);
  // A legacy user must choose a PIN before the link; store the digest, not raw credentials.
  if(mode==='link'&&!u.pinHash){setAccountPin(u,req.body.pin);save();}
  res.json(result);
 }catch{res.status(429).json({error:'Impossibile avviare Google. Riprova.'});}
});
app.get('/api/auth/google/callback',async(req,res)=>{
 res.set('Cache-Control','no-store').set('Referrer-Policy','no-referrer');
 const ok=await googleFlow.callback(req.query.state,req.query.code,req.query.error);
 res.status(ok?200:400).type('html').send('<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Zyro 360</title><body style="font:17px system-ui;background:#f4f7ff;color:#32466c;padding:32px"><h1>ZYRO 360</h1><h2>'+(ok?'Identità Google verificata':'Accesso Google non completato')+'</h2><p>Torna nell’app Zyro 360 per '+(ok?'completare la procedura con il PIN.':'riprovare.')+'</p></body></html>');
});
app.post('/api/auth/google/status',(req,res)=>{
 const f=googleFlow.get(req.body?.ticket);
 if(!f)return res.status(410).json({error:'Sessione Google scaduta. Riprova.'});
 if(f.mode==='link'&&auth(req)?.id!==f.ownerId)return res.status(403).json({error:'Account non autorizzato.'});
 if(f.status!=='verified')return res.json({status:f.status});
 const p=f.identity,u=Object.values(db.users).find(x=>x.googleSub===p.sub),emailOwner=Object.values(db.users).find(x=>x.email===p.email);
 if(f.mode==='access'&&!u&&!emailOwner&&reservedRegistrationEmail(p.email))return res.status(400).json({error:'Tipo di email non valida.'});
 return res.json({status:'verified',name:cleanText(p.name,36),email:p.email,kind:f.mode==='link'?'link':u?'login':emailOwner?'existing':'register'});
});
app.post('/api/auth/google/cancel',(req,res)=>{googleFlow.cancel(req.body?.ticket);res.json({ok:true});});
app.post('/api/auth/google/finish',limit,(req,res)=>{
 if(!googleFlow.configured())return res.status(503).json({error:'Accesso Google non disponibile.'});
 const f=googleFlow.get(req.body?.ticket);
 if(!f||f.status!=='verified')return res.status(410).json({error:'Sessione Google scaduta. Riprova.'});
 const p=f.identity,users=Object.values(db.users),linked=users.find(x=>x.googleSub===p.sub),emailOwner=users.find(x=>x.email===p.email);
 if(f.mode==='link'){
  const u=auth(req);
  if(!u||u.id!==f.ownerId||u.bannedAt||deletingAccounts.has(u.id)||!u.pinHash||u.email!==p.email||linked&&linked.id!==u.id||u.googleSub&&u.googleSub!==p.sub)return res.status(409).json({error:'Collegamento non consentito. Usa l’account Google con la stessa email.'});
  if(!pinCheck(req,res,u,req.body.pin))return;
  u.googleSub=p.sub;googleFlow.cancel(req.body.ticket);save();pushState(u.id);return res.json({ok:true});
 }
 if(auth(req))return res.status(409).json({error:'Esci dall’account corrente prima di continuare.'});
 if(linked){
  if(linked.bannedAt||deletingAccounts.has(linked.id)||!linked.pinHash)return res.status(403).json({error:'Account non disponibile.'});
  if(!pinCheck(req,res,linked,req.body.pin))return;
  googleFlow.cancel(req.body.ticket);auditLogin(req,linked);loginUser(res,linked.id);notifyAdminUsers();return res.json({ok:true});
 }
 if(emailOwner)return res.status(409).json({error:'Email già registrata. Accedi con password e PIN e collega Google dal profilo.'});
 if(!allowRegistrationIp(req,res))return;
 if(reservedRegistrationEmail(p.email))return res.status(400).json({error:'Tipo di email non valida.'});
 const name=cleanText(req.body.name,36),password=String(req.body.password||'');
 if(name.length<2||password.length<10||password.length>128||password!==req.body.passwordConfirm||!validPin(req.body.pin)||req.body.pin!==req.body.pinConfirm)return res.status(400).json({error:'Inserisci nome, password di sicurezza e conferma, PIN di quattro cifre e conferma.'});
 if(!/^\S+@\S+\.\S+$/.test(p.email))return res.status(400).json({error:'Email Google non valida.'});
 const id=token(12),salt=token(16),u={id,name,profileNamePrefix:profileSlug(name),email:p.email,salt,passwordHash:passwordHash(password,salt),googleSub:p.sub,createdAt:now(),firstRegistrationTourPending:true,sharing:false,pushSubs:[],gpsRecipients:[],sosRecipients:[],sosAudioConsent:false,avatar:null};
 setAccountPin(u,req.body.pin);db.users[id]=u;
 googleFlow.cancel(req.body.ticket);auditLogin(req,u);u.registrationIp=req.verifiedRegistrationIp;u.lastLoginIp=req.verifiedRegistrationIp;u.registrationDevice=u.lastDevice;loginUser(res,id);notifyAdminUsers();res.json({ok:true});
});

app.get('/api/account-pin/config',(req,res)=>res.set('Cache-Control','no-store').json({enabled:pinFeature()}));
app.post('/api/register', limit, (req, res) => {
  if(!allowRegistrationIp(req,res))return;
  const name = cleanText(req.body.name, 36), email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
  if(reservedRegistrationEmail(email))return res.status(400).json({error:'Tipo di email non valida.'});
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 160 || password.length < 10 || password.length > 128) return res.status(400).json({error:'Inserisci nome, email valida e una password di almeno 10 caratteri.'});
  if(pinFeature()){
   if(!pinConfigured())return res.status(503).json({error:'Registrazione temporaneamente non disponibile.'});
   if(!validPin(req.body.pin)||req.body.pin!==req.body.pinConfirm)return res.status(400).json({error:'Scegli e conferma un PIN di 4 cifre.'});
  }
  if (Object.values(db.users).some(u => u.email === email)) return res.status(409).json({error:'Email già registrata.'});
  const id = token(12), salt = token(16);
  db.users[id] = { id, name, profileNamePrefix:profileSlug(name), email, salt, passwordHash: passwordHash(password, salt), createdAt: now(), firstRegistrationTourPending: true, sharing: false, pushSubs: [], gpsRecipients: [], sosRecipients: [], sosAudioConsent: false, avatar: null };
  if(pinFeature())setAccountPin(db.users[id],req.body.pin);
  auditLogin(req, db.users[id]);db.users[id].registrationIp=req.verifiedRegistrationIp;db.users[id].lastLoginIp=req.verifiedRegistrationIp;db.users[id].registrationDevice=db.users[id].lastDevice; loginUser(res, id);notifyAdminUsers(); res.json({ ok:true });
});
app.post('/api/account/first-registration-tour/complete',requireAuth,limit,(req,res)=>{
 delete req.user.firstRegistrationTourPending;save();res.set('Cache-Control','no-store').json({ok:true});
});
app.post('/api/login', limit, (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
  const u = Object.values(db.users).find(x => x.email === email);
  if (!u || password.length>128 || !verifyPassword(password, u)) return res.status(401).json({error:'Email o password non corretti.'});
  if(u.bannedAt) return res.status(403).json({error:banNotice,banned:true});
  if(deletingAccounts.has(u.id))return res.status(409).json({error:'Eliminazione account in corso.'});
  if(pinRequired(u)){
   if(!pinConfigured())return res.status(503).json({error:'Verifica di sicurezza temporaneamente non disponibile.'});
   if(req.body.pin===undefined)return res.set('Cache-Control','no-store').json({ok:false,pinRequired:true,pinSetup:!u.pinHash});
   if(!u.pinHash){
    if(!validPin(req.body.pin)||req.body.pin!==req.body.pinConfirm)return res.status(400).json({error:'Scegli e conferma il tuo PIN di 4 cifre.'});
    setAccountPin(u,req.body.pin);
   }else if(!pinCheck(req,res,u,req.body.pin))return;
  }
  auditLogin(req,u);loginUser(res, u.id);notifyAdminUsers(); res.json({ok:true});
});
// Unauthenticated requests are only unverified help tickets, never reset authorization.
// One pending request per account and type, with a notification cooldown and expiry.
const RECOVERY_REQUEST_TTL=7*86400e3, RECOVERY_REQUEST_COOLDOWN=30*60000;
const recoveryEligible=u=>Boolean(u&&u.id!==ADMIN_ID&&!u.bannedAt&&u.pinHash);
const recoveryStaffCanView=(staff,u)=>isAdmin(staff)&&recoveryEligible(u)&&staff.id!==u.id&&(isOwner(staff)||u.adminDelegated!==true);
function recoveryRequestList(staff){
 const items=[];
 for(const u of Object.values(db.users)){
  if(!recoveryStaffCanView(staff,u))continue;
  for(const kind of ['password','pin']){
   const request=u.recoveryRequests?.[kind];
   if(!request||request.at+RECOVERY_REQUEST_TTL<=now())continue;
   const issued=u.credentialRecovery?.kind===kind&&u.credentialRecovery.expiresAt>now();
   items.push({userId:u.id,name:u.name,email:u.email,kind,at:request.at,status:issued?'code-issued':'pending',expiresAt:issued?u.credentialRecovery.expiresAt:null});
  }
 }
 return items.sort((a,b)=>b.at-a.at);
}
app.post('/api/account/recovery-request',limit,(req,res)=>{
 if(!pinFeature()||!pinConfigured())return res.status(503).json({error:'Servizio temporaneamente non disponibile.'});
 const {email,kind}=req.body||{};
 if(typeof email!=='string'||email.length>160||!/^\S+@\S+\.\S+$/.test(email.trim())||!['pin','password'].includes(kind))return res.status(400).json({error:'Inserisci un indirizzo email valido.'});
 const u=Object.values(db.users).find(v=>v.email===email.trim().toLowerCase());
 if(recoveryEligible(u)){
  const old=u.recoveryRequests?.[kind];
  if(!old||old.at+RECOVERY_REQUEST_COOLDOWN<=now()){
   u.recoveryRequests ||= {};
   u.recoveryRequests[kind]={at:now()};
   save();
   const recipients=adminIds().filter(id=>recoveryStaffCanView(db.users[id],u));
   for(const id of recipients)for(const ws of connections(id))sendSocket(ws,{type:'admin-recovery-request'});
   if(recipients.length)void sendEventPush(recipients,'Richiesta recupero account • ZYRO 360','Apri il Centro amministratore per verificare la richiesta.').catch(()=>{});
  }
 }
 // Identical response even for nonexistent, protected or ineligible accounts.
 res.set('Cache-Control','no-store').json({ok:true,message:'Se l’account è idoneo, la richiesta sarà inoltrata allo staff. Controlla la tua email registrata. Non inviare password o PIN.'});
});
// Authorized staff issue a short-lived single-use recovery code after verifying
// the user's identity. Only the Creator may assist delegated staff; nobody may
// reset the Creator here. The user chooses their own new credential.
app.post('/api/admin/credential-recovery',requireAuth,requireAdmin,limit,(req,res)=>{
 if(!pinFeature()||!pinConfigured())return res.status(503).json({error:'Recupero credenziali non disponibile.'});
 const u=db.users[String(req.body.userId||'')],kind=req.body.kind;
 if(!u||u.id===ADMIN_ID||u.id===req.user.id||u.bannedAt||!u.pinHash||!['pin','password'].includes(kind)||(!isOwner(req.user)&&u.adminDelegated===true))return res.status(403).json({error:'Account non idoneo al recupero o riservato al Creator.'});
 if(typeof req.body.password!=='string'||req.body.password.length>128)return res.status(403).json({error:'Conferma con la password del tuo account amministratore.'});
 if(!adminPassword(req,res))return;
 if(!req.user.pinHash)return res.status(403).json({error:'Prima imposta il tuo PIN personale accedendo nuovamente.'});
 if(!pinCheck(req,res,req.user,req.body.adminPin??req.body.ownerPin))return;
 if(req.body.identityVerified!==true)return res.status(400).json({error:'Verifica prima l’identità del richiedente.'});
 const code=token(24);
 u.credentialRecovery={kind,digest:hash(code),expiresAt:now()+15*60000,issuedBy:req.user.id};
 recordAction('credential-recovery-'+kind,req.user.id,u.id);
 save();notifyAdminUsers();res.set('Cache-Control','no-store').json({ok:true,code,expiresIn:900});
});
app.post('/api/account/credential-recovery',limit,(req,res)=>{
 if(!pinFeature()||!pinConfigured())return res.status(503).json({error:'Recupero credenziali non disponibile.'});
 const email=String(req.body.email||'').trim().toLowerCase(),code=req.body.code,kind=req.body.kind;
 const u=Object.values(db.users).find(v=>v.email===email);
 const recovery=u?.credentialRecovery;
 if(!u||u.bannedAt||isOwner(u)||!recovery||recovery.kind!==kind||recovery.expiresAt<=now()||typeof code!=='string'||code.length>128||hash(code)!==recovery.digest)return res.status(401).json({error:'Codice di recupero non valido o scaduto.'});
 const issuer=recovery.issuedBy?db.users[recovery.issuedBy]:null;
 if(recovery.issuedBy&&(!isAdmin(issuer)||(!isOwner(issuer)&&u.adminDelegated===true)))return res.status(403).json({error:'Autorizzazione di recupero non più valida.'});
 if(kind==='pin'){
  const password=req.body.password;
  if(typeof password!=='string'||password.length>128||!verifyPassword(password,u))return res.status(401).json({error:'Password non corretta.'});
  if(!validPin(req.body.newValue)||req.body.newValue!==req.body.confirmValue)return res.status(400).json({error:'Scegli e conferma un PIN di 4 cifre.'});
  setAccountPin(u,req.body.newValue);
 }else if(kind==='password'){
  if(typeof req.body.newValue!=='string'||req.body.newValue.length<10||req.body.newValue.length>128||req.body.newValue!==req.body.confirmValue)return res.status(400).json({error:'Scegli e conferma una password di almeno 10 caratteri.'});
  if(!pinCheck(req,res,u,req.body.pin))return;
  u.salt=token(16);u.passwordHash=passwordHash(req.body.newValue,u.salt);
 }else return res.status(400).json({error:'Richiesta non valida.'});
 delete u.credentialRecovery;
 if(u.recoveryRequests)delete u.recoveryRequests[kind];
 revokeCredentialSessions(u);recordAction('credential-redeemed-'+kind,u.id,u.id);save();notifyAdminUsers();
 res.clearCookie('cs_session',{path:'/'});res.set('Cache-Control','no-store').json({ok:true});
});
app.post('/api/logout', requireAuth, (req,res) => {
  const sid = getCookie(req, 'cs_session');
  if (sid) {
    const sessionKey = hash(sid);
    delete db.sessions[sessionKey];
    // Only this login session's Android device tokens are removed.
    req.user.fcmTokens=(req.user.fcmTokens||[]).filter(x=>x.session!==sessionKey);
  }
  res.clearCookie('cs_session', {path:'/'}); save();
  for (const ws of connections(req.user.id)) ws.close(1008,'Sessione terminata');
  res.json({ok:true});
});
// Password confirmation is required even for a signed-in session. The web page
// accepts the same credentials, including suspended accounts, without installing the APK.
app.post('/api/account/delete',limit,async(req,res,next)=>{
 const email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||'');
 const user=Object.values(db.users).find(u=>u.email===email);
 if(!user||password.length>128||!verifyPassword(password,user))return res.status(401).json({error:'Email o password non corretti.'});
 if(user.pinHash&&!pinCheck(req,res,user,req.body.pin))return;
 if(req.body.confirmation!=='ELIMINA')return res.status(400).json({error:'Scrivi ELIMINA per confermare la cancellazione definitiva.'});
 if(deletingAccounts.has(user.id))return res.status(409).json({error:'Eliminazione già in corso.'});
 deletingAccounts.add(user.id);
 try{
  if(playBilling)await playBilling.deleteUser(user.id);
  const affected=[...activeRecipients(user.id)];
  eraseAccount(db,user.id);if(db.chatViews)delete db.chatViews[user.id];locations.delete(user.id);throttle.delete(`chat:${user.id}`);
  sosAudioRelaySubscribers.delete(user.id);
  for(const listeners of sosAudioRelaySubscribers.values())for(const ws of listeners)if(ws.userId===user.id)listeners.delete(ws);
  save();await persistenceQueue;
  for(const ws of connections(user.id))ws.close(1008,'Account eliminato');
  res.clearCookie('cs_session',{path:'/'});
  for(const id of affected)if(db.users[id])pushState(id);
  notifyAdminUsers();res.json({ok:true});
 }catch(err){next(err);}finally{deletingAccounts.delete(user.id);}
});
const LEGAL_VERSION='2026-10-30-v3';
function legalConfig(){
 const name=String(process.env.ZYRO_LEGAL_NAME||'Antonio Faicchio').trim(),email=String(process.env.ZYRO_LEGAL_EMAIL||'zyro360.admin@gmail.com').trim(),address=String(process.env.ZYRO_LEGAL_ADDRESS||'Via Pablo Neruda 5, 20093 Cologno Monzese').trim();
 const documentsReady=['terms.html','privacy.html','zyro-legal-v59.js'].every(name=>fs.existsSync(path.join(root,'public',name)));
 const ready=documentsReady&&process.env.ZYRO_LEGAL_ENABLED==='true'&&name.length>2&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&address.length>5;
 return {ready,version:LEGAL_VERSION,operator:ready?{name,email,address}:null,termsUrl:'/terms.html',privacyUrl:'/privacy.html'};
}
app.get('/api/legal/status',(req,res)=>{
 const config=legalConfig(),user=auth(req);
 res.set('Cache-Control','no-store').json({...config,authenticated:!!user&&!user.bannedAt,accepted:!!user&&!user.bannedAt&&user.termsAcceptance?.version===LEGAL_VERSION});
});
app.post('/api/legal/accept',requireAuth,(req,res)=>{
 if(!legalConfig().ready)return res.status(503).json({error:'Documenti non ancora disponibili.'});
 if(req.body?.version!==LEGAL_VERSION||req.body?.accepted!==true)return res.status(400).json({error:'Leggi e accetta i termini aggiornati.'});
 if(req.user.termsAcceptance?.version!==LEGAL_VERSION){req.user.termsAcceptance={version:LEGAL_VERSION,acceptedAt:now()};save();}
 res.json({ok:true,version:LEGAL_VERSION});
});
app.get('/api/state', requireAuth, (req,res) => res.json(stateFor(req.user.id)));
// ZYRO 360 V15.4 — private moderation; never include IPs in public account/state data.
const adminUser = u => ({id:u.id,adminRole:adminRole(u),isOwner:u.id===ADMIN_ID,isDelegated:u.adminDelegated===true,profileId:publicProfileId(u),name:u.name,email:u.email,createdAt:u.createdAt||null,lastDevice:u.lastDevice?.at>now()-30*86400e3?u.lastDevice:null,registrationDevice:u.createdAt>now()-30*86400e3?u.registrationDevice||null:null,registrationIp:(u.createdAt && now()-u.createdAt<30*86400e3)?publicClientIp(u.registrationIp):null,lastLoginAt:u.lastLoginAt||null,lastLoginIp:(u.lastLoginAt && now()-u.lastLoginAt<30*86400e3)?publicClientIp(u.lastLoginIp):null,adminArchivedAt:u.adminArchivedAt||null,bannedAt:u.bannedAt||null,premiumGiftLifetime:u.premiumGiftLifetime===true,premiumActive:premiumActive(u),premiumUntil:premiumExpiry(u)});
app.post('/api/settings/device',requireAuth,limit,(req,res)=>{
 const device=deviceForRequest(req);
 req.user.lastDevice=device;save();notifyAdminUsers();res.json({ok:true});
});
app.get('/api/admin/connection-ip',requireAuth,requireAdmin,(req,res)=>{
 res.set('Cache-Control','no-store');
 const ip=visitorIp(req);
 res.json({ip,source:ip?(process.env.RENDER==='true'?'render-ingress':'direct'):'unavailable',checkedAt:now()});
});
app.get('/api/admin/users',requireAuth,requireAdmin,async(req,res)=>{
 res.set('Cache-Control','no-store');
 const users=await ownerNetworkAreas(Object.values(db.users).map(adminUser),isOwner(req.user)===true);
 const bannedByIp=new Map();
 for(const u of users)if(u.bannedAt)for(const ip of new Set([u.registrationIp,u.lastLoginIp].filter(Boolean))){
  if(!bannedByIp.has(ip))bannedByIp.set(ip,new Set());bannedByIp.get(ip).add(u.id);
 }
 res.json({users:users.map(u=>{const matches=new Set();for(const ip of [u.registrationIp,u.lastLoginIp])if(ip)for(const id of bannedByIp.get(ip)||[])if(id!==u.id)matches.add(id);return {...u,sameIpBannedAccounts:[...matches]};}).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)),reports:db.userReports.slice().reverse().map(r=>({...r,user:db.users[r.userId]?adminUser(db.users[r.userId]):null,reporter:db.users[r.reporterId]?adminUser(db.users[r.reporterId]):null})),audit:db.adminAudit.slice(-50).reverse(),recoveryRequests:recoveryRequestList(req.user),...(isOwner(req.user)?{registrationIpBans:Object.values(db.registrationIpBans||{}).sort((a,b)=>b.at-a.at)}:{})});
});
// No chat bodies, microphone, private positions or recipient lists in owner diagnostics.
app.post('/api/admin/role',requireAuth,requireAdmin,requireOwner,limit,(req,res)=>{
 if(!adminPassword(req,res))return;
 const {userId,enabled}=req.body||{};
 if(typeof userId!=='string'||typeof enabled!=='boolean')return res.status(400).json({error:'Richiesta non valida.'});
 const u=db.users[userId];
 if(!u||userId===ADMIN_ID|| (enabled && u.bannedAt))return res.status(403).json({error:'Account non idoneo.'});
 if(enabled)u.adminDelegated=true;else delete u.adminDelegated;
 recordAction(enabled?'admin-grant':'admin-revoke',req.user.id,userId);
 save();pushState(userId);notifyAdminUsers();
 res.json({ok:true,user:adminUser(u)});
});
// The list contains only verified subscription entitlements, never gifts or payment tokens.
app.get('/api/admin/subscriptions',requireAuth,requireOwner,(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!billingReady())return res.status(503).json({error:'Verifica Google Play temporaneamente non disponibile.'});
 const users=Object.values(db.users).flatMap(u=>{
  const receipt=paidReceipt(u);
  return receipt?[{id:u.id,name:u.name,profileId:publicProfileId(u),productId:receipt.productId,expiresAt:receipt.expiresAt,autoRenew:receipt.autoRenew,state:receipt.state}]:[];
 }).sort((a,b)=>a.name.localeCompare(b.name,'it'));
 res.json({count:users.length,users,updatedAt:now()});
});
app.post('/api/billing/thanks/seen',requireAuth,(req,res)=>{
 if(req.user.subscriptionThanksPending?.id===req.body?.id){delete req.user.subscriptionThanksPending;save();}
 res.set('Cache-Control','no-store').json({ok:true});
});
app.get('/api/admin/overview',requireAuth,requireAdmin,(req,res)=>{
 const users=Object.values(db.users),messages=Object.values(db.messages||{});
 const activeSos=Object.values(db.alerts).filter(a=>a.active && a.kind!=='pickpocket').length;
 res.set('Cache-Control','no-store').json({
   updatedAt:now(),registered:users.length,connected:users.filter(u=>online(u.id)).length,
   suspended:users.filter(u=>Boolean(u.bannedAt)).length,
   lifetimeGifts:users.filter(u=>u.premiumGiftLifetime===true).length,
   activeSos, circles:Object.values(db.circles).filter(c=>c.kind!=='chat').length,
   chatGroups:Object.values(db.circles).filter(c=>c.kind==='chat').length,
   pendingInvites:Object.values(db.profileInvites||{}).filter(i=>i.status==='pending'&&i.expiresAt>now()).length,
   reportsToReview:db.userReports.filter(r=>['open','in_review'].includes(r.status)&&!r.adminArchivedAt).length
 });
});
// Reports are accepted only for another user actually sharing a circle with the reporter.
app.post('/api/report',requireAuth,limit,(req,res)=>{
 const target=String(req.body.userId||''),reason=cleanText(req.body.reason,400);
 if(isAdmin(req.user))return res.status(403).json({error:'Gli amministratori ricevono e gestiscono le segnalazioni nel Centro amministratore.'});
 if(target===req.user.id||!db.users[target]||!sharedCircle(req.user.id,target))return res.status(403).json({error:'Puoi segnalare soltanto un altro membro della tua cerchia.'});
 if(reason.length<12)return res.status(400).json({error:'Descrivi brevemente il motivo della segnalazione (almeno 12 caratteri).'});
 const report={id:token(9),reporterId:req.user.id,userId:target,reason,at:now(),status:'open'};
 db.userReports.push(report);
 reportMessaging.onCreated(report);
 if(db.userReports.length>300)db.userReports.splice(0,db.userReports.length-300);
 save();
 const recipients=adminIds();
 for(const id of recipients)for(const ws of connections(id))sendSocket(ws,{type:'admin-new-report'});
 if(recipients.length)void sendEventPush(recipients,'Nuova segnalazione • ZYRO 360','Un utente ha inviato una segnalazione da esaminare.');
 res.json({ok:true,message:'Segnalazione ricevuta. Sarà esaminata dall’amministratore.'});
});
const reportMessaging=installReportMessaging({
 app,getDb:()=>db,requireAuth,requireAdmin,limit,now,token,cleanText,save,recordAction,isAdmin,
 notify:(id,type,reportId,title)=>{
   const recipients=id?(db.users[id]?[id]:[]):adminIds();
   for(const recipient of recipients)for(const ws of connections(recipient))sendSocket(ws,{type,reportId});
   if(recipients.length)void sendEventPush(recipients,title,'Apri Zyro 360 per leggere il messaggio nel Centro segnalazioni.');
 }
});
installPrioritySupport({app,getDb:()=>db,requireAuth,requireAdmin,limit,now,token,save,recordAction,
 staffIdentity:u=>{const {id,name,email,profileId,registrationIp,lastLoginIp}=adminUser(u);return {id,name,email,profileId,registrationIp,lastLoginIp};},
 notify:(id,type)=>{
  const recipients=id?(db.users[id]?[id]:[]):adminIds();
  for(const recipient of recipients)for(const ws of connections(recipient))sendSocket(ws,{type});
  if(recipients.length)void sendEventPush(recipients,id?'Risposta dall’assistenza Zyro 360':'Nuova richiesta di assistenza Zyro 360','Apri l’app per consultare la richiesta.');
 }
});
function applyAccountSuspension(u,reason){
 const id=u.id;
 u.bannedAt=now();u.banReason=reason;u.sharing=false;locations.delete(id);
 for(const alert of Object.values(db.alerts))if(alert.userId===id&&alert.active){alert.active=false;alert.endedAt=now();alert.hasAudio=false;}
 for(const [k,s] of Object.entries(db.sessions))if(s.userId===id)delete db.sessions[k];
 for(const ws of connections(id)){sendSocket(ws,{type:'account-banned',notice:banNotice});setTimeout(()=>ws.close(1008,'Account sospeso'),250).unref();}
}
app.post('/api/admin/registration-ip-ban',requireAuth,requireOwner,limit,(req,res)=>{
 if(!adminPassword(req,res))return;
 if(typeof req.body?.blocked!=='boolean')return res.status(400).json({error:'Richiesta non valida.'});
 const ip=publicClientIp(req.body.ip);
 if(!ip)return res.status(400).json({error:'Indirizzo IP pubblico non valido.'});
 if(!req.body.blocked){
  if(!Object.hasOwn(db.registrationIpBans,ip))return res.status(404).json({error:'IP non presente nella lista.'});
  const old=db.registrationIpBans[ip];delete db.registrationIpBans[ip];
  recordAction('registration-ip-unban',req.user.id,old.userId);save();notifyAdminUsers();return res.json({ok:true});
 }
 const u=db.users[String(req.body.userId||'')],reason=cleanText(req.body.reason,300);
 if(!u||u.id===ADMIN_ID||![publicClientIp(u.registrationIp),publicClientIp(u.lastLoginIp)].includes(ip))return res.status(403).json({error:'IP non associato a questo account o account protetto.'});
 if(reason.length<8)return res.status(400).json({error:'Scrivi una motivazione (almeno 8 caratteri).'});
 // A registration-only block must also work on a shared network, including
 // the Creator's current IP. The Creator's account cannot be suspended above;
 // existing account sign-in is independent of this registration restriction.
 if(!Object.hasOwn(db.registrationIpBans,ip))db.registrationIpBans[ip]={ip,userId:u.id,reason,at:now()};
 if(!u.bannedAt)applyAccountSuspension(u,reason);
 recordAction('registration-ip-ban',req.user.id,u.id,reason);save();notifyAdminUsers();refreshRelated(u.id);
 void sendEventPush([u.id],'Account sospeso • ZYRO 360',banNotice);
 res.json({ok:true,blocked:true,ip,user:adminUser(u)});
});
app.post('/api/admin/ban',requireAuth,requireAdmin,limit,(req,res)=>{
 if(!adminPassword(req,res))return;
 const id=String(req.body.userId||''),ban=req.body.banned===true,u=db.users[id],reason=cleanText(req.body.reason,300);
 if(!u||id===ADMIN_ID||id===req.user.id||(!isOwner(req.user)&&u.adminDelegated===true))return res.status(403).json({error:'Non puoi sospendere questo account.'});
 if(ban && reason.length<8)return res.status(400).json({error:'Scrivi una motivazione (almeno 8 caratteri).'});
 if(ban)applyAccountSuspension(u,reason);
 else{delete u.bannedAt;delete u.banReason;}
 // Force sign-out on suspension so old cookies no longer work.

 recordAction(ban?'ban':'unban',req.user.id,id,reason);save();notifyAdminUsers();refreshRelated(id);if(ban)void sendEventPush([id],'Account sospeso • ZYRO 360',banNotice);
 res.json({ok:true,user:adminUser(u),notice:ban?banNotice:null});
});
app.post('/api/admin/premium-gift',requireAuth,requireAdmin,requireOwner,limit,(req,res)=>{
 if(!adminPassword(req,res))return;
 const id=String(req.body.userId||''),u=db.users[id],enabled=req.body.enabled===true;
 if(!u||id===ADMIN_ID)return res.status(403).json({error:'Utente non valido.'});
 // This is an owner-issued complimentary entitlement, NOT a Play Billing purchase.
 u.premiumGiftLifetime=enabled;
 if(enabled){u.premiumGiftGrantedAt=now();u.premiumGiftBy=req.user.id;}
 else {delete u.premiumGiftGrantedAt;delete u.premiumGiftBy;}
 recordAction(enabled?'premium-gift':'premium-revoke',req.user.id,id);
 save();pushState(id);res.json({ok:true,user:adminUser(u)});
});
// Shared moderation archive: no account restrictions or deletions.
app.post('/api/admin/archive',requireAuth,requireAdmin,limit,(req,res)=>{
 const {kind,id,archived,all}=req.body||{};
 if(!['user','report'].includes(kind)||typeof archived!=='boolean'||(all===true?(!archived||id!==undefined):typeof id!=='string'))return res.status(400).json({error:'Richiesta non valida.'});
 const source=kind==='user'?Object.values(db.users):db.userReports;
 const items=all===true?source.filter(item=>!item.adminArchivedAt):source.filter(item=>item.id===id);
 if(all!==true&&!items.length)return res.status(404).json({error:'Elemento non trovato.'});
 const changedIds=[];
 for(const item of items){
   if(Boolean(item.adminArchivedAt)===archived)continue;
   if(archived)item.adminArchivedAt=now();else delete item.adminArchivedAt;
   if(kind==='report'){
     if(archived&&['open','in_review'].includes(item.status)){
       item.status='reviewed';item.reviewedAt=now();item.reviewedBy=req.user.id;reportMessaging.onStatusChanged(item);
     }else if(!archived){
       item.status='in_review';item.takenAt=now();item.takenBy=req.user.id;
     }
   }
   changedIds.push(item.id);
   recordAction(archived?'archive-'+kind:'reopen-'+kind,req.user.id,kind==='user'?item.id:item.userId,kind==='report'?item.id:'');
 }
 if(changedIds.length){save();notifyAdminUsers();}
 res.json({ok:true,archived,changedIds,count:changedIds.length});
});
app.post('/api/admin/report-resolve',requireAuth,requireAdmin,limit,(req,res)=>{
 if(!adminPassword(req,res))return;
 const report=db.userReports.find(x=>x.id===String(req.body.reportId||''));
 if(!report)return res.status(404).json({error:'Segnalazione non trovata.'});
 const nextStatus=req.body.status==='dismissed'?'dismissed':'reviewed';
 if(report.status!==nextStatus){report.status=nextStatus;reportMessaging.onStatusChanged(report);}
 report.reviewedAt=now();report.reviewedBy=req.user.id;report.adminArchivedAt=now();
 recordAction('report-'+report.status,req.user.id,report.userId,report.id);save();notifyAdminUsers();res.json({ok:true,archived:true});
});

// Dedicated multi-member chat groups are represented as private circles, so
// existing group chat, notifications, and per-contact permissions keep working.
// Group invite codes are distinct from one-time person/circle codes.
app.post('/api/chat/groups', requireAuth, limit, (req,res) => {
  const name=cleanText(req.body?.name,48);
  if(name.length<2)return res.status(400).json({error:'Dai un nome al gruppo (almeno 2 caratteri).'});
  if(userCircles(req.user.id).length>=MAX_USER_CIRCLES)
    return res.status(400).json({error:'Limite gruppi e cerchie raggiunto.'});
  const id=token(12);
  // A new group is a real shared circle: one membership list for map, privacy and chat.
  // Existing kind:'chat' groups remain supported as legacy chat-only spaces.
  db.circles[id]={id,name,ownerId:req.user.id,kind:'group',createdAt:now()};
  db.memberships.push({circleId:id,userId:req.user.id,joinedAt:now()});
  save();refreshRelated(req.user.id);res.json({ok:true,groupId:id});
});
app.post('/api/chat/groups/invite', requireAuth, limit, (req,res) => {
  const id=String(req.body?.groupId||''),group=db.circles[id];
  if(!group||!['chat','group'].includes(group.kind)||group.ownerId!==req.user.id)
    return res.status(403).json({error:'Solo chi ha creato il gruppo può generare il codice.'});
  // One active code per group. Regenerating revokes the previous code.
  for(const [key,inv] of Object.entries(db.invites))
    if(inv.kind==='group'&&inv.circleId===id)delete db.invites[key];
  const code='G'+crypto.randomBytes(9).toString('hex').toUpperCase();
  db.invites[hash(code)]={circleId:id,kind:'group',createdBy:req.user.id,expiresAt:now()+24*3600*1000};
  save();res.json({code,expiresInHours:24,multipleUses:true});
});
app.post('/api/chat/groups/join', requireAuth, limit, (req,res) => {
  const code=String(req.body?.code||'').replace(/[\s-]/g,'').toUpperCase();
  if(!/^G[A-F0-9]{18}$/.test(code))
    return res.status(400).json({error:'Codice gruppo non valido.'});
  const inv=db.invites[hash(code)],group=inv&&db.circles[inv.circleId];
  if(!inv||inv.kind!=='group'||inv.expiresAt<now()||!group||!['chat','group'].includes(group.kind))
    return res.status(400).json({error:'Codice gruppo non valido o scaduto.'});
  if(memberIds(group.id).includes(req.user.id))
    return res.status(400).json({error:'Sei già nel gruppo.'});
  if(userCircles(req.user.id).length>=MAX_USER_CIRCLES)
    return res.status(400).json({error:'Limite gruppi e cerchie raggiunto.'});
  if(memberIds(group.id).length>=MAX_GROUP_MEMBERS)
    return res.status(400).json({error:'Questo gruppo è pieno.'});
  db.memberships.push({circleId:group.id,userId:req.user.id,invitedBy:inv.createdBy,joinedAt:now()});
  // Unlike one-time personal invites, a group code remains valid for 24h.
  save();for(const member of memberIds(group.id))refreshRelated(member);
  res.json({ok:true,groupId:group.id});
});

app.post('/api/circles', requireAuth, limit, (req,res) => {
  const name = cleanText(req.body.name, 48);
  if (name.length < 2) return res.status(400).json({error:'Dai un nome alla cerchia.'});
  if (userCircles(req.user.id).length >= MAX_USER_CIRCLES) return res.status(400).json({error:'Limite cerchie raggiunto.'});
  const kind = req.body?.kind === 'direct' ? 'direct' : 'group';
  const raw=req.body.inviteUserIds??[];
  if(!Array.isArray(raw)||raw.length>19||raw.some(x=>typeof x!=='string'||x.length>120)||kind!=='group'&&raw.length)
   return res.status(400).json({error:'Seleziona al massimo 19 contatti per il gruppo.'});
  const ids=[...new Set(raw)];
  const pending=Object.values(db.profileInvites||{}).filter(i=>i.status==='pending'&&i.expiresAt>now());
  if(pending.filter(i=>i.from===req.user.id).length+ids.length>30)return res.status(429).json({error:'Troppe richieste in sospeso.'});
  for(const uid of ids){
   const u=db.users[uid];
   if(uid===req.user.id||!u||u.bannedAt||!sharedCircle(req.user.id,uid)||privateContactBlocked(req.user,u)||(u.inviteBlockedIds||[]).includes(req.user.id))
    return res.status(403).json({error:'Uno dei contatti selezionati non è più disponibile. Aggiorna la lista.'});
   if(pending.filter(i=>i.to===uid).length>=30||userCircles(uid).length>=MAX_USER_CIRCLES)
    return res.status(409).json({error:'Uno dei contatti ha raggiunto il limite di inviti o cerchie.'});
  }
  const id = token(12); db.circles[id] = {id, name, ownerId:req.user.id, kind, createdAt:now()};
  db.memberships.push({circleId:id, userId:req.user.id, joinedAt:now()});
  for(const uid of ids){
   const iid=token(12);db.profileInvites[iid]={id:iid,circleId:id,kind:'group',from:req.user.id,to:uid,status:'pending',createdAt:now(),expiresAt:now()+24*3600*1000};
  }
  save();refreshRelated(req.user.id);
  for(const uid of ids){pushState(uid);void sendEventPush([uid],'Invito al gruppo • ZYRO 360',req.user.name+' ti invita in «'+name+'». Apri Cerchie per accettare o rifiutare.');}
  res.json({ok:true,circleId:id,invitedCount:ids.length});
});
// Recipient-controlled requests by permanent PUBLIC PROFILE ID. Nothing joins
// a circle or grants location/SOS/audio/remote access before explicit consent.
// Explicit owner-of-location consent for all CURRENT members of one group.
app.post('/api/circles/share-gps',requireAuth,limit,(req,res)=>{
 const c=db.circles[String(req.body?.circleId||'')];
 if(!c||c.kind!=='group'||!memberIds(c.id).includes(req.user.id))return res.status(403).json({error:'Gruppo non disponibile.'});
 const actual=memberIds(c.id).filter(id=>id!==req.user.id&&db.users[id]&&!db.users[id].bannedAt).sort();
 const wanted=req.body?.memberIds;
 if(!Array.isArray(wanted)||wanted.length!==actual.length||JSON.stringify([...wanted].sort())!==JSON.stringify(actual))return res.status(409).json({error:'I membri del gruppo sono cambiati. Aggiorna e conferma di nuovo.'});
 const recipients=[...new Set([...gpsRecipientsFor(req.user),...actual])];
 if(recipients.length>120)return res.status(409).json({error:'Limite destinatari GPS raggiunto.'});
 req.user.gpsRecipients=recipients;save();refreshRelated(req.user.id);
 res.json({ok:true,gpsRecipients:recipients,sharing:!!req.user.sharing});
});
app.post('/api/profile-invites', requireAuth, limit, (req,res)=>{
 const profileId=String(req.body?.profileId||'').trim().toUpperCase();
 const newDirect=req.body?.mode==='direct'&&!String(req.body?.circleId||'');
 const circleId=newDirect?'':String(req.body?.circleId||'');
 if(!/^[A-Z0-9]{2,20}-[A-F0-9]{16}$/.test(profileId))return res.status(400).json({error:'ID profilo non valido.'});
 const circle=newDirect?null:db.circles[circleId];
 if(!newDirect&&(!circle||circle.kind==='chat'||!memberIds(circleId).includes(req.user.id)))
   return res.status(403).json({error:'Seleziona una tua cerchia valida.'});
 if(newDirect&&userCircles(req.user.id).length>=MAX_USER_CIRCLES)
   return res.status(409).json({error:'Limite cerchie raggiunto.'});
 const target=Object.values(db.users).find(u=>publicProfileId(u)===profileId || legacyProfileId(u.id)===profileId);
 if(!target||target.bannedAt||target.id===req.user.id)return res.status(404).json({error:'Profilo non disponibile.'});
 if(privateContactBlocked(req.user,target)||(target.inviteBlockedIds||[]).includes(req.user.id)||(req.user.inviteBlockedIds||[]).includes(target.id))
   return res.status(403).json({error:'Non puoi inviare richieste a questo profilo.'});
 if(newDirect&&userCircles(req.user.id).some(c=>c.kind==='direct'&&memberIds(c.id).includes(target.id)))
   return res.status(409).json({error:'Hai già una cerchia privata con questa persona.'});
 if(circle&&memberIds(circleId).includes(target.id))return res.status(409).json({error:'Questa persona è già nella cerchia.'});
 if(circle&&memberIds(circleId).length>=circleCapacity(circle))return res.status(409).json({error:circle.kind==='direct'?'La cerchia singola ha già un contatto.':'Cerchia di gruppo completa (20 persone).'});
 const requests=Object.values(db.profileInvites||{});
 const recent=requests.find(i=>i.from===req.user.id&&i.to===target.id&&i.circleId===circleId &&
   (i.status==='pending'&&i.expiresAt>now()||i.status==='declined'&&i.createdAt>now()-24*3600*1000));
 if(recent)return res.status(409).json({error:'Richiesta già inviata oppure rifiutata di recente.'});
 if(requests.filter(i=>i.from===req.user.id&&i.status==='pending'&&i.expiresAt>now()).length>=15 ||
    requests.filter(i=>i.to===target.id&&i.status==='pending'&&i.expiresAt>now()).length>=30)
   return res.status(429).json({error:'Limite di richieste in sospeso raggiunto.'});
 const id=token(12);
 db.profileInvites[id]={id,circleId,kind:newDirect?'direct':circle?.kind==='direct'?'direct':'group',
   from:req.user.id,to:target.id,status:'pending',createdAt:now(),expiresAt:now()+24*3600*1000};
 save();pushState(target.id);pushState(req.user.id);
 void sendEventPush([target.id],'Invito alla cerchia • ZYRO 360',
   req.user.name+' ti ha invitato in una cerchia. Apri l’app per accettare o rifiutare.');
 res.json({ok:true,inviteId:id,recipientName:target.name,expiresInHours:24});
});
// QR links use separate high-entropy tokens; they never grant membership.
function resolveQr2117(code,who){
 if(!/^Q[A-F0-9]{32}$/.test(code))return null;
 const inv=db.invites[hash(code)],target=inv&&db.users[inv.createdBy];
 if(!inv||!['qr-direct','qr-group'].includes(inv.kind)||inv.expiresAt<=now()||!target||target.bannedAt||target.id===who.id||privateContactBlocked(who,target)||(target.inviteBlockedIds||[]).includes(who.id)||(who.inviteBlockedIds||[]).includes(target.id))return null;
 const circle=inv.kind==='qr-group'?db.circles[inv.circleId]:null;
 if(inv.kind==='qr-group'&&(!circle||circle.kind!=='group'||circle.ownerId!==target.id||!memberIds(circle.id).includes(target.id)||memberIds(circle.id).includes(who.id)||memberIds(circle.id).length>=MAX_GROUP_MEMBERS))return null;
 if(inv.kind==='qr-direct'&&userCircles(who.id).some(c=>c.kind==='direct'&&memberIds(c.id).includes(target.id)))return null;
 return {inv,target,circle};
}
// 2121: ID-only invitations. Existing QR tokens cannot create new requests.
app.use('/api/qr-invites',(req,res)=>res.status(410).json({error:'Gli inviti QR non sono più disponibili. Usa l’ID di invito.'}));
app.post('/api/qr-invites/generate',requireAuth,limit,(req,res)=>{
 const kind=req.body?.kind==='group'?'qr-group':req.body?.kind==='direct'?'qr-direct':null;
 const circleId=kind==='qr-group'?String(req.body.circleId||''):'';
 if(!kind)return res.status(400).json({error:'Tipo invito non valido.'});
 const c=db.circles[circleId];
 if(kind==='qr-group'&&(!c||c.kind!=='group'||c.ownerId!==req.user.id||!memberIds(c.id).includes(req.user.id)||memberIds(c.id).length>=MAX_GROUP_MEMBERS))return res.status(403).json({error:'Gruppo non disponibile o completo.'});
 for(const [key,inv] of Object.entries(db.invites))if(inv.kind===kind&&inv.createdBy===req.user.id&&inv.circleId===circleId)delete db.invites[key];
 const code='Q'+crypto.randomBytes(16).toString('hex').toUpperCase(),expiresAt=now()+24*3600000;
 db.invites[hash(code)]={kind,circleId,createdBy:req.user.id,expiresAt};save();
 res.set('Cache-Control','no-store').json({ok:true,code,expiresAt});
});
app.post('/api/qr-invites/preview',requireAuth,limit,(req,res)=>{
 const x=resolveQr2117(String(req.body?.code||''),req.user);
 if(!x)return res.status(404).json({error:'Invito non disponibile, scaduto o revocato.'});
 res.set('Cache-Control','no-store').json({ok:true,kind:x.circle?'group':'direct',name:x.target.name,avatar:x.target.avatar||null,circleName:x.circle?.name||null,expiresAt:x.inv.expiresAt});
});
app.post('/api/qr-invites/block',requireAuth,limit,(req,res)=>{
 const x=resolveQr2117(String(req.body?.code||''),req.user);
 if(!x)return res.status(404).json({error:'Invito non disponibile.'});
 req.user.inviteBlockedIds=[...new Set([...(req.user.inviteBlockedIds||[]),x.target.id])].slice(-200);
 for(const i of Object.values(db.profileInvites||{}))if(i.status==='pending'&&((i.from===x.target.id&&i.to===req.user.id)||(i.from===req.user.id&&i.to===x.target.id))){i.status=i.from===req.user.id?'cancelled':'declined';i.respondedAt=now();}
 save();pushState(req.user.id);pushState(x.target.id);
 res.json({ok:true});
});
app.post('/api/qr-invites/request',requireAuth,limit,(req,res)=>{
 const x=resolveQr2117(String(req.body?.code||''),req.user);
 if(!x)return res.status(404).json({error:'Invito non disponibile, scaduto o revocato.'});
 const circleId=x.circle?.id||'',from=req.user.id,to=x.target.id,requests=Object.values(db.profileInvites||{});
 if(userCircles(from).length>=MAX_USER_CIRCLES||(!x.circle&&userCircles(to).length>=MAX_USER_CIRCLES))return res.status(409).json({error:'Limite cerchie raggiunto.'});
 if(requests.some(i=>i.from===from&&i.to===to&&i.circleId===circleId&&(i.status==='pending'&&i.expiresAt>now()||i.status==='declined'&&i.createdAt>now()-86400000)))return res.status(409).json({error:'Richiesta già inviata o rifiutata di recente.'});
 if(requests.filter(i=>i.from===from&&i.status==='pending'&&i.expiresAt>now()).length>=15||requests.filter(i=>i.to===to&&i.status==='pending'&&i.expiresAt>now()).length>=30)return res.status(429).json({error:'Limite richieste raggiunto.'});
 const id=token(12);
 db.profileInvites[id]={id,circleId,kind:x.circle?'group':'direct',joinRequest:!!x.circle,from,to,status:'pending',createdAt:now(),expiresAt:now()+86400000};
 save();pushState(from);pushState(to);
 void sendEventPush([to],x.circle?'Richiesta di ingresso nel gruppo · Zyro 360':'Invito alla cerchia · Zyro 360',cleanText(req.user.name,36)+(x.circle?' chiede di entrare in «'+x.circle.name+'».':' ti ha inviato una richiesta di collegamento.')+' Apri Cerchie per rispondere.').catch(()=>{});
 res.json({ok:true,inviteId:id});
});
app.post('/api/profile-invites/respond',requireAuth,limit,(req,res)=>{
 const invite=db.profileInvites?.[String(req.body?.inviteId||'')];
 const decision=req.body?.decision;
 if(!invite || invite.to!==req.user.id || invite.status!=='pending' ||
     invite.expiresAt<=now() || !['accept','decline'].includes(decision))
   return res.status(404).json({error:'Richiesta non disponibile o scaduta.'});
 let circle=db.circles[invite.circleId];const sender=db.users[invite.from];
 if(decision==='accept'){
   if(privateContactBlocked(req.user,sender)||(req.user.inviteBlockedIds||[]).includes(invite.from)||(sender?.inviteBlockedIds||[]).includes(req.user.id))return res.status(403).json({error:'Richiesta non disponibile.'});
   if(!sender||sender.bannedAt||!db.users[req.user.id])
     return res.status(410).json({error:'Il profilo non è più disponibile.'});
   if(invite.kind==='direct'&&!invite.circleId){
     // A direct invitation creates the 2-person circle ONLY after recipient consent.
     if(userCircles(sender.id).length>=MAX_USER_CIRCLES||userCircles(req.user.id).length>=MAX_USER_CIRCLES)
       return res.status(409).json({error:'Limite cerchie raggiunto.'});
     if(userCircles(sender.id).some(c=>c.kind==='direct'&&memberIds(c.id).includes(req.user.id)))
       return res.status(409).json({error:'Esiste già una cerchia privata con questo contatto.'});
     const id=token(12);
     circle={id,name:cleanText(sender.name+' e '+req.user.name,48),ownerId:sender.id,kind:'direct',createdAt:now()};
     db.circles[id]=circle;
     db.memberships.push({circleId:id,userId:sender.id,joinedAt:now()});
     invite.circleId=id;
   }
   if(!circle||(invite.joinRequest?(circle.kind!=='group'||circle.ownerId!==req.user.id||!memberIds(circle.id).includes(req.user.id)):!memberIds(circle.id).includes(sender.id)))
     return res.status(410).json({error:'La cerchia non è più disponibile.'});
   const joiningId=invite.joinRequest?sender.id:req.user.id;
   if(userCircles(joiningId).length>=MAX_USER_CIRCLES||memberIds(circle.id).length>=circleCapacity(circle))
     return res.status(409).json({error:'Limite cerchie o membri raggiunto.'});
   if(!memberIds(circle.id).includes(joiningId)){
     // Materialize legacy permissions BEFORE introducing new relationships.
     // Joining a group grants chat membership, not automatic GPS or SOS access.
     for(const uid of [...memberIds(circle.id),joiningId]){
       const u=db.users[uid];if(u&&!Array.isArray(u.gpsRecipients))u.gpsRecipients=gpsRecipientsFor(u);
     }
     db.memberships.push({circleId:circle.id,userId:joiningId,invitedBy:invite.joinRequest?req.user.id:invite.from,joinedAt:now()});
   }
 }
 invite.status=decision==='accept'?'accepted':'declined';
 invite.respondedAt=now();
 if(decision==='decline'&&req.body.blockSender===true){
   req.user.inviteBlockedIds=[...new Set([...(req.user.inviteBlockedIds||[]),invite.from])].slice(-200);
 }
 save();refreshRelated(req.user.id);refreshRelated(invite.from);
 if(sender&&!sender.bannedAt&&!privateContactBlocked(req.user,sender))void sendEventPush([invite.from],'Risposta all’invito • Zyro 360',cleanText(req.user.name,36)+(decision==='accept'?' ha accettato il tuo invito.':' ha rifiutato il tuo invito.')).catch(()=>{});
 res.json({ok:true,status:invite.status,circleId:decision==='accept'?circle?.id:null});
});
app.post('/api/profile-invites/cancel',requireAuth,limit,(req,res)=>{
 const invite=db.profileInvites?.[String(req.body?.inviteId||'')];
 if(!invite||invite.from!==req.user.id||invite.status!=='pending')
   return res.status(404).json({error:'Richiesta non disponibile.'});
 invite.status='cancelled';invite.respondedAt=now();save();
 pushState(invite.to);pushState(invite.from);res.json({ok:true});
});
// Group-circle codes are different from personal ID requests and legacy chat codes.
// Each code can be used by multiple consenting members of one shared map/chat circle.
app.post('/api/circles/group-code', requireAuth, limit, (req,res) => {
 const circleId=String(req.body?.circleId||''),circle=db.circles[circleId];
 if(!circle||circle.kind!=='group'||circle.ownerId!==req.user.id||!memberIds(circleId).includes(req.user.id))
   return res.status(403).json({error:'Solo chi ha creato la cerchia di gruppo può generare un codice.'});
 if(memberIds(circleId).length>=MAX_GROUP_MEMBERS)
   return res.status(409).json({error:'Cerchia di gruppo completa: massimo 20 partecipanti.'});
 // Rotating the code revokes all previous group-circle codes, never personal IDs or chat codes.
 for(const [key,inv] of Object.entries(db.invites))
   if(inv.kind==='circle-group'&&inv.circleId===circleId)delete db.invites[key];
 const code='C'+crypto.randomBytes(9).toString('hex').toUpperCase();
 db.invites[hash(code)]={kind:'circle-group',circleId,createdBy:req.user.id,createdAt:now(),expiresAt:now()+24*3600*1000};
 save();res.set('Cache-Control','no-store');
 res.json({ok:true,code,expiresInHours:24,multipleUses:true,circleName:circle.name,memberLimit:MAX_GROUP_MEMBERS});
});
app.post('/api/circles/group-code/revoke', requireAuth, limit, (req,res) => {
 const circleId=String(req.body?.circleId||''),circle=db.circles[circleId];
 if(!circle||circle.kind!=='group'||circle.ownerId!==req.user.id)
   return res.status(403).json({error:'Solo chi ha creato la cerchia può revocare il codice.'});
 for(const [key,inv] of Object.entries(db.invites))
   if(inv.kind==='circle-group'&&inv.circleId===circleId)delete db.invites[key];
 save();res.json({ok:true,revoked:true});
});
app.post('/api/circles/group-code/join', requireAuth, limit, (req,res) => {
 const code=String(req.body?.code||'').replace(/[\s-]/g,'').toUpperCase();
 if(!/^C[A-F0-9]{18}$/.test(code))return res.status(400).json({error:'Codice della cerchia non valido.'});
 const invite=db.invites[hash(code)],circle=invite&&db.circles[invite.circleId];
 if(!invite||invite.kind!=='circle-group'||invite.expiresAt<=now()||!circle||circle.kind!=='group')
   return res.status(400).json({error:'Codice non valido, scaduto o revocato.'});
 if(!memberIds(circle.id).includes(invite.createdBy)||circle.ownerId!==invite.createdBy)
   return res.status(410).json({error:'Questo codice non è più valido.'});
 if(memberIds(circle.id).includes(req.user.id))
   return res.status(409).json({error:'Sei già membro della cerchia.'});
 if(userCircles(req.user.id).length>=MAX_USER_CIRCLES)
   return res.status(409).json({error:'Hai raggiunto il limite di cerchie.'});
 if(memberIds(circle.id).length>=MAX_GROUP_MEMBERS)
   return res.status(409).json({error:'Cerchia di gruppo completa (20 persone).'});
 // Explicit join adds membership only. Sharing/GPS/SOS/audio/remote grants remain unchanged.
 db.memberships.push({circleId:circle.id,userId:req.user.id,invitedBy:invite.createdBy,joinedAt:now()});
 save();
 for(const member of memberIds(circle.id))refreshRelated(member);
 res.json({ok:true,circleId:circle.id,circleName:circle.name,memberCount:memberIds(circle.id).length,memberLimit:MAX_GROUP_MEMBERS});
});
app.post('/api/invites', requireAuth, limit, (req,res) => {
  const id = String(req.body.circleId || '');
  if (db.circles[id]?.kind==='chat') return res.status(400).json({error:'Per i gruppi chat genera un codice dalla sezione Chat.'});
  if (db.circles[id]?.kind==='direct') return res.status(400).json({error:'Le cerchie singole richiedono inviti nominativi tramite ID.'});
   if (!memberIds(id).includes(req.user.id)) return res.status(403).json({error:'Non fai parte della cerchia.'});
  const code = crypto.randomBytes(9).toString('hex').toUpperCase();
  db.invites[hash(code)] = { circleId:id, createdBy:req.user.id, expiresAt:now()+24*3600*1000 }; save();
  res.json({code, expiresInHours:24});
});
app.post('/api/invites/join', requireAuth, limit, (req,res) => {
  const code = String(req.body.code || '').replace(/[\s-]/g,'').toUpperCase();
  const key = hash(code), inv = db.invites[key];
  if (!inv || inv.kind==='group' || inv.kind==='circle-group' || inv.kind==='qr-direct' || inv.kind==='qr-group' || inv.expiresAt < now() || !db.circles[inv.circleId]) return res.status(400).json({error:'Codice non valido o scaduto.'});
  if (userCircles(req.user.id).length >= MAX_USER_CIRCLES) return res.status(400).json({error:'Limite cerchie raggiunto.'});
  if (memberIds(inv.circleId).includes(req.user.id)) return res.status(400).json({error:'Sei già nella cerchia.'});
  if (db.circles[inv.circleId]?.kind==='direct') return res.status(400).json({error:'Le cerchie singole richiedono un invito tramite ID.'});
  if (memberIds(inv.circleId).length >= circleCapacity(db.circles[inv.circleId])) return res.status(400).json({error:'Cerchia piena.'});
  db.memberships.push({circleId:inv.circleId,userId:req.user.id,invitedBy:inv.createdBy,joinedAt:now()}); delete db.invites[key]; save();
  for (const id of memberIds(inv.circleId)) refreshRelated(id);
  res.json({ok:true});
});
app.post('/api/circles/leave', requireAuth, (req,res) => {
  const circle = db.circles[String(req.body.circleId || '')];
  if (!circle || !memberIds(circle.id).includes(req.user.id)) return res.status(404).json({error:'Cerchia non trovata.'});
  if (circle.ownerId === req.user.id) return res.status(400).json({error:'Il proprietario deve eliminare la cerchia.'});
  const others = memberIds(circle.id); db.memberships = db.memberships.filter(m => !(m.circleId === circle.id && m.userId === req.user.id)); pruneDisconnectedPermissions(); save();
  for (const id of others) refreshRelated(id);
  res.json({ok:true});
});
app.post('/api/circles/remove', requireAuth, (req,res) => {
  const circle = db.circles[String(req.body.circleId || '')], id = String(req.body.userId || '');
  if (!circle || circle.ownerId !== req.user.id || id === req.user.id) return res.status(403).json({error:'Operazione non consentita.'});
  if (!memberIds(circle.id).includes(id)) return res.status(404).json({error:'Membro non trovato.'});
  const others = memberIds(circle.id); db.memberships = db.memberships.filter(m => !(m.circleId === circle.id && m.userId === id)); pruneDisconnectedPermissions(); save();
  for (const u of others) refreshRelated(u);
  res.json({ok:true});
});
app.post('/api/circles/delete', requireAuth, (req,res) => {
  const circle = db.circles[String(req.body.circleId || '')];
  if (!circle || circle.ownerId !== req.user.id) return res.status(403).json({error:'Solo il proprietario può eliminarla.'});
  const others = memberIds(circle.id);
  db.memberships = db.memberships.filter(m => m.circleId !== circle.id);
  for (const [k,v] of Object.entries(db.invites)) if (v.circleId === circle.id) delete db.invites[k];
  for (const invite of Object.values(db.profileInvites||{}))if(invite.circleId===circle.id&&invite.status==='pending'){invite.status='cancelled';invite.respondedAt=now();pushState(invite.to);}
  delete db.circles[circle.id]; pruneDisconnectedPermissions(); save();
  for (const id of others) refreshRelated(id); res.json({ok:true});
});
app.post('/api/sharing', requireAuth, (req,res) => {
  const enabled = req.body.enabled === true;
  req.user.sharing = enabled;
  if(!enabled){speedReadings.delete(req.user.id);speedAlerts.delete(req.user.id);}
  if(!enabled)recovery2140.clear(req.user.id);
  if(!enabled){req.user.arrivalSharingEnabled=false;for(const p of req.user.savedArrivalPlaces||[]){p.armed=false;p.insideConfirmed=false;}resetPlaceCandidates(req.user);}
  if (!enabled && !(currentAlert(req.user.id)?.kind==='pickpocket' && currentAlert(req.user.id).recipients?.length)) locations.delete(req.user.id);
  save(); refreshRelated(req.user.id); res.json({ok:true});
});
// Preview flag stays off in production until Android, consent and push tests pass.
const presenceEnabled=()=>process.env.ZYRO_FAMILY_PRESENCE_ENABLED==='true';
const batteryReadings=new Map(),placeCandidates=new Map();
const crashPilotEnabled=u=>presenceEnabled()&&process.env.ZYRO_CRASH_SOS_PILOT_ENABLED==='true'&&isOwner(u)&&premiumActive(u);
const crashPilotSessions=new Map();
const crashBackgroundEnabled=u=>crashPilotEnabled(u)&&process.env.ZYRO_CRASH_BACKGROUND_PILOT_ENABLED==='true';
const crashBackgroundSessions=new Map();
const canPresenceContact=(a,b)=>a!==b&&!!db.users[a]&&!!db.users[b]&&!db.users[a].bannedAt&&!db.users[b].bannedAt&&sharedCircle(a,b)&&!privateContactBlocked(db.users[a],db.users[b]);
const selectedPresenceRecipients=(owner,ids)=>{
 const valid=allowedRecipients(owner.id,ids);
 return valid&&valid.filter(id=>canPresenceContact(owner.id,id));
};
function readContactBattery(owner,viewer){
 return presenceEnabled()&&owner&&((owner.id===viewer)||db.users[viewer]?.batteryViewEnabled!==false)?batteryFor(owner,viewer,batteryReadings.get(owner.id),canPresenceContact,now()):null;
}
function resetPlaceCandidates(owner){
 placeCandidates.delete(owner.id);
}
// Place invitations are server-issued, per recipient and per version of a place.
function placeAccepted(p,id){return p.shareRequests?.[id]?.status==='accepted';}
function placeInviteStatus(owner,p,id,inviteId){
 if(!owner||!p||!p.recipients?.includes(id)||!canPresenceContact(owner.id,id)||!premiumActive(owner)||!presenceEnabled())return 'unavailable';
 const request=p.shareRequests?.[id];
 return request?.id===inviteId?request.status:'unavailable';
}
function placeChatMessage(from,to,text,invite){
 const room=chatAccess(from.id,'direct',to);if(!room||!canPresenceContact(from.id,to))return;
 db.messages ||= {};const message={id:token(9),from:from.id,name:from.name,text,image:null,at:now(),...(invite?{placeInvite:invite}:{})};
 (db.messages[room.key] ||= []).push(message);
 return {message,room,to,from};
}
function publishPlaceChat(event){
 if(!event)return;
 const {message,room,to,from}=event;
 for(const id of room.members)for(const sock of connections(id))sendSocket(sock,{type:'chat-new',chatType:'direct',target:to,from:from.id,fromName:from.name,messageId:message.id,at:message.at});
 void sendEventPush([to],message.placeInvite?'Invito I miei luoghi • Zyro 360':'Nuovo messaggio Zyro 360',message.placeInvite?cleanText(from.name,36)+' ti chiede di ricevere gli avvisi di un luogo. Apri la chat.':cleanText(from.name,36)+' ti ha inviato un messaggio.','chat',from).catch(e=>console.warn('[ZYRO place invite]',e.message));
}
function safePlaceChatPage(page,viewer){
 return {...page,messages:page.messages.map(m=>{
  if(m.media)return mediaPublic(m,viewer);
  if(m.voiceData){const {voiceData,...publicMessage}=m;return publicMessage;}
  if(m.recoveryInvite)return {...m,recoveryInvite:recovery2140.chatInviteView(m.recoveryInvite,viewer)};
  if(m.checkinInvite){
   const {ownerId,recipientId,id}=m.checkinInvite,c=db.checkins[ownerId];
   if(viewer!==ownerId&&viewer!==recipientId)return {...m,checkinInvite:undefined};
   const valid=c?.id===id&&(c.recipients||[]).includes(recipientId)&&checkinPeer2125(c,recipientId);
   return {...m,checkinInvite:{ownerId,recipientId,id,status:valid?checkinDecision2125(c,recipientId):'unavailable',phase:valid?c.status:'unavailable',minutes:valid?c.minutes:null,dueAt:valid?c.dueAt:null,requestExpiresAt:valid?c.requestExpiresAt:null}};
  }
  if(m.journeyInvite){
   const {ownerId,recipientId,id}=m.journeyInvite;
   if(viewer!==ownerId&&viewer!==recipientId)return {...m,journeyInvite:undefined};
   const j=db.journeys[ownerId],owner=db.users[ownerId],recipient=db.users[recipientId];
   const valid=j?.id===id&&owner&&!owner.bannedAt&&recipient&&!recipient.bannedAt&&sharedCircle(ownerId,recipientId)&&!privateContactBlocked(owner,recipient)&&(j.recipients||[]).includes(recipientId);
   const status=!valid?'unavailable':['arrived','cancelled'].includes(j.status)?j.status:!['requested','active','late'].includes(j.status)?'unavailable':journeyDecision(j,recipientId);
   return {...m,journeyInvite:{ownerId,recipientId,id,status,phase:valid?j.status:'unavailable',accepted:valid&&journeyDecision(j,recipientId)==='accepted',transportMode:valid?journeyMode2159(j):null}};
  }
  if(!m.placeInvite)return m;
  const {ownerId,placeId,recipientId,id}=m.placeInvite;
  if(viewer!==ownerId&&viewer!==recipientId)return {...m,placeInvite:undefined};
  const owner=db.users[ownerId],p=owner?.savedArrivalPlaces?.find(x=>x.id===placeId);
  return {...m,placeInvite:{...m.placeInvite,status:placeInviteStatus(owner,p,recipientId,id)}};
 })};
}

function presenceArrivals(owner,fix,t){
 if(!presenceEnabled()||!owner.sharing||!owner.arrivalSharingEnabled)return;
 if(!premiumActive(owner)){resetPlaceCandidates(owner);owner.arrivalSharingEnabled=false;for(const p of owner.savedArrivalPlaces||[]){p.armed=false;p.insideConfirmed=false;}save();return;}
 const places=owner.savedArrivalPlaces||[];
 let candidates=placeCandidates.get(owner.id)||new Map(),changed=false;
 const events=[];
 for(const p of places){
  if(!p.enabled)continue;
  const recipients=(p.recipients||[]).filter(id=>placeAccepted(p,id)&&canPresenceContact(owner.id,id));
  if(!recipients.length){candidates.delete(p.id);continue;}
  const candidate=candidates.get(p.id);
  let result=placeTransition(p,fix,candidate,t);
  // Establish an initial inside baseline silently; never announce a departure
  // merely because the owner enabled a place while already away.
  if(p.departureAlerts===true&&!p.armed&&!p.insideConfirmed&&!result.changed&&!result.candidate){
   const baseline=placeTransition({...p,armed:true},fix,candidate,t);
   if(baseline.changed&&baseline.arrival){p.insideConfirmed=true;changed=true;}
   result={candidate:baseline.candidate,changed:false,arrival:false};
  }
  if(result.candidate)candidates.set(p.id,result.candidate);else candidates.delete(p.id);
  if(!result.changed)continue;
  const wasInside=p.insideConfirmed===true;
  p.armed=result.armed;p.insideConfirmed=result.arrival===true;changed=true;
  if(result.arrival){p.lastArrivalAt=t;events.push({id:p.id,label:p.label,recipients,kind:'arrival'});}
  else if(wasInside&&p.departureAlerts===true){p.lastDepartureAt=t;events.push({id:p.id,label:p.label,recipients,kind:'departure'});}
 }
 if(candidates.size)placeCandidates.set(owner.id,candidates);else resetPlaceCandidates(owner);
 if(changed)save();
 if(events.length)void Promise.resolve(persistenceQueue).then(async()=>{
  for(const event of events){
   const u=db.users[owner.id],p=u?.savedArrivalPlaces?.find(x=>x.id===event.id);
   const exit=event.kind==='departure';
   if(!presenceEnabled()||!u?.sharing||!premiumActive(u)||!u.arrivalSharingEnabled||!p?.enabled||(exit?(p.departureAlerts!==true||p.lastDepartureAt!==t):p.lastArrivalAt!==t))continue;
   const targets=event.recipients.filter(id=>p.recipients.includes(id)&&placeAccepted(p,id)&&canPresenceContact(u.id,id));
   // Reuse the installed non-emergency audible/vibrating chat channel.
   if(targets.length)await sendEventPush(targets,'Zyro 360 · I miei luoghi',cleanText(u.name,36)+(exit?' ha lasciato ':' è arrivato/a a ')+event.label+'.','places',u);
  }
 }).catch(e=>console.warn('[ZYRO places] push failed',e.message));
}
const presenceGuard=(req,res,next)=>presenceEnabled()?next():res.status(404).json({error:'Funzione non ancora disponibile.'});
app.get('/api/presence/settings',requireAuth,presenceGuard,(req,res)=>{
 const u=req.user;
 res.json({batterySharing:u.batterySharing||{enabled:false,recipients:[]},batteryViewEnabled:u.batteryViewEnabled!==false,battery:readContactBattery(u,u.id),placesPremiumAvailable:premiumActive(u),arrivalSharingEnabled:premiumActive(u)&&!!u.arrivalSharingEnabled,places:u.savedArrivalPlaces||[],crash:{recipients:(u.crashSettings?.recipients||[]).filter(id=>canPresenceContact(u.id,id)),autoSosRequested:u.crashSettings?.autoSosRequested===true,available:crashPilotEnabled(u),backgroundAvailable:crashBackgroundEnabled(u),enabled:false}});
});
app.post('/api/presence/battery/view',requireAuth,presenceGuard,limit,(req,res)=>{
 if(typeof req.body?.enabled!=='boolean')return res.status(400).json({error:'Scelta non valida.'});
 req.user.batteryViewEnabled=req.body.enabled;save();pushState(req.user.id);res.json({ok:true});
});
app.post('/api/presence/crash/settings',requireAuth,presenceGuard,limit,(req,res)=>{
 const u=req.user;
 if(!premiumActive(u))return res.status(402).json({error:'Serve l’abbonamento unico ZYRO 360.'});
 const recipients=selectedPresenceRecipients(u,req.body?.recipients);
 if(!recipients?.length||typeof req.body?.autoSosRequested!=='boolean')return res.status(400).json({error:'Seleziona i destinatari autorizzati.'});
 // Save preferences only: no unvalidated detector or emergency dispatch.
 if(req.body.enabled===true)return res.status(409).json({error:'Il rilevamento automatico degli incidenti non è ancora abilitabile.'});
 crashPilotSessions.delete(u.id);crashBackgroundSessions.delete(u.id);u.crashSettings={recipients,autoSosRequested:req.body.autoSosRequested};save();res.json({ok:true,enabled:false});
});
// Owner-only foreground pilot. No live dispatch unless explicitly enabled after validation.
const crashPilotGuard=(req,res,next)=>crashPilotEnabled(req.user)?next():res.status(403).json({error:'SOS automatico incidenti non disponibile.'});
function crashPilotSession(req){
 const p=crashPilotSessions.get(req.user.id);
 return p&&p.token===req.body?.token&&p.expiresAt>now()?p:null;
}
function crashPilotTargets(u,p){return p.recipients.filter(id=>u.crashSettings?.autoSosRequested===true&&u.crashSettings?.recipients?.includes(id)&&canPresenceContact(u.id,id));}
app.post('/api/presence/crash/arm',requireAuth,presenceGuard,crashPilotGuard,limit,(req,res)=>{
 const u=req.user,recipients=selectedPresenceRecipients(u,req.body?.recipients);
 if(req.body?.consent!==true||req.body?.calibrated!==true||u.crashSettings?.autoSosRequested!==true||!recipients?.length||recipients.some(id=>!u.crashSettings?.recipients?.includes(id)))return res.status(400).json({error:'Configura destinatari, consenso e test sensori.'});
 if(currentAlert(u.id))return res.status(409).json({error:'È già presente un allarme attivo.'});
 const p={token:token(24),recipients,expiresAt:now()+4*3600000,candidate:null};
 crashPilotSessions.set(u.id,p);res.json({ok:true,token:p.token,expiresAt:p.expiresAt});
});
app.post('/api/presence/crash/candidate',requireAuth,presenceGuard,crashPilotGuard,limit,(req,res)=>{
 const p=crashPilotSession(req),u=req.user,point=req.body?.point;
 if(!p||!crashPilotTargets(u,p).length)return res.status(409).json({error:'Monitoraggio non autorizzato.'});
 if(currentAlert(u.id))return res.status(409).json({error:'Allarme già attivo.'});
 if(p.candidate)return res.status(409).json({error:'Evento già in gestione.'});
 if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lon)||!Number.isFinite(point.accuracy)||point.accuracy<0||point.accuracy>30)return res.status(400).json({error:'Posizione non sufficientemente precisa.'});
 const pos=validCoords(point);if(!pos)return res.status(400).json({error:'Posizione non valida.'});
 p.candidate={id:token(18),pos,sendAt:now()+20000,expiresAt:now()+90000};
 res.json({ok:true,id:p.candidate.id,sendAt:p.candidate.sendAt});
});
app.post('/api/presence/crash/cancel',requireAuth,presenceGuard,limit,(req,res)=>{
 const p=crashPilotSession(req);
 if(p&&req.body?.candidateId===p.candidate?.id)p.candidate=null;
 res.json({ok:true});
});
app.post('/api/presence/crash/disarm',requireAuth,presenceGuard,(req,res)=>{
 const p=crashPilotSession(req);if(p)crashPilotSessions.delete(req.user.id);res.json({ok:true});
});
app.post('/api/presence/crash/dispatch',requireAuth,presenceGuard,crashPilotGuard,limit,async(req,res)=>{
 const u=req.user,p=crashPilotSession(req),c=p?.candidate;
 if(!p||!c||c.id!==req.body?.candidateId||c.expiresAt<=now())return res.status(409).json({error:'Evento scaduto o annullato.'});
 if(now()<c.sendAt)return res.status(409).json({error:'Conto alla rovescia ancora in corso.'});
 const recipients=crashPilotTargets(u,p);
 if(!recipients.length||currentAlert(u.id)){crashPilotSessions.delete(u.id);return res.status(409).json({error:'Nessun destinatario autorizzato o allarme già attivo.'});}
 // Consume before any await. The existing alert path handles visibility and stopping.
 crashPilotSessions.delete(u.id);
 locations.set(u.id,{...c.pos,updatedAt:now()});
 const a={id:token(12),userId:u.id,recipients,startedAt:now(),active:true,hasAudio:false,kind:'sos',source:'possible-crash-pilot',address:null};
 db.alerts[a.id]=a;save();refreshRelated(u.id);
 let push={accepted:0,attempted:0};
 try{push=await sendEventPush(recipients,'🆘 SOS · Possibile incidente',cleanText(u.name,36)+' potrebbe aver avuto un incidente. Contattalo e verifica la situazione. Apri Zyro 360 per la posizione.','sos');}catch(e){console.warn('[ZYRO crash pilot] push error',e.message);}
 res.json({ok:true,id:a.id,serverRecorded:true,pushAccepted:push.accepted,pushAttempted:push.attempted});
});
// Separate owner-only, opt-in background pilot. Disabled unless explicitly validated and enabled.
const crashBackgroundGuard=(req,res,next)=>crashBackgroundEnabled(req.user)?next():res.status(403).json({error:'Pilota background non disponibile.'});
const backgroundSessionKey=req=>hash(getCookie(req,'cs_session')||'');
function backgroundSession(req){
 const p=crashBackgroundSessions.get(req.user.id);
 return p&&p.token===req.body?.token&&p.sessionKey===backgroundSessionKey(req)&&p.expiresAt>now()?p:null;
}
app.post('/api/presence/crash/background/arm',requireAuth,presenceGuard,crashBackgroundGuard,limit,(req,res)=>{
 const u=req.user,recipients=selectedPresenceRecipients(u,req.body?.recipients);
 if(req.body?.consent!==true||req.body?.calibrated!==true||u.crashSettings?.autoSosRequested!==true||!recipients?.length||recipients.some(id=>!u.crashSettings?.recipients?.includes(id)))return res.status(400).json({error:'Configura destinatari, consenso e test sensori.'});
 if(currentAlert(u.id))return res.status(409).json({error:'Allarme già attivo.'});
 crashPilotSessions.delete(u.id);
 const p={token:token(24),sessionKey:backgroundSessionKey(req),recipients,expiresAt:now()+4*3600000,used:false};
 crashBackgroundSessions.set(u.id,p);res.json({ok:true,token:p.token,expiresAt:p.expiresAt});
});
app.post('/api/presence/crash/background/status',requireAuth,presenceGuard,crashBackgroundGuard,limit,(req,res)=>{
 const p=backgroundSession(req);
 if(!p||p.used||!crashPilotTargets(req.user,p).length)return res.status(409).json({error:'Monitoraggio non autorizzato.'});
 res.json({ok:true,expiresAt:p.expiresAt});
});
app.post('/api/presence/crash/background/disarm',requireAuth,(req,res)=>{
 if(backgroundSession(req))crashBackgroundSessions.delete(req.user.id);
 res.json({ok:true});
});
app.post('/api/presence/crash/background/dispatch',requireAuth,presenceGuard,crashBackgroundGuard,limit,async(req,res)=>{
 const u=req.user,event=req.body?.eventId,point=req.body?.point,at=req.body?.detectedAt;
 if(typeof event!=='string'||!/^[a-f0-9-]{36}$/.test(event))return res.status(400).json({error:'Evento non valido.'});
 const eventKey=hash(u.id+':'+event);
 const previous=Object.values(db.alerts).find(a=>a.userId===u.id&&a.crashBackgroundEvent===eventKey);
 if(previous)return res.json({ok:true,id:previous.id,serverRecorded:true,pushAccepted:previous.crashPushAccepted??null,duplicate:true});
 const p=backgroundSession(req);
 if(!p||p.used)return res.status(409).json({error:'Monitoraggio non autorizzato o già utilizzato.'});
 if(!Number.isFinite(at)||now()-at<19000||now()-at>180000)return res.status(400).json({error:'Evento scaduto o conto alla rovescia non terminato.'});
 if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lon)||!Number.isFinite(point.accuracy)||point.accuracy<0||point.accuracy>30)return res.status(400).json({error:'Posizione non sufficientemente precisa.'});
 const pos=validCoords(point),recipients=crashPilotTargets(u,p);
 if(!pos||!recipients.length||currentAlert(u.id))return res.status(409).json({error:'Posizione, destinatari o stato SOS non validi.'});
 p.used=true;
 locations.set(u.id,{...pos,updatedAt:at});
 const a={id:token(12),userId:u.id,recipients,startedAt:now(),active:true,hasAudio:false,kind:'sos',source:'possible-crash-background-pilot',address:null,crashBackgroundEvent:eventKey};
 db.alerts[a.id]=a;save();refreshRelated(u.id);
 let push={accepted:0,attempted:0};
 try{push=await sendEventPush(recipients,'🆘 SOS · Possibile incidente',cleanText(u.name,36)+' potrebbe aver avuto un incidente. Contattalo e verifica la situazione. Apri Zyro 360 per la posizione.','sos');}catch(e){console.warn('[ZYRO crash background pilot] push error',e.message);}
 a.crashPushAccepted=push.accepted;save();
 res.json({ok:true,id:a.id,serverRecorded:true,pushAccepted:push.accepted,pushAttempted:push.attempted});
});
app.post('/api/presence/battery/settings',requireAuth,presenceGuard,limit,(req,res)=>{
 const u=req.user;
 if(typeof req.body?.enabled!=='boolean')return res.status(400).json({error:'Scelta non valida.'});
 const recipients=req.body.enabled?selectedPresenceRecipients(u,req.body.recipients):[];
 if(!recipients||(req.body.enabled&&!recipients.length))return res.status(400).json({error:'Seleziona almeno un contatto autorizzato.'});
 u.batterySharing={enabled:req.body.enabled,recipients};batteryReadings.delete(u.id);recovery2140.clearBattery(u.id);
 save();refreshRelated(u.id);res.json({ok:true});
});
app.post('/api/presence/battery',requireAuth,presenceGuard,(req,res)=>{
 const u=req.user,t=now(),level=req.body?.level;
 if(!u.batterySharing?.enabled)return res.status(403).json({error:'Condivisione batteria disattivata.'});
 if(!validBattery(level)||typeof req.body?.charging!=='boolean')return res.status(400).json({error:'Lettura batteria non valida.'});
 recovery2140.captureBattery(req,{level,charging:req.body.charging,updatedAt:t});
 const old=batteryReadings.get(u.id);
 if(!old||t-old.at>=60000){batteryReadings.set(u.id,{level,charging:req.body.charging,at:t});refreshRelated(u.id);}
 res.json({ok:true});
});
app.post('/api/presence/arrivals/settings',requireAuth,presenceGuard,limit,(req,res)=>{
 const u=req.user;
 if(typeof req.body?.enabled!=='boolean')return res.status(400).json({error:'Scelta non valida.'});
 if(req.body.enabled&&!premiumActive(u))return res.status(402).json({error:'I miei luoghi richiede l’abbonamento unico Zyro 360 da 2,99 €/mese.'});
 if(req.body.enabled&&!u.sharing)return res.status(409).json({error:'Attiva prima la posizione LIVE.'});
 u.arrivalSharingEnabled=req.body.enabled;
 for(const p of u.savedArrivalPlaces||[]){p.armed=false;p.insideConfirmed=false;}
 resetPlaceCandidates(u);save();res.json({ok:true});
});
app.post('/api/presence/places/save',requireAuth,presenceGuard,limit,(req,res)=>{
 const u=req.user,point=req.body?.point,label=cleanText(req.body?.label,45);
 if(!premiumActive(u))return res.status(402).json({error:'I miei luoghi richiede l’abbonamento unico Zyro 360 da 2,99 €/mese.'});
 const raw=req.body?.address;
 const address=raw?{street:cleanText(raw.street,120),city:cleanText(raw.city,80),postcode:cleanText(raw.postcode,12)}:null;
 // A reverse lookup may lack a civic number or postal code. Never require invented values.
 if(address&&((!address.street&&!address.city)||(address.street&&address.street.length<3)||(address.city&&address.city.length<2)||(address.postcode&&!/^\d{5}$/.test(address.postcode))))return res.status(400).json({error:'Indirizzo non valido. Verifica via, città e CAP se disponibile.'});
 const recipients=selectedPresenceRecipients(u,req.body?.recipients);
 if(!label||!validPlacePoint(point)||!recipients?.length)return res.status(400).json({error:'Indica luogo, posizione e destinatari autorizzati.'});
 const places=u.savedArrivalPlaces||[];
 const requested=req.body?.id;
 const existing=requested?places.find(p=>p.id===requested):null;
 if(requested&&!existing)return res.status(404).json({error:'Luogo non disponibile.'});
 if(!existing&&places.length>=10)return res.status(409).json({error:'Puoi salvare fino a dieci luoghi.'});
 const departureAlerts=req.body?.departureAlerts===true||existing?.departureAlerts===true;
 const same=existing&&(existing.departureAlerts===true)===departureAlerts&&existing.label===label&&existing.point?.lat===point.lat&&existing.point?.lon===point.lon;
 const shareRequests={},events=[];
 for(const id of recipients){
  const old=same&&existing.recipients?.includes(id)?existing.shareRequests?.[id]:null;
  if(old){shareRequests[id]=old;continue;}
  shareRequests[id]={id:token(16),status:'pending'};
 }
 const item={id:existing?.id||token(10),label,address:address||null,point:{lat:point.lat,lon:point.lon},recipients,shareRequests,enabled:existing?existing.enabled!==false:true,departureAlerts,armed:false,insideConfirmed:false,lastArrivalAt:existing?.lastArrivalAt||null,lastDepartureAt:existing?.lastDepartureAt||null};
 u.savedArrivalPlaces=existing?places.map(p=>p.id===existing.id?item:p):[...places,item];
 for(const id of recipients){
  if(same&&existing.shareRequests?.[id]===shareRequests[id])continue;
  events.push(placeChatMessage(u,id,u.name+' vuole condividere con te gli avvisi di '+(departureAlerts?'entrata e uscita':'arrivo')+' per «'+label+'». Vuoi accettare?',{id:shareRequests[id].id,ownerId:u.id,placeId:item.id,recipientId:id}));
 }
 resetPlaceCandidates(u);save();for(const event of events)publishPlaceChat(event);res.json({ok:true,place:item});
});
app.post('/api/presence/places/respond',requireAuth,presenceGuard,limit,(req,res)=>{
 const recipient=req.user,{ownerId,placeId,inviteId,decision}=req.body||{};
 if(!['accepted','declined'].includes(decision)||typeof ownerId!=='string'||typeof placeId!=='string'||typeof inviteId!=='string')return res.status(400).json({error:'Risposta non valida.'});
 const owner=db.users[ownerId],p=owner?.savedArrivalPlaces?.find(x=>x.id===placeId);
 const status=placeInviteStatus(owner,p,recipient.id,inviteId);
 if(status==='unavailable')return res.status(404).json({error:'Invito non più disponibile.'});
 if(status===decision)return res.json({ok:true,status});
 if(status!=='pending'&&!(status==='accepted'&&decision==='declined'))return res.status(409).json({error:'Invito già rifiutato.'});
 p.shareRequests[recipient.id].status=decision;p.armed=false;p.insideConfirmed=false;resetPlaceCandidates(owner);
 const event=placeChatMessage(recipient,owner.id,recipient.name+(decision==='accepted'?' ha accettato gli avvisi per «':' ha rifiutato o revocato gli avvisi per «')+p.label+'».');
 save();publishPlaceChat(event);pushState(owner.id);res.json({ok:true,status:decision});
});
app.post('/api/presence/places/toggle',requireAuth,presenceGuard,limit,(req,res)=>{
 const u=req.user,p=u.savedArrivalPlaces?.find(x=>x.id===req.body?.id);
 if(!p)return res.status(404).json({error:'Luogo non disponibile.'});
 if(typeof req.body?.enabled!=='boolean')return res.status(400).json({error:'Scelta non valida.'});
 if(req.body.enabled&&!premiumActive(u))return res.status(402).json({error:'I miei luoghi richiede l’abbonamento unico Zyro 360 da 2,99 €/mese.'});
 p.enabled=req.body.enabled;p.armed=false;p.insideConfirmed=false;resetPlaceCandidates(u);save();res.json({ok:true});
});
app.post('/api/presence/places/delete',requireAuth,presenceGuard,limit,(req,res)=>{
 const u=req.user;u.savedArrivalPlaces=(u.savedArrivalPlaces||[]).filter(p=>p.id!==req.body?.id);
 resetPlaceCandidates(u);save();res.json({ok:true});
});
const lastPos = new Map();
// Temporary aggregate-only GPS diagnostics: no location, identifiers, cookies or request bodies.
const gpsDiagUntil = Date.now()+20*60*1000;
let gpsDiagCounts=Object.create(null);
const gpsDiagTimer=setInterval(()=>{
  if(Date.now()>gpsDiagUntil){clearInterval(gpsDiagTimer);gpsDiagCounts=Object.create(null);return;}
  console.info('[GPS aggregate diagnostic]',JSON.stringify(gpsDiagCounts));
  gpsDiagCounts=Object.create(null);
},30000);
gpsDiagTimer.unref();
function gpsDiag(req,res,next){
  if(Date.now()>gpsDiagUntil)return next();
  const ua=String(req.headers['user-agent']||'');
  const source=/Dalvik|okhttp|Java\//i.test(ua)?'native':/Mozilla\//i.test(ua)?'web':'other';
  res.once('finish',()=>{
    if(Date.now()>gpsDiagUntil)return;
    const outcome=res.locals.gpsDiagOutcome||String(res.statusCode);
    const key=source+':'+outcome;
    gpsDiagCounts[key]=(gpsDiagCounts[key]||0)+1;
  });
  next();
}
installTransit2222(app,requireAuth);
app.post('/api/position', gpsDiag, requireAuth, (req,res) => {
  const alert=currentAlert(req.user.id);
  if (!req.user.sharing && !(alert?.recipients?.length)) return res.status(403).json({error:'Condivisione non attiva.'});
  const lat = Number(req.body.lat), lon = Number(req.body.lon), accuracy = Number(req.body.accuracy);
  if (![lat,lon,accuracy].every(Number.isFinite) || Math.abs(lat)>90 || Math.abs(lon)>180 || accuracy < 0 || accuracy>100000) return res.status(400).json({error:'Coordinate non valide.'});
  const t=now(),fixAt=journeyFixTime2160(req.body.fixAt,t);
  if(fixAt===null){res.locals.gpsDiagOutcome='stale_time';return res.json({ok:true,stale:true});}
  // LIVE GPS: accept fresh fixes at most once per 1.2 seconds per account.
  if (t-(lastPos.get(req.user.id)||0)<1200){res.locals.gpsDiagOutcome='rate_limited';return res.json({ok:true,accepted:false});}
  const previousFix=locations.get(req.user.id);
  if(previousFix&&fixAt<=previousFix.updatedAt){res.locals.gpsDiagOutcome='stale_order';return res.json({ok:true,stale:true});}
  lastPos.set(req.user.id,t);
  locations.set(req.user.id,{lat,lon,accuracy,updatedAt:fixAt});
  recordSpeed(req.user,req.body,accuracy,fixAt);
  recovery2140.capture(req,{lat,lon,accuracy,updatedAt:fixAt});
  presenceArrivals(req.user,{lat,lon,accuracy},t);
  const j=db.journeys[req.user.id];
  if(j&&req.user.sharing&&['active','late'].includes(j.status)&&j.destinationPoint&&accuracy<=100){
    const left=metersBetween({lat,lon},j.destinationPoint);
    if(accuracy<=60&&!Number.isFinite(j.progressStartMeters)){j.progressStartMeters=left;save();}
    recordJourneyProgress2160(j,fixAt,left,accuracy);
  }
  if(j && req.user.sharing && ['active','late'].includes(j.status) && j.autoArrival===true && j.destinationPoint && accuracy<=60){
    const distance=metersBetween({lat,lon},j.destinationPoint);
    if(j.lastNearAt&&fixAt-j.lastNearAt>45000){j.nearCount=0;j.lastNearAt=null;save();}
    if(j.lastApproachFixAt&&fixAt-j.lastApproachFixAt>45000&&!j.approachingAt){j.approachCount=0;j.lastApproachFixAt=null;save();}
    // One near-arrival notification per trip after two reliable fixes.
    if(j.observedOutsideDestination && !j.approachingAt){
      if(distance+accuracy<=300){
        if(!j.lastApproachFixAt||fixAt-j.lastApproachFixAt>=8000){j.approachCount=(j.approachCount||0)+1;j.lastApproachFixAt=fixAt;save();}
        if(j.approachCount>=2){j.approachingAt=t;save();notifyJourneyProgress2116(j,req.user,false);}
      }else if(j.approachCount){j.approachCount=0;j.lastApproachFixAt=null;save();}
    }
    // Reject one-off GPS drift and trips started already beside the destination.
    if(distance-accuracy>180 && !j.observedOutsideDestination){
      j.observedOutsideDestination=true;j.nearCount=0;save();
    }else if(distance+accuracy<=100 && j.observedOutsideDestination){
      if(!j.lastNearAt||fixAt-j.lastNearAt>=8000){
        j.nearCount=(j.nearCount||0)+1;j.lastNearAt=fixAt;save();
      }
      if(j.nearCount>=2){
        j.status='arrived';j.arrivedAt=t;j.endedAt=t;j.arrivalSource='gps';journeySamples2160.delete(j.userId);
        j.autoSosPushStatus=j.autoSosPushStatus==='pending'?'stopped':j.autoSosPushStatus;
        const alert=j.autoSosAlertId&&db.alerts[j.autoSosAlertId];
        if(alert?.active&&alert.source==='journey-deadline'&&alert.journeyId===j.id){
          alert.active=false;alert.endedAt=t;
          for(const id of alertAudience(alert))for(const ws of connections(id))sendSocket(ws,{type:'sos-ended',userId:req.user.id});
        }
        save();
        notifyJourneyProgress2116(j,req.user,true);
      }
    }else if(distance+accuracy>100 && j.nearCount){
      j.nearCount=0;j.lastNearAt=null;save();
    }
  }
    refreshRelated(req.user.id); res.locals.gpsDiagOutcome='accepted'; res.json({ok:true,accepted:true});
});

const configuredPush = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
if (configuredPush) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.org', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

function hasLiveFcmSession(entry) {
  return typeof entry?.session==='string' && db.sessions[entry.session]?.expiresAt>now();
}
function fcmEntriesFor(id) {
  return (db.users[id]?.fcmTokens||[]).filter(x=>x && typeof x.token==='string' && hasLiveFcmSession(x)&&db.sessions[x.session]?.userId===id);
}
// Delayed ordinary alerts remain useful after a temporary network outage.
// Safety and journey alerts retain short lifetimes to avoid stale alarms.
function eventPushTtl(kind){return kind==='sos'?300000:kind==='pickpocket'?120000:kind==='journey'?600000:kind==='places'?900000:3600000;}
async function sendFcm(recipients,title,body,kind='general',sender=null) {
  if (!fcmReady) return {attempted:0,accepted:0};
  const targets=[...new Set(recipients)].filter(id=>db.users[id]&&!db.users[id].bannedAt);
  let attempted=0,accepted=0,dirty=false;
  const jobs=[];
  for(const userId of targets) {
    const user=db.users[userId], existing=user.fcmTokens||[];
    const valid=fcmEntriesFor(userId);
    if(valid.length!==existing.length) {user.fcmTokens=valid;dirty=true;}
    for(const entry of valid) {
      attempted++;
      jobs.push(firebaseAdmin.messaging().send(eventPushPayload2156(entry,title,body,kind,eventPushTtl(kind),sender&&db.users[sender.id]&&!db.users[sender.id].bannedAt?{id:sender.id,name:cleanText(db.users[sender.id].name,60),recipientId:userId}:null)).then(()=>{accepted++;}).catch(err=>{
        const code=String(err?.code||'');
        if(code==='messaging/registration-token-not-registered' || code==='messaging/invalid-registration-token') {
          user.fcmTokens=(user.fcmTokens||[]).filter(x=>x.token!==entry.token);
          dirty=true;
        } else console.error('[ZYRO FCM] delivery rejected:',code||'unknown');
      }));
    }
  }
  await Promise.allSettled(jobs);
  if(dirty)save();
  return {attempted,accepted};
}

// Ordinary self-test notification. Never creates an SOS and never shares GPS.
// One test per account each minute, with honest "accepted != delivered" result.
const selfPushTests=new Map();
app.post('/api/push/android/test-self',requireAuth,limit,async(req,res)=>{
  if(!fcmReady)return res.status(503).json({error:'Firebase non configurato sul server.'});
  const registered=fcmEntriesFor(req.user.id);
  if(!registered.length)return res.status(409).json({error:'Questo account non ha dispositivi Android registrati. Apri Abilita permessi.'});
  const sid=getCookie(req,'cs_session'),session=sid&&hash(sid);
  if(!session || !registered.some(x=>x.session===session))
    return res.status(409).json({error:'Questo dispositivo non è collegato a Firebase. Ricollegalo nelle impostazioni.'});
  const last=selfPushTests.get(req.user.id)||0;
  if(now()-last<60000)return res.status(429).json({error:'Attendi un minuto prima di un altro test.'});
  selfPushTests.set(req.user.id,now());
  const outcome=await sendFcm([req.user.id],'🔔 Test notifiche Zyro 360',
    'Questa è una notifica di prova. Nessuna emergenza è stata attivata.','general');
  res.json({ok:true,attempted:outcome.attempted,accepted:outcome.accepted,
    deliveryConfirmed:false,
    notice:outcome.accepted>0
      ?'Firebase ha accettato la notifica. Verifica sul telefono che appaia e produca un suono.'
      :'Firebase non ha accettato la notifica. Verifica connessione e permessi.'});
});

// Only the account owner can inspect its own device registration, no raw tokens.
// Per-account readiness data; never expose device tokens or other users' GPS.
// Diagnostic booleans do NOT imply notification delivery or safety guarantees.
app.get('/api/diagnostics/self',requireAuth,(req,res)=>{
  const sid=getCookie(req,'cs_session'),session=sid&&hash(sid);
  const devices=fcmEntriesFor(req.user.id);
  res.set('Cache-Control','no-store');
  res.json({
    ok:true,persistentStorage:storageKind==='postgres',
    firebaseServerConfigured:fcmReady,
    currentDeviceRegistered:Boolean(session&&devices.some(x=>x.session===session)),
    registeredDeviceCount:devices.length,
    liveLocationSharing:!!req.user.sharing,
    authorizedGpsContacts:gpsRecipientsFor(req.user).length,
    sosRecipients:(req.user.sosRecipients||[]).filter(id=>sharedCircle(id,req.user.id)).length,
    premiumActive:premiumActive(req.user),billingReady:billingReady(),
    gpsBackgroundServiceVerified:false,
    notificationDeliveryVerified:false
  });
});
app.get('/api/push/android/status',requireAuth,(req,res)=>{
  const sid=getCookie(req,'cs_session'),session=sid&&hash(sid);
  const devices=fcmEntriesFor(req.user.id);
  res.json({ok:true,firebaseConfigured:fcmReady,
    linkedToCurrentSession:Boolean(session&&devices.some(x=>x.session===session)),
    devices:devices.length,callNotificationsLinked:Boolean(session&&devices.some(x=>x.session===session&&['zyro-v2007','zyro-v2009','zyro-v2010','zyro-v2107','zyro-v2151'].includes(x.channels)))});
});
// The browser and Android must keep separate device registrations.
function registerAndroidDevice(req,res){
  if(!fcmReady)return res.status(503).json({error:'Notifiche Firebase non configurate sul server.'});
  const deviceToken=req.body?.token;
  if(typeof deviceToken!=='string' || deviceToken.length<60 || deviceToken.length>4096 ||
      !/^[A-Za-z0-9_:.-]+$/.test(deviceToken))
    return res.status(400).json({error:'Token notifiche Android non valido.'});
  const sid=getCookie(req,'cs_session'),session=sid&&hash(sid);
  if(!session||!db.sessions[session]||db.sessions[session].userId!==req.user.id)
    return res.status(401).json({error:'Sessione non valida.'});
  const previous=(req.user.fcmTokens||[]).find(x=>x.token===deviceToken&&x.session===session);
  // A phone moving between accounts must not continue receiving old accounts' alerts.
  for(const user of Object.values(db.users))
    user.fcmTokens=(user.fcmTokens||[]).filter(x=>x.token!==deviceToken);
  const registered={token:deviceToken,session,at:now(),channels:['zyro-v2007','zyro-v2009','zyro-v2010','zyro-v2107','zyro-v2151'].includes(req.body?.notificationChannels)?req.body.notificationChannels:['zyro-v2007','zyro-v2009','zyro-v2010','zyro-v2107','zyro-v2151'].includes(previous?.channels)?previous.channels:'legacy'};
  if(registered.channels==='zyro-v2151'&&(['zyro-v2156','zyro-v2157','zyro-v2159'].includes(req.body?.notificationVisuals)||previous?.visuals2156===true))registered.visuals2156=true;
  if(registered.channels==='zyro-v2151'&&(['zyro-v2157','zyro-v2159'].includes(req.body?.notificationVisuals)||(!req.body?.notificationVisuals&&previous?.visuals2157===true)))registered.visuals2157=true;
  req.user.fcmTokens=(req.user.fcmTokens||[]).filter(hasLiveFcmSession).slice(-4);
  req.user.fcmTokens.push(registered);
  save();res.json({ok:true,enabled:true,linkedToCurrentSession:true,notificationChannels:registered.channels,notificationVisuals:registered.visuals2157===true?(req.body?.notificationVisuals==='zyro-v2159'?'zyro-v2159':'zyro-v2157'):registered.visuals2156===true?'zyro-v2156':null});
}
app.post('/api/push/android/register',requireAuth,limit,registerAndroidDevice);
 // Authenticated, no-cache avatar lookup. Never put photos or public image URLs into FCM.
 app.get('/api/push/android/avatar/:senderId',requireAuth,limit,(req,res)=>{
  res.set('Cache-Control','private, no-store');
  const id=req.params.senderId,viewer=req.user.id,owner=db.users[id];
  if(req.query.recipient!==viewer||!owner||owner.bannedAt||viewer===id||!sharedCircle(viewer,id)||privateContactBlocked(req.user,owner))return res.sendStatus(404);
  const a=owner.avatar;
  if(typeof a!=='string'||a.length>150000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a))return res.sendStatus(404);
  const b=Buffer.from(a.slice(a.indexOf(',')+1),'base64');
  if(b.length<100||b.length>110000||b[0]!==255||b[1]!==216||b[2]!==255)return res.sendStatus(404);
  res.type('image/jpeg').send(b);
 });

// Same authenticated registration contract, separate rate bucket for native capability sync.
app.post('/api/push/android/native-register',requireAuth,limit,registerAndroidDevice);
app.post('/api/push/android/unregister',requireAuth,limit,(req,res)=>{
  const t=req.body?.token;
  if(typeof t!=='string'||t.length>4096)return res.status(400).json({error:'Token non valido.'});
  req.user.fcmTokens=(req.user.fcmTokens||[]).filter(x=>x.token!==t);
  save();res.json({ok:true});
});

async function notifyContacts(id,name,recipients=null,isTheft=false) {
  const targets=[...(recipients===null?activeRecipients(id):recipients)].filter(x=>x!==id);
  return sendEventPush(targets,isTheft?'🚨 Possibile furto':'🆘 Richiesta SOS',
    isTheft?`${name}: possibile furto rilevato. Verifica e contatta la persona.`
      :`${name} ha attivato un SOS. Apri Zyro 360.`, isTheft?'pickpocket':'sos');
}
// Accepted by FCM/Web Push does not prove the receiver saw the alert.
async function sendEventPush(recipients,title,body,kind='general',sender=null) {
  const ids=[...new Set(recipients)].filter(id=>db.users[id]&&!db.users[id].bannedAt);
  const fcm=await sendFcm(ids,title,body,kind,sender);
  let attempted=fcm.attempted,accepted=fcm.accepted,dirty=false;
  if (configuredPush) {
    const calls=[];
    for(const id of ids)for(const sub of db.users[id]?.pushSubs||[]){
      attempted++;
      calls.push(webpush.sendNotification(sub,JSON.stringify({title,body,kind,url:'/'}),{TTL:Math.floor(eventPushTtl(kind)/1000),urgency:['sos','pickpocket'].includes(kind)?'high':'normal'})
        .then(()=>{accepted++;})
        .catch(err=>{
          if([404,410].includes(err.statusCode)){
            db.users[id].pushSubs=db.users[id].pushSubs.filter(s=>s.endpoint!==sub.endpoint);
            dirty=true;
          }
        }));
    }
    await Promise.allSettled(calls);
  }
  if(dirty)save();
  return {configured:fcmReady||configuredPush,accepted,attempted};
}
let lastReverseGeocodeAt=0;
async function sosAddressFor(pos){
 // Opt-in: forwarding GPS coordinates to a geocoder must be disclosed in privacy information.
 // Explicit opt-in on Render required: reverse geocoding shares the GPS point
 // with the chosen provider. Disclose this to users in the privacy notice.
 if(!pos || process.env.ZYRO_SOS_GEOCODER_ENABLED!=='true')return null;
 // The public Nominatim API allows max 1 request/sec. If busy, never delay an SOS.
 if(Date.now()-lastReverseGeocodeAt<1200)return null;
 lastReverseGeocodeAt=Date.now();
 try{
  const base=(process.env.ZYRO_SOS_GEOCODER_URL||'https://nominatim.openstreetmap.org/reverse');
  const url=new URL(base);url.searchParams.set('format','jsonv2');url.searchParams.set('addressdetails','1');url.searchParams.set('lat',String(pos.lat));url.searchParams.set('lon',String(pos.lon));url.searchParams.set('zoom','18');
  const response=await fetch(url,{headers:{
    'User-Agent':'ZYRO360/1.0 (+https://zyro-360.onrender.com)',
    'Referer':'https://zyro-360.onrender.com/',
    'Accept-Language':'it'
  },signal:AbortSignal.timeout(2800)});
  if(!response.ok)return null;const data=await response.json(),a=data.address||{};
  const road=cleanText(a.road||a.pedestrian||a.footway||a.residential||a.path||'',90);
  const number=cleanText(a.house_number||'',15);
  const city=cleanText(a.city||a.town||a.village||a.municipality||a.hamlet||'',90);
  // Geocoders may only return a street or a city; never manufacture a civic number.
  return cleanText([[road,number].filter(Boolean).join(' '),city].filter(Boolean).join(', '),160)||null;
 }catch{return null;}
}
function journeyAudience(userId, ids){const chosen=allowedRecipients(userId,ids);return chosen&&chosen.length===new Set(ids).size&&chosen.length?chosen:null;}
// Trip / check-in events are server-backed but cannot run during Render Free spin-down.
// The deadline is recorded in PostgreSQL and checked on the server.
// A sleeping/free Render instance cannot guarantee punctual execution;
// a truly dependable alert needs an always-on worker / managed job scheduler.
const journeySosPushInFlight=new Set();
const checkinSosPushInFlight=new Set();
function overdueCheck(){
 const t=now();let changed=false;
 for(const j of Object.values(db.journeys)){
  if(j.status!=='active'||!Number.isFinite(j.dueAt)||j.dueAt>t)continue;
  j.status='late';j.lateAt=t;changed=true;
  const owner=db.users[j.userId];
  const recipients=(j.recipients||[]).filter(id=>id!==j.userId && db.users[id] &&
   !db.users[id].bannedAt && sharedCircle(j.userId,id) && owner && !privateContactBlocked(owner,db.users[id]) && (j.requestedAt?journeyDecision(j,id)==='accepted':journeyDecision(j,id)!=='declined'));
  // Never replace an existing manually armed SOS or Pick Pocket alarm.
  const existing=currentAlert(j.userId);
  if(owner&&!owner.bannedAt&&recipients.length&&!existing){
   const alert={id:token(12),userId:j.userId,recipients,startedAt:t,active:true,
    hasAudio:false,kind:'sos',source:'journey-deadline',journeyId:j.id,address:null};
   db.alerts[alert.id]=alert;
   j.autoSosAlertId=alert.id;
   j.autoSosTriggeredAt=t;
   j.autoSosPushStatus='pending';
   j.autoSosPushAttempts=0;
   j.autoSosNextRetryAt=t;
  }else{
   j.autoSosPushStatus=existing?'existing-alert':'no-authorized-recipient';
  }
  refreshRelated(j.userId);
 }
 for(const c of Object.values(db.checkins))if(c.status==='requested'&&c.requestExpiresAt<=t){c.status='cancelled';c.completedAt=t;changed=true;refreshRelated(c.userId);}
 for(const c of Object.values(db.checkins))if(c.status==='pending'&&c.dueAt<=t){
  c.status='late';c.lateAt=t;changed=true;
  const owner=db.users[c.userId];
  const recipients=(c.recipients||[]).filter(id=>id!==c.userId&&db.users[id]&&!db.users[id].bannedAt&&
    checkinPeer2125(c,id)&&checkinDecision2125(c,id)==='accepted');
  const existing=currentAlert(c.userId);
  if(owner&&!owner.bannedAt&&recipients.length&&!existing){
    const alert={id:token(12),userId:c.userId,recipients,startedAt:t,active:true,
      hasAudio:false,kind:'sos',source:'checkin-deadline',checkinId:c.id,address:null};
    db.alerts[alert.id]=alert;
    c.autoSosAlertId=alert.id;c.autoSosTriggeredAt=t;c.autoSosPushStatus='pending';
    c.autoSosPushAttempts=0;c.autoSosNextRetryAt=t;
  }else c.autoSosPushStatus=existing?'existing-alert':'no-authorized-recipient';
  refreshRelated(c.userId);
 }
  const jobs=[];
 for(const j of Object.values(db.journeys)){
  if(j.status!=='late'||j.autoSosPushStatus!=='pending'||!j.autoSosAlertId ||
     journeySosPushInFlight.has(j.id)|| (j.autoSosNextRetryAt||0)>t)continue;
  const alert=db.alerts[j.autoSosAlertId];
  if(!alert?.active || alert.source!=='journey-deadline' || alert.journeyId!==j.id){
   j.autoSosPushStatus='stopped';changed=true;continue;
  }
  if((j.autoSosPushAttempts||0)>=3){j.autoSosPushStatus='not-accepted';changed=true;continue;}
  const targets=alert.recipients.filter(id=>db.users[id]&&!db.users[id].bannedAt&&
   sharedCircle(j.userId,id)&&db.users[j.userId]&&!privateContactBlocked(db.users[j.userId],db.users[id])&&(j.requestedAt?journeyDecision(j,id)==='accepted':journeyDecision(j,id)!=='declined'));
  if(!targets.length){j.autoSosPushStatus='no-authorized-recipient';changed=true;continue;}
  j.autoSosPushAttempts=(j.autoSosPushAttempts||0)+1;
  j.autoSosNextRetryAt=t+60000;
  journeySosPushInFlight.add(j.id);changed=true;
  jobs.push({j,targets,ownerName:db.users[j.userId]?.name||'Il tuo contatto'});
 }
 const checkinJobs=[];
 for(const c of Object.values(db.checkins)){
  if(c.status!=='late'||c.autoSosPushStatus!=='pending'||!c.autoSosAlertId||
     checkinSosPushInFlight.has(c.id)||(c.autoSosNextRetryAt||0)>t)continue;
  const alert=db.alerts[c.autoSosAlertId];
  if(!alert?.active||alert.source!=='checkin-deadline'||alert.checkinId!==c.id){
    c.autoSosPushStatus='stopped';changed=true;continue;
  }
  if((c.autoSosPushAttempts||0)>=3){c.autoSosPushStatus='not-accepted';changed=true;continue;}
  const owner=db.users[c.userId];
  const targets=alert.recipients.filter(id=>db.users[id]&&!db.users[id].bannedAt&&
     checkinPeer2125(c,id)&&checkinDecision2125(c,id)==='accepted');
  if(!targets.length){c.autoSosPushStatus='no-authorized-recipient';changed=true;continue;}
  c.autoSosPushAttempts=(c.autoSosPushAttempts||0)+1;
  c.autoSosNextRetryAt=t+60000;checkinSosPushInFlight.add(c.id);changed=true;
  checkinJobs.push({c,targets,ownerName:owner?.name||'Il tuo contatto'});
 }
 if(changed)save();
 for(const {c,targets,ownerName} of checkinJobs){
  void sendEventPush(targets,'🆘 SOS automatico • Check-in',
    `${ownerName} non ha confermato il check-in entro l'orario previsto. Verifica subito che stia bene e apri Zyro 360.`,'sos')
    .then(outcome=>{
      c.autoSosPushAccepted=outcome.accepted;c.autoSosPushAttempted=outcome.attempted;
      if(outcome.accepted>0)c.autoSosPushStatus='provider-accepted';
      else if(c.autoSosPushAttempts>=3)c.autoSosPushStatus='not-accepted';
      save();refreshRelated(c.userId);
    }).catch(err=>{
      console.error('[ZYRO Check-in] Invio SOS non accettato:',err?.message||'errore');
      if(c.autoSosPushAttempts>=3)c.autoSosPushStatus='not-accepted';
      save();refreshRelated(c.userId);
    }).finally(()=>checkinSosPushInFlight.delete(c.id));
 }
 for(const {j,targets,ownerName} of jobs){
  void sendEventPush(targets,'🆘 SOS automatico • Accompagnami',
   `${ownerName} non ha confermato l'arrivo a ${j.destination} entro l'orario previsto. Verifica subito che stia bene e apri Zyro 360.`,'sos')
   .then(outcome=>{
     j.autoSosPushAccepted=outcome.accepted;
     j.autoSosPushAttempted=outcome.attempted;
     if(outcome.accepted>0)j.autoSosPushStatus='provider-accepted';
     else if(j.autoSosPushAttempts>=3)j.autoSosPushStatus='not-accepted';
     save();refreshRelated(j.userId);
   }).catch(err=>{
     console.error('[ZYRO Accompagnami] Notifica SOS non accettata:',err?.message||'errore');
     if(j.autoSosPushAttempts>=3)j.autoSosPushStatus='not-accepted';
     save();refreshRelated(j.userId);
   }).finally(()=>journeySosPushInFlight.delete(j.id));
 }
}
app.get('/api/premium/status',requireAuth,(req,res)=>res.json({active:premiumActive(req.user),plan:premiumPlan(req.user),features:planFeatures(req.user),billingReady:billingReady(),expiresAt:premiumExpiry(req.user)}));
app.get('/api/energy-share/access',requireAuth,(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!energyShareEntitled(req.user))return res.status(402).json({error:'Ricarica Wireless è inclusa nell’abbonamento unico Zyro 360 da 2,99 €/mese.'});
 res.json({allowed:true});
});
app.get('/api/billing/bootstrap',requireAuth,(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!billingReady())return res.status(503).json({error:'Gli acquisti non sono ancora disponibili.'});
 res.json({accountId:accountId(req.user.id),packageName:PACKAGE,active:premiumActive(req.user),plan:premiumPlan(req.user),expiresAt:premiumExpiry(req.user)});
});
app.post('/api/billing/verify',requireAuth,(req,res,next)=>{
 const k='billing:'+req.user.id,c=rateCounters.get(k)||{n:0,until:now()+600000};
 if(c.until<now()){c.n=0;c.until=now()+600000;}
 c.n++;rateCounters.set(k,c);
 if(c.n>40)return res.status(429).json({error:'Attendi qualche minuto prima di ripristinare di nuovo.'});
 next();
},async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!billingReady())return res.status(503).json({error:'Gli acquisti non sono ancora disponibili.'});
 try{
  const result=await playBilling.verify(req.user.id,req.body?.purchaseToken);
  res.json({...result,active:premiumActive(req.user),plan:premiumPlan(req.user),expiresAt:premiumExpiry(req.user)});
 }catch{res.status(422).json({error:'Acquisto non verificato. Controlla di usare lo stesso account ZYRO 360 dell’acquisto e riprova con Ripristina acquisti.'});}
});
app.post('/api/billing/google-notifications',async(req,res)=>{
 if(!billingReady())return res.sendStatus(503);
 try{await playBilling.google.verifyPush(req.get('Authorization'),process.env.GOOGLE_PLAY_RTDN_AUDIENCE,process.env.GOOGLE_PLAY_RTDN_EMAIL);}catch{return res.sendStatus(401);}
 let event;
 try{event=JSON.parse(Buffer.from(req.body?.message?.data||'','base64').toString('utf8'));}catch{return res.sendStatus(400);}
 if(event.packageName!==PACKAGE)return res.sendStatus(400);
 if(event.testNotification)return res.sendStatus(204);
 const receipt=event.subscriptionNotification;
 if(!receipt)return res.sendStatus(204);
 const purchaseToken=receipt.purchaseToken;
 if(typeof purchaseToken!=='string'||purchaseToken.length>4096)return res.sendStatus(400);
 try{
  const owner=await playBilling.repo.get(hash(purchaseToken));
  if(owner)await playBilling.verify(owner.userId,purchaseToken);
  else {
   const verified=await playBilling.google.get(purchaseToken);
   const external=verified.externalAccountIdentifiers?.obfuscatedExternalAccountId;
   const user=external&&Object.values(db.users).find(u=>accountId(u.id)===external);
   if(user)await playBilling.verify(user.id,purchaseToken);
  }
  res.sendStatus(204);
 }catch{res.sendStatus(503);}
});

// Explicit address lookup only. No autocomplete: preserve privacy and provider quotas.
// Configure ZYRO_DESTINATION_GEOCODER_ENABLED=true and a production geocoding
// provider URL before deploying at scale. Queries go to the selected provider.
let lastDestinationSearchAt=0;
app.post('/api/journey/geocode',requireAuth,limit,async(req,res)=>{
 if(!familyActive(req.user))return res.status(402).json({error:'Accompagnami richiede Family.'});
 if(process.env.ZYRO_DESTINATION_GEOCODER_ENABLED!=='true')
  return res.status(503).json({error:'Ricerca indirizzi non ancora configurata. Puoi scegliere il centro della mappa.'});
 const street=cleanText(req.body?.street,110),city=cleanText(req.body?.city,90),
  postal=cleanText(req.body?.postal,10);
 if(street.length<4||city.length<2||postal&&!/^[A-Za-z0-9 -]{3,10}$/.test(postal))
  return res.status(400).json({error:'Inserisci via e città valide, e verifica il CAP.'});
 if(Date.now()-lastDestinationSearchAt<1200)
  return res.status(429).json({error:'Troppe ricerche: riprova dopo qualche secondo.'});
 lastDestinationSearchAt=Date.now();
 try{
  const url=new URL(process.env.ZYRO_DESTINATION_GEOCODER_URL||'https://nominatim.openstreetmap.org/search');
  if(url.protocol!=='https:')return res.status(503).json({error:'Il servizio indirizzi richiede HTTPS.'});
  url.searchParams.set('format','jsonv2');
  url.searchParams.set('street',street);url.searchParams.set('city',city);
  if(postal)url.searchParams.set('postalcode',postal);
  url.searchParams.set('limit','3');url.searchParams.set('addressdetails','0');
  const response=await fetch(url,{headers:{
   'User-Agent':'ZYRO360/1.0 (+https://zyro-360.onrender.com)',
   'Referer':'https://zyro-360.onrender.com/',
   'Accept-Language':'it'
  },signal:AbortSignal.timeout(4500)});
  if(!response.ok)return res.status(502).json({error:'Servizio indirizzi momentaneamente non disponibile.'});
  const raw=await response.json();
  const items=(Array.isArray(raw)?raw:[]).map(x=>{
    const point=validCoords(x);
    return point?{label:cleanText(x.display_name,160),lat:point.lat,lon:point.lon}:null;
  }).filter(Boolean).slice(0,3);
  return res.json({items,provider:'OpenStreetMap / servizio di geocodifica configurato'});
 }catch{return res.status(502).json({error:'Impossibile cercare l’indirizzo. Verifica la connessione.'});}
});
app.post('/api/journey/start',requireAuth,limit,(req,res)=>{
 if(!familyActive(req.user))return res.status(402).json({error:'Questa modalità richiede ZYRO Family.'});
 const recipients=journeyAudience(req.user.id,req.body.recipients);
 const destination=cleanText(req.body.destination,70);
 const transportMode=req.body.transportMode??null;
 if(transportMode!==null&&!journeyModes2159.has(transportMode))return res.status(400).json({error:'Scegli un mezzo di trasporto valido.'});
 if(!recipients||!destination)return res.status(400).json({error:'Indica la destinazione e i destinatari della cerchia.'});
 if(recipients.some(id=>!db.users[id]||db.users[id].bannedAt||privateContactBlocked(req.user,db.users[id])||!chatAccess(req.user.id,'direct',id)))return res.status(403).json({error:'Uno dei destinatari non è più disponibile in chat. Aggiorna la selezione.'});
 if(!req.user.sharing)return res.status(409).json({error:'Attiva la condivisione della posizione prima di iniziare Accompagnami.'});
 if(['requested','active','late'].includes(db.journeys[req.user.id]?.status))return res.status(409).json({error:'Termina prima il percorso esistente.'});
 const requestedDeadline=req.body?.dueAt!==undefined&&req.body?.dueAt!==null;
 const dueAt=requestedDeadline?Number(req.body.dueAt):null;
 const minDeadline=now()+5*60000,maxDeadline=253402300799999;
 if(requestedDeadline&&(!Number.isSafeInteger(dueAt)||dueAt<minDeadline||dueAt>maxDeadline))
  return res.status(400).json({error:'Scegli una data e un orario di arrivo validi, almeno 5 minuti da adesso.'});
 if(requestedDeadline&&(storageKind!=='postgres'||(!fcmReady&&!configuredPush)||process.env.ZYRO_JOURNEY_SOS_ALWAYS_ON!=='true'))
  return res.status(503).json({error:'SOS automatico non attivato: sono necessari database persistente, notifiche server e un servizio di controllo sempre attivo, confermato in configurazione.'});
 if(currentAlert(req.user.id))
  return res.status(409).json({error:'Termina prima un SOS o Pick Pocket attivo.'});
 const point=req.body.destinationPoint?validCoords(req.body.destinationPoint):null;
 if(!point)return res.status(400).json({error:'Conferma una destinazione GPS valida.'});
 const j={id:token(10),userId:req.user.id,destination,transportMode,recipients,responseBy:{},requestedAt:now(),startedAt:null,status:'requested',destinationPoint:point?{lat:point.lat,lon:point.lon}:null,dueAt,autoArrival:!!point,observedOutsideDestination:false,nearCount:0};
 db.journeys[req.user.id]=j;
 const messages=[];
 j.chatInviteRecipients=[];
 for(const id of recipients){
  const peer=db.users[id],room=chatAccess(req.user.id,'direct',id);
  if(!peer||peer.bannedAt||!room||privateContactBlocked(req.user,peer))continue;
  const message={id:token(9),from:req.user.id,name:req.user.name,text:cleanText(req.user.name,36)+' ti chiede di accompagnarlo durante il viaggio. Destinazione: '+destination,image:null,at:now(),journeyInvite:{ownerId:req.user.id,recipientId:id,id:j.id}};
  db.messages||={};(db.messages[room.key]||=[]).push(message);messages.push({id,message});
  j.chatInviteRecipients.push(id);
 }
 save();refreshRelated(req.user.id);
 for(const {id,message} of messages){
  for(const uid of [req.user.id,id])for(const sock of connections(uid))sendSocket(sock,{type:'chat-new',chatType:'direct',target:uid===id?req.user.id:id,from:req.user.id,fromName:req.user.name,messageId:message.id,at:message.at});
 }
 void sendEventPush(j.chatInviteRecipients,'Richiesta Accompagnami • Zyro 360',cleanText(req.user.name,36)+' ti ha inviato una richiesta in chat. Apri Zyro 360 per rispondere.','journey',req.user).catch(()=>{});
 res.json({ok:true,journey:publicJourney(j,req.user.id)});
});
// Only the invited authenticated user may accept or refuse a particular trip.
app.post('/api/journey/respond',requireAuth,limit,(req,res)=>{
 const ownerId=String(req.body?.userId||''),j=db.journeys[ownerId];
 if(!j||String(req.body?.journeyId||'')!==j.id||!['requested','active','late'].includes(j.status))
  return res.status(404).json({error:'La richiesta non è più disponibile.'});
 if(!(j.recipients||[]).includes(req.user.id)||!sharedCircle(ownerId,req.user.id)||!db.users[ownerId]||db.users[ownerId].bannedAt||privateContactBlocked(req.user,db.users[ownerId]))
  return res.status(403).json({error:'Non sei autorizzato a rispondere.'});
 if(typeof req.body?.accept!=='boolean')
  return res.status(400).json({error:'Indica se accetti o rifiuti.'});
 j.responseBy||={};
 const previous=journeyDecision(j,req.user.id),decision=req.body.accept?'accepted':'declined';
 if(previous===decision)return res.json({ok:true,accepted:req.body.accept,journey:publicJourney(j,req.user.id)});
 if(previous==='declined')return res.status(409).json({error:'Hai già rifiutato questa richiesta.'});
 j.responseBy[req.user.id]=decision;
 const room=chatAccess(req.user.id,'direct',ownerId);
 let message=null;
 if(room&&(j.chatInviteRecipients||[]).includes(req.user.id)){
  message={id:token(9),from:req.user.id,name:req.user.name,text:cleanText(req.user.name,36)+(req.body.accept?' ha accettato Accompagnami.':previous==='accepted'?' ha smesso di seguire il percorso.':' ha rifiutato Accompagnami.'),image:null,at:now()};
  db.messages||={};(db.messages[room.key]||=[]).push(message);
 }
 save();refreshRelated(ownerId);
 if(message)for(const uid of [req.user.id,ownerId])for(const sock of connections(uid))sendSocket(sock,{type:'chat-new',chatType:'direct',target:uid===ownerId?req.user.id:ownerId,from:req.user.id,fromName:req.user.name,messageId:message.id,at:message.at});
 void sendEventPush([ownerId],req.body.accept?'✅ Accompagnamento accettato':'Accompagnamento rifiutato',
  `${req.user.name} ${req.body.accept?'ha accettato la tua richiesta Accompagnami. Puoi iniziare il percorso.':'ha rifiutato la richiesta Accompagnami.'}`,'journey',req.user);
 res.json({ok:true,accepted:req.body.accept,journey:publicJourney(j,req.user.id)});
});
// Consent and explicit departure are separate server-side transitions.
app.post('/api/journey/activate',requireAuth,limit,(req,res)=>{
 const j=db.journeys[req.user.id];
 if(!j||String(req.body?.journeyId||'')!==j.id)return res.status(404).json({error:'Richiesta non disponibile.'});
 if(j.status==='active')return res.json({ok:true,journey:publicJourney(j,req.user.id)});
 if(j.status!=='requested')return res.status(409).json({error:'La richiesta non è più attiva.'});
 if(!familyActive(req.user))return res.status(402).json({error:'Abbonamento necessario.'});
 if(!req.user.sharing)return res.status(409).json({error:'Attiva la posizione LIVE prima di partire.'});
 if(!journeyAccepted2115(j).length)return res.status(409).json({error:'Attendi che almeno un destinatario accetti.'});
 if(currentAlert(req.user.id))return res.status(409).json({error:'Termina prima l’allarme attivo.'});
 if(j.dueAt!==null&&(!Number.isSafeInteger(j.dueAt)||j.dueAt<now()+5*60000))return res.status(409).json({error:'L’orario previsto è troppo vicino o scaduto. Annulla e invia una nuova richiesta con un orario valido.'});
 if(j.dueAt!==null&&(storageKind!=='postgres'||(!fcmReady&&!configuredPush)||process.env.ZYRO_JOURNEY_SOS_ALWAYS_ON!=='true'))return res.status(503).json({error:'Controllo SOS alla scadenza non disponibile.'});
 j.status='active';j.startedAt=now();
 const startFix2156=locations.get(req.user.id);
 if(startFix2156&&now()-startFix2156.updatedAt<=60000&&startFix2156.accuracy<=60&&j.destinationPoint)j.progressStartMeters=metersBetween(startFix2156,j.destinationPoint);
 journeySamples2160.delete(j.userId);
 j.observedOutsideDestination=!!(startFix2156&&now()-startFix2156.updatedAt<=60000&&startFix2156.accuracy<=60&&Number.isFinite(j.progressStartMeters)&&j.progressStartMeters-startFix2156.accuracy>180);j.nearCount=0;j.lastNearAt=null;j.approachingAt=null;j.approachCount=0;j.lastApproachFixAt=null;
 save();refreshRelated(req.user.id);
 void sendEventPush(journeyAccepted2115(j),'Accompagnami avviato • Zyro 360',cleanText(req.user.name,36)+' ha iniziato il viaggio.','journey',req.user).catch(()=>{});
 res.json({ok:true,journey:publicJourney(j,req.user.id)});
});
app.post('/api/journey/end',requireAuth,(req,res)=>{
 const j=db.journeys[req.user.id];if(!j||!['requested','active','late'].includes(j.status))return res.status(404).json({error:'Nessuna richiesta o percorso attivo.'});
 if(req.body.arrived===true&&j.status==='requested')return res.status(409).json({error:'Avvia prima il percorso.'});
 if(req.body.journeyId&&String(req.body.journeyId)!==j.id)return res.status(409).json({error:'Richiesta cambiata. Aggiorna la schermata.'});
 const wasRequested=j.status==='requested';
 const arrived=req.body.arrived===true;j.status=arrived?'arrived':'cancelled';j.endedAt=now();if(arrived){j.arrivedAt=j.endedAt;j.arrivalSource='manual';}journeySamples2160.delete(j.userId);
 j.autoSosPushStatus=j.autoSosPushStatus==='pending'?'stopped':j.autoSosPushStatus;
 // Stop only an SOS created by this particular journey; never stop a manual SOS.
 const automatedAlert=j.autoSosAlertId&&db.alerts[j.autoSosAlertId];
 if(automatedAlert?.active&&automatedAlert.source==='journey-deadline'&&automatedAlert.journeyId===j.id){
  automatedAlert.active=false;automatedAlert.endedAt=now();
  for(const id of alertAudience(automatedAlert))for(const ws of connections(id))sendSocket(ws,{type:'sos-ended',userId:req.user.id});
 }
 save();refreshRelated(req.user.id);if(arrived){notifyJourneyProgress2116(j,req.user,true);return res.json({ok:true});}void sendEventPush(wasRequested?(j.chatInviteRecipients||[]).filter(id=>db.users[id]&&!db.users[id].bannedAt&&sharedCircle(req.user.id,id)&&!privateContactBlocked(req.user,db.users[id])&&journeyDecision(j,id)!=='declined'):journeyAccepted2115(j),arrived?'✅ Sono arrivato/a':'Percorso interrotto',arrived?`${req.user.name} ha confermato l'arrivo a ${j.destination}.`:`${req.user.name} ha interrotto il percorso per ${j.destination}.`,'journey',req.user);res.json({ok:true});
});
app.post('/api/checkin/start',requireAuth,limit,(req,res)=>{
 if(!familyActive(req.user))return res.status(402).json({error:'Questa modalità richiede ZYRO Family.'});
 const recipients=journeyAudience(req.user.id,req.body.recipients),minutes=Number(req.body.minutes);
 if(!recipients||!Number.isInteger(minutes)||minutes<5||minutes>1440)return res.status(400).json({error:'Scegli i contatti e un controllo tra 5 e 1440 minuti.'});
 if(['requested','pending','late'].includes(db.checkins[req.user.id]?.status))return res.status(409).json({error:'Hai già un check-in attivo.'});
 if(storageKind!=='postgres'||(!fcmReady&&!configuredPush)||process.env.ZYRO_JOURNEY_SOS_ALWAYS_ON!=='true')
   return res.status(503).json({error:'SOS automatico Check-in non disponibile: servono database persistente, notifiche configurate e servizio server sempre attivo.'});
 if(!recipients.every(id=>(req.user.sosRecipients||[]).includes(id)))
   return res.status(409).json({error:'Prima autorizza tutti i destinatari scelti a ricevere SOS in Profilo → Persone invitate.'});
 if(currentAlert(req.user.id))return res.status(409).json({error:'Termina prima il SOS o Pick Pocket attivo.'});
 if(recipients.some(id=>!db.users[id]||db.users[id].bannedAt||privateContactBlocked(req.user,db.users[id])||!chatAccess(req.user.id,'direct',id)))return res.status(403).json({error:'Un destinatario non è più disponibile in chat.'});
 const c={id:token(10),userId:req.user.id,recipients,minutes,dueAt:null,status:'requested',requestedAt:now(),requestExpiresAt:now()+24*3600000,responseBy:{},startedAt:null};db.checkins[req.user.id]=c;
 const messages=[];
 for(const id of recipients){const room=chatAccess(req.user.id,'direct',id);const message={id:token(9),from:req.user.id,name:req.user.name,text:cleanText(req.user.name,36)+' ti chiede di ricevere il suo Check-in.',image:null,at:now(),checkinInvite:{ownerId:req.user.id,recipientId:id,id:c.id}};db.messages||={};(db.messages[room.key]||=[]).push(message);messages.push({id,message});}
 save();refreshRelated(req.user.id);
 for(const {id,message} of messages)for(const uid of [req.user.id,id])for(const sock of connections(uid))sendSocket(sock,{type:'chat-new',chatType:'direct',target:uid===id?req.user.id:id,from:req.user.id,fromName:req.user.name,messageId:message.id,at:message.at});
 void sendEventPush(recipients,'Richiesta Check-in • Zyro 360',cleanText(req.user.name,36)+' ti chiede di accettare un Check-in. Apri Zyro 360 per rispondere.','checkin').catch(()=>{});
 res.json({ok:true,checkin:publicCheckin(c,req.user.id)});
});
app.post('/api/checkin/respond',requireAuth,limit,(req,res)=>{
 const ownerId=String(req.body?.userId||''),c=db.checkins[ownerId],id=req.user.id,owner=db.users[ownerId];
 if(!c||!c.responseBy||c.id!==String(req.body?.checkinId||'')||!['requested','pending'].includes(c.status)||(c.status==='requested'&&c.requestExpiresAt<=now())||(c.status==='pending'&&c.dueAt<=now()))return res.status(404).json({error:'La richiesta non è più disponibile.'});
 if(id===ownerId||!c.recipients.includes(id)||!checkinPeer2125(c,id)||!chatAccess(id,'direct',ownerId))return res.status(403).json({error:'Non sei autorizzato a rispondere.'});
 if(typeof req.body.accept!=='boolean')return res.status(400).json({error:'Indica se accetti o rifiuti.'});
 const decision=req.body.accept?'accepted':'declined',old=checkinDecision2125(c,id);
 if(old===decision)return res.json({ok:true,checkin:publicCheckin(c,id)});
 if(old!=='pending')return res.status(409).json({error:'Hai già risposto.'});
 if(decision==='accepted'&&c.status==='requested'){
  if(!familyActive(owner)||currentAlert(ownerId)||storageKind!=='postgres'||(!fcmReady&&!configuredPush)||process.env.ZYRO_JOURNEY_SOS_ALWAYS_ON!=='true')return res.status(409).json({error:'Check-in non attivabile ora. Chiedi al mittente di verificare le impostazioni.'});
  c.status='pending';c.startedAt=now();c.dueAt=c.startedAt+c.minutes*60000;
 }
 c.responseBy[id]=decision;
 if(c.status==='requested'&&c.recipients.every(x=>checkinDecision2125(c,x)==='declined')){c.status='cancelled';c.completedAt=now();}
 const room=chatAccess(id,'direct',ownerId),message={id:token(9),from:id,name:req.user.name,text:cleanText(req.user.name,36)+(decision==='accepted'?' ha accettato il Check-in.':' ha rifiutato il Check-in.'),image:null,at:now()};
 db.messages||={};(db.messages[room.key]||=[]).push(message);
 save();refreshRelated(ownerId);
 for(const uid of [ownerId,id])for(const sock of connections(uid))sendSocket(sock,{type:'chat-new',chatType:'direct',target:uid===ownerId?id:ownerId,from:id,fromName:req.user.name,messageId:message.id,at:message.at});
 void sendEventPush([ownerId],decision==='accepted'?'Check-in accettato':'Check-in rifiutato',message.text,'checkin').catch(()=>{});
 res.json({ok:true,checkin:publicCheckin(c,id)});
});
app.post('/api/checkin/end',requireAuth,(req,res)=>{
 const c=db.checkins[req.user.id];if(!c||!['requested','pending','late'].includes(c.status))return res.status(404).json({error:'Nessun check-in attivo.'});
 const confirmed=req.body.confirmed===true;if(confirmed&&c.status==='requested')return res.status(409).json({error:'Check-in non ancora attivo.'});c.status=confirmed?'confirmed':'cancelled';c.completedAt=now();
 c.autoSosPushStatus=c.autoSosPushStatus==='pending'?'stopped':c.autoSosPushStatus;
 const autoAlert=c.autoSosAlertId&&db.alerts[c.autoSosAlertId];
 if(autoAlert?.active&&autoAlert.source==='checkin-deadline'&&autoAlert.checkinId===c.id){
   autoAlert.active=false;autoAlert.endedAt=now();
   for(const id of alertAudience(autoAlert))for(const ws of connections(id))sendSocket(ws,{type:'sos-ended',userId:req.user.id});
 }
 save();refreshRelated(req.user.id);
 const targets=(c.recipients||[]).filter(id=>id!==req.user.id&&db.users[id]&&!db.users[id].bannedAt&&sharedCircle(req.user.id,id)&&!privateContactBlocked(req.user,db.users[id]));
 if(targets.length)void sendEventPush(targets,confirmed?'Check-in confermato • Zyro 360':'Check-in annullato • Zyro 360',cleanText(req.user.name,36)+(confirmed?' ha confermato di stare bene.':' ha annullato il Check-in.'),'checkin').catch(()=>{});
 res.json({ok:true});
});
// Each invited viewer may hide a finished card; its original event remains in the database.
// IDs are generated with token(10) as base64url, NOT hex; keep legacy hex IDs valid too.
app.post('/api/modes/dismiss',requireAuth,limit,(req,res)=>{
 const type=req.body?.type,id=String(req.body?.id||'');
 if(!['journey','checkin'].includes(type)||!/^[A-Za-z0-9_-]{12,96}$/.test(id))
   return res.status(400).json({error:'Elemento da rimuovere non valido.'});
 const record=Object.values(type==='journey'?db.journeys:db.checkins).find(x=>x.id===id);
 const finished=type==='journey'?['arrived','cancelled'].includes(record?.status):
   ['confirmed','cancelled'].includes(record?.status);
 if(!finished||record.userId===req.user.id||!(record.recipients||[]).includes(req.user.id)||
    !sharedCircle(record.userId,req.user.id))
   return res.status(403).json({error:'Puoi rimuovere solo i tuoi avvisi conclusi.'});
 db.modeDismissals ||= {};db.modeDismissals[req.user.id]||={journeys:{},checkins:{}};
 const key=type==='journey'?'journeys':'checkins';
 db.modeDismissals[req.user.id][key]||={};
 db.modeDismissals[req.user.id][key][id]=now();
 for(const [key2,at] of Object.entries(db.modeDismissals[req.user.id][key]))
   if(at<now()-30*24*3600000)delete db.modeDismissals[req.user.id][key][key2];
 save();pushState(req.user.id);res.json({ok:true});
});
setInterval(overdueCheck,20000).unref();

app.post('/api/push/subscribe', requireAuth, (req,res) => {
  if (!configuredPush) return res.status(503).json({error:'Notifiche push non configurate.'});
  const s=req.body.subscription;
  if (!s || typeof s.endpoint !== 'string' || !s.endpoint.startsWith('https://') || s.endpoint.length>2000 || !s.keys?.p256dh || !s.keys?.auth) return res.status(400).json({error:'Abbonamento push non valido.'});
  req.user.pushSubs = (req.user.pushSubs || []).filter(x=>x.endpoint!==s.endpoint).slice(-3);
  req.user.pushSubs.push({endpoint:s.endpoint,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}});
  save(); res.json({ok:true});
});
// V15.2: safe non-emergency push delivery test between members of a shared circle.
// This test NEVER starts an SOS and NEVER shares location or microphone data.
const lastPushTestByUser = new Map();
app.post('/api/push/test', requireAuth, limit, async (req,res) => {
  if (!configuredPush && !fcmReady) return res.status(503).json({error:'Notifiche push non configurate sul server.'});
  const targetId = typeof req.body?.recipientId === 'string' ? req.body.recipientId : '';
  if (!targetId || targetId === req.user.id || !db.users[targetId] || !sharedCircle(req.user.id,targetId))
    return res.status(403).json({error:'Scegli un contatto appartenente alla tua cerchia.'});
  const subs = [...(db.users[targetId].pushSubs || [])];
  if (!subs.length && !fcmEntriesFor(targetId).length) return res.status(409).json({error:'Il contatto non ha ancora attivato le notifiche su un dispositivo.'});
  // One outgoing test per sender per minute. Prevent accidental notification spam.
  const t = now(), previous = lastPushTestByUser.get(req.user.id) || 0;
  if (t - previous < 60000) return res.status(429).json({error:'Attendi almeno un minuto prima di inviare un’altra notifica di prova.'});
  lastPushTestByUser.set(req.user.id,t);
  // This is an ordinary test notification, NOT an SOS/emergency alert.
  const outcome=await sendEventPush([targetId],'🔔 Test ZYRO 360',
    `${cleanText(req.user.name,36)} ti ha inviato una notifica di prova. Nessuna emergenza.`);
  res.json({ok:true,accepted:outcome.accepted,attempted:outcome.attempted,
    notice:outcome.accepted>0
      ?'Notifica accettata da Firebase/Web Push. La ricezione non è confermata.'
      :'Nessun servizio ha accettato la notifica. Controlla le autorizzazioni.'});
});

// Contact access is controlled ONLY by the signed-in profile owner.
// It never enables GPS/microphone on another person's device.
app.post('/api/settings/speed-access',requireAuth,limit,(req,res)=>{
 const u=req.user,id=String(req.body?.userId||''),enabled=req.body?.enabled,threshold=req.body?.threshold??null;
 if(typeof enabled!=='boolean'||(threshold!==null&&(!Number.isInteger(threshold)||threshold<10||threshold>350)))return res.status(400).json({error:'Soglia non valida (10–350 km/h).'});
 if(!canPresenceContact(u.id,id))return res.status(403).json({error:'Contatto non autorizzato.'});
 if(enabled&&(!premiumActive(u)||!gpsRecipientsFor(u).includes(id)))return res.status(403).json({error:'Serve l’abbonamento e il permesso GPS per questo contatto.'});
 const grants=speedGrants(u);if(enabled)grants[id]={threshold};else delete grants[id];u.speedGrants=grants;speedAlerts.get(u.id)?.delete(id);if(!Object.keys(grants).length)speedReadings.delete(u.id);save();refreshRelated(u.id);res.json({ok:true,speedGrants:grants});
});
app.post('/api/settings/contact-access',requireAuth,limit,(req,res)=>{
  const otherId=String(req.body?.userId||'');
  if(!otherId || otherId===req.user.id || !db.users[otherId] ||
     !sharedCircle(req.user.id,otherId))
    return res.status(403).json({error:'Puoi modificare solo i contatti della tua cerchia.'});
  if(typeof req.body.shareGps!=='boolean' || typeof req.body.receiveSos!=='boolean')
    return res.status(400).json({error:'Seleziona le autorizzazioni GPS e SOS.'});
  const advanced=['remoteRing','remoteLock','listenSosAudio'];
  if(advanced.some(k=>k in req.body && typeof req.body[k]!=='boolean'))
    return res.status(400).json({error:'Autorizzazione avanzata non valida.'});
  const active=currentAlert(req.user.id);
  // Do not add SOS recipients or microphone listeners to an active SOS, but
  // allow immediate revocation even if its owner is in an emergency.
  if(active?.kind==='sos' &&
     (req.body.receiveSos && !(req.user.sosRecipients||[]).includes(otherId) ||
      req.body.listenSosAudio===true &&
        !(req.user.sosAudioRecipients||[]).includes(otherId)))
    return res.status(409).json({error:'Termina prima il tuo SOS per aggiungere destinatari o ascoltatori.'});
  const gps=new Set(gpsRecipientsFor(req.user)),
        sos=new Set((req.user.sosRecipients||[]).filter(id=>sharedCircle(req.user.id,id))),
        audio=new Set((req.user.sosAudioRecipients||[]).filter(id=>sharedCircle(req.user.id,id))),
        ring=new Set((req.user.pickRemoteRingContacts??req.user.pickRemoteContacts??[])
          .filter(id=>sharedCircle(req.user.id,id))),
        lock=new Set((req.user.pickRemoteLockContacts??req.user.pickRemoteContacts??[])
          .filter(id=>sharedCircle(req.user.id,id)));
  // Single explicit audio permission per contact: microphone remains OFF unless
  // the owner opts in, has Family and also authorizes this SOS recipient.
  if('consentSosAudio' in req.body && typeof req.body.consentSosAudio!=='boolean')
    return res.status(400).json({error:'Consenso audio non valido.'});
  if(req.body.consentSosAudio===true &&
      !(req.body.listenSosAudio===true && req.body.receiveSos===true && familyActive(req.user)))
    return res.status(400).json({error:'Autorizza prima l’ascoltatore SOS e verifica l’abbonamento unico ZYRO 360.'});
  if((req.body.remoteRing===true||req.body.remoteLock===true)&&!familyActive(req.user))
    return res.status(402).json({error:'Squillo e blocco da remoto richiedono l’abbonamento unico ZYRO 360 e l’autorizzazione del proprietario.'});
  if(req.body.listenSosAudio===true&&!familyActive(req.user))
    return res.status(402).json({error:'L’ascolto audio SOS è incluso nell’abbonamento unico ZYRO 360 e richiede consenso.'});
  req.body.shareGps?gps.add(otherId):gps.delete(otherId);
  req.body.receiveSos?sos.add(otherId):sos.delete(otherId);
  if(!req.body.receiveSos)audio.delete(otherId);
  if('listenSosAudio' in req.body)req.body.listenSosAudio && req.body.receiveSos
    ?audio.add(otherId):audio.delete(otherId);
  if('remoteRing' in req.body)req.body.remoteRing?ring.add(otherId):ring.delete(otherId);
  if('remoteLock' in req.body)req.body.remoteLock?lock.add(otherId):lock.delete(otherId);
  req.user.gpsRecipients=[...gps].slice(0,120);
  req.user.speedGrants=speedGrants(req.user);if(!gps.has(otherId))speedAlerts.get(req.user.id)?.delete(otherId);
  req.user.sosRecipients=[...sos].slice(0,60);
  req.user.sosAudioRecipients=[...audio].filter(id=>sos.has(id)).slice(0,60);
  // Consented checkbox grants account opt-in only with verified per-contact
  // consent. Revoking the last listener stops owner audio immediately.
  if(req.body.consentSosAudio===true)req.user.sosAudioConsent=true;
  if(!req.user.sosAudioRecipients.length){
    req.user.sosAudioConsent=false;
    const alert=currentAlert(req.user.id);
    if(alert?.kind==='sos')alert.hasAudio=false;
    for(const connection of connections(req.user.id))connection.microphoneReady=false;
  }
  req.user.pickRemoteRingContacts=[...ring].slice(0,60);
  req.user.pickRemoteLockContacts=[...lock].slice(0,60);
  req.user.pickRemoteContacts=[...new Set([...ring,...lock])].slice(0,60);
  req.user.pickRemoteEnabled=req.user.pickRemoteContacts.length>0;
  const pending=db.pickRemoteCommands[req.user.id];
  if(pending&&!remoteAccessFor(req.user,pending.by,active)[pending.action])
    delete db.pickRemoteCommands[req.user.id];
  if(active?.kind==='sos'){
    // Revoke this listener on the server, including existing relayed audio.
    if(!sos.has(otherId))active.recipients=active.recipients.filter(id=>id!==otherId);
    audioRelayOwnerUpdate(req.user.id);
  }
  save();refreshRelated(req.user.id);pushState(otherId);
  res.json({ok:true,gpsRecipients:req.user.gpsRecipients,
    sosRecipients:req.user.sosRecipients,sosAudioRecipients:req.user.sosAudioRecipients,
    pickRemoteRingContacts:req.user.pickRemoteRingContacts,
    pickRemoteLockContacts:req.user.pickRemoteLockContacts});
});
// Per-account opt-in: the SOS audio microphone is OFF by default and can only
// be enabled by the authenticated owner from the invitees/permissions screen.
app.post('/api/settings/sos-audio',requireAuth,limit,(req,res)=>{
  const enabled=req.body?.enabled;
  if(typeof enabled!=='boolean')return res.status(400).json({error:'Impostazione audio non valida.'});
  if(enabled&&!familyActive(req.user))return res.status(402).json({error:'L’audio SOS è incluso soltanto in ZYRO Family.'});
  req.user.sosAudioConsent=enabled;
  if(!enabled){
    // Immediately prevent new listening requests and signalling when revoked.
    const alert=currentAlert(req.user.id);
    if(alert?.kind==='sos'){alert.hasAudio=false;}
    for(const connection of connections(req.user.id))connection.microphoneReady=false;
  }
  save();refreshRelated(req.user.id);
  res.json({ok:true,enabled:req.user.sosAudioConsent});
});
app.post('/api/settings/sos-recipients', requireAuth, limit, (req,res)=> {
  const ids=req.body.recipients;
  if(!Array.isArray(ids) || ids.length>60 || ids.some(id=>typeof id!=='string' || id.length>100)) return res.status(400).json({error:'Destinatari non validi.'});
  const chosen=[...new Set(ids)];
  if(chosen.some(id=>id===req.user.id || !sharedCircle(id,req.user.id))) return res.status(403).json({error:'Seleziona soltanto persone della tua cerchia.'});
  req.user.sosRecipients=chosen;
  // A revoked SOS recipient also loses their microphone-listening grant. If
  // added back later, the owner must explicitly re-enable audio for them.
  req.user.sosAudioRecipients=(req.user.sosAudioRecipients||[]).filter(id=>chosen.includes(id));
  save();refreshRelated(req.user.id);res.json({ok:true,recipients:chosen});
});
app.post('/api/profile/name',requireAuth,limit,(req,res)=>{
 const u=req.user;
 if(typeof req.body?.name!=='string')return res.status(400).json({error:'Inserisci un nome valido.'});
 const name=cleanText(req.body.name,36);
 if(name.length<2)return res.status(400).json({error:'Il nome deve contenere almeno due caratteri.'});
 if(name===u.name)return res.json({ok:true,name:u.name,nameChangedAt:u.nameChangedAt||0});
 if(Number(u.nameChangedAt||0)+7*86400e3>now())return res.status(429).json({error:'Puoi cambiare il nome una volta ogni sette giorni.'});
 // Preserve the registered public ID prefix and all internal IDs/receipts/roles.
 if(!u.profileNamePrefix)u.profileNamePrefix=profileSlug(u.name);
 u.name=name;u.nameChangedAt=now();save();refreshRelated(u.id);notifyAdminUsers();res.json({ok:true,name,nameChangedAt:u.nameChangedAt});
});
app.post('/api/profile/avatar',requireAuth,limit,(req,res)=>{
  const avatar=req.body.avatar;
  if(avatar!==null && (typeof avatar!=='string' || avatar.length>150000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(avatar))) return res.status(400).json({error:'La foto deve essere JPEG e inferiore a 110 KB.'});
  if(avatar){const buffer=Buffer.from(avatar.split(',')[1],'base64');if(buffer.length>110000 || buffer.length<100 || buffer[0]!==255 || buffer[1]!==216 || buffer[2]!==255)return res.status(400).json({error:'Immagine non valida.'});}
  req.user.avatar=avatar;save();refreshRelated(req.user.id);res.json({ok:true});
});
// Chat: messages are PRIVATE by access checks, but not end-to-end encrypted.
// Demo storage in one JSON file. A real launch needs a durable database and separate media storage.
function chatAccess(viewer,type,target){
  if(type==='circle')return db.circles[target] && memberIds(target).includes(viewer) ? {key:`circle:${target}`, members:memberIds(target)} : null;
  if(type==='direct' && target!==viewer && db.users[target] && sharedCircle(viewer,target))return {key:`direct:${[viewer,target].sort().join(':')}`, members:[viewer,target]};
  return null;
}
// Per-user chat markers are private. Clearing a conversation never deletes the
// shared message history, and new incoming messages appear after the cleared index.
function chatView(userId, key) {
  const mine=db.chatViews?.[userId];
  const view=mine?.[key];
  return normalizeChatView(db.messages?.[key]||[],view);
}
function setChatView(userId,key,change) {
  db.chatViews ||= {};
  db.chatViews[userId] ||= {};
  const current=chatView(userId,key);
  db.chatViews[userId][key]={...current,...change};
  save();
}
function chatSummaryFor(userId) {
  const seen=new Set(),rooms=[];
  const selections=userCircles(userId).filter(c=>c.kind!=='direct').map(c=>({type:'circle',id:c.id}))
    .concat([...new Set(userCircles(userId).flatMap(c=>memberIds(c.id)))]
      .filter(id=>id!==userId&&!!db.users[id])
      .map(id=>({type:'direct',id})));
  for(const room of selections){
    const chat=chatAccess(userId,room.type,room.id);
    if(!chat||seen.has(chat.key))continue;
    seen.add(chat.key);
    const all=db.messages?.[chat.key]||[];
    const view=chatView(userId,chat.key);
    const circle=room.type==='circle'?db.circles[room.id]:null;
    const person=room.type==='direct'?db.users[room.id]:null;
    rooms.push({type:room.type,id:room.id,key:chat.key,
      title:circle?.name||person?.name||'Conversazione',
      kind:circle?.kind||'direct',
      memberCount:circle?memberIds(circle.id).length:2,
      memberLimit:circle?circleCapacity(circle):2,
      ...summarizeChat(all,userId,view)});
  }
  return rooms;
}
// A contact can inspect only a shared-circle profile or a profile they themselves blocked.
// Do not expose email, phone, location, internal moderation data or another user's block list.
app.get('/api/contact-profiles/blocked',requireAuth,(req,res)=>{
 res.set('Cache-Control','no-store');
 const ids=Array.isArray(req.user.contactBlockedIds)?req.user.contactBlockedIds:[];
 res.json({profiles:ids.map(id=>db.users[id]).filter(Boolean).map(u=>({...contactProfile(u,isAdmin(u),true),adminRole:adminRole(u)}))});
});
app.get('/api/contact-profiles/:id',requireAuth,(req,res)=>{
 const u=db.users[req.params.id];
 if(!u||u.id===req.user.id||(!sharedCircle(req.user.id,u.id)&&!blockedBy(req.user,u.id)))return res.status(404).json({error:'Profilo non disponibile.'});
 const circles=userCircles(req.user.id).filter(c=>memberIds(c.id).includes(u.id));
 res.set('Cache-Control','no-store');
 res.json({profile:{...contactProfile(u,isAdmin(u),blockedBy(req.user,u.id)),adminRole:adminRole(u),battery:readContactBattery(u,req.user.id)},privateLinks:circles.filter(c=>c.kind==='direct'&&memberIds(c.id).length===2).map(c=>({id:c.id,mine:c.ownerId===req.user.id})),removableGroups:circles.filter(c=>c.kind!=='direct'&&c.ownerId===req.user.id).map(c=>({id:c.id,name:c.name})),sharedGroup:circles.some(c=>c.kind!=='direct'),canChat:circles.length>0&&!privateContactBlocked(req.user,u)});
});
app.post('/api/contact-profiles/:id/block',requireAuth,limit,(req,res)=>{
 const u=db.users[req.params.id], enabled=req.body?.blocked;
 if(typeof enabled!=='boolean')return res.status(400).json({error:'Operazione non valida.'});
 if(!u||u.id===req.user.id||(!sharedCircle(req.user.id,u.id)&&!blockedBy(req.user,u.id)))return res.status(404).json({error:'Profilo non disponibile.'});
 try{updateContactBlock(req.user,u.id,enabled);}catch(e){return res.status(409).json({error:e.message});}
 if(enabled){
   for(const [owner,peer] of [[req.user,u],[u,req.user]]){
    if(owner.batterySharing){owner.batterySharing.recipients=(owner.batterySharing.recipients||[]).filter(id=>id!==peer.id);if(!owner.batterySharing.recipients.length){owner.batterySharing.enabled=false;batteryReadings.delete(owner.id);}}
    if(owner.crashSettings)owner.crashSettings.recipients=(owner.crashSettings.recipients||[]).filter(id=>id!==peer.id);
    for(const p of owner.savedArrivalPlaces||[]){p.recipients=(p.recipients||[]).filter(id=>id!==peer.id);if(p.shareRequests)delete p.shareRequests[peer.id];if(!p.recipients.length){p.enabled=false;p.armed=false;p.insideConfirmed=false;}}
    resetPlaceCandidates(owner);
   }
 }
 if(enabled)for(const inv of Object.values(db.profileInvites||{})){
  if(inv.status==='pending'&&((inv.from===req.user.id&&inv.to===u.id)||(inv.from===u.id&&inv.to===req.user.id))){inv.status='cancelled';inv.respondedAt=now();}
 }
 save();refreshRelated(req.user.id);refreshRelated(u.id);
 res.set('Cache-Control','no-store').json({ok:true,blocked:enabled});
});
app.get('/api/chat/summary', requireAuth,(req,res)=>{
  res.set('Cache-Control','no-store');
  res.json({rooms:chatSummaryFor(req.user.id)});
});
app.post('/api/chat/:type/:target/clear',requireAuth,(req,res)=>{
  const chat=chatAccess(req.user.id,req.params.type,req.params.target);
  if(!chat)return res.status(403).json({error:'Non hai accesso a questa conversazione.'});
  const n=(db.messages?.[chat.key]||[]).length;
  setChatView(req.user.id,chat.key,{cleared:n,read:n,dismissed:true});
  res.set('Cache-Control','no-store').json({ok:true,clearedForMe:true});
});
app.post('/api/chat/:type/:target/read',requireAuth,(req,res)=>{
  const chat=chatAccess(req.user.id,req.params.type,req.params.target);
  if(!chat)return res.status(403).json({error:'Non hai accesso a questa conversazione.'});
  const n=(db.messages?.[chat.key]||[]).length;
  setChatView(req.user.id,chat.key,{read:n});
  res.set('Cache-Control','no-store').json({ok:true});
});
app.get('/api/chat/:type/:target', requireAuth,(req,res)=>{
  const chat=chatAccess(req.user.id,req.params.type,req.params.target);
  if(!chat)return res.status(403).json({error:'Non hai accesso a questa conversazione.'});
  // Paginated conversation history; older messages remain stored instead of being cut off.
  // Durable history requires DATA_DIR on persistent storage (see LEGGIMI).
  const all=(db.messages||{})[chat.key]||[];
  const view=chatView(req.user.id,chat.key);
  const rawBefore=req.query.before;
  if(rawBefore!==undefined&&!/^\d{1,10}$/.test(String(rawBefore)))
    return res.status(400).json({error:'Pagina dello storico non valida.'});
  if(rawBefore===undefined&&view.read<all.length)
    setChatView(req.user.id,chat.key,{read:all.length});
  res.set('Cache-Control','no-store');
  res.json(safePlaceChatPage(chatPage(all,view,rawBefore===undefined?undefined:Number(rawBefore)),req.user.id));
});
// Audio bytes are fetched separately from paginated history, never exposed by the chat directory.
const quickChat2119=new Map([
 ['Sono arrivato/a ✅','arrived'],['Sto tornando a casa 🏠','home'],['Tutto bene ❤️','okay'],['Puoi chiamarmi appena puoi? 📞','call'],['Ricordati di ricaricare il telefono 🔋','battery']
]);
function validVoice2119(value){
 if(typeof value!=='string'||value.length>480000||!/^data:audio\/webm;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
 const bytes=Buffer.from(value.slice(value.indexOf(',')+1),'base64');
 return bytes.length>=100&&bytes.length<=350000&&bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))&&bytes.subarray(0,8192).includes(Buffer.from('A_OPUS'));
}
app.get('/api/chat/:type/:target/voice/:messageId',requireAuth,(req,res)=>{
 if(req.params.type==='direct'&&privateContactBlocked(req.user,db.users[req.params.target]))return res.status(403).end();
 const chat=chatAccess(req.user.id,req.params.type,req.params.target);
 if(!chat)return res.status(403).end();
 const all=db.messages?.[chat.key]||[],view=chatView(req.user.id,chat.key);
 const m=all.slice(view.cleared||0).find(m=>m.id===req.params.messageId);
 if(!m||!m.voice||!validVoice2119(m.voiceData))return res.status(404).end();
 const bytes=Buffer.from(m.voiceData.slice(m.voiceData.indexOf(',')+1),'base64');
 res.set({'Content-Type':'audio/webm','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}).send(bytes);
});
// Media bytes are fetched separately; temporary images are consumed by POST, never GET.
function chatMediaLookup(req){
 if(req.params.type==='direct'&&privateContactBlocked(req.user,db.users[req.params.target]))return null;
 const chat=chatAccess(req.user.id,req.params.type,req.params.target);if(!chat)return null;
 return (db.messages?.[chat.key]||[]).slice(chatView(req.user.id,chat.key).cleared||0).find(m=>m.id===req.params.messageId)||null;
}
app.get('/api/chat/:type/:target/media/:messageId',requireAuth,(req,res)=>{
 const m=chatMediaLookup(req);if(!m?.media||m.media.once||!m.mediaData)return res.status(404).end();
 const bytes=Buffer.from(m.mediaData.split(',')[1],'base64');
 res.set({'Content-Type':m.media.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
 if(m.media.kind==='file')res.set('Content-Disposition','attachment; filename="'+m.media.name+'"');
 res.send(bytes);
});
app.post('/api/chat/:type/:target/media/:messageId/open',requireAuth,(req,res)=>{
 const m=chatMediaLookup(req),data=consumeOnce(m,req.user.id,now());
 if(!data)return res.status(410).json({error:'Foto non disponibile o già visualizzata.'});
 save();res.set('Cache-Control','private, no-store').json({data});
});
setInterval(()=>{
 let changed=false;
 for(const room of Object.values(db.messages||{}))for(const m of room)if(m.media?.once&&m.mediaData&&m.media.expiresAt<=now()){delete m.mediaData;changed=true;}
 if(changed)try{save();}catch(e){console.error('[chat media expiry]',e.message);}
},60000).unref();
app.post('/api/chat/:type/:target',requireAuth,(req,res)=>{
  if(req.params.type==='direct'&&privateContactBlocked(req.user,db.users[req.params.target]))return res.status(403).json({error:'Messaggi privati non disponibili per questo contatto.'});
  const chat=chatAccess(req.user.id,req.params.type,req.params.target);
  if(!chat)return res.status(403).json({error:'Non hai accesso a questa conversazione.'});
  const t=now(),lim=throttle.get(`chat:${req.user.id}`)||[];
  const recent=lim.filter(x=>x>t-60000);if(recent.length>=12)return res.status(429).json({error:'Troppi messaggi. Attendi un momento.'});
  recent.push(t);throttle.set(`chat:${req.user.id}`,recent);
  const text=cleanText(req.body.text,1200), image=req.body.image;
  if(image!=null && (typeof image!=='string' || image.length>160000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image))) return res.status(400).json({error:'Foto non valida o troppo grande.'});
  if(image){const binary=Buffer.from(image.split(',')[1],'base64');if(binary.length>115000 || binary.length<100 || binary[0]!==255 || binary[1]!==216 || binary[2]!==255)return res.status(400).json({error:'La foto deve essere inferiore a 115 KB.'});}
  const voice=req.body.voice;
  let attachment=null;
  if(req.body.media!=null){
   try{attachment=decodeChatMedia(req.body.media);}catch(e){return res.status(400).json({error:e.message});}
   if(image||voice||(attachment.once&&req.params.type!=='direct'))return res.status(400).json({error:'Foto monouso disponibili solo nelle chat private; invia un allegato per volta.'});
   // Bound new media storage per account to protect the existing shared database.
   let used=0;for(const room of Object.values(db.messages||{}))for(const m of room)if(m.from===req.user.id&&m.mediaData)used+=m.media?.size||0;
   if(used+(attachment.size||0)>24000000)return res.status(413).json({error:'Spazio allegati esaurito (24 MB per account).'});
  }
  if(voice!=null&&(!validVoice2119(voice)||text||image||attachment))return res.status(400).json({error:'Vocale Opus non valido o troppo grande (massimo 350 KB).'});
  if(!text&&!image&&!voice&&!attachment)return res.status(400).json({error:'Scrivi un messaggio o aggiungi un allegato.'});
  const quick=!voice&&!image&&!attachment&&req.body.quick===true?quickChat2119.get(text)||null:null;
  db.messages ||= {};
  const message={id:token(9),from:req.user.id,name:req.user.name,text,image:image||null,at:t,...(voice?{voice:true,voiceData:voice}:{}),...(quick?{quick}:{})};
  if(attachment){
   const {data,...metadata}=attachment;message.media=metadata;
   if(data)message.mediaData=data;
   if(metadata.once){message.mediaRecipient=req.params.target;message.media.expiresAt=t+7*86400000;}
  }
  db.messages[chat.key] ||= [];db.messages[chat.key].push(message);
  // Do not silently erase messages after 60 sends. Data is stored in DATA_DIR,
  // which MUST be backed by persistent storage for survival across deployments.
  save();
  for(const id of chat.members)for(const sock of connections(id))sendSocket(sock,{type:'chat-new',chatType:req.params.type,target:req.params.type==='direct'?(id===req.user.id?req.params.target:req.user.id):req.params.target,from:req.user.id,fromName:req.user.name,messageId:message.id,at:t,...(quick?{quick}:{})});
  // Keep message contents private on the device lock screen.
  void sendEventPush(chat.members.filter(id=>id!==req.user.id),'💬 Nuovo messaggio Zyro 360',
    `${req.user.name} ti ha inviato un messaggio.`,'chat',req.user)
    .catch(err=>console.error('[ZYRO push] chat:',err.message));
  const {voiceData,...publicMessage}=mediaPublic(message,req.user.id);res.json({ok:true,message:publicMessage});
});
// A short-lived, session-bound handoff for a locally triggered native gesture.
 // No microphone access or additional recipient permission is granted by this endpoint.
const gestureAudioHandoffs=new Map();
app.post('/api/sos/gesture-audio-handoff',requireAuth,(req,res)=>{
 res.set('Cache-Control','no-store');
 const a=currentAlert(req.user.id),sid=getCookie(req,'cs_session');
 const h=a&&gestureAudioHandoffs.get(a.id);
 const allowed=!!(sid&&a?.kind==='sos'&&a.id===req.body?.alertId&&h&&h.expires>now()&&
   h.userId===req.user.id&&h.session===hash(sid)&&a.recipients?.some(id=>sosAudioAccessFor(req.user,id)));
 if(!allowed)return res.json({eligible:false});
 gestureAudioHandoffs.delete(a.id);
 res.json({eligible:true,alertId:a.id});
});
app.post('/api/sos/start', requireAuth, async (req,res) => {
 // Premium is enforced server-side. A UI claim or client flag never grants access.
 if (!premiumActive(req.user)) return res.status(402).json({error:'SOS non disponibile: serve un abbonamento ZYRO 360 attivo. Nessun avviso inviato. Per un pericolo reale chiama il 112.'});
 let alert=currentAlert(req.user.id);
 const recipients=[...new Set((req.user.sosRecipients||[]).filter(id=>id!==req.user.id && sharedCircle(id,req.user.id)))];
 if(!recipients.length&&!alert)return res.status(400).json({error:'Seleziona prima almeno un destinatario SOS nella sezione Modalità.'});
 if(alert?.kind==='pickpocket')return res.status(409).json({error:'Termina prima l’allarme Pick Pocket.'});
 if(alert)return res.json({ok:true,id:alert.id,alreadyActive:true,pushConfigured:configuredPush||fcmReady,serverRecorded:true});
 // Prefer a fresh fix sent with SOS, otherwise a recent GPS already received
 // from this account. Do not block the alert while waiting for a geocoder.
 const cached=locations.get(req.user.id);
 const pos=validCoords(req.body.location) ||
   (cached && now()-cached.updatedAt<120000 ? cached : null);
 if(pos)locations.set(req.user.id,pos);
 alert={id:token(12),userId:req.user.id,recipients,startedAt:now(),active:true,hasAudio:false,kind:'sos',address:null};
 // Installed Shake and Back Tap clients both send source:'shake'. A fresh
 // explicit audio grant and the triggering session are required for handoff.
 const sid=getCookie(req,'cs_session');
 if(req.body?.source==='shake'&&sid&&recipients.some(id=>sosAudioAccessFor(req.user,id))){
   const id=alert.id;
   gestureAudioHandoffs.set(id,{userId:req.user.id,session:hash(sid),expires:now()+30000});
   const expiry=setTimeout(()=>gestureAudioHandoffs.delete(id),30000);expiry.unref();
 }
 db.alerts[alert.id]=alert;save();refreshRelated(req.user.id);
 // An address is attempted only with explicit geocoder configuration; GPS works without it.
 const street=await sosAddressFor(pos);if(street){alert.address=street;save();refreshRelated(req.user.id);}
 const where=street || (pos
   ?`Indirizzo non disponibile; GPS ${pos.lat.toFixed(5)}, ${pos.lon.toFixed(5)}`
   :'Posizione GPS non ancora disponibile');
 const pushTargets=recipients;
 const push=await sendEventPush(pushTargets,`🆘 SOS: ${cleanText(req.user.name,36)} chiede aiuto`,
   `${cleanText(req.user.name,36)} chiede aiuto! ${where}. Apri Zyro 360 per visualizzare la mappa.`, 'sos');
 console.info('[ZYRO SOS] Notifiche provider', {recipients:recipients.length,
   attempted:push.attempted,accepted:push.accepted,geocoded:Boolean(street)});
 // An SOS visible on the map does not guarantee a push arrived.
 // The client can distinguish no devices from provider rejection.
 res.json({ok:true,id:alert.id,serverRecorded:true,pushConfigured:push.configured,pushAccepted:push.accepted,pushAttempted:push.attempted,recipientCount:pushTargets.length,address:street});
});
app.post('/api/sos/stop', requireAuth, (req,res) => {
  const a=currentAlert(req.user.id);
  if (a?.kind === 'pickpocket') return res.status(403).json({error:'Per interrompere l’antifurto inserisci la password del proprietario.'});
  if (!a) return res.json({ok:true});
  a.active=false; a.hasAudio=false; a.endedAt=now();
  gestureAudioHandoffs.delete(a.id);
  sosAudioRelaySubscribers.delete(req.user.id);
  if (!req.user.sharing) locations.delete(req.user.id);
  save(); refreshRelated(req.user.id);
   for (const id of alertAudience(a)) for (const ws of connections(id)) sendSocket(ws,{type:'sos-ended',userId:req.user.id});
  res.json({ok:true});
});
// Experimental Pick Pocket: browser sensors and alarm cannot lock Android or resist shutdown.
// The contact list is explicitly approved by the owner at activation time.
// Pick Pocket remote controls require explicit owner opt-in and an active theft
// alert. No action is allowed merely because two people share a circle.
// The Android app fetches the command using the device owner's HttpOnly session;
// a forged/replayed FCM payload is never sufficient to lock or ring a phone.
const pickRemoteCooldown=new Map();
// Zyro Find is available to eligible accounts; emergency off switch: ZYRO_FIND_PUBLIC_ENABLED=false.
installAnnouncements2147(app,{db,requireAuth,requireOwner,limit,verifyPassword,now,token,save,audit:recordAction,notify:(ids,title,body)=>sendEventPush(ids,title,body,'warning')});
function recoveryChatEvent2175(event){
 const {message,room,to,from}=event;
 for(const id of room.members)for(const sock of connections(id))sendSocket(sock,{type:'chat-new',chatType:'direct',target:to,from:from.id,fromName:from.name,messageId:message.id,at:message.at});
}
function recoveryChatCreate2175(owner,i){
 const from=db.users[i.from],to=db.users[i.to];if(!from||!to||privateContactBlocked(from,to))return null;
 const room=chatAccess(from.id,'direct',to.id);if(!room)return null;
 const existing=(db.messages?.[room.key]||[]).find(m=>m.recoveryInvite?.id===i.id&&m.recoveryInvite.ownerId===owner.id&&m.recoveryInvite.from===i.from&&m.recoveryInvite.to===i.to);
 if(existing)return {message:existing,room,to:to.id,from};
 const message={id:token(9),from:from.id,name:from.name,text:from.id===owner.id?'Zyro Find · Ti chiedo di proteggere il mio dispositivo.':'Zyro Find · Ti chiedo il consenso per proteggere il tuo dispositivo.',image:null,at:now(),recoveryInvite:{id:i.id,ownerId:owner.id,helperId:i.helper,from:i.from,to:i.to,location:i.location,ring:i.ring,lock:i.lock,expires:i.expires,outcome:'pending'}};
 db.messages||={};(db.messages[room.key] ||= []).push(message);
 return {message,room,to:to.id,from};
}
async function recoveryChatPublish2175(event){
 recoveryChatEvent2175(event);
 try{return await sendEventPush([event.to],'Zyro Find • Richiesta di protezione',cleanText(event.from.name,36)+' ti ha inviato una richiesta nella chat privata.','chat',event.from);}catch{return {attempted:0,accepted:0};}
}
function recoveryChatChange2175(owner,i,status){
 const from=db.users[i.from],to=db.users[i.to];if(!from||!to)return;
 const room=chatAccess(from.id,'direct',to.id);if(!room)return;
 const message=(db.messages[room.key]||[]).find(m=>m.recoveryInvite?.id===i.id&&m.recoveryInvite.ownerId===owner.id);
 if(!message)return;message.recoveryInvite.outcome=status;
 recoveryChatEvent2175({message,room,to:to.id,from});
}
const recovery2140=installRecovery2140(app,{db,requireAuth,limit,now,hash,token,
 createChatInvite:recoveryChatCreate2175,publishChatInvite:recoveryChatPublish2175,changeChatInvite:recoveryChatChange2175,
 sessionKey:req=>hash(getCookie(req,'cs_session')||''),
 verifyPassword,fcmEntriesFor,familyActive:u=>recoveryEntitled(u,isAdmin,premiumActive),sharedCircle,privateContactBlocked,mayViewSharedGps,save,
 enabled:()=>process.env.ZYRO_FIND_PUBLIC_ENABLED!=='false',
 previewOwner:()=>false,readContactBattery,
 pilotOwner:u=>recoveryEntitled(u,isAdmin,premiumActive),
 notify:(id,body)=>sendEventPush([id],'ZYRO 360 • Recupero dispositivo',body,'recovery-consent'),
 push:async(deviceToken,id)=>{
  if(!fcmReady)throw Error('FCM non disponibile');
  await firebaseAdmin.messaging().send({token:deviceToken,data:{kind:'recovery2140',commandId:id},android:{priority:'high',ttl:90000}});
 }});
app.get('/api/pickpocket/remote/settings',requireAuth,(req,res)=>{
  res.set('Cache-Control','no-store');
  res.json({enabled:familyActive(req.user)&&req.user.pickRemoteEnabled===true,
    contacts:(req.user.pickRemoteContacts||[]).filter(id=>id!==req.user.id && sharedCircle(id,req.user.id)),
    ringContacts:(req.user.pickRemoteRingContacts??req.user.pickRemoteContacts??[]).filter(id=>sharedCircle(id,req.user.id)),
    lockContacts:(req.user.pickRemoteLockContacts??req.user.pickRemoteContacts??[]).filter(id=>sharedCircle(id,req.user.id)),
    premium:premiumActive(req.user),family:familyActive(req.user)});
});
app.post('/api/pickpocket/remote/settings',requireAuth,limit,(req,res)=>{
  if(req.body?.enabled===true&&!familyActive(req.user))
    return res.status(402).json({error:'Il controllo remoto Pick Pocket richiede l’abbonamento unico ZYRO 360 e autorizzazioni esplicite.'});
  const enabled=req.body?.enabled;
  const contacts=req.body?.contacts;
  if(typeof enabled!=='boolean'||!Array.isArray(contacts)||contacts.length>60 ||
     contacts.some(id=>typeof id!=='string'||id.length>100))
    return res.status(400).json({error:'Autorizzazioni non valide.'});
  const authorized=[...new Set(contacts)];
  if(authorized.some(id=>id===req.user.id||!sharedCircle(id,req.user.id)))
    return res.status(403).json({error:'Autorizza soltanto persone della tua cerchia.'});
  req.user.pickRemoteEnabled=enabled;
  req.user.pickRemoteContacts=enabled?authorized:[];
  // Legacy clients have one combined toggle: consciously selecting that
  // contact still grants both actions, matching the old opt-in semantics.
  req.user.pickRemoteRingContacts=enabled?[...authorized]:[];
  req.user.pickRemoteLockContacts=enabled?[...authorized]:[];
  if(!enabled)delete db.pickRemoteCommands[req.user.id];
  save();refreshRelated(req.user.id);
  res.json({ok:true,enabled,contacts:req.user.pickRemoteContacts});
});
app.post('/api/pickpocket/remote/request',requireAuth,limit,async(req,res)=>{
  const ownerId=String(req.body?.ownerId||'');
  const action=String(req.body?.action||'');
  const owner=db.users[ownerId];
  const alert=owner&&currentAlert(ownerId);
  if(!owner||req.user.id===ownerId||!['lock','ring'].includes(action)||
     !familyActive(owner)||owner.pickRemoteEnabled!==true||
     !remoteAccessFor(owner,req.user.id,alert)[action]||
     !sharedCircle(ownerId,req.user.id)||!alert||alert.kind!=='pickpocket'||
     !alert.active||!alert.recipients?.includes(req.user.id))
    return res.status(403).json({error:'Comando non autorizzato oppure allarme Pick Pocket non attivo.'});
  // A single registered Android device per account avoids acting on the wrong
  // phone if a user has signed in from multiple devices.
  const entries=fcmEntriesFor(ownerId);
  if(entries.length!==1)
    return res.status(409).json({error:'Il proprietario deve avere un solo dispositivo Android registrato e attivo.'});
  const cooldownKey=ownerId+':'+action;
  if(now()-(pickRemoteCooldown.get(cooldownKey)||0)<30000)
    return res.status(429).json({error:'Attendi prima di ripetere il comando.'});
  if(!fcmReady)return res.status(503).json({error:'Notifiche Android non disponibili.'});
  const id=token(12);
  const command={id,action,ownerId,by:req.user.id,alertId:alert.id,
    requestedAt:now(),expiresAt:now()+90000};
  db.pickRemoteCommands[ownerId]=command;
  try{
    await firebaseAdmin.messaging().send({token:entries[0].token,
      data:{kind:'pick-remote',commandId:id},
      android:{priority:'high',ttl:90000}});
  }catch(err){
    delete db.pickRemoteCommands[ownerId];
    return res.status(503).json({error:'Il telefono non ha accettato il comando remoto.'});
  }
  pickRemoteCooldown.set(cooldownKey,now());
  db.pickRemoteAudit.push({id,action,ownerId,by:req.user.id,at:now()});
  if(db.pickRemoteAudit.length>200)db.pickRemoteAudit.splice(0,db.pickRemoteAudit.length-200);
  save();
  // FCM accepted, but Android may not execute if offline, restricted or unarmed.
  res.json({ok:true,queued:true,deliveryConfirmed:false,action});
});
app.post('/api/pickpocket/remote/consume',requireAuth,(req,res)=>{
  res.set('Cache-Control','no-store');
  const command=db.pickRemoteCommands[req.user.id];
  if(!command)return res.json({ok:false});
  delete db.pickRemoteCommands[req.user.id];
  const alert=currentAlert(req.user.id);
  const valid=command.expiresAt>now() && alert?.active &&
     alert.id===command.alertId && alert.kind==='pickpocket' &&
     req.user.pickRemoteEnabled===true && familyActive(req.user) &&
     remoteAccessFor(req.user,command.by,alert)[command.action] &&
     alert.recipients?.includes(command.by) && sharedCircle(req.user.id,command.by);
  save();
  res.json(valid?{ok:true,action:command.action}:{ok:false});
});
app.post('/api/pickpocket/start', requireAuth, limit, (req,res) => {
 if(!premiumActive(req.user))return res.status(402).json({error:'Pick Pocket richiede l’abbonamento unico ZYRO 360 attivo.'});
  const eventId=String(req.body?.eventId||'');
  if(eventId&&!/^[a-f0-9-]{36}$/i.test(eventId))return res.status(400).json({error:'Identificativo allarme non valido.'});
  const prior=eventId&&Object.values(db.alerts).find(a=>a.userId===req.user.id&&a.kind==='pickpocket'&&a.eventId===eventId);
  if(prior)return res.json({ok:true,id:prior.id,notifiedUsers:prior.recipients.length,push:prior.pushResult||null,active:prior.active});
  const existing = currentAlert(req.user.id);
  if (existing) return res.status(409).json({error:'Un altro allarme è già attivo.'});
  const ids = req.body.recipients;
  if (!Array.isArray(ids) || ids.length > 60 || !ids.every(id => typeof id === 'string' && id.length < 100)) return res.status(400).json({error:'Destinatari non validi.'});
  const recipients = [...new Set(ids)];
  if (recipients.some(id => id === req.user.id || !sharedCircle(req.user.id,id) || !db.users[id] || db.users[id].bannedAt || privateContactBlocked(req.user,db.users[id]))) return res.status(403).json({error:'Puoi avvisare solo membri delle tue cerchie.'});
  // Old clients and missing/false flags never authorize remote actions.
  const alert = {id:token(12),userId:req.user.id,kind:'pickpocket',recipients,active:true,startedAt:now(),hasAudio:false,advancedProtection:req.body.advancedProtection===true,eventId:eventId||null,pushResult:null};
  db.alerts[alert.id]=alert;
  save(); refreshRelated(req.user.id);
  if(recipients.length)void notifyContacts(req.user.id,req.user.name,recipients,true).then(out=>{
    alert.pushResult={configured:!!out.configured,attempted:out.attempted,accepted:out.accepted};
    save();pushState(req.user.id);
    console.info('[Pick Pocket delivery]',JSON.stringify({targets:recipients.length,...alert.pushResult}));
  }).catch(()=>{alert.pushResult={configured:!!(fcmReady||configuredPush),attempted:0,accepted:0,failed:true};save();pushState(req.user.id);});
  else {alert.pushResult={configured:!!(fcmReady||configuredPush),attempted:0,accepted:0};save();pushState(req.user.id);}
  res.json({ok:true,id:alert.id,notifiedUsers:recipients.length,push:alert.pushResult});
});
// Revocation is one-way for an existing incident; only a new detection may opt in.
app.post('/api/pickpocket/advanced/revoke', requireAuth, limit, (req,res) => {
  const alert=currentAlert(req.user.id);
  if(alert?.kind==='pickpocket'&&alert.advancedProtection===true){
    alert.advancedProtection=false;
    delete db.pickRemoteCommands[req.user.id];
    save();refreshRelated(req.user.id);
  }
  res.json({ok:true});
});
app.post('/api/pickpocket/stop', requireAuth, limit, (req,res) => {
  const password=String(req.body.password || '');
  if (!password || !verifyPassword(password,req.user)) return res.status(403).json({error:'Password del proprietario non corretta.'});
  const alert=currentAlert(req.user.id);
  if (!alert || alert.kind!=='pickpocket') return res.json({ok:true});
  alert.active=false;alert.endedAt=now();
  delete db.pickRemoteCommands[req.user.id];
  if (!req.user.sharing) locations.delete(req.user.id);
  save(); refreshRelated(req.user.id);
  for (const id of alertAudience(alert)) for (const ws of connections(id)) sendSocket(ws,{type:'sos-ended',userId:req.user.id});
  res.json({ok:true});
});
// Calls do not depend on premium and cannot bypass contact blocks.
const callsEnabled=()=>process.env.ZYRO_VOICE_CALLS_ENABLED==='true';
// Controlled two-device pilot with creator and direct/shared authorized contacts.
// Does not grant unrelated accounts general access before TURN/media testing.
const voicePilotPair=(a,b)=>callsEnabled()||isOwner(db.users[a])||isOwner(db.users[b]);
const voicePilotUser=u=>callsEnabled()||isOwner(u)||Boolean(ADMIN_ID&&isOwner(db.users[ADMIN_ID])&&sharedCircle(u.id,ADMIN_ID)&&!privateContactBlocked(u,db.users[ADMIN_ID]));
const callNoticeReceipts=new Map();
const voiceHttp=createHttpCalls({
 allowed:(a,b)=>voicePilotPair(a,b)&&a!==b&&!!db.users[a]&&!!db.users[b]&&!db.users[a].bannedAt&&!db.users[b].bannedAt&&sharedCircle(a,b)&&!privateContactBlocked(db.users[a],db.users[b]),
 sessionLive:(u,s)=>!!s&&db.sessions[s]?.userId===u&&db.sessions[s].expiresAt>now()&&!deletingAccounts.has(u),
 name:u=>cleanText(db.users[u]?.name||'Contatto',36),
 iceServers:()=>{
  // TURN credentials must be provisioned before live cross-network testing.
  // Optional time-limited TURN credentials are generated on the server.
  const urls=String(process.env.ZYRO_TURN_URLS||'').split(',').map(x=>x.trim()).filter(x=>/^turns?:/.test(x)).slice(0,4);
  const secret=String(process.env.ZYRO_TURN_SECRET||'');
  if(!urls.length||!secret)return [{urls:'stun:stun.l.google.com:19302'}];
  const username=String(Math.floor(now()/1000)+3600)+':zyro';
  return [{urls,username,credential:crypto.createHmac('sha1',secret).update(username).digest('base64')}];
 },
 ended:async c=>{
   callNoticeReceipts.delete(c.id);
   if(!fcmReady)return;
   await Promise.allSettled(fcmEntriesFor(c.callee).map(entry=>firebaseAdmin.messaging().send({
    token:entry.token,android:{priority:'high',ttl:40000},data:{kind:'call-ended',callId:c.id,accountId:c.callee,expiresAt:String(c.expires)}
   })));
 },
 ring:async c=>{
  if(!fcmReady||!voicePilotPair(c.caller,c.callee)||c.expires<=now())return;
  const body=cleanText(db.users[c.caller]?.name||'Contatto',36)+' ti sta chiamando';
  const entries=fcmEntriesFor(c.callee);
  const receipts=new Set();callNoticeReceipts.set(c.id,receipts);
  let accepted=0,modern=0;
  const send=async(entry,fallback)=>{
   try{await firebaseAdmin.messaging().send(callPushPayload(entry,c,body,now(),fallback));return true;}
   catch(e){console.warn('[ZYRO CALL PUSH] rejected',String(e?.code||'unknown'));return false;}
  };
  await Promise.allSettled(entries.map(async entry=>{
   const native=['zyro-v2010','zyro-v2107','zyro-v2151'].includes(entry.channels);
   if(native)modern++;
   if(await send(entry,!native))accepted++;
   // Only the new client can acknowledge actual native posting.
   // If it has not, Android
   // gets a standard user-visible notification with the same stable tag.
   if(native){
    const t=setTimeout(async()=>{
     if(receipts.has(entry.session)||!voiceHttp.isRingingFor(c.callee,c.id)||!fcmEntriesFor(c.callee).some(x=>x.session===entry.session&&x.token===entry.token))return;
     const ok=await send(entry,true);
     console.info('[ZYRO CALL PUSH FALLBACK]',{accepted:ok});
    },3500);t.unref();
   }
  }));
  console.info('[ZYRO CALL PUSH]',{attempted:entries.length,modern,accepted});
  const cleanup=setTimeout(()=>{if(callNoticeReceipts.get(c.id)===receipts)callNoticeReceipts.delete(c.id);},45000);cleanup.unref();

 }
});
setInterval(voiceHttp.sweep,1000).unref();
app.post('/api/push/android/call-receipt',requireAuth,(req,res)=>{
 const id=req.body?.id;
 if(typeof id!=='string'||id.length>64||!voiceHttp.isRingingFor(req.user.id,id))return res.status(404).json({error:'Chiamata non disponibile.'});
 const sid=getCookie(req,'cs_session'),session=sid&&hash(sid),receipts=callNoticeReceipts.get(id);
 if(!receipts||!fcmEntriesFor(req.user.id).some(e=>e.session===session&&['zyro-v2010','zyro-v2107','zyro-v2151'].includes(e.channels)))return res.status(403).json({error:'Dispositivo non registrato.'});
 if(!receipts.has(session)){receipts.add(session);console.info('[ZYRO CALL PUSH RECEIPT] Android notification posted');}
 res.json({ok:true});
});
const callRate=new Map();
app.post('/api/calls/:action',requireAuth,(req,res)=>{
 if(!voicePilotUser(req.user))return res.status(404).json({error:'Chiamate in collaudo con il creatore.'});
 const sid=getCookie(req,'cs_session'),session=sid&&hash(sid),minute=Math.floor(now()/60000),key=req.user.id;
 const bucket=callRate.get(key);const n=bucket?.minute===minute?bucket.n+1:1;
 if(n>200)return res.status(429).json({error:'Troppe richieste di chiamata.'});
 callRate.set(key,{minute,n});
 const result=voiceHttp.handle(key,session,req.params.action,req.body||{});
 if(result.error)return res.status(result.status).json({error:result.error});
 res.json({ok:true,call:result.call});
});
setInterval(()=>{const minute=Math.floor(now()/60000);for(const [key,value] of callRate)if(value.minute<minute-1)callRate.delete(key);},60000).unref();
installWeather(app,{requireAuth,limit,getDb:()=>db,save,sendEventPush,cleanText});
app.use(express.static(path.join(root,'public'),{maxAge:0, etag:true}));
app.get('*', (req,res) => res.sendFile(path.join(root,'public','index.html')));
const server = http.createServer(app);
const wss = new WebSocketServer({noServer:true, maxPayload:32*1024});
server.on('upgrade',(req,socket,head) => {
  const origin = req.headers.origin;
  const expected = `${req.headers['x-forwarded-proto'] || (prod?'https':'http')}://${req.headers.host}`;
  const user = auth(req);
  if (!user || user.bannedAt || !origin || origin !== expected || !req.url?.startsWith('/ws')) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.destroy(); return; }
  wss.handleUpgrade(req,socket,head,ws=>{ws.userId=user.id;wss.emit('connection',ws,req);});
});
function relay(id, msg, preferMicrophone=false) { const con=[...connections(id)].filter(x=>x.readyState===WebSocket.OPEN); const pick = preferMicrophone ? con.find(x=>x.microphoneReady) : con[con.length-1]; if (pick) sendSocket(pick,msg); }
/* V29 · Volatile emergency audio over authenticated WSS when direct WebRTC
   cannot connect. Raw audio frames are never saved or logged. */
const sosAudioRelaySubscribers=new Map();
function authorizedAudioRelay(viewer,owner,alert){
  return !!alert?.active && alert.kind==='sos' && alert.userId===owner &&
    owner!==viewer && canSeeAlert(viewer,alert) &&
    sosAudioAccessFor(db.users[owner],viewer);
}
function audioRelayOwnerUpdate(owner){
  const alert=currentAlert(owner),listeners=sosAudioRelaySubscribers.get(owner);
  if(listeners)for(const listener of listeners){
    if(listener.readyState!==WebSocket.OPEN ||
       !authorizedAudioRelay(listener.userId,owner,alert))listeners.delete(listener);
  }
  if(listeners&&!listeners.size)sosAudioRelaySubscribers.delete(owner);
  const needed=!!sosAudioRelaySubscribers.get(owner)?.size;
  relay(owner,{type:needed?'audio-relay-start':'audio-relay-stop'},true);
}

wss.on('connection', ws => {
  if (!sockets.has(ws.userId)) sockets.set(ws.userId,new Set());
  sockets.get(ws.userId).add(ws); ws.alive = true;
  ws.on('pong',()=>{ws.alive=true;});
  sendSocket(ws,{type:'state',data:stateFor(ws.userId)}); refreshRelated(ws.userId);
  ws.on('message', data => {
    let m; try {m=JSON.parse(data.toString());}catch{return;}
    if (!m || typeof m.type !== 'string') return;
    const self=ws.userId;
    if(!db.users[self]||deletingAccounts.has(self)){ws.close(1008,'Account non disponibile');return;}
    if(db.users[self]?.bannedAt){ws.close(1008,'Account sospeso');return;}
    // Application-level liveness acknowledgement for Android WebView. A native
    // WebSocket PONG is not exposed to browser JavaScript, so this allows the
    // foreground UI to recover reliably after suspension.
    if(m.type==='presence-ping'){
      sendSocket(ws,{type:'presence-pong'});
      return;
    }
    if (m.type==='audio-ready') {
      const a=currentAlert(self); if (!a) return;
      ws.microphoneReady = familyActive(db.users[self]) && m.ready === true && db.users[self]?.sosAudioConsent===true;
      a.hasAudio = familyActive(db.users[self]) && a.kind !== 'pickpocket' && db.users[self]?.sosAudioConsent===true
        && [...connections(self)].some(x => x.microphoneReady);
      if(!a.hasAudio){sosAudioRelaySubscribers.delete(self);relay(self,{type:'audio-relay-stop'},true);}
      else if(sosAudioRelaySubscribers.get(self)?.size)audioRelayOwnerUpdate(self);
      save(); refreshRelated(self);
    }

    if(m.type==='audio-relay-subscribe'){
      const owner=String(m.to||'').slice(0,120),a=currentAlert(owner);
      if(!authorizedAudioRelay(self,owner,a)||!a.hasAudio ||
         ![...connections(owner)].some(c=>c.microphoneReady)){
        sendSocket(ws,{type:'audio-relay-status',owner,active:false,
          reason:'Nessun SOS audio disponibile o permesso di ascolto mancante.'});
        return;
      }
      if(!sosAudioRelaySubscribers.has(owner))sosAudioRelaySubscribers.set(owner,new Set());
      sosAudioRelaySubscribers.get(owner).add(ws);
      sendSocket(ws,{type:'audio-relay-status',owner,active:true});
      audioRelayOwnerUpdate(owner);
      return;
    }
    if(m.type==='audio-relay-unsubscribe'){
      const owner=String(m.to||'').slice(0,120),listeners=sosAudioRelaySubscribers.get(owner);
      if(listeners?.delete(ws))audioRelayOwnerUpdate(owner);
      return;
    }
    if(m.type==='audio-relay-data'){
      const a=currentAlert(self),listeners=sosAudioRelaySubscribers.get(self);
      if(!familyActive(db.users[self])||!a||a.kind!=='sos'||db.users[self]?.sosAudioConsent!==true||
         ws.microphoneReady!==true||!a.hasAudio||!listeners?.size)return;
      const pcm=m.pcm;
      if(typeof pcm!=='string'||pcm.length<128||pcm.length>11000||
         pcm.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(pcm))return;
      const time=Date.now();
      if(ws._zyroAudioLastAt && time-ws._zyroAudioLastAt<25)return;
      ws._zyroAudioLastAt=time;
      const packet={type:'audio-relay-data',from:self,pcm};
      for(const listener of listeners){
        if(listener.readyState!==WebSocket.OPEN ||
           !authorizedAudioRelay(listener.userId,self,a)){listeners.delete(listener);continue;}
        if(listener.bufferedAmount<96*1024)sendSocket(listener,packet);
      }
      if(!listeners.size)audioRelayOwnerUpdate(self);
      return;
    }
    if (m.type==='listen-request') {
      const owner=String(m.to||''); const a=currentAlert(owner);
      if (!a || a.kind==='pickpocket' || !a.hasAudio ||
        !authorizedAudioRelay(self,owner,a)) return;
      relay(owner,{type:'listen-request',from:self,alertId:a.id},true);
    }
    if (m.type==='rtc') {
      const target=String(m.to||''); const a=currentAlert(self) || currentAlert(target);
      if (!a || a.kind==='pickpocket' || self===target ||
          ![self,target].includes(a.userId) ||
          !authorizedAudioRelay(self===a.userId?target:self,a.userId,a))return;
      const signal=m.signal;
      if (!signal || typeof signal!=='object' || !['offer','answer','candidate'].includes(signal.kind) || JSON.stringify(signal).length>24000) return;
      // Route answers and ICE for an SOS to the actual microphone connection,
      // not an unrelated newer WebView session of the same account.
      relay(target,{type:'rtc',from:self,alertId:a.id,signal},target===a.userId);
    }
  });
  ws.on('close',()=>{
    const conn=sockets.get(ws.userId);
    if(conn){conn.delete(ws);if(!conn.size)sockets.delete(ws.userId);}
    const impacted=[];
    for(const [owner,listeners] of sosAudioRelaySubscribers)if(listeners.delete(ws))impacted.push(owner);
    const a=currentAlert(ws.userId);
    if(a){
      a.hasAudio=a.kind !== 'pickpocket' && db.users[ws.userId]?.sosAudioConsent===true && [...connections(ws.userId)].some(x=>x.microphoneReady);
      if(!a.hasAudio)sosAudioRelaySubscribers.delete(ws.userId);
      save();
    }
    for(const owner of impacted)audioRelayOwnerUpdate(owner);
    refreshRelated(ws.userId);
  });
});
setInterval(()=>{ for (const ws of wss.clients) { if (!ws.alive) {ws.terminate();continue;} ws.alive=false;ws.ping();} },25000).unref();
setInterval(()=>{
  const t=now(); let changed=false;
  for (const [k,s] of Object.entries(db.sessions)) if (s.expiresAt<t) {delete db.sessions[k];changed=true;}
  for (const [k,v] of Object.entries(db.invites)) if (v.expiresAt<t) {delete db.invites[k];changed=true;}
  for (const [k,inv] of Object.entries(db.profileInvites||{}))if(inv.expiresAt<t-3*86400*1000){delete db.profileInvites[k];changed=true;}
  for (const [k,a] of Object.entries(db.alerts)) if (!a.active && a.endedAt<t-7*86400*1000) {delete db.alerts[k];changed=true;}
  for(const u of Object.values(db.users))if(u.lastLoginAt && u.lastLoginAt<t-30*86400e3 && u.lastLoginIp){delete u.lastLoginIp;changed=true;}
  for(const u of Object.values(db.users))if(u.registrationIp && u.createdAt<t-30*86400e3){delete u.registrationIp;changed=true;}
  for(const u of Object.values(db.users)){if(u.lastDevice?.at<t-30*86400e3){delete u.lastDevice;changed=true;}if(u.registrationDevice && u.createdAt<t-30*86400e3){delete u.registrationDevice;changed=true;}}
  if(recovery2140.sweep())changed=true;
  if (changed) save();
},3600000).unref();
async function initializeBilling(){
 if(process.env.GOOGLE_PLAY_BILLING_ENABLED!=='true')return;
 if(!pgPool)throw Error('Gli acquisti Google Play richiedono DATABASE_URL persistente.');
 let credentials;
 try{credentials=JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON||'{}');}
 catch{throw Error('Configurazione del service account Google Play non valida.');}
 if(!credentials.client_email||!credentials.private_key)throw Error('Configura il service account Google Play sul server.');
 const cipher=createTokenCipher(process.env.GOOGLE_PLAY_TOKEN_KEY);
 const instance=new PlayBilling({repo:new PlayRepository(pgPool),google:new GooglePlayApi(credentials),cipher,
  onChange:id=>{refreshRelated(id);if(ADMIN_ID)for(const ws of connections(ADMIN_ID))sendSocket(ws,{type:'admin-users-changed'});},
  onPurchase:(id,key)=>{
   const u=db.users[id];if(!u||u.subscriptionThanksLastReceipt===key)return;
   u.subscriptionThanksLastReceipt=key;u.subscriptionThanksPending={id:token(12),at:now()};save();pushState(id);
  }});
 await instance.init();
 // Check that credentials can obtain a token before exposing purchase buttons.
 await instance.google.accessToken();
 playBilling=instance;
 await playBilling.sweep();
 setInterval(()=>{void playBilling.sweep().catch(()=>{});},60000).unref();
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  initializeStorage().then(async()=>{
    // A Play API/credential outage must not take offline GPS, circles, chat or SOS.
    // Failed billing stays disabled (billingReady=false); never trust a local
    // purchase or bypass server-side verification.
    try{await initializeBilling();}
    catch(err){
      playBilling=null;
      console.error('[ZYRO billing] Acquisti non disponibili; servizio sicurezza attivo:',err.message);
    }
  }).then(()=>{
    server.listen(PORT,'0.0.0.0',()=>{console.log(`Zyro 360: http://localhost:${PORT} (${storageKind})`);overdueCheck();});
  }).catch(err=>{
    console.error('[ZYRO storage] AVVIO BLOCCATO:',err.message);
    process.exitCode=1;
    // Do not start the app with a blank DB if Postgres is unavailable.
    if(pgPool) void pgPool.end().catch(()=>{});
  });
}
export { app, server, initializeStorage };










