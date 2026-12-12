import { db } from './dpp-firebase.js';
import { collection, getDocs, query, orderBy, limit } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const copy={
 en:{title:'Connected devices',disabled:'Apple Health and Android Health Connect are in development. Continue entering your records manually.',test:'Test environment: only approved imported records are shown.',empty:'No synced records yet.',unavailable:'Unable to read synced records. Manual tracking is still available.',steps:'Latest daily steps',weight:'Latest measured weight',source:'Source',date:'Date',sync:'Last sync',refresh:'Refresh imported records'},
 pt:{title:'Dispositivos conectados',disabled:'A integração com Apple Health e Health Connect do Android está em desenvolvimento. Continue registrando seus dados manualmente.',test:'Ambiente de testes: apenas registros importados e autorizados.',empty:'Nenhum registro sincronizado.',unavailable:'Não foi possível consultar a sincronização. O registro manual continua disponível.',steps:'Último total diário de passos',weight:'Última pesagem',source:'Fonte',date:'Data',sync:'Última sincronização',refresh:'Atualizar registros importados'},
 es:{title:'Dispositivos conectados',disabled:'La integración con Apple Health y Health Connect de Android está en desarrollo. Continúe registrando sus datos manualmente.',test:'Entorno de pruebas: solo se muestran registros importados y autorizados.',empty:'Todavía no hay registros sincronizados.',unavailable:'No se pudo consultar la sincronización. El registro manual sigue disponible.',steps:'Último total diario de pasos',weight:'Último peso medido',source:'Fuente',date:'Fecha',sync:'Última sincronización',refresh:'Actualizar registros importados'}
};
const sources={apple_health:'Apple Health',health_connect:'Health Connect'};
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
const ts=r=>r.updatedAt?.toMillis?.()||0;
export function mountHealthSyncPanel(user,language){
 const l=copy[language]||copy.en, locale={en:'en-US',pt:'pt-BR',es:'es-US'}[language]||'en-US';
 const host=document.querySelector('.checkin');
 if(!host||!user)return;
 const card=el('section',undefined,'health-sync-pilot');
 card.setAttribute('aria-label',l.title);
 card.style.cssText='border-top:1px solid var(--line,#dce4ee);margin:18px 0;padding-top:16px';
 card.append(el('h3',l.title),el('p','Apple Health · Android Health Connect','intro'));
 const status=el('p',undefined,'intro');status.setAttribute('role','status');card.append(status);
 const content=el('div');card.append(content);
 host.insertBefore(card,host.querySelector('.fields'));
 // Explicitly block the current live project; only an intentionally configured staging copy reads pilot records.
 if(!db.app?.options?.projectId||db.app.options.projectId==='dpp-comunidade-brasileira'){status.textContent=l.disabled;return;}
 const button=el('button',l.refresh,'button secondary small');button.type='button';card.append(button);
 async function refresh(){
   button.disabled=true;content.replaceChildren();status.textContent=l.test;
   try{
     const snapshot=await getDocs(query(collection(db,'users',user.uid,'healthDaily'),orderBy('date','desc'),limit(60)));
     const rows=snapshot.docs.map(d=>d.data()).filter(r=>Object.hasOwn(sources,r.source)&&typeof r.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date));
     if(!rows.length){status.textContent=l.empty;return;}
     const step=rows.filter(r=>Number.isInteger(r.steps)&&r.steps>=0).sort((a,b)=>b.date.localeCompare(a.date)||ts(b)-ts(a))[0];
     const weight=rows.filter(r=>Number.isFinite(r.weight)&&r.weight>0).sort((a,b)=>String(b.weightMeasuredAt||'').localeCompare(String(a.weightMeasuredAt||''))||ts(b)-ts(a))[0];
     for(const [label,row,value] of [[l.steps,step,step?.steps?.toLocaleString(locale)],[l.weight,weight,weight?.weight?.toLocaleString(locale,{maximumFractionDigits:1})+' kg']]){
       const group=el('div',undefined,'summary-card');group.append(el('span',label),el('strong',row?value:'—'));
       if(row)group.append(el('small',row.date+' · '+sources[row.source]));content.append(group);
     }
     const last=Math.max(...rows.map(ts));
     if(last)content.append(el('p',l.sync+': '+new Date(last).toLocaleString(locale),'intro'));
   }catch(_){status.textContent=l.unavailable;}finally{button.disabled=false;}
 }
 button.addEventListener('click',refresh);void refresh();
}
