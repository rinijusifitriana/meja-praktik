import {setupSync} from "./cloud-sync.js?v=323";
const el=id=>document.getElementById(id);
const status=msg=>el("mp-status").textContent=msg;
const cfg=window.MP_CONFIG||{};
let client, started=false, installPrompt;
function lock(){el("mp-main").hidden=true;el("mp-main").inert=true;el("mp-login").hidden=false;}
function unlock(){el("mp-login").hidden=true;el("mp-main").hidden=false;el("mp-main").inert=false;
if(!started){started=true;(async()=>{try{
const view=el("view");
view.textContent="Memuat aplikasi medis…";
const chunks=[];
for(const [i,name] of ["app-part-1.txt","app-part-2.txt","app-part-3.txt"].entries()){
 view.textContent="Memuat aplikasi ("+(i+1)+"/3)…";
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),90000);
 try{const r=await fetch("./"+name,{signal:controller.signal});if(!r.ok)throw Error("HTTP "+r.status);chunks.push(await r.blob());}finally{clearTimeout(timer);}
}
const url=URL.createObjectURL(new Blob(chunks,{type:"text/javascript;charset=utf-8"}));chunks.length=0;
view.textContent="Menyiapkan dashboard…";
try{await new Promise((resolve,reject)=>{const script=document.createElement("script");script.src=url;script.onload=resolve;script.onerror=()=>reject(Error("Skrip gagal dimuat"));document.body.append(script);});}finally{URL.revokeObjectURL(url);}
if(view.textContent==="Menyiapkan dashboard…")throw Error("Dashboard tidak berhasil dijalankan");
const {data}=await client.auth.getSession();if(allowed(data.session))setupSync(client,data.session);
}catch(e){started=false;const v=el("view");v.textContent="Aplikasi gagal dimuat: "+(e.message||"kesalahan pemuatan")+". Coba buka ulang melalui Safari.";const b=document.createElement("button");b.textContent="Coba lagi";b.onclick=()=>location.reload();v.append(document.createElement("br"),b);console.error(e);}})();}}
function allowed(session){return !!session && session.user.email?.toLowerCase()===cfg.email.trim().toLowerCase();}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;el("mp-install").hidden=false;});
el("mp-install").onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;el("mp-install").hidden=true;}};
if("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);
async function init(){
if(!cfg.url||!cfg.anonKey||!cfg.email){status("Konfigurasi Supabase belum diisi. Lihat PETUNJUK.txt.");return;}
try{
const {createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
client=createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
el("mp-email").value=cfg.username;el("mp-email").readOnly=true;
el("mp-submit").disabled=false;
const {data,error}=await client.auth.getSession();
if(error)status("Sesi tidak tersedia. Silakan masuk kembali.");
else if(allowed(data.session))unlock();else status("Masukkan password akun pribadi.");
client.auth.onAuthStateChange((event,session)=>{if(allowed(session))unlock();else {lock();if(started)location.reload();}});
el("mp-form").onsubmit=async e=>{e.preventDefault();el("mp-submit").disabled=true;status("Memeriksa akun…");try{const {data,error}=await client.auth.signInWithPassword({email:cfg.email,password:el("mp-pass").value});el("mp-pass").value="";if(error||!allowed(data.session)){status("Login gagal. Periksa password dan koneksi.");return;}unlock();}catch{status("Koneksi gagal.");}finally{el("mp-submit").disabled=false;}};
el("mp-logout").onclick=async()=>{if(!confirm("Keluar dari aplikasi pada perangkat ini?"))return;const {error}=await client.auth.signOut({scope:"local"});if(error){alert("Logout gagal. Coba lagi.");return;}lock();location.reload();};
}catch(e){status("Autentikasi tidak dapat dimuat. Periksa koneksi dan konfigurasi.");}}
init();
