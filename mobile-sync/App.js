import React, {useState} from 'react';
import {ActivityIndicator, Button, Platform, SafeAreaView, ScrollView, Text, TextInput, View, StyleSheet} from 'react-native';
import {initializeApp} from 'firebase/app';
import {initializeAuth, inMemoryPersistence, signInWithEmailAndPassword, signOut} from 'firebase/auth';
import {getFirestore, doc, getDoc, writeBatch, serverTimestamp} from 'firebase/firestore';

// Fail closed: no connection to production is embedded in the pilot.
const staging = process.env.EXPO_PUBLIC_HEALTH_SYNC_STAGE === 'true';
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID
};
const app = staging && config.apiKey && config.projectId && config.appId &&
  config.projectId !== 'dpp-comunidade-brasileira' ? initializeApp(config) : null;
const auth = app ? initializeAuth(app,{persistence: inMemoryPersistence}) : null;
const db = app ? getFirestore(app) : null;
const STEPS = 'HKQuantityTypeIdentifierStepCount';
const WEIGHT = 'HKQuantityTypeIdentifierBodyMass';
const dateKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
const validSteps = x => Number.isInteger(x) && x >= 0 && x <= 1000000;
const validWeight = x => Number.isFinite(x) && x > 0 && x <= 1000;
function days(n=7) {
  const today=new Date(); today.setHours(0,0,0,0);
  return Array.from({length:n},(_,i)=>{
    const start=new Date(today); start.setDate(start.getDate()-(n-1-i));
    const end=new Date(start); end.setDate(end.getDate()+1);
    return {date:dateKey(start),start,end:new Date(Math.min(end.getTime(),Date.now()))};
  }).filter(d=>d.end>d.start);
}
async function readApple() {
  const h = require('@kingstinct/react-native-healthkit');
  if (!(await h.isHealthDataAvailable())) throw new Error('Apple Health is unavailable.');
  await h.requestAuthorization({toRead:[STEPS, WEIGHT]});
  const rows=[];
  for (const {date,start,end} of days()) {
    const filter={date:{startDate:start,endDate:end}};
    // Use HealthKit aggregation rather than adding overlapping watch/phone samples.
    const stats=await h.queryStatisticsForQuantity(STEPS,['cumulativeSum'],{filter,unit:'count'});
    const weights=await h.queryQuantitySamples(WEIGHT,{filter:{date:{startDate:start,endDate:end,strictStartDate:true}},unit:'kg',limit:1,ascending:false});
    const w=weights[0], s=stats?.sumQuantity?.quantity;
    const row={date,source:'apple_health'};
    if(validSteps(s)) row.steps=s;
    if(w && validWeight(w.quantity) && dateKey(new Date(w.startDate))===date) {
      row.weight=w.quantity;row.weightMeasuredAt=new Date(w.startDate).toISOString();
    }
    if('steps' in row || 'weight' in row) rows.push(row);
  }
  return rows;
}
async function readAndroid() {
  const h=require('react-native-health-connect');
  if((await h.getSdkStatus())!==h.SdkAvailabilityStatus.SDK_AVAILABLE || !(await h.initialize())) throw new Error('Install or update Health Connect first.');
  await h.requestPermission([{accessType:'read',recordType:'Steps'},{accessType:'read',recordType:'Weight'}]);
  const permissions=await h.getGrantedPermissions();
  const allowed=recordType=>permissions.some(p=>p.recordType===recordType && p.accessType==='read');
  const rows=[];
  for (const {date,start,end} of days()) {
    const timeRangeFilter={operator:'between',startTime:start.toISOString(),endTime:end.toISOString()};
    const row={date,source:'health_connect'};
    if(allowed('Steps')) {
      const result=await h.aggregateRecord({recordType:'Steps',timeRangeFilter});
      if(result.dataOrigins?.length && validSteps(result.COUNT_TOTAL)) row.steps=result.COUNT_TOTAL;
    }
    if(allowed('Weight')) {
      const result=await h.readRecords('Weight',{timeRangeFilter,ascendingOrder:false,pageSize:1});
      const w=result.records?.[0], kg=w?.weight?.inKilograms;
      if(w && validWeight(kg) && dateKey(new Date(w.time))===date) {
        row.weight=kg;row.weightMeasuredAt=new Date(w.time).toISOString();
      }
    }
    if('steps' in row || 'weight' in row) rows.push(row);
  }
  return rows;
}
async function sendRows(user, rows) {
  if(!db || !auth || auth.currentUser?.uid!==user.uid || !user.emailVerified) throw new Error('Verified test account required.');
  const profile=await getDoc(doc(db,'users',user.uid));
  if(profile.data()?.status!=='participante') throw new Error('Test participant enrollment required.');
  const batch=writeBatch(db);
  for(const row of rows) {
    const id=row.source+'_'+row.date;
    // Repeated imports update the same day; no manual check-in is modified.
    // Merge preserves a previously available metric when another permission is missing.
    batch.set(doc(db,'users',user.uid,'healthDaily',id),{...row,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',updatedAt:serverTimestamp()},{merge:true});
  }
  if(rows.length) await batch.commit();
}
export default function App(){
  const [email,setEmail]=useState(''), [password,setPassword]=useState('');
  const [user,setUser]=useState(null), [rows,setRows]=useState([]);
  const [message,setMessage]=useState(''), [busy,setBusy]=useState(false), [reviewed,setReviewed]=useState(false);
  const run=async task=>{if(busy)return;setBusy(true);setMessage('');try{await task();}catch(e){setMessage('Could not complete the action. Check permissions, connectivity and test-account access.');}finally{setBusy(false);}};
  const read=()=>run(async()=>{setRows([]);setReviewed(false);const next=Platform.OS==='ios'?await readApple():Platform.OS==='android'?await readAndroid():[];setRows(next);setMessage(next.length?'Review the records below before sharing.':'No readable records for the last seven days. Check source and permissions.');});
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.page}>
    <Text style={styles.brand}>UPNEXT CARE</Text><Text style={styles.title}>Health sync</Text>
    <Text style={styles.body}>Read your daily steps and weight from {Platform.OS==='ios'?'Apple Health':'Health Connect'}. No data leaves your device unless you explicitly share it with the test account.</Text>
    <Text style={styles.notice}>{app?'TEST ENVIRONMENT ONLY':'LOCAL PREVIEW • Upload disabled'}</Text>
    <Button title="Allow access and read last 7 days" disabled={busy} onPress={read}/>
    {busy&&<ActivityIndicator/>}
    {rows.map(r=><View key={r.source+r.date} style={styles.card}><Text style={styles.bold}>{r.date}</Text><Text>{r.steps===undefined?'Steps unavailable':r.steps.toLocaleString()+' steps'}</Text><Text>{r.weight===undefined?'Weight unavailable':r.weight.toFixed(1)+' kg'}</Text></View>)}
    {app&&<View style={styles.card}>
      {!user?<><Text style={styles.bold}>Verified test participant sign-in</Text><TextInput style={styles.field} placeholder="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail}/><TextInput style={styles.field} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword}/><Button title="Sign in" disabled={busy} onPress={()=>run(async()=>{const c=await signInWithEmailAndPassword(auth,email.trim(),password);setPassword('');if(!c.user.emailVerified){await signOut(auth);throw new Error('Verify email');}setUser(c.user);setReviewed(false);setRows([]);})}/></>:<>
      <Text style={styles.bold}>Sharing with {user.email}</Text>
      <Button title="Sign out and clear preview" disabled={busy} onPress={()=>run(async()=>{await signOut(auth);setUser(null);setRows([]);setReviewed(false);})}/>
      <Button title={reviewed?'Consent confirmed':'I consent to share these displayed records'} disabled={!rows.length||busy||reviewed} onPress={()=>setReviewed(true)}/>
      <Button title="Sync approved records" disabled={!reviewed||busy||!rows.length} onPress={()=>run(async()=>{await sendRows(user,rows);setMessage('Records saved to the test account.');setReviewed(false);})}/>
      </>}
    </View>}
    <Button title="Clear preview" disabled={busy} onPress={()=>{setRows([]);setReviewed(false);setMessage('Preview cleared. Revoke device access in system health settings.');}}/>
    <Text accessibilityLiveRegion="polite" style={styles.body}>{message}</Text>
    <Text style={styles.body}>This pilot reads only steps and weight. Background sync, Google sign-in, data deletion and production access require additional implementation and review. Never use real participant data in staging.</Text>
  </ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#f5f8f7'},page:{padding:24,gap:16},brand:{color:'#174c3c',fontSize:13,fontWeight:'700',letterSpacing:1},title:{fontSize:32,fontWeight:'700',color:'#174c3c'},body:{fontSize:15,lineHeight:22,color:'#37473f'},notice:{fontSize:12,fontWeight:'700',color:'#174c3c'},card:{padding:16,gap:8,backgroundColor:'#fff',borderRadius:12,borderWidth:1,borderColor:'#dce6e2'},bold:{fontWeight:'700',fontSize:16},field:{borderWidth:1,borderColor:'#acbdb4',padding:12,borderRadius:8}});
