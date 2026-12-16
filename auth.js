import {setupSync} from "./cloud-sync.js?v=323";
const el=id=>document.getElementById(id);
const status=msg=>el("mp-status").textContent=msg;
const cfg=window.MP_CONFIG||{};
let client, started=false, installPrompt;
function lock(){el("mp-main").hidden=true;el("mp-main").inert=true;el("mp-login").hidden=false;}
function unlock(){el("mp-login").hidden=true;el("mp-main").hidden=false;el("mp-main").inert=false;
if(!started){started=true;(async()=>{try{
const chunks=await Promise.all(["app-part-1.txt", "app-part-2.txt", "app-part-3.txt"].map(async name=>{const r=await fetch("./"+name);if(!r.ok)throw Error("HTTP "+r.status);return new Uint8Array(await r.arrayBuffer());}));
const bytes=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
const script=document.createElement("script");script.textContent=new TextDecoder("utf-8",{fatal:true}).decode(bytes);document.body.append(script);const {data}=await client.auth.getSession();if(allowed(data.session))setupSync(client,data.session);
}catch(e){started=false;lock();status("File aplikasi gagal dimuat. Pastikan semua file diunggah, lalu muat ulang.");console.error(e);}})();}}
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
