import {auth,db,googleProvider} from '/dpp/dpp-firebase.js';
import {onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {collection,doc,getDoc,getDocs,query,where,setDoc,updateDoc,writeBatch,serverTimestamp,Timestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {MODES as modeKeys,RECOGNITION as recognitionKeys,LANGUAGES as languageKeys,FUNDING as fundingKeys,BILLER as billerKeys,BILL_STATUS as billStatusKeys,emptySettings,slugify,validSlug,emailDraft,publicProfile} from './model.mjs';
import {STATES,CITY_SUGGESTIONS,ORG_TYPES,ROLES,TRAINING,CLAIMS,BILLING_TEAM,CHANNELS,ASSISTANCE,PAYERS,emptyOrganization,emptyCoach,emptyRecognition,emptyBilling,migrateOnboarding,isChoice} from './onboarding.mjs';
import {t,localized,statusLabel,currentLanguage,localizeStatic,withLang,translate,authError} from './i18n.mjs';
const MODES=localized(modeKeys),RECOGNITION=localized(recognitionKeys),LANGUAGES=localized(languageKeys),FUNDING=localized(fundingKeys),BILLER=localized(billerKeys),BILL_STATUS=localized(billStatusKeys);
import {bindAuthUI} from './auth-ui.mjs';
localizeStatic();
const localAuth=bindAuthUI(auth,googleProvider);
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const demo=new URLSearchParams(location.search).get('demo')==='1';
let user=null,orgs=[],cohorts=[],participants=[],invitations=[],leads=[],leadAvailable=false,orgId='',settings=normalized(emptySettings()),tab='overview',busy=false,generation=0,inviteEmail='',messageTimer;
const tabs={overview:[t('Overview'),t('Your organization, cohorts and next steps.')],organization:[t('Organization'),t('Tell us about the organization delivering the DPP.')],recognition:[t('CDC Recognition'),t('Tell us about your current CDC recognition.')],coach:[t('Lifestyle Coach'),t('Tell us about the person coordinating or delivering the program.')],delivery:[t('Delivery Mode'),t('Tell us how you deliver or plan to deliver the program.')],billing:[currentLanguage==='en'?'Billing & Reimbursement':t('Billing & reimbursement'),t('Describe who pays, who bills and which enrollment steps remain.')],cohorts:[currentLanguage==='en'?'Cohorts & Participants':t('Cohorts & participants'),t('Create DPP cohorts and view enrolled participants.')],recruitment:[currentLanguage==='en'?'Recruitment & Landing Page':t('Recruitment & landing page'),t('Build your public organization page and review requests to join.')],invitations:[currentLanguage==='en'?'Invitations & Email':t('Invitations & email'),t('Create secure invitations and prepare personalized email drafts.')]};
const rows=s=>s.docs.map(d=>({id:d.id,...d.data()})), owned=name=>getDocs(query(collection(db,name),where('ownerUid','==',user.uid))).then(rows);
const org=()=>orgs.find(o=>o.id===orgId), dppCohorts=()=>cohorts.filter(c=>c.orgId===orgId&&c.program==='DPP'), roster=()=>participants.filter(p=>dppCohorts().some(c=>c.id===p.cohortId)), invites=()=>invitations.filter(i=>dppCohorts().some(c=>c.id===i.cohortId));
const settingRef=()=>doc(db,'users',user.uid,'dppCoachSettings',orgId), publicRef=slug=>doc(db,'dppPublicPages',slug), leadRef=()=>collection(db,'careOrgs',orgId,'dppInterest');
const urlFor=slug=>location.origin+withLang('/coaches/join/?org='+encodeURIComponent(slug)), inviteUrl=id=>location.origin+withLang('/hub/?area=patient&invite='+encodeURIComponent(id));
const emailLink=(i,language=currentLanguage)=>emailDraft(i.email,i.orgName,i.cohortTitle,location.origin+withLang('/hub/?area=patient&invite='+encodeURIComponent(i.id),language),language);
const option=(v,n,current)=>'<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(n)+'</option>';
const select=(name,label,values,current)=>'<label><span>'+esc(label)+'</span><select name="'+esc(name)+'">'+Object.entries(values).map(([v,n])=>option(v,n,current)).join('')+'</select></label>';
const field=(name,label,value='',type='text',extra='')=>'<label><span>'+esc(label)+'</span><input type="'+type+'" name="'+esc(name)+'" value="'+esc(value)+'" '+extra+'></label>';
const area=(name,label,value='',max=1000)=>'<label><span>'+esc(label)+'</span><textarea name="'+name+'" rows="3" maxlength="'+max+'">'+esc(value)+'</textarea></label>';
const checks=(name,items,selected,layout='choices-two')=>'<div class="checks '+layout+'">'+Object.entries(items).map(([k,v])=>'<label><input type="checkbox" name="'+name+'" value="'+esc(k)+'" '+(selected.includes(k)?'checked':'')+'><span>'+esc(v)+'</span></label>').join('')+'</div>';
const radios=(name,items,current,layout='choices-two')=>'<div class="answer-options '+layout+'">'+Object.entries(items).map(([k,v])=>'<label><input type="radio" name="'+esc(name)+'" value="'+esc(k)+'" '+(k===current?'checked':'')+'><span>'+esc(v)+'</span></label>').join('')+'</div>';
const question=(title,body)=>'<fieldset class="question-block"><legend>'+esc(title)+'</legend>'+body+'</fieldset>';
const fieldRow=(layout,...fields)=>'<div class="field-grid '+layout+'">'+fields.join('')+'</div>';

const card=(title,body)=>'<section class="section-card"><h2>'+esc(title)+'</h2>'+body+'</section>';
const saveBtn=label=>'<div class="actions"><button class="primary" type="submit">'+esc(label)+'</button></div>';
const form=(id,body,className='')=>'<form id="'+id+'"'+(className?' class="'+className+'"':'')+'>'+body+'</form>';
const onboardingPanel='section-card onboarding-panel';
const go=(target,label)=>'<button type="button" class="secondary" data-go="'+target+'">'+esc(label)+'</button>';
const table=(headers,rs)=>rs.length?'<div class="table-scroll"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rs.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="muted">'+esc(t("No records yet."))+'</p>';
const clean=(f,k)=>String(f.get(k)||'').trim(), checked=(f,k)=>f.getAll(k);
function notify(s,error=false){clearTimeout(messageTimer);$('#message').textContent=s;$('#message').classList.toggle('error',error);messageTimer=setTimeout(()=>$('#message').textContent='',9000);}
function errorText(e){return e.code==='permission-denied'?t('Access was not granted. Check your account or whether the new Firebase rules have been published.'):e.message||t('Unable to complete this action.');}
async function run(fn){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('#workspace button,#workspace select,#signout')];buttons.forEach(b=>b.disabled=true);try{await fn();}catch(e){notify(errorText(e),true);}finally{busy=false;buttons.forEach(b=>{if(b.id!=='publish'||leadAvailable||demo)b.disabled=false;});}}
async function save(next){const g=generation;if(!demo)await setDoc(settingRef(),{...next,updatedAt:serverTimestamp()});if(g!==generation)return;settings=next;render();notify(demo?t('Sample updated (not saved).'):t('Settings saved.'));}
function normalized(raw){const d=emptySettings();return {...d,...raw,profile:{...d.profile,...raw?.profile},...migrateOnboarding(raw),recruitment:{...d.recruitment,...raw?.recruitment}};}
async function loadOrg(){settings=normalized(emptySettings());leads=[];leadAvailable=false;if(!org())return;if(demo){settings=normalized({...emptySettings(),profile:{...emptySettings().profile,coachName:t('Sample Lifestyle Coach'),training:t('PreventT2 Lifestyle Coach')},modes:['distance','online'],recognition:{distance:{status:'preliminary',code:'SAMPLE-01'},online:{status:'applying',code:''}},languages:['en','pt'],recruitment:{...emptySettings().recruitment,slug:'sample-community',summary:t('A supportive yearlong diabetes prevention program for our community.')}});return;}const g=generation,selectedOrg=orgId,s=await getDoc(settingRef());if(g!==generation||selectedOrg!==orgId)return;if(s.exists())settings=normalized(s.data());try{const result=await getDocs(leadRef()).then(rows);if(g!==generation||selectedOrg!==orgId)return;leads=result;leadAvailable=true;}catch(e){if(e.code!=='permission-denied')throw e;}}
async function load(){const g=generation;if(!demo){const result=await Promise.all(['careOrgs','careCohorts','careEnrollments','careInvitations'].map(owned));if(g!==generation)return;[orgs,cohorts,participants,invitations]=result;}if(!org())orgId=orgs[0]?.id||'';await loadOrg();if(g===generation)render();}
function render(){if(!demo&&!user?.emailVerified)return;const current=org(),creating=!current||tab==='new-org';$('#workspace').hidden=false;$('#gate').hidden=true;$('#mode').hidden=!demo;$('#org-select').innerHTML=orgs.length?orgs.map(o=>option(o.id,o.name,orgId)).join(''):'<option value="">'+esc(t("Create an organization"))+'</option>';$('#nav').innerHTML=Object.entries(tabs).map(([k,[name]])=>'<button type="button" data-go="'+k+'" '+(k===tab?'aria-current="page"':'')+'>'+esc(name)+'</button>').join('');$('#title').textContent=!creating?tabs[tab][0]:t('Create your DPP organization');$('#subtitle').textContent=!creating?tabs[tab][1]:t('Your verified account will own this organization.');$('#view').innerHTML=creating?organizationForm():({overview,organization:organizationProfile,coach:coachProfile,recognition,delivery,cohorts:cohortView,recruitment,invitations:inviteView,billing})[tab]();for(const a of $('#view').querySelectorAll('a[href^="/"]'))a.setAttribute('href',withLang(a.getAttribute('href')));bind();}
function organizationForm(){return organizationFields(true);}
function overview(){const c=dppCohorts(),p=roster(),i=invites().filter(i=>i.status==='pending'&&i.expiresAt?.toMillis()>Date.now());return '<div class="metrics">'+[[c.length,t('DPP cohorts')],[p.filter(p=>p.status==='active').length,t('Active enrollments')],[i.length,t('Open invitations')]].map(([n,l])=>'<div class="metric"><strong>'+n+'</strong><span>'+esc(l)+'</span></div>').join('')+'</div>'+card(t('Set up your program'),'<p>'+esc(t('Complete the steps below. You can return to any section as your program grows.'))+'</p>'+[['organization',settings.organization.type&&settings.organization.city?t('Organization details added'):t('Complete organization details')],['recognition',settings.recognitionOverview.status?t('Recognition details added'):t('Add CDC recognition status')],['coach',settings.coach.name?t('Coach details added'):t('Add coach details')],['delivery',settings.modes.length?settings.modes.length+t(' delivery mode(s) selected'):t('Choose delivery modes')],['billing',settings.billing.claimsStatus?t('Billing details added'):t('Describe your funding model')],['cohorts',tabs.cohorts[1]],['recruitment',settings.recruitment.publishedSlug?t('Publication configured'):t('Prepare your landing page')],['invitations',tabs.invitations[1]]].map(([k,detail])=>'<div class="mode-row"><h3>'+esc(tabs[k][0])+'</h3><p class="small">'+esc(detail)+'</p>'+go(k,t('Open section'))+'</div>').join(''))+card(t('Program delivery'),'<p>'+esc(t('Use the partner workspace to manage lesson content, attendance and scheduled sessions. The DPP coach workspace uses the same cohort records.'))+'</p><a href="/hub/?area=partner">'+esc(t('Open partner workspace ↗'))+'</a>');}
function organizationProfile(){return organizationFields(false);}
function organizationFields(creating){
  const p=creating?emptyOrganization():settings.organization;
  return form(creating?'org-form':'organization-profile-form',
    field('orgName',t('What is the name of your organization?'),creating?'':org().name,'text','required maxlength="120" autocomplete="organization"')+
    fieldRow('',
      select('type',t('What type of organization do you represent?'),localized(ORG_TYPES),p.type),
      field('typeDetails',t('Organization type details (optional)'),p.typeDetails,'text','maxlength="120"'))+
    question(t('Where is your organization based?'),fieldRow('fields-location',
      select('state',t('State / U.S. territory'),localized(STATES),p.state),
      field('city',t('City'),p.city,'text','required maxlength="100" autocomplete="address-level2" list="city-suggestions"'),
      field('zip',t('ZIP code (optional)'),p.zip,'text','maxlength="12" autocomplete="postal-code"'))+
      '<datalist id="city-suggestions"></datalist>')+
    fieldRow('',
      field('website',t('Organization website'),p.website,'url','maxlength="200"'),
      field('email',t('Organization contact email (optional)'),p.email,'email','maxlength="254"'))+
    saveBtn(t(creating?'Create organization':'Save organization')),onboardingPanel);
}

function coachProfile(){
  const p=settings.coach;
  return form('coach-profile-form',
    question(t('Who is the primary program contact?'),fieldRow('',
      field('name',t('Full name'),p.name,'text','required maxlength="120"'),
      field('email',t('Professional email (optional)'),p.email,'email','maxlength="254"')))+
    fieldRow('',
      select('role',t('What is your role in the DPP?'),localized(ROLES),p.role),
      field('npi',t('Coach NPI (if assigned, optional)'),p.npi,'text','maxlength="10" pattern="[0-9]{10}" inputmode="numeric"'))+
    question(t('Have you completed Lifestyle Coach training?'),
      radios('trainingStatus',localized(TRAINING),p.trainingStatus,'choices-four')+
      fieldRow('fields-training',
        field('training',t('Training provider / credential'),p.training,'text','maxlength="180"'),
        field('trainingDate',t('Training completed'),p.trainingDate,'date')))+
    area('bio',t('Professional background / program focus'),p.bio,1000)+
    saveBtn(t('Save coach profile')),onboardingPanel);
}

function recognition(){
  const r=settings.recognitionOverview;
  const choices={...RECOGNITION,mixed:t('Different statuses across recognition records')};
  return form('recognition-form',
    question(t("What is your organization's current CDC recognition status?"),
      '<p class="small">'+esc(t("Select one. This is your organization's reported status for onboarding, not a verification of each modality."))+'</p>'+
      radios('status',choices,r.status))+
    fieldRow('fields-recognition',
      field('codes',t('CDC organization code(s), if assigned'),r.codes,'text','maxlength="180"'),
      field('effectiveDate',t('Recognition effective date (optional)'),r.effectiveDate,'date'),
      field('renewalDate',t('Recognition renewal date (optional)'),r.renewalDate,'date'))+
    '<div>'+area('notes',t('Recognition details (optional)'),r.notes,1000)+
      '<p class="small">'+esc(t('If you have more than one CDC recognition record, note the corresponding codes and statuses here.'))+'</p></div>'+
    '<a href="https://www.cdc.gov/diabetes-prevention/php/recognition/index.html" target="_blank" rel="noopener noreferrer">'+esc(t('CDC recognition program ↗'))+'</a>'+
    saveBtn(t('Save CDC recognition')),onboardingPanel);
}

function delivery(){
  return form('delivery-form',
    question(t('How do you deliver or plan to deliver the DPP?'),
      '<p class="small">'+esc(t('Select all that apply.'))+'</p>'+checks('modes',MODES,settings.modes))+
    question(t('What languages do you offer?'),checks('languages',LANGUAGES,settings.languages,'choices-inline'))+
    field('curriculum',t('Which curriculum do you use?'),settings.curriculum,'text','maxlength="180"')+
    saveBtn(t('Save delivery preferences')),onboardingPanel);
}

function cohortView(){const c=dppCohorts();return card(t('Create a DPP cohort'),form('cohort-form','<div class="field-grid">'+field('title',t('Cohort name'),'','text','required maxlength="140"')+field('startDate',t('Start date'),'','date')+select('language',t('Program language'),{en:t('English'),pt:t('Portuguese'),es:t('Spanish')},'en')+'</div>'+saveBtn(t('Create cohort'))))+card(t('Your DPP cohorts'),table([t('Cohort'),t('Start date'),t('Language'),t('Status'),t('Active participants')],c.map(c=>[esc(c.title),esc(c.startDate||t('Not set')),esc(LANGUAGES[c.language]||c.language),esc(statusLabel(c.status)),String(roster().filter(p=>p.cohortId===c.id&&p.status==='active').length)]))+'<div class="actions"><a href="/hub/?area=partner">'+esc(t("Manage sessions, lessons and attendance in the partner workspace ↗"))+'</a></div>')+card(t('Participants'),'<p class="small">'+esc(t("Only enrollments for DPP cohorts owned by this organization are shown. Private participant DPP check-ins are not accessible here."))+'</p>'+table([t('Participant'),t('Cohort'),t('Status'),t('Lessons completed')],roster().map(p=>[esc(p.patientLabel),esc(c.find(c=>c.id===p.cohortId)?.title),esc(statusLabel(p.status)),String(p.completedLessonIds?.length||0)+' / '+Object.keys(c.find(c=>c.id===p.cohortId)?.lessons||{}).length]))+go('invitations',t('Invite a participant')));}
function recruitment(){const r=settings.recruitment,slug=r.slug||slugify(org().name),link=validSlug(slug)?urlFor(slug):'';return card(t('Organization landing page'),form('recruitment-form','<p>'+esc(t("Choose the public page address and the information you want to share. Private recognition codes, billing details and participant lists are never included."))+'</p>'+field('slug',t('Page name'),slug,'text','required minlength="3" maxlength="50" '+(r.publishedSlug?'readonly':''))+area('summary_en',t('Public description in English'),r.summaries?.en||(!r.summaries?r.summary:''),1000)+area('summary_pt',t('Public description in Portuguese'),r.summaries?.pt||'',1000)+area('summary_es',t('Public description in Spanish'),r.summaries?.es||'',1000)+'<p class="small">'+esc(t('At least one public description is required. Other languages use the available description until you add translations.'))+'</p>'+field('publicCoach',t('Public coach name (optional)'),r.publicCoach,'text','maxlength="120"')+'<p class="small">'+esc(t("First save the draft, then publish. Your page will accept requests to join from verified UpNext accounts, not automatically enroll them."))+'</p>'+saveBtn(t('Save landing page draft')))+'<div class="preview"><div class="tagline">'+esc(t("Public page preview"))+'</div><h2>'+esc(t("Join the Diabetes Prevention Program"))+'</h2><h3>'+esc(org().name)+'</h3><p>'+esc(r.summaries?.[currentLanguage]||r.summary||t('Describe your program and the community you serve.'))+'</p><p>'+esc(settings.modes.map(m=>MODES[m]).filter(Boolean).join(' · ')||t('Delivery format to be confirmed'))+'</p><p>'+esc(settings.languages.map(l=>LANGUAGES[l]).filter(Boolean).join(' · '))+'</p>'+(r.publicCoach?'<p>'+esc(t("Coach: "))+''+esc(r.publicCoach)+'</p>':'')+'<span class="tagline">'+esc(t("Request to join"))+'</span></div>'+(link?'<code class="link-line">'+esc(link)+'</code>':'')+'<p class="small">'+esc(t("Publication: "))+''+(r.publishedSlug?t('Configured; republish to apply changes.'):t('Not published.'))+'</p><div class="actions"><button type="button" class="primary" id="publish">'+esc(t("Publish / update page"))+'</button>'+(r.publishedSlug?'<a class="secondary button-link" target="_blank" rel="noopener noreferrer" href="'+esc(urlFor(r.publishedSlug))+'">'+esc(t("Open public page"))+'</a><button type="button" class="secondary" id="unpublish">'+esc(t("Unpublish"))+'</button>':'')+'</div><p class="notice">'+esc(t("Public recruitment requires the dedicated Firestore rules. No public link is active until publishing succeeds. Custom subdomains are a later DNS/routing integration."))+'</p>')+card(t('Requests to join'),(!leadAvailable&&!demo?'<p class="notice">'+esc(t("Recruitment intake is not connected yet. The new Firestore rules must be deployed."))+'</p>':'')+table([t('Name'),t('Email'),t('Status'),t('Next step')],leads.map(l=>[esc(l.name),esc(l.email),esc(statusLabel(l.status)),l.status==='withdrawn'?t('Withdrawn'):'<button type="button" class="text-btn" data-lead="'+esc(l.id)+'">'+esc(t("Prepare invitation"))+'</button>'])));}
function inviteView(){const c=dppCohorts().filter(c=>c.status==='active');return card(t('Create an invitation'),c.length?form('invite-form',select('cohortId',t('DPP cohort'),Object.fromEntries(c.map(c=>[c.id,c.title])),c[0].id)+field('email',t('Participant email'),inviteEmail,'email','required maxlength="254" autocomplete="off"')+'<p class="small">'+esc(t("The link works only for this verified email address and expires in seven days. Preparing an email opens your email app; it does not send automatically."))+'</p>'+saveBtn(t('Create secure invitation'))):'<p>'+esc(t("Create an active cohort before inviting participants."))+'</p>'+go('cohorts',t('Create a cohort')))+card(t('Invitation history'),table([t('Email'),t('Cohort'),t('Status'),t('Email')],invites().map(i=>{const active=i.status==='pending'&&i.expiresAt?.toMillis()>Date.now();return[esc(i.email),esc(i.cohortTitle),esc(statusLabel(i.status==='pending'&&!active?'expired':i.status)),active?'<label>'+esc(t('Invitation language'))+'<select data-email-language="'+esc(i.id)+'">'+Object.entries({en:'English',pt:'Português',es:'Español'}).map(([v,n])=>option(v,n,currentLanguage)).join('')+'</select></label><a data-email-draft="'+esc(i.id)+'" href="'+esc(emailLink(i))+'">'+esc(t("Prepare email"))+'</a><br><button type="button" class="text-btn" data-copy="'+esc(i.id)+'">'+esc(t("Copy link"))+'</button><br><button type="button" class="text-btn" data-cancel="'+esc(i.id)+'">'+esc(t("Cancel"))+'</button>':'—'];})));}
function billing(){
  const b=settings.billing;
  const now={...FUNDING,not_funded:t('Not yet funded / not launched')};
  const planned={...FUNDING,undecided:t('Not decided yet')};
  const payerRows=Object.entries(PAYERS).map(([key,name])=>{
    const payer=b.payerEnrollment?.[key]||{};
    return [esc(t(name)),
      select('payerStatus_'+key,t('Enrollment status'),{'':t('Select an option'),...BILL_STATUS},payer.status||''),
      field('payerPlans_'+key,t('Plan names and states (optional)'),payer.plans||'','text','maxlength="200"')];
  });
  return form('billing-form',
    '<div><h2>'+esc(t('Billing questionnaire'))+'</h2><p class="small">'+esc(t('This is a private onboarding questionnaire, not an application to a payer. Answer based on your current operations.'))+'</p></div>'+
    fieldRow('funding-grid',
      question(t('How is your DPP funded today?'),checks('fundingCurrent',now,b.fundingCurrent||[],'choices-one')),
      question(t('Which funding sources are you planning to use?'),checks('fundingPlanned',planned,b.fundingPlanned||[],'choices-one')))+
    question(t('Do you currently submit insurance claims for the DPP?'),radios('claimsStatus',localized(CLAIMS),b.claimsStatus,'choices-inline'))+
    '<section class="billing-group"><h2>'+esc(t('Payer enrollment / credentialing'))+'</h2>'+
      question(t('What is your DPP-specific enrollment status with each payer?'),
        '<p class="small">'+esc(t('Enrollment is different from CDC recognition and may depend on the payer, state and delivery mode.'))+'</p>'+
        '<div class="payer-table">'+table([t('Payer category'),t('Enrollment status'),t('Plan names and states (optional)')],payerRows)+'</div>')+
      field('organizationNpi',t('Organization billing NPI (if assigned, optional)'),b.organizationNpi,'text','maxlength="10" pattern="[0-9]{10}" inputmode="numeric"')+'</section>'+
    '<div class="billing-group">'+question(t('Who currently prepares and submits your insurance claims?'),
      radios('team',localized(BILLING_TEAM),b.team,'choices-inline')+
      fieldRow('fields-three',
        field('agency',t('Billing agency or provider name (optional)'),b.agency,'text','maxlength="180"'),
        field('contactName',t('Billing contact name (optional)'),b.contactName,'text','maxlength="120"'),
        field('contactEmail',t('Billing contact email (optional)'),b.contactEmail,'email','maxlength="254"')))+ '</div>'+
    question(t('How do you submit claims today?'),radios('channel',localized(CHANNELS),b.channel))+
    question(t('What would you like UpNext Care to help with?'),checks('assistance',localized(ASSISTANCE),b.assistance||[]))+
    '<div>'+area('notes',t('Operational notes (no patient identifiers or financial account details)'),b.notes,1000)+
      '<p class="small">'+esc(t('Private answers are for program planning only. Do not enter SSNs, tax IDs, bank details or patient data. No claims or payer enrollment are submitted.'))+'</p></div>'+
    saveBtn(t('Save billing questionnaire')),onboardingPanel)+card(t('Official enrollment references'),'<p><a href="https://www.cms.gov/medicare/cms-forms/cms-forms/cms-forms-items/cms20134" target="_blank" rel="noopener noreferrer">'+esc(t('CMS-20134: Medicare MDPP supplier enrollment'))+' ↗</a></p><p><a href="https://www.emedny.org/info/ProviderEnrollment/NDPP/index.aspx" target="_blank" rel="noopener noreferrer">'+esc(t('New York Medicaid NDPP enrollment'))+' ↗</a></p><p><a href="/providers/">'+esc(t('Open reimbursement pilot ↗'))+'</a></p>');}
function bind(){const submit=(id,fn)=>{const el=$('#'+id);if(el)el.onsubmit=e=>{e.preventDefault();const f=new FormData(el);run(()=>fn(f));};};document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{tab=b.dataset.go;render();$('#title').focus();});$('#new-org').onclick=()=>{tab='new-org';render();$('#title').focus();};$('#org-select').onchange=e=>run(async()=>{orgId=e.target.value;tab='overview';inviteEmail='';await loadOrg();render();});$('#refresh').onclick=()=>run(load);
function readOrganization(f){const name=clean(f,'orgName'),p=Object.fromEntries(Object.keys(emptyOrganization()).map(k=>[k,clean(f,k)]));if(!name)throw Error(t('Add the organization name.'));if(!isChoice(ORG_TYPES,p.type)||!isChoice(STATES,p.state)||!p.city)throw Error(t('Choose your organization type, state and city.'));return {name,p};}
const stateField=$('#view [name=state]'),cityList=$('#city-suggestions');if(stateField&&cityList){const update=()=>{cityList.replaceChildren(...(CITY_SUGGESTIONS[stateField.value]||[]).map(city=>{const o=document.createElement('option');o.value=city;return o;}));};stateField.onchange=update;update();}
submit('org-form',async f=>{const {name,p}=readOrganization(f),ref=demo?{id:'sample-'+Date.now()}:doc(collection(db,'careOrgs')),next=normalized({...emptySettings(),organization:p});if(!demo){const batch=writeBatch(db);batch.set(ref,{ownerUid:user.uid,name,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});batch.set(doc(db,'users',user.uid,'dppCoachSettings',ref.id),{...next,updatedAt:serverTimestamp()});await batch.commit();}orgs.push({id:ref.id,name});orgId=ref.id;tab='recognition';settings=next;leads=[];leadAvailable=false;if(!demo)await loadOrg();render();$('#title').focus();notify(demo?t('Sample updated (not saved).'):t('Settings saved.'));});
submit('organization-profile-form',async f=>{const {name,p}=readOrganization(f);if(name!==org().name){if(!demo)await updateDoc(doc(db,'careOrgs',orgId),{name,updatedAt:serverTimestamp()});org().name=name;}await save({...settings,organization:p});});
submit('coach-profile-form',async f=>{const p=Object.fromEntries(Object.keys(emptyCoach()).map(k=>[k,clean(f,k)]));if(!p.name)throw Error(t('Add your name.'));await save({...settings,coach:p});});

submit('recognition-form',async f=>{const r=Object.fromEntries(Object.keys(emptyRecognition()).map(k=>[k,clean(f,k)]));if(!isChoice({...RECOGNITION,mixed:'mixed'},r.status))throw Error(t('Select a recognition status.'));await save({...settings,recognitionOverview:r});});
submit('delivery-form',async f=>{const modes=checked(f,'modes'),languages=checked(f,'languages');if(!modes.length||!languages.length)throw Error(t('Select at least one delivery mode and language.'));await save({...settings,modes,languages,curriculum:clean(f,'curriculum')});});
submit('cohort-form',async f=>{const title=clean(f,'title');if(!title)throw Error(t('Add a cohort name.'));const data={ownerUid:user?.uid||'sample',orgId,title,program:'DPP',language:clean(f,'language'),startDate:clean(f,'startDate'),status:'active',lessons:{},createdAt:serverTimestamp(),updatedAt:serverTimestamp()};const ref=demo?{id:'sample-'+Date.now()}:doc(collection(db,'careCohorts'));if(!demo)await setDoc(ref,data);cohorts.push({id:ref.id,...data});render();notify(t('Cohort created.'));});
submit('recruitment-form',async f=>{const slug=clean(f,'slug');if(!validSlug(slug))throw Error(t('Use 3–50 lowercase letters, numbers and hyphens.'));await save({...settings,recruitment:{...settings.recruitment,slug,summaries:Object.fromEntries(['en','pt','es'].map(l=>[l,clean(f,'summary_'+l)])),summary:clean(f,'summary_en')||clean(f,'summary_pt')||clean(f,'summary_es'),publicCoach:clean(f,'publicCoach')}});});
if($('#publish')&&!leadAvailable&&!demo){$('#publish').disabled=true;$('#publish').title=t('Recruitment publication is unavailable until Firebase access rules are activated.');}
if($('#publish'))$('#publish').onclick=()=>run(async()=>{if(demo)throw Error(t('Sample workspace cannot publish.'));const r=settings.recruitment,slug=r.slug;if(!validSlug(slug)||!r.summary.trim()||!settings.modes.length||!settings.languages.length)throw Error(t('Save a page name, public description, delivery modes and languages first.'));if(r.publishedSlug&&r.publishedSlug!==slug)throw Error(t('Unpublish the previous address before changing it.'));const next={...settings,recruitment:{...r,publishedSlug:slug}},g=generation,batch=writeBatch(db);batch.set(publicRef(slug),{...publicProfile(settings,org()),updatedAt:serverTimestamp()});batch.set(settingRef(),{...next,updatedAt:serverTimestamp()});await batch.commit();if(g!==generation)return;settings=next;render();notify(t('Public page published.'));});
if($('#unpublish'))$('#unpublish').onclick=()=>run(async()=>{if(demo)return;const r=settings.recruitment;if(!r.publishedSlug)return;const next={...settings,recruitment:{...r,publishedSlug:''}},g=generation,batch=writeBatch(db);batch.update(publicRef(r.publishedSlug),{active:false,updatedAt:serverTimestamp()});batch.set(settingRef(),{...next,updatedAt:serverTimestamp()});await batch.commit();if(g!==generation)return;settings=next;render();notify(t('Public page unpublished. Existing requests remain private.'));});
document.querySelectorAll('[data-lead]').forEach(b=>b.onclick=()=>{const l=leads.find(l=>l.id===b.dataset.lead);if(!l||l.status==='withdrawn')return;inviteEmail=l.email;tab='invitations';render();});
submit('invite-form',async f=>{if(demo)throw Error(t('Sample mode does not create real invitations.'));const c=dppCohorts().find(c=>c.id===clean(f,'cohortId')&&c.status==='active'),email=clean(f,'email').toLowerCase();if(!c||!email)throw Error(t('Choose a cohort and valid email.'));const ref=doc(collection(db,'careInvitations'));const data={ownerUid:user.uid,orgId,cohortId:c.id,cohortTitle:c.title,orgName:org().name,program:'DPP',email,status:'pending',expiresAt:Timestamp.fromMillis(Date.now()+7*86400000-60000),createdAt:serverTimestamp()};await setDoc(ref,data);invitations.push({id:ref.id,...data});inviteEmail='';render();notify(t('Invitation created. Select Prepare email to review and send it.'));});
document.querySelectorAll('[data-email-language]').forEach(s=>s.onchange=()=>{const i=invites().find(i=>i.id===s.dataset.emailLanguage),a=[...document.querySelectorAll('[data-email-draft]')].find(a=>a.dataset.emailDraft===s.dataset.emailLanguage);if(i&&a)a.href=emailLink(i,s.value);});
document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>run(async()=>{await navigator.clipboard.writeText(inviteUrl(b.dataset.copy));notify(t('Secure invitation link copied.'));}));
document.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>run(async()=>{if(demo)return;const i=invites().find(i=>i.id===b.dataset.cancel);if(!i||i.status!=='pending')return;await updateDoc(doc(db,'careInvitations',i.id),{status:'cancelled'});i.status='cancelled';render();notify(t('Invitation cancelled.'));}));

