/* Zibasazan Google Drive sync — manual, explicit backup/restore */
(function(){
'use strict';
const CLIENT_ID='562996121883-b0s0qa7eoaqceie5fo0ac2sg0ik7mg4f.apps.googleusercontent.com';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const FILE_NAME='Zibasazan-Cloud-Backup.json';
const TOKEN_KEY='zibasazan_drive_access_token';
const EXP_KEY='zibasazan_drive_token_expiry';
let tokenClient=null, token='';
const $=id=>document.getElementById(id);
function status(msg){const el=$('driveSyncStatus');if(el)el.textContent=msg;}
function buttons(disabled){['driveSignIn','driveUpload','driveDownload'].forEach(id=>{const el=$(id);if(el)el.disabled=!!disabled;});}
function cachedToken(){try{const t=sessionStorage.getItem(TOKEN_KEY)||'',e=Number(sessionStorage.getItem(EXP_KEY)||0);return t&&Date.now()<e?t:'';}catch(e){return '';}}
function setToken(t,expires){token=t;try{sessionStorage.setItem(TOKEN_KEY,t);sessionStorage.setItem(EXP_KEY,String(Date.now()+(Number(expires)||3600)*1000-60000));}catch(e){}}
function clearToken(){token='';try{sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(EXP_KEY);}catch(e){}}
function loadGIS(){return new Promise((resolve,reject)=>{if(window.google?.accounts?.oauth2){resolve();return;}let old=document.querySelector('script[data-ziba-gis]');if(old){old.addEventListener('load',resolve,{once:true});old.addEventListener('error',reject,{once:true});return;}const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.defer=true;s.dataset.zibaGis='1';s.onload=resolve;s.onerror=()=>reject(new Error('بارگذاری سرویس ورود گوگل انجام نشد.'));document.head.appendChild(s);});}
async function signIn(){
 try{status('در حال آماده‌سازی ورود گوگل…');await loadGIS();tokenClient=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:SCOPE,callback:(response)=>{if(response.error){status('ورود گوگل انجام نشد: '+response.error);return;}setToken(response.access_token,response.expires_in);status('حساب گوگل متصل شد. حالا می‌توانی پشتیبان‌گیری یا بازیابی کنی.');buttons(false);}});
 tokenClient.requestAccessToken({prompt:''});
 }catch(e){status(e.message||'خطا در اتصال به گوگل');}
}
async function getToken(){token=cachedToken()||token;if(token)return token;await signIn();return new Promise((resolve)=>{const start=Date.now();const timer=setInterval(()=>{const t=cachedToken()||token;if(t){clearInterval(timer);resolve(t);}else if(Date.now()-start>120000){clearInterval(timer);resolve('');}},300);});}
async function api(url,opts={}){const t=await getToken();if(!t)throw new Error('ورود به حساب گوگل کامل نشد.');const headers=new Headers(opts.headers||{});headers.set('Authorization','Bearer '+t);const res=await fetch(url,{...opts,headers});if(!res.ok){let msg='';try{msg=(await res.json()).error?.message||'';}catch(e){}throw new Error(msg||('خطای Google Drive: '+res.status));}return res;}
function collectLocal(){
 if(typeof window.writeAutoDraft==='function'){try{window.writeAutoDraft();}catch(e){}}
 if(typeof window.saveDraft==='function'){try{window.saveDraft();}catch(e){}}
 const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}};
 return {schema:1,app:'Zibasazan Cutlist',updatedAt:new Date().toISOString(),body:read('zibasazan_cutlist_autodraft_v1'),fronts:read('zibasazan_fronts_draft_v2')||read('zibasazan_fronts_autodraft_v1')};
}
async function findBackup(){const q="name='"+FILE_NAME+"' and trashed=false";const url='https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&pageSize=10&fields=files(id,name,modifiedTime)';const r=await api(url);const d=await r.json();return (d.files||[]).sort((a,b)=>String(b.modifiedTime).localeCompare(String(a.modifiedTime)))[0]||null;}
async function upload(){
 buttons(true);try{status('در حال آماده‌سازی اطلاعات پروژه…');const state=collectLocal();const existing=await findBackup();let res;
 if(existing){status('در حال به‌روزرسانی پشتیبان در گوگل درایو…');res=await api('https://www.googleapis.com/upload/drive/v3/files/'+encodeURIComponent(existing.id)+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify(state)});}
 else{status('در حال ساخت فایل پشتیبان در گوگل درایو…');const boundary='ziba_'+Math.random().toString(16).slice(2);const metadata={name:FILE_NAME,mimeType:'application/json'};const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(state)+'\r\n--'+boundary+'--';res=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});}
 status('پشتیبان پروژه با موفقیت در گوگل درایو ذخیره شد.');}catch(e){status('ذخیره در درایو ناموفق بود: '+e.message);}finally{buttons(false);}
}
async function download(){
 buttons(true);try{status('در حال جست‌وجوی پشتیبان در گوگل درایو…');const f=await findBackup();if(!f){status('هنوز فایل پشتیبانی در درایو پیدا نشد. ابتدا «ذخیره در گوگل درایو» را بزن.');return;}const r=await api('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(f.id)+'?alt=media');const d=await r.json();if(!d||d.app!=='Zibasazan Cutlist'||d.schema!==1)throw new Error('ساختار فایل پشتیبان معتبر نیست.');if(!confirm('اطلاعات فعلی این دستگاه با نسخه گوگل درایو جایگزین شود؟ قبل از ادامه مطمئن شو تغییرات فعلی را ذخیره کرده‌ای.')){status('بازیابی لغو شد.');return;}if(d.body)localStorage.setItem('zibasazan_cutlist_autodraft_v1',JSON.stringify(d.body));if(d.fronts){localStorage.setItem('zibasazan_fronts_draft_v2',JSON.stringify(d.fronts));localStorage.setItem('zibasazan_fronts_autodraft_v1',JSON.stringify(d.fronts));}status('اطلاعات دریافت شد؛ صفحه برای بارگذاری پروژه بازیابی‌شده تازه‌سازی می‌شود…');setTimeout(()=>location.reload(),700);}catch(e){status('بازیابی از درایو ناموفق بود: '+e.message);}finally{buttons(false);}
}
function init(){
 const panel=document.createElement('section');panel.className='card noprint';panel.innerHTML='<h3 class="section-title">پشتیبان‌گیری ابری زیباسازان</h3><div class="actions" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary" id="driveSignIn">اتصال حساب گوگل</button><button type="button" class="dark" id="driveUpload">ذخیره در گوگل درایو</button><button type="button" class="light" id="driveDownload">بازیابی از گوگل درایو</button></div><p id="driveSyncStatus" class="small" style="line-height:1.9;margin-bottom:0">برای شروع، حساب گوگل را متصل کن. ذخیره و بازیابی فقط با دستور خودت انجام می‌شود و ذخیره خودکار روی همین دستگاه همچنان فعال است.</p>';
 const app=document.querySelector('.app');const print=document.getElementById('printArea');if(app&&print)app.insertBefore(panel,print);else if(app)app.appendChild(panel);
 $('driveSignIn').addEventListener('click',signIn);$('driveUpload').addEventListener('click',upload);$('driveDownload').addEventListener('click',download);
 if(cachedToken()){token=cachedToken();status('حساب گوگل در این زبانه متصل است.');}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();