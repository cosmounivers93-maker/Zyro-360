import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLocale, resolveLocale, translate, createLocalePreference, STORAGE_KEY } from '../public/zyro-locale-preview.mjs';
test('supported locale normalization and fallback', () => {
  assert.equal(normalizeLocale('en-US'),'en');
  assert.equal(normalizeLocale('it_IT'),'it');
  assert.equal(normalizeLocale('fr-FR'),null);
  assert.equal(resolveLocale('it',['en-GB']),'it');
  assert.equal(resolveLocale(null,['fr','en-US']),'en');
  assert.equal(resolveLocale(null,['de']),'it');
});
test('translations preserve the existing identifiers', () => {
  assert.equal(translate('en','circles'),'Circles');
  assert.equal(translate('it','circles'),'Cerchie');
  assert.equal(translate('xx','circles'),'Cerchie');
  assert.equal(translate('en','unknown-key'),'unknown-key');
});
test('preference is persisted and reloaded without modifying other settings', () => {
  const values = new Map([['gps','enabled']]);
  const storage = { getItem: key => values.get(key), setItem: (key,value) => values.set(key,value) };
  const preference = createLocalePreference(storage,['it']);
  assert.equal(preference.set('en-GB'),true);
  assert.equal(values.get(STORAGE_KEY),'en');
  assert.equal(values.get('gps'),'enabled');
  assert.equal(createLocalePreference(storage,['it']).locale,'en');
  assert.equal(preference.set('invalid'),false);
  assert.equal(preference.locale,'en');
});
test('failed storage writes leave the active locale unchanged', () => {
  const storage = { getItem: () => null, setItem: () => { throw Error('unavailable'); } };
  const preference = createLocalePreference(storage,['it']);
  assert.equal(preference.set('en'),false);
  assert.equal(preference.locale,'it');
});
