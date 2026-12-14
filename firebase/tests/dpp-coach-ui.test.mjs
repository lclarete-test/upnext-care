import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {fileURLToPath,pathToFileURL} from 'node:url';import {join} from 'node:path';import {JSDOM} from 'jsdom';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('coach demo renders the separate onboarding forms in all three languages',async()=>{for(const lang of ['en','pt','es']){const runtime=mkdtempSync(join(root,'firebase/.coach-ui-'));const dom=new JSDOM(readFileSync(join(root,'coaches/index.html'),'utf8'),{url:'https://upnextcare.com/coaches/?demo=1&lang='+lang});try{
 for(const n of ['window','document','location','navigator','FormData'])Object.defineProperty(globalThis,n,{value:dom.window[n],configurable:true});
 for(const n of ['model.mjs','i18n.mjs','onboarding.mjs'])writeFileSync(join(runtime,n),readFileSync(join(root,'coaches',n),'utf8'));
 writeFileSync(join(runtime,'fixture.mjs'),"export const auth={};export const db={};export const googleProvider={};export const onAuthStateChanged=()=>{};export const signOut=()=>{};export const collection=()=>{};export const doc=()=>{};export const getDoc=()=>{};export const getDocs=()=>{};export const query=()=>{};export const where=()=>{};export const setDoc=()=>{};export const updateDoc=()=>{};export const writeBatch=()=>{};export const serverTimestamp=()=>null;export const Timestamp={};");
 writeFileSync(join(runtime,'auth-ui.mjs'),"export const bindAuthUI=()=>({setUser(){}});");
 const source=readFileSync(join(root,'coaches/coach.js'),'utf8').replace("'/dpp/dpp-firebase.js'","'./fixture.mjs'").replace(/'https:\/\/www\.gstatic\.com\/firebasejs\/11\.10\.0\/firebase-(auth|firestore)\.js'/g,"'./fixture.mjs'");
 writeFileSync(join(runtime,'coach.mjs'),source);await import(pathToFileURL(join(runtime,'coach.mjs')).href);await new Promise(r=>setImmediate(r));
 const $=s=>document.querySelector(s),go=key=>$('[data-go="'+key+'"]').click();
 assert.equal(document.documentElement.lang,lang);assert.ok(!$('#workspace').hidden);
 go('organization');assert.ok($('#organization-profile-form'));assert.ok($('select[name=state]'));assert.ok($('select[name=type]'));assert.ok($('input[name=city]'));assert.ok(!$('input[name=coachName]'));$('select[name=state]').value='NY';$('select[name=state]').dispatchEvent(new window.Event('change'));assert.ok($('#city-suggestions option[value=Brooklyn]'));
 go('coach');assert.ok($('#coach-profile-form'));assert.ok(!$('select[name=state]'));
 go('recognition');assert.ok($('#recognition-form input[type=radio][name=status]'));assert.ok(!$('[name=modes]'));
 go('delivery');const mode=$('#delivery-form input[type=checkbox][name=modes]');assert.ok(mode);mode.click();assert.ok(!$('[name=status]'));assert.equal(document.querySelectorAll('#delivery-form input[name=modes]').length,4);
 go('billing');assert.ok($('[name=fundingCurrent]'));assert.ok($('[name=fundingPlanned]'));assert.ok($('[name=claimsStatus]'));assert.ok($('[name=payerStatus_medicare]'));assert.ok($('[name=team]'));assert.ok($('[name=assistance]'));assert.equal(document.querySelectorAll('#billing-form fieldset.question-block').length,7);
 }finally{dom.window.close();rmSync(runtime,{recursive:true,force:true});}}});
