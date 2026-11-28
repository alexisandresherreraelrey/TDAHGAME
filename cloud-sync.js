/* NeuroPlay cloud accounts and progress sync. */
(function(){
 'use strict';
 const config=window.NEUROPLAY_SUPABASE_CONFIG||{};
 const configured=!!(config.url&&config.anonKey&&!config.url.includes('TU-PROYECTO')&&!config.anonKey.includes('TU-ANON'));
 let client=null,user=null,busy=false;
 const analyticsSessionId=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():'np-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 const trackedAppOpen=new Set();
 async function trackEvent(eventName,gameKey=null,metadata={}){
  if(!client||!user)return;
  try{await client.from('np_events').insert({session_id:analyticsSessionId,event_name:eventName,game_key:gameKey,metadata});}catch(error){console.warn('NeuroPlay analytics:',error.message||error);}
 }
 window.npTrackEvent=trackEvent;
 const $=id=>document.getElementById(id);
 function status(message,error=false){const el=$('np-account-status');if(el){el.textContent=message;el.style.color=error?'var(--no)':'var(--t3)';}}
 function render(){
  const email=$('np-account-email-label'),auth=$('np-account-auth'),signed=$('np-account-signed'),sync=$('np-sync-button'),out=$('np-logout-button');
  if(email)email.textContent=user?user.email:'Sin sesión iniciada';
  if(auth)auth.style.display=user?'none':'block';if(signed)signed.style.display=user?'block':'none';
  if(sync)sync.disabled=!user||busy;if(out)out.disabled=!user||busy;
  if(typeof window.npSetAccountGate==='function')window.npSetAccountGate(!!user);
  // Keep the latest operation/status message; rendering controls must not overwrite it.
 }
 async function init(){
  if(!configured){render();status('Modo local activo. Configura Supabase para habilitar cuentas y respaldo en la nube.');return;}
  if(!window.supabase?.createClient){status('No se pudo cargar el servicio de cuentas.',true);return;}
  client=window.supabase.createClient(config.url,config.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data,error}=await client.auth.getSession();if(error)status(error.message,true);
  user=data.session?.user||null;render();
  status(user?'Cuenta conectada. Revisando respaldo…':'Conecta una cuenta para sincronizar tu progreso entre dispositivos.');
  client.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;render();});
  if(user){await trackEvent('app_open');await sync('merge');}
 }
 async function register(){
  if(!client)return status('Configura primero las credenciales de Supabase.',true);
  const email=$('np-auth-email')?.value.trim(),password=$('np-auth-password')?.value;
  if(!email||!password)return status('Ingresa correo y contraseña.',true);
  if(password.length<8)return status('La contraseña debe tener al menos 8 caracteres.',true);
  busy=true;render();status('Creando cuenta…');
  const emailRedirectTo=window.location.origin+window.location.pathname;
  const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo}});busy=false;
  if(error){
   const message=String(error.message||'');
   if(/duplicate key|users_email_partial_key|already registered|user already registered/i.test(message)){
    status('Esta cuenta ya fue creada. Revisa tu correo para confirmar la dirección; después inicia sesión.',true);
   }else if(/over_email_send_rate_limit|after 8 seconds|429/i.test(message)){
    status('Espera unos segundos antes de solicitar otro correo. Revisa también Spam o Promociones.',true);
   }else status(message,true);
   render();return;
  }
  user=data.session?.user||null;render();
  if(data.session){await trackEvent('app_open');await sync('merge');}else status('Cuenta creada. Revisa tu correo para confirmar la dirección.');
 }
 async function login(){
  if(!client)return status('Configura primero las credenciales de Supabase.',true);
  const email=$('np-auth-email')?.value.trim(),password=$('np-auth-password')?.value;
  if(!email||!password)return status('Ingresa correo y contraseña.',true);
  busy=true;render();status('Iniciando sesión…');
  const {data,error}=await client.auth.signInWithPassword({email,password});busy=false;
  if(error){status(error.message,true);render();return;}
  user=data.user;render();await trackEvent('app_open');await sync('merge');
 }
 async function logout(){
  if(!client||!user)return;busy=true;render();
  const {error}=await client.auth.signOut();busy=false;
  if(error)status(error.message,true);else{user=null;}
  render();if(!error)status('Sesión cerrada. Tu copia local permanece en este dispositivo.');
 }
 function snapshot(){
  const keys=['np_xp','np_coins','np_level','np_streak','np_sessions','np_best','np_quests','np_skins','np_themes','np_skin','np_theme','np_glvls','np_skills','np_history','np_last_active','np_preferences','np_inky_color','np_inky_expression','np_inky_accessory','np_inky_style','np_inky_name','np_achievement_claims','np_tutorial_seen_focus','np_tutorial_seen_memory','np_tutorial_seen_impulse','np_tutorial_seen_puzzle','np_tutorial_seen_sound','np_tutorial_seen_reaction','np_tutorial_seen_word','np_tutorial_seen_color'];
  const result={};keys.forEach(k=>{const raw=localStorage.getItem(k);if(raw!==null){try{result[k]=JSON.parse(raw);}catch(_){result[k]=raw;}}});
  result._syncedAt=new Date().toISOString();result._app='NeuroPlay';return result;
 }
 function restore(data){
  if(!data||typeof data!=='object')return;
  Object.entries(data).forEach(([key,value])=>{if(key.startsWith('np_')&&key!=='np_schema')localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value));});
  if(typeof window.updateUI==='function')window.updateUI();
  if(typeof window.renderAchievements==='function')window.renderAchievements();
 }
 async function sync(mode='merge'){
  if(!client||!user)return status('Inicia sesión para sincronizar.',true);if(busy)return;
  busy=true;render();status('Sincronizando progreso…');
  try{
   const {data,error}=await client.from('np_progress').select('progress,updated_at').eq('user_id',user.id).maybeSingle();
   if(error)throw error;
   const local=snapshot();
   if(data?.progress){
    if(mode==='download'){
     restore(data.progress);
    }else if(mode==='upload'){
     const {error:upsertError}=await client.from('np_progress').upsert({user_id:user.id,schema_version:1,progress:local},{onConflict:'user_id'});if(upsertError)throw upsertError;
    }else if(hasLocalProgress()){
     status('Hay progreso en este dispositivo y un respaldo en la nube. Elige “Guardar en la nube” para subir este dispositivo o “Restaurar respaldo” para descargar el de la nube.');
     return;
    }else{
     restore(data.progress);
    }
   }else{
    const {error:insertError}=await client.from('np_progress').insert({user_id:user.id,schema_version:1,progress:local});if(insertError)throw insertError;
   }
   status('Progreso sincronizado · '+new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}));
  }catch(error){status('Error de sincronización: '+(error.message||'inténtalo nuevamente'),true);}
  finally{busy=false;render();}
 }
 function hasLocalProgress(){return Number(localStorage.getItem('np_sessions')||0)>0||!!localStorage.getItem('np_history');}
 window.npAccountRegister=register;window.npAccountLogin=login;window.npAccountLogout=logout;
 window.npSyncProgress=()=>sync('upload');window.npDownloadProgress=()=>sync('download');
 document.addEventListener('DOMContentLoaded',init);
})();
