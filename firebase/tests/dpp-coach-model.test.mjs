import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptySettings,slugify,validSlug,publicProfile,emailDraft,MODES,RECOGNITION} from '../../coaches/model.mjs';
test('official modes and recognition levels are represented',()=>{assert.equal(Object.keys(MODES).length,4);for(const key of ['pending','preliminary','full','full_plus'])assert.ok(RECOGNITION[key]);});
test('slug validation and draft generation',()=>{assert.equal(slugify('São Paulo Health!'),'sao-paulo-health');assert.ok(validSlug('abc'));assert.ok(!validSlug('../abc'));assert.ok(!validSlug('ab-'));});
test('public profile excludes private billing, orgcode, and coach credentials',()=>{const s=emptySettings();s.billing.organizationNpi='1234567890';s.profile.training='Private';s.recognition.online={code:'private'};s.modes=['online'];s.recruitment.summary='A sample';const p=publicProfile(s,{id:'org',name:'Org'});assert.deepEqual(Object.keys(p).sort(),['active','coach','languages','modes','name','orgId','summary']);assert.ok(!JSON.stringify(p).includes('Private'));});
test('email draft encodes subject and secure invitation URL',()=>{const url='https://upnextcare.com/hub/?area=patient&invite=abc';const result=emailDraft('test@example.test','Org','Cohort',url);assert.ok(result.startsWith('mailto:test%40example.test?subject='));assert.ok(decodeURIComponent(result).includes(url));});