submit('billing-form',async f=>{const b={...settings.billing};for(const k of ['claimsStatus','team','agency','contactName','contactEmail','channel','organizationNpi','notes'])b[k]=clean(f,k);for(const k of ['fundingCurrent','fundingPlanned','assistance'])b[k]=checked(f,k);b.payerEnrollment=Object.fromEntries(Object.keys(PAYERS).map(k=>[k,{status:clean(f,'payerStatus_'+k),plans:clean(f,'payerPlans_'+k)}]));await save({...settings,billing:b});});}
$('#signout').onclick=()=>signOut(auth);
if(demo){orgs=[{id:'sample',name:t('Sample Community Health')}];cohorts=[{id:'sample-cohort',orgId:'sample',title:t('Spring DPP'),program:'DPP',language:'en',startDate:'2027-03-01',status:'active',lessons:{}}];participants=[{cohortId:'sample-cohort',patientLabel:t('Sample participant'),status:'active',completedLessonIds:[]}];orgId='sample';loadOrg().then(render);}else onAuthStateChanged(auth,async next=>{const g=++generation;user=null;$('#workspace').hidden=true;$('#gate').hidden=false;$('#view').replaceChildren();$('#signout').hidden=!next;localAuth.setUser(next);orgs=[];cohorts=[];participants=[];invitations=[];leads=[];orgId='';settings=normalized(emptySettings());if(!next)return;try{await next.reload();if(g!==generation)return;localAuth.setUser(next);if(!next.emailVerified){notify(t('Please verify your email before continuing.'),true);return;}await next.getIdToken(true);if(g!==generation)return;user=next;await load();if(g!==generation)return;}catch(e){if(g===generation)notify(errorText(e),true);}});
