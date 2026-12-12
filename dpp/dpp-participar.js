import {
  auth,
  createEmailAccount,
  loginWithEmail,
  loginWithGoogle,
  loginWithFacebook,
  sendVerification,
  sendReset,
  saveEnrollment,
  getProfile,
  logout,
  authMessage
} from './dpp-firebase.js';

const track = (event, parameters = {}) => window.gtag?.('event', event, parameters);

const steps = [...document.querySelectorAll('.form-step')];
const bars = [...document.querySelectorAll('.stepper span')];
let current = 0;
let lastScreen = null;

const eligibilityPanel = document.getElementById('eligibility-panel');
const loginPanel = document.getElementById('login-panel');

function showAccessMode(mode, emphasize = false) {
  const login = mode === 'login';
  document.querySelector('.access-head').hidden=login;
  eligibilityPanel.hidden = login;
  loginPanel.hidden = !login;
  if (login && emphasize) {
    loginPanel.classList.remove('attention');
    requestAnimationFrame(() => loginPanel.classList.add('attention'));
    setTimeout(() => loginPanel.classList.remove('attention'), 1400);
    setTimeout(() => document.getElementById('login-google')?.focus({ preventScroll: true }), 450);
  }
  document.getElementById('participar').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.getElementById('show-login').addEventListener('click', () => {
  history.replaceState(null, '', '#entrar');
  showAccessMode('login', true);
});
document.getElementById('show-eligibility').addEventListener('click', () => {
  history.replaceState(null, '', '#participar');
  showAccessMode('eligibility');
});
window.addEventListener('hashchange', () => showAccessMode(location.hash === '#entrar' ? 'login' : 'eligibility', location.hash === '#entrar'));
if (location.hash === '#entrar') showAccessMode('login', true);

function showStep(number) {
  current = number;
  steps.forEach((step, index) => step.classList.toggle('active', index === number));
  bars.forEach((bar, index) => bar.classList.toggle('active', index <= number));
  document.getElementById('participar').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function message(id, text, good = false) {
  const element = document.getElementById(id);
  element.textContent = text;
  element.classList.toggle('show', Boolean(text));
  element.classList.toggle('good', good);
  element.classList.toggle('bad', !good);
}

function setBusy(button, busy, label) {
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.disabled = busy;
  button.textContent = busy ? label : button.dataset.label;
}

function bmi() {
  const weight = Number(document.getElementById('q-weight').value);
  const height = Number(document.getElementById('q-height').value);
  const kg = document.getElementById('q-weight-unit').value === 'lb' ? weight * .45359237 : weight;
  const meters = document.getElementById('q-height-unit').value === 'in' ? height * .0254 : height / 100;
  return kg / (meters * meters);
}

function enrollmentData(user) {
  const name = document.getElementById('q-name').value.trim();
  const contactEmail = document.getElementById('q-email').value.trim().toLowerCase();
  const zipCode = document.getElementById('q-zip').value.trim();
  const registration = {
    cadastro_id: crypto.randomUUID(),
    data_hora: new Date().toISOString(),
    screener_id: lastScreen.screener_id,
    status: 'Novo contato',
    nome_completo: name,
    email: user.email,
    email_contato: contactEmail,
    telefone: document.getElementById('q-phone').value.trim(),
    zip_code: zipCode,
    idioma_preferido: window.DPPLanguage?.language || 'pt',
    forma_contato: document.getElementById('q-phone').value.trim() ? 'E-mail e WhatsApp' : 'E-mail',
    formato_programa: 'Online',
    disponibilidade: '',
    necessidade_acessibilidade: '',
    exame_informado: document.querySelector('[name="q-lab"]:checked').value,
    tipo_exame: document.getElementById('q-lab-type').value,
    resultado_exame: document.getElementById('q-lab-result').value.trim(),
    consentimento_contato: 'Sim'
  };
  const profile = {
    name,
    contactEmail,
    phone: registration.telefone,
    zipCode
  };
  return { profile, registration };
}

function registrationIssue(id,en,es,pt){const language=window.DPPLanguage?.language||'en';message('q-error-1',({en,es,pt})[language]);document.getElementById(id)?.focus();return false;}
function validateEnrollment(requirePassword=false){message('q-error-1','');if(!document.getElementById('q-zip').value.trim())return registrationIssue('q-zip','Enter your ZIP Code.','Introduce tu código postal.','Informe seu ZIP Code.');if(!document.getElementById('q-consent').checked)return registrationIssue('q-consent','Confirm your authorization to register.','Confirma tu autorización para registrarte.','Confirme a autorização para se cadastrar.');if(!requirePassword)return true;if(!document.getElementById('q-name').value.trim())return registrationIssue('q-name','Enter your full name.','Introduce tu nombre completo.','Informe seu nome completo.');const email=document.getElementById('q-email');if(!email.value.trim()||!email.validity.valid)return registrationIssue('q-email','Enter a valid email address.','Introduce un correo válido.','Informe um e-mail válido.');if(document.getElementById('q-password').value.length<6)return registrationIssue('q-password','Create a password with at least 6 characters.','Crea una contraseña de al menos 6 caracteres.','Crie uma senha com pelo menos 6 caracteres.');return true;}

document.getElementById('calculate').addEventListener('click', () => {
  message('q-error-0', '');
  const age = Number(document.getElementById('q-age').value);
  const weight = Number(document.getElementById('q-weight').value);
  const height = Number(document.getElementById('q-height').value);
  if (!age || !weight || !height) {
    message('q-error-0', 'Preencha idade, peso e altura para continuar.');
    return;
  }
  const asian = document.querySelector('[name="q-asian"]:checked').value === 'sim';
  const value = bmi();
  const threshold = asian ? 23 : 25;
  const eligible = value >= threshold;
  lastScreen = {
    screener_id: crypto.randomUUID(),
    data_hora: new Date().toISOString(),
    idade: age,
    peso: weight,
    unidade_peso: document.getElementById('q-weight-unit').value,
    altura: height,
    unidade_altura: document.getElementById('q-height-unit').value,
    identifica_asiatico: asian ? 'Sim' : 'Não',
    imc: Number(value.toFixed(1)),
    limite_imc: threshold,
    elegivel: eligible ? 'Sim' : 'Não',
    origem: '/dpp/'
  };
  document.getElementById('bmi-result').innerHTML = `Seu IMC calculado é <strong>${value.toFixed(1)}</strong>.`;
  document.getElementById('eligible-copy').hidden = !eligible;
  document.getElementById('not-eligible-copy').hidden = eligible;
  track('dpp_screener_completed');
  showStep(1);
});

document.querySelectorAll('[data-back]').forEach(button => button.addEventListener('click', () => showStep(0)));

document.getElementById('qualification-form').addEventListener('submit', async event => {
  event.preventDefault();if(current!==1){if(current===0)document.getElementById('calculate').click();return;}
  if (!validateEnrollment(true)) return;
  const button = document.getElementById('register');
  setBusy(button, true, 'Criando acesso…');
  try {
    const name = document.getElementById('q-name').value.trim();
    const email = document.getElementById('q-email').value.trim().toLowerCase();
    const password = document.getElementById('q-password').value;
    let user;try{user=await createEmailAccount(email,password,name);}catch(error){if(error.code!=='auth/email-already-in-use')throw error;user=(await loginWithEmail(email,password)).user;}
    const { profile, registration } = enrollmentData(user);
    await saveEnrollment(user, profile, lastScreen, registration);
    try{await window.UpNextForms?.mirrorEnrollment(lastScreen,registration);}catch{}
    await sendVerification(user);
    await logout();
    track('sign_up', { method: 'email' });
    document.getElementById('registration-result').innerHTML = '<strong>Cadastro recebido.</strong><br>Enviamos um link de confirmação para o seu e-mail. Confirme o endereço e depois entre no programa.';
    showStep(2);
  } catch (error) {
    message('q-error-1', authMessage(error));
  } finally {
    setBusy(button, false, '');
  }
});

document.getElementById('register-google').addEventListener('click', async event => {
  if (!validateEnrollment(false)) return;
  const button = event.currentTarget;
  setBusy(button, true, 'Abrindo o Google…');
  try {
    const credential = await loginWithGoogle();
    if(!document.getElementById('q-name').value.trim())document.getElementById('q-name').value=credential.user.displayName||'';
    if(!document.getElementById('q-email').value.trim())document.getElementById('q-email').value=credential.user.email||'';
    const { profile, registration } = enrollmentData(credential.user);
    await saveEnrollment(credential.user, profile, lastScreen, registration);
    try{await window.UpNextForms?.mirrorEnrollment(lastScreen,registration);}catch{}
    track('sign_up', { method: 'google' });
    location.href = 'dpp-area.html';
  } catch (error) {
    message('q-error-1', authMessage(error));
  } finally {
    setBusy(button, false, '');
  }
});

document.getElementById('login-form').addEventListener('submit', async event => {
  event.preventDefault();
  message('login-error', '');
  message('login-success', '');
  const button = event.currentTarget.querySelector('[type="submit"]');
  setBusy(button, true, 'Entrando…');
  try {
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;
    const credential = await loginWithEmail(email, password);
    if (!credential.user.emailVerified) {
      await sendVerification(credential.user);
      await logout();
      message('login-success', 'Confirme seu e-mail antes de entrar. Enviamos um novo link de verificação.', true);
      return;
    }
    const profile = await getProfile(credential.user.uid);
    if (!profile) {
      await logout();
      message('login-error', 'Este e-mail ainda não concluiu a pré-qualificação e o cadastro.');
      return;
    }
    track('login', { method: 'email' });
    location.href = 'dpp-area.html';
  } catch (error) {
    message('login-error', authMessage(error));
  } finally {
    setBusy(button, false, '');
  }
});

document.getElementById('login-google').addEventListener('click', async event => {
  message('login-error', '');
  const button = event.currentTarget;
  setBusy(button, true, 'Abrindo o Google…');
  try {
    const credential = await loginWithGoogle();
    const profile = await getProfile(credential.user.uid);
    if (!profile) {
      await logout();
      message('login-error', 'Faça a pré-qualificação e o cadastro antes do primeiro acesso.');
      return;
    }
    track('login', { method: 'google' });
    location.href = 'dpp-area.html';
  } catch (error) {
    message('login-error', authMessage(error));
  } finally {
    setBusy(button, false, '');
  }
});


const facebookCopy = {
  en: { opening:'Opening Facebook…', email:'Facebook did not provide an email address. Use Google or email.', disabled:'Facebook sign-in is not available yet. Use Google or email.', collision:'This email already has an account. Sign in with the original method and link Facebook in your UpNext workspace.', verification:'Check your email to verify your address, then return and try Facebook again.', enrollment:'Complete the eligibility check and registration before signing in.', name:'Enter your full name.', unavailable:'Facebook sign-in was not completed. Try again or use Google or email.', popup:'The sign-in window was blocked or closed. Open this page in your browser and allow pop-ups.' },
  pt: { opening:'Abrindo o Facebook…', email:'O Facebook não forneceu um e-mail. Use Google ou e-mail.', disabled:'O acesso com Facebook ainda não está disponível. Use Google ou e-mail.', collision:'Este e-mail já tem uma conta. Entre com o método original e vincule o Facebook na sua área UpNext.', verification:'Confirme seu endereço de e-mail e depois volte e tente entrar com Facebook novamente.', enrollment:'Conclua a pré-qualificação e o cadastro antes de entrar.', name:'Informe seu nome completo.', unavailable:'Não foi possível entrar com Facebook. Tente novamente ou use Google ou e-mail.', popup:'A janela de acesso foi bloqueada ou fechada. Abra esta página no navegador e permita pop-ups.' },
  es: { opening:'Abriendo Facebook…', email:'Facebook no proporcionó un correo electrónico. Usa Google o correo electrónico.', disabled:'El acceso con Facebook aún no está disponible. Usa Google o correo electrónico.', collision:'Este correo ya tiene una cuenta. Ingresa con el método original y vincula Facebook en tu espacio UpNext.', verification:'Confirma tu correo electrónico, vuelve e intenta ingresar con Facebook de nuevo.', enrollment:'Completa la verificación de elegibilidad y el registro antes de ingresar.', name:'Introduce tu nombre completo.', unavailable:'No se pudo iniciar sesión con Facebook. Inténtalo de nuevo o usa Google o correo electrónico.', popup:'La ventana de acceso se bloqueó o se cerró. Abre esta página en el navegador y permite ventanas emergentes.' }
};
function fbText(){return facebookCopy[window.DPPLanguage?.language||'en']||facebookCopy.en;}
function fbError(error){
  const key=({'upnext/facebook-email-required':'email','auth/operation-not-allowed':'disabled','auth/account-exists-with-different-credential':'collision','auth/credential-already-in-use':'collision','auth/popup-blocked':'popup','auth/popup-closed-by-user':'popup','auth/cancelled-popup-request':'popup'})[error?.code]||'unavailable';
  return fbText()[key];
}
let facebookBusy=false;
async function facebookAction(event,register){
  const errorId=register?'q-error-1':'login-error';
  if(facebookBusy || (register && (current!==1 || !lastScreen || !validateEnrollment(false))))return;
  facebookBusy=true;
  const button=event.currentTarget;
  const controls=['register','register-google','register-facebook','login-google','login-facebook'].map(id=>document.getElementById(id)).filter(Boolean).concat([...document.querySelectorAll('#login-form button')]);
  const states=controls.map(item=>item.disabled);
  controls.forEach(item=>item.disabled=true);
  message(errorId,'');
  if(!register)message('login-success','');
  const label=button.textContent;
  button.textContent=fbText().opening;
  let signedIn=false;
  try{
    const {user}=await loginWithFacebook();
    signedIn=true;
    if(!user.emailVerified){
      await sendVerification(user);
      await logout();
      signedIn=false;
      message(register?'q-error-1':'login-success',fbText().verification,true);
      return;
    }
    await user.getIdToken(true);
    const existing=await getProfile(user.uid);
    if(existing?.status==='participante'){
      location.href='dpp-area.html';
      return;
    }
    if(!register){
      await logout();
      signedIn=false;
      message(errorId,fbText().enrollment);
      return;
    }
    const nameField=document.getElementById('q-name');
    const emailField=document.getElementById('q-email');
    if(!nameField.value.trim())nameField.value=user.displayName||'';
    if(!emailField.value.trim())emailField.value=user.email;
    if(!nameField.value.trim()){
      await logout();
      signedIn=false;
      message(errorId,fbText().name);
      nameField.focus();
      return;
    }
    if(!emailField.validity.valid){
      await logout();
      signedIn=false;
      message(errorId,fbText().email);
      emailField.focus();
      return;
    }
    const {profile,registration}=enrollmentData(user);
    await saveEnrollment(user,profile,lastScreen,registration);
    try{await window.UpNextForms?.mirrorEnrollment(lastScreen,registration);}catch{}
    location.href='dpp-area.html';
  }catch(error){
    if(signedIn)await logout().catch(()=>{});
    message(errorId,fbError(error));
  }finally{
    controls.forEach((item,index)=>item.disabled=states[index]);
    button.textContent=label;
    facebookBusy=false;
  }
}
document.getElementById('register-facebook').addEventListener('click',event=>facebookAction(event,true));
document.getElementById('login-facebook').addEventListener('click',event=>facebookAction(event,false));

document.getElementById('forgot-password').addEventListener('click', async () => {
  message('login-error', '');
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  if (!email.includes('@')) {
    message('login-error', 'Digite seu e-mail para receber o link de recuperação.');
    return;
  }
  try {
    await sendReset(email);
    message('login-success', 'Enviamos um link para você criar uma nova senha.', true);
  } catch (error) {
    message('login-error', authMessage(error));
  }
});

const params = new URLSearchParams(location.search);
if (params.has('verifique')) message('login-success', 'Confirme seu e-mail antes de entrar. Enviamos um novo link de verificação.', true);
if (params.has('email_verificado')) message('login-success', 'E-mail confirmado. Agora você já pode entrar.', true);
if (params.has('cadastro')) message('login-error', 'Faça a pré-qualificação e conclua o cadastro antes do primeiro acesso.');

if (auth.currentUser) {
  const profile = await getProfile(auth.currentUser.uid).catch(() => null);
  if (profile && auth.currentUser.emailVerified) location.href = 'dpp-area.html';
}
