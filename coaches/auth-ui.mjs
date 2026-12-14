import {signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,updateProfile,sendEmailVerification,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {t,currentLanguage,authError} from './i18n.mjs';
export function bindAuthUI(auth,googleProvider){const $=s=>document.querySelector(s),form=$('#local-auth-form'),signup=$('#local-signup'),nameLabel=$('#local-name-label'),submit=$('#local-auth-submit');let creating=false,busy=false;
auth.languageCode=currentLanguage;
const message=(s,error=false)=>{const el=$('#local-auth-message');el.textContent=s;el.classList.toggle('error',error);};
const setUser=user=>{$('#coach-auth').hidden=!!user;$('#coach-verify').hidden=!user||user.emailVerified;if(user?.emailVerified)message('');};
async function run(fn){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('#coach-auth button,#coach-verify button')];buttons.forEach(b=>b.disabled=true);try{await fn();}catch(e){message(authError(e),true);}finally{busy=false;buttons.forEach(b=>b.disabled=false);}}
signup.onclick=()=>{creating=!creating;nameLabel.hidden=!creating;form.elements.name.required=creating;form.elements.password.autocomplete=creating?'new-password':'current-password';signup.textContent=t(creating?'I already have an account':'Create an account');submit.textContent=t(creating?'Create an account':'Sign in');};
$('#local-google').onclick=()=>run(()=>signInWithPopup(auth,googleProvider));
form.onsubmit=e=>{e.preventDefault();const data=new FormData(form),email=String(data.get('email')||'').trim(),password=String(data.get('password')||'');run(async()=>{if(creating){const result=await createUserWithEmailAndPassword(auth,email,password);const name=String(data.get('name')||'').trim();if(name)await updateProfile(result.user,{displayName:name});await sendEmailVerification(result.user,{url:location.href,handleCodeInApp:false});message(t('Verification email sent. Check your inbox, then refresh.'));}else await signInWithEmailAndPassword(auth,email,password);});};
$('#local-reset').onclick=()=>run(async()=>{const email=form.elements.email.value.trim();if(!email||!form.elements.email.checkValidity()){message(t('Enter your email first.'),true);return;}await sendPasswordResetEmail(auth,email);message(t('Password reset email requested. Check your inbox.'));});
$('#local-send-verify').onclick=()=>run(async()=>{if(!auth.currentUser)return;await sendEmailVerification(auth.currentUser,{url:location.href,handleCodeInApp:false});message(t('Verification email sent. Check your inbox, then refresh.'));});
$('#local-verify-refresh').onclick=()=>location.reload();
return {setUser,message};}
