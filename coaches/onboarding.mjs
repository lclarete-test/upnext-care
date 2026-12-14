// Stable field values are independent of display language.
export const STATES=Object.fromEntries([['','Select an option'],...Object.entries({AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',AS:'American Samoa',GU:'Guam',MP:'Northern Mariana Islands',PR:'Puerto Rico',VI:'U.S. Virgin Islands',OTHER:'Outside the United States'})]);
export const ORG_TYPES={'':'Select an option',cbo:'Community-based organization / nonprofit',faith:'Church / faith-based organization',hospital:'Hospital / health system',clinic:'Clinic / physician practice',fqhc:'Federally qualified health center (FQHC)',government:'Public health department / government',education:'University / educational institution',employer:'Employer / workplace wellness program',insurer:'Health plan / insurer',independent:'Independent coach / sole proprietor',company:'For-profit wellness company',other:'Other organization'};
export const ROLES={'':'Select an option',coach:'Lifestyle Coach',coordinator:'Program coordinator',director:'Program director',admin:'Organization administrator',other:'Other role'};
export const TRAINING={yes:'Yes',no:'No',progress:'In progress',unknown:'Not sure'};
export const CLAIMS={yes:'Yes, currently billing',preparing:'No, preparing to bill',no:'No, we do not plan to bill insurance',unknown:'Not sure'};
export const BILLING_TEAM={own:'Our own billing team',agency:'External billing agency',provider:'Partner provider submits claims',none:'No billing process yet',unknown:'Not sure'};
export const CHANNELS={portal:'Payer portal',clearinghouse:'Clearinghouse / billing software',partner:'Through a billing partner',paper:'Paper / other',none:'Not submitting claims',unknown:'Not sure'};
export const ASSISTANCE={credentialing:'Provider enrollment / credentialing guidance',eligibility:'Eligibility and coverage workflow',documentation:'Billing documentation and reporting',claims:'Claims preparation / submission support',payments:'Payment and denial tracking',none:'No billing support needed'};
export const PAYERS={medicare:'Medicare MDPP supplier',medicaid:'Medicaid NDPP',commercial:'Commercial health plans'};
export const emptyOrganization=()=>({type:'',typeDetails:'',state:'',city:'',zip:'',website:'',email:''});
export const emptyCoach=()=>({name:'',role:'',email:'',trainingStatus:'',training:'',trainingDate:'',npi:'',bio:''});
export const emptyRecognition=()=>({status:'',codes:'',effectiveDate:'',renewalDate:'',notes:''});
export const emptyBilling=()=>({fundingCurrent:[],fundingPlanned:[],claimsStatus:'',payerEnrollment:{},team:'',agency:'',contactName:'',contactEmail:'',channel:'',assistance:[],organizationNpi:'',notes:''});
const oldState=v=>{const s=String(v||'').trim();return Object.keys(STATES).find(k=>k===s.toUpperCase()||STATES[k].toLowerCase()===s.toLowerCase())||'';};
export function migrateOnboarding(raw={}){
 const p=raw.profile||{}, legacy=raw.recognition||{}, old=raw.billing||{}, records=Object.entries(legacy).filter(([,v])=>v&&typeof v==='object'&&v.status), statuses=[...new Set(records.map(([,v])=>v.status))], oldRole=Object.keys(ROLES).find(k=>ROLES[k]===p.role)||'';
 const rec=records.length?{status:statuses.length===1?statuses[0]:'mixed',codes:[...new Set(records.map(([,v])=>v.code).filter(Boolean))].join(', '),notes:records.map(([k,v])=>k+': '+v.status+(v.code?' ('+v.code+')':'')).join('\n')}:{}; 
 return {
 organization:{...emptyOrganization(),state:oldState(p.state),website:p.website||'',...raw.organization},
 coach:{...emptyCoach(),name:p.coachName||'',role:oldRole,training:p.training||'',trainingDate:p.trainingDate||'',bio:p.bio||'',...raw.coach},
 recognitionOverview:{...emptyRecognition(),...rec,...raw.recognitionOverview},
 billing:{...old,...emptyBilling(),organizationNpi:old.organizationNpi||'',notes:old.notes||'',payerEnrollment:Object.fromEntries(Object.entries(old.details||{}).filter(([k])=>k in PAYERS).map(([k,v])=>[k,{status:v.enrollment||'',plans:[v.payer,v.state].filter(Boolean).join(' / ')}])),...old}
 };
}
export const isChoice=(map,key)=>Object.prototype.hasOwnProperty.call(map,key)&&key!=='';
