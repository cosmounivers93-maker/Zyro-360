// Draft localization foundation: explicit UI keys, no global DOM rewriting.
// Do not merge until the remaining UI, backend and native notifications are localized.
export const STORAGE_KEY = 'zyro.ui.locale.v1';
export const supportedLocales = Object.freeze(['it','en']);
export function normalizeLocale(value) {
  const language = typeof value === 'string' ? value.trim().toLowerCase().split(/[-_]/)[0] : '';
  return supportedLocales.includes(language) ? language : null;
}
export function resolveLocale(saved, browserLanguages = []) {
  return normalizeLocale(saved) || browserLanguages.map(normalizeLocale).find(Boolean) || 'it';
}
const catalog = Object.freeze({
  it: Object.freeze({
    settings: 'Impostazioni', allSettings: '‹ Tutte le impostazioni',
    closeSettings: 'Chiudi impostazioni', settingsSections: 'Sezioni impostazioni',
    mainNav: 'Navigazione principale', home: 'Home', circles: 'Cerchie', modes: 'Modalità',
    chats: 'Chat', profile: 'Profilo', language: 'Lingua / Language',
    languageDescription: 'Scegli la lingua di Zyro 360',
    languageLabel: 'Lingua preferita', saved: 'Preferenza salvata sul dispositivo.',
    storageError: 'Impossibile salvare la preferenza. Riprova.',
    previewWarning: 'Anteprima di sviluppo: solo navigazione e menu impostazioni sono tradotti. Non destinata alla pubblicazione.',
    help: "Come funziona l'app", quickSos: 'SOS rapido', premium: 'Abbonamenti',
    inviteFriend: 'Invita un amico', emergency: 'Numeri di emergenza', invitees: 'Persone invitate',
    permissions: 'Abilita permessi', notifications: 'Notifiche e avvisi SOS', privacy: 'Privacy',
    deletion: 'Elimina account', logout: "Esci dall'account",
    helpDesc: 'Guida a cerchie, SOS e protezioni remote',
    quickSosDesc: 'Pulsante nella tendina delle Impostazioni rapide',
    premiumDesc: 'Piano unico · 2,99 €/mese', inviteFriendDesc: 'Condividi Zyro 360 con chi vuoi',
    emergencyDesc: 'Chiama il 112', inviteesDesc: 'GPS, SOS, microfono e controllo remoto',
    permissionsDesc: 'Notifiche, GPS, microfono e sensori', notificationsDesc: 'Gestisci le notifiche',
    privacyDesc: 'Posizione, audio e consenso', deletionDesc: 'Cancella account e dati associati',
    logoutDesc: 'Disconnetti il dispositivo'
  }),
  en: Object.freeze({
    settings: 'Settings', allSettings: '‹ All settings',
    closeSettings: 'Close settings', settingsSections: 'Settings sections',
    mainNav: 'Main navigation', home: 'Home', circles: 'Circles', modes: 'Modes',
    chats: 'Chats', profile: 'Profile', language: 'Language / Lingua',
    languageDescription: 'Choose your Zyro 360 language',
    languageLabel: 'Preferred language', saved: 'Preference saved on this device.',
    storageError: 'Could not save your preference. Try again.',
    previewWarning: 'Development preview: only navigation and the settings menu are translated. Not for release.',
    help: 'How the app works', quickSos: 'Quick SOS', premium: 'Subscriptions',
    inviteFriend: 'Invite a friend', emergency: 'Emergency numbers', invitees: 'Invited people',
    permissions: 'Enable permissions', notifications: 'Notifications and SOS alerts', privacy: 'Privacy',
    deletion: 'Delete account', logout: 'Sign out',
    helpDesc: 'Guide to circles, SOS and remote protection',
    quickSosDesc: 'Button in Android Quick Settings',
    premiumDesc: 'Single plan · €2.99/month', inviteFriendDesc: 'Share Zyro 360 with anyone',
    emergencyDesc: 'Call 112', inviteesDesc: 'GPS, SOS, microphone and remote control',
    permissionsDesc: 'Notifications, GPS, microphone and sensors', notificationsDesc: 'Manage notifications',
    privacyDesc: 'Location, audio and consent', deletionDesc: 'Delete your account and associated data',
    logoutDesc: 'Sign out on this device'
  })
});
export function translate(locale, key) {
  return catalog[normalizeLocale(locale) || 'it'][key] ?? catalog.it[key] ?? key;
}
export function createLocalePreference(storage, browserLanguages = []) {
  let saved;
  try { saved = storage?.getItem(STORAGE_KEY); } catch {}
  let locale = resolveLocale(saved, browserLanguages);
  return {
    get locale() { return locale; },
    set(value) {
      const next = normalizeLocale(value);
      if (!next) return false;
      try {
        if (!storage) return false;
        storage.setItem(STORAGE_KEY, next);
      } catch { return false; }
      locale = next;
      return true;
    }
  };
}
export function mountLanguagePreview(doc, preference) {
  const menu = doc.getElementById('zyroSettingsMenu');
  const host = doc.getElementById('zyroSettingsPanels');
  if (!menu || !host || doc.getElementById('zyroLanguagePreview')) return;
  const make = (tag, text, cls) => {
    const node = doc.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const button = make('button');
  button.type = 'button';
  button.dataset.settingsTarget = 'language';
  const icon = make('span', '🌐', 'zyro-settings-glyph');
  icon.setAttribute('aria-hidden', 'true');
  const label = make('span');
  const labelText = doc.createTextNode('');
  const description = make('small');
  label.append(labelText, description);
  button.append(icon, label, make('b', '›'));
  menu.append(button);
  const pane = make('section', '', 'zyro-settings-pane');
  pane.id = 'zyroLanguagePreview';
  pane.dataset.pane = 'language';
  pane.hidden = true;
  const field = make('label', '', 'field');
  const fieldLabel = make('span');
  const select = make('select');
  for (const [value, name] of [['it','Italiano'],['en','English']]) {
    const option = make('option', name); option.value = value; option.lang = value; select.append(option);
  }
  field.append(fieldLabel, select);
  const warning = make('p', '', 'setting-description');
  const status = make('p');
  status.setAttribute('role','status');
  pane.append(field, warning, status);
  host.append(pane);

  const setText = (node,key) => {
    if (!node) return;
    node.textContent = translate(preference.locale,key);
    node.lang = preference.locale;
  };
  const render = () => {
    const lang = preference.locale;
    const t = key => translate(lang,key);
    select.value = lang;
    labelText.nodeValue = t('language');
    label.lang = lang;
    setText(description,'languageDescription');
    setText(fieldLabel,'languageLabel');
    setText(warning,'previewWarning');
    setText(doc.getElementById('zyroSettingsTitle'),'settings');
    setText(doc.getElementById('settingsDrawerBack'),'allSettings');
    doc.getElementById('profileSettingsClose')?.setAttribute('aria-label',t('closeSettings'));
    menu.setAttribute('aria-label',t('settingsSections'));
    const nav = doc.querySelector('.bottom-nav');
    nav?.setAttribute('aria-label',t('mainNav'));
    for (const [view,key] of Object.entries({home:'home',circles:'circles',modes:'modes',chats:'chats',settings:'profile'})) {
      setText(nav?.querySelector('[data-view="'+view+'"] > span:last-child'),key);
    }
    for (const key of ['help','quickSos','premium','inviteFriend','emergency','invitees','permissions','notifications','privacy','deletion','logout']) {
      const node = menu.querySelector('[data-settings-target="'+key+'"] > span:nth-child(2)');
      if (!node || node.firstChild?.nodeType !== 3) continue;
      node.firstChild.nodeValue = t(key);
      node.lang = lang;
      setText(node.querySelector('small'),key+'Desc');
    }
    if (!pane.hidden) setText(doc.getElementById('settingsDrawerHeading'),'language');
  };
  button.addEventListener('click', () => {
    if (typeof window.showProfileSettingsPane === 'function') window.showProfileSettingsPane('language');
    render();
  });
  select.addEventListener('change', () => {
    const saved = preference.set(select.value);
    render();
    setText(status,saved?'saved':'storageError');
  });
  render();
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const start = () => {
    let storage; try { storage = window.localStorage; } catch {}
    mountLanguagePreview(document,createLocalePreference(storage,navigator.languages || [navigator.language]));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
}
