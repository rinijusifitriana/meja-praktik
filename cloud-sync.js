
export function setupSync(client,session){
const keys=['pasien','resep','sbar','penyakit','obat','lapinfo','labr','mpFav5'];
const uid=session.user.id, table='mp31_test_snapshots', marker='mp31_revision_'+uid;
const panel=document.createElement('section');
panel.innerHTML='<h2>Cloud Sync 3.1 — Uji coba</h2><p>Hanya data fiktif. Tutup tab aplikasi lain sebelum sinkronisasi.</p><button id="mp31push">Kirim data perangkat</button> <button id="mp31pull">Ambil data cloud</button><p id="mp31status" role="status">Belum disinkronkan.</p>';
document.getElementById('mp-main').insertBefore(panel,document.getElementById('view'));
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
}
