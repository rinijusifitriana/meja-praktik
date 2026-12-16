
export function setupSync(client,session){
const keys=['pasien','resep','sbar','penyakit','obat','lapinfo','labr','mpFav5'];
const uid=session.user.id, table='mp31_test_snapshots', marker='mp31_revision_'+uid;
const panel=document.createElement('div');
panel.style.cssText='position:relative;align-self:center';
panel.innerHTML='<details><summary style="cursor:pointer;font-size:12px;white-space:nowrap;color:var(--ink)">☁ Cloud</summary><div style="position:absolute;right:0;top:100%;z-index:1000;width:min(280px,80vw);background:var(--card,#fff);color:var(--ink,#123);border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;box-shadow:0 8px 24px #0002"><strong>Cloud Sync · Uji coba</strong><p id="mp31status" role="status" style="font-size:12px">Belum disinkronkan</p><p style="font-size:12px">Hanya data fiktif. Tutup tab lain sebelum sinkronisasi.</p><button id="mp31push">Kirim data</button> <button id="mp31pull">Ambil data</button><div id="mp32toggle"></div></div></details>';
document.getElementById('mp-account').prepend(panel);
const status=t=>panel.querySelector('#mp31status').textContent=t;
const db=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('dokterapp',1);r.onupgradeneeded=()=>r.result.createObjectStore('foto');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function photos(replace){
 const d=await db();try{return await new Promise((resolve,reject)=>{
 const t=d.transaction('foto',replace?'readwrite':'readonly'),o=t.objectStore('foto'),out=[];
 t.oncomplete=()=>resolve(out);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);
 if(replace){o.clear();for(const [k,v] of replace)o.put(v,k);}
 else{const q=o.openCursor();q.onsuccess=()=>{const c=q.result;if(c){out.push([c.key,c.value]);c.continue();}};}
 });}finally{d.close();}
}
async function snapshot(){return {version:1,local:Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),photos:await photos()};}
async function read(){const {data,error}=await client.from(table).select('revision,payload').eq('user_id',uid).maybeSingle();if(error)throw error;return data;}
function validate(p){if(p?.version!==1||!p.local||!Array.isArray(p.photos)||!keys.every(k=>Object.hasOwn(p.local,k)&&(p.local[k]===null||typeof p.local[k]==='string')))throw Error('Format cloud tidak cocok.');}
async function backup(p){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));a.href=u;a.download='Meja-Praktik-cadangan-uji-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);}
let busy=false;
async function run(fn){if(busy)return;busy=true;panel.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();}catch(e){status('Gagal: '+(e.message||'Periksa koneksi.'));}finally{busy=false;panel.querySelectorAll('button').forEach(b=>b.disabled=false);}}
panel.querySelector('#mp31push').onclick=()=>run(async()=>{
 const remote=await read(),base=localStorage.getItem(marker);
 if(remote&&remote.revision!==base)throw Error('Cloud lebih baru atau belum diambil. Cadangkan data lokal dan ambil cloud terlebih dahulu.');
 if(!confirm('Kirim seluruh catatan dan foto FIKTIF dari perangkat ini ke cloud?'))return;
 const payload=await snapshot(),revision=crypto.randomUUID();
 if(JSON.stringify(payload).length>4000000)throw Error('Data terlalu besar untuk paket uji coba.');
 let result;
 if(remote)result=await client.from(table).update({payload,revision,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('revision',base).select('revision').maybeSingle();
 else result=await client.from(table).insert({user_id:uid,payload,revision}).select('revision').single();
 if(result.error)throw result.error;if(!result.data)throw Error('Konflik perubahan cloud. Tidak ditimpa.');
 localStorage.setItem(marker,revision);status('Data berhasil dikirim. Buka HP dan pilih Ambil data cloud.');
});
panel.querySelector('#mp31pull').onclick=()=>run(async()=>{
 const remote=await read();if(!remote)throw Error('Belum ada data cloud. Kirim dari laptop dahulu.');
 validate(remote.payload);
 if(!confirm('Data lokal akan diganti dengan data cloud. Cadangan lokal JSON akan diunduh (tidak terenkripsi, hanya data fiktif). Lanjutkan?'))return;
 const old=await snapshot();await backup(old);
 try{await photos(remote.payload.photos);for(const k of keys){const v=remote.payload.local[k];if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}localStorage.setItem(marker,remote.revision);}
 catch(e){try{await photos(old.photos);for(const k of keys){const v=old.local[k];if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}}catch{}throw e;}
 location.reload();
});

const autoKey='mp32_auto_test_'+uid, hashKey='mp32_hash_'+uid;
const hash=async p=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(p))))).map(x=>x.toString(16).padStart(2,'0')).join('');
const toggle=document.createElement('button');toggle.textContent='Aktifkan Auto Sync (data fiktif)';panel.querySelector('#mp32toggle').append(toggle); toggle.style.marginTop='8px';
let enabled=localStorage.getItem(autoKey)==='yes';
function label(){toggle.textContent=enabled?'Nonaktifkan Auto Sync':'Aktifkan Auto Sync (data fiktif)';}
label();
async function tick(){
 if(!enabled||busy||!navigator.onLine||document.hidden||document.getElementById('mp-main').hidden)return;
 await run(async()=>{
 const {data:auth,error:ae}=await client.auth.getSession();if(ae||auth.session?.user.id!==uid)return;
 const local=await snapshot(), h=await hash(local), remote=await read(), base=localStorage.getItem(marker), prior=localStorage.getItem(hashKey);
 if(!remote){status('Kirim data fiktif secara manual dahulu.');return;}
 validate(remote.payload);
 const rh=await hash(remote.payload);
 if(h===rh){localStorage.setItem(marker,remote.revision);localStorage.setItem(hashKey,h);status('Cloud tersinkronisasi (uji coba).');return;}
 if(!prior||!base){status('Data berbeda. Gunakan sinkronisasi manual untuk menetapkan salinan awal.');return;}
 if(remote.revision!==base){status('Cloud berubah. Auto Sync dihentikan agar catatan lokal tidak tertimpa. Ambil data cloud secara manual setelah mencadangkan.');enabled=false;localStorage.removeItem(autoKey);label();return;}
 if(h===prior){status('Cloud tersinkronisasi (uji coba).');return;}
 if(JSON.stringify(local).length>4000000)throw Error('Data terlalu besar.');
 const revision=crypto.randomUUID();
 const result=await client.from(table).update({payload:local,revision,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('revision',base).select('revision').maybeSingle();
 if(result.error)throw result.error;if(!result.data)throw Error('Konflik cloud; tidak ditimpa.');
 localStorage.setItem(marker,revision);localStorage.setItem(hashKey,h);status('Perubahan otomatis dikirim (uji coba).');
 });
}
toggle.onclick=()=>{if(enabled){enabled=false;localStorage.removeItem(autoKey);label();return;}if(!confirm('Aktifkan pengiriman otomatis hanya untuk data FIKTIF? Jangan gunakan data pasien asli.'))return;enabled=true;localStorage.setItem(autoKey,'yes');label();tick();};
setInterval(tick,10000);window.addEventListener('online',tick);document.addEventListener('visibilitychange',tick);

}