interface Env {
  DB: D1Database; FILES: R2Bucket; ASSETS: Fetcher;
  CEO_EMAIL: string; CEO_PASSWORD_HASH: string; SESSION_SECRET: string;
  SESSION_COOKIE?: string; APP_NAME?: string;
}
type Json = Record<string, any>;
const securityHeaders={'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; img-src 'self' data: blob:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...securityHeaders}});
const uid=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const corsHeaders=securityHeaders;
function b64(bytes:ArrayBuffer){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');}
function unb64(s:string){const v=s.replace(/-/g,'+').replace(/_/g,'/');const bin=atob(v+'='.repeat((4-v.length%4)%4));return Uint8Array.from(bin,c=>c.charCodeAt(0));}
async function hmac(value:string,secret:string){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)));}
async function digest(value:string){return b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));}
async function passwordOk(password:string,encoded:string){try{const [salt,expected]=encoded.trim().split(':');if(!salt||!expected)return false;const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:unb64(salt),iterations:210000,hash:'SHA-256'},key,256);return b64(bits)===expected;}catch{return false;}}
function cookieName(env:Env){return env.SESSION_COOKIE||'hag_hq_session';}
function cookieValue(req:Request,name:string){const raw=req.headers.get('Cookie')||'';const part=raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));return part?decodeURIComponent(part.slice(name.length+1)):'';}
async function session(req:Request,env:Env){try{const token=cookieValue(req,cookieName(env));if(!token)return false;const [payload,sig]=token.split('.');if(!payload||!sig)return false;const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.SESSION_SECRET||''),{name:'HMAC',hash:'SHA-256'},false,['verify']);const valid=await crypto.subtle.verify('HMAC',key,unb64(sig),new TextEncoder().encode(payload));if(!valid)return false;const data=JSON.parse(new TextDecoder().decode(unb64(payload)));return data.exp>Date.now()&&data.email===String(env.CEO_EMAIL||'').trim().toLowerCase()?data:false;}catch{return false;}}
function setCookie(token:string,env:Env,maxAge:number){return `${cookieName(env)}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;}
async function log(env:Env,actor:string,action:string,type:string,id?:string,details?:string){await env.DB.prepare('INSERT INTO activity_log (id,actor,action,entity_type,entity_id,details) VALUES (?,?,?,?,?,?)').bind(uid(),actor,action,type,id||null,details||null).run();}
async function body(req:Request):Promise<Json>{return await req.json().catch(()=>({}));}
const unauthorized=()=>json({error:'Unauthorized'},401);
export default {async fetch(req:Request,env:Env):Promise<Response>{
 const url=new URL(req.url);const path=url.pathname;const method=req.method;
 try{
 if(path.startsWith('/api/')){
  if(path==='/api/health'){
    let hashFormatValid=false,saltBytes=0,digestBytes=0;
    try{const parts=String(env.CEO_PASSWORD_HASH||'').trim().split(':');if(parts.length===2){saltBytes=unb64(parts[0]).length;digestBytes=unb64(parts[1]).length;hashFormatValid=saltBytes===16&&digestBytes===32;}}catch{}
    return json({ok:true,service:'HAG Studio HQ API',time:now(),auth:{ceoEmailConfigured:!!env.CEO_EMAIL,passwordHashConfigured:!!env.CEO_PASSWORD_HASH,sessionSecretConfigured:!!env.SESSION_SECRET,hashFormatValid,saltBytes,digestBytes}});
   }
  if(path==='/api/auth/login'&&method==='POST'){
   const data=await body(req);const email=String(data.email||'').trim().toLowerCase();
   if(!env.CEO_EMAIL||!env.CEO_PASSWORD_HASH||!env.SESSION_SECRET)return json({error:'لم يتم إعداد بيانات CEO في إعدادات Cloudflare بعد.'},503);
   const ip=req.headers.get('CF-Connecting-IP')||'unknown';const identityHash=await digest(`${email}|${ip}|${env.SESSION_SECRET}`);
   const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE identity_hash=? AND attempted_at >= datetime('now','-15 minutes') AND success=0").bind(identityHash).first<{n:number}>();
   if((recent?.n||0)>=8)return json({error:'تم إيقاف محاولات الدخول مؤقتًا. حاول بعد 15 دقيقة.'},429);
   const emailMatches=email===String(env.CEO_EMAIL||'').trim().toLowerCase();
   const passwordMatches=emailMatches?await passwordOk(String(data.password||''),env.CEO_PASSWORD_HASH):false;
   const valid=emailMatches&&passwordMatches;
   await env.DB.prepare('INSERT INTO login_attempts (id,identity_hash,success) VALUES (?,?,?)').bind(uid(),identityHash,valid?1:0).run();
   if(!valid)return json({error:!emailMatches?'تشخيص مؤقت: البريد المدخل لا يطابق Secret CEO_EMAIL.':'تشخيص مؤقت: البريد مطابق، لكن فحص كلمة المرور وCEO_PASSWORD_HASH لم ينجح.'},401);
   await env.DB.prepare("DELETE FROM login_attempts WHERE attempted_at < datetime('now','-2 days')").run();
   const payload=b64(new TextEncoder().encode(JSON.stringify({email,role:'CEO',exp:Date.now()+8*60*60*1000})));const token=payload+'.'+await hmac(payload,env.SESSION_SECRET);
   return new Response(JSON.stringify({ok:true}),{headers:{'content-type':'application/json','cache-control':'no-store','set-cookie':setCookie(token,env,8*60*60),...securityHeaders}});
  }
  if(path==='/api/auth/logout'&&method==='POST')return new Response(null,{status:204,headers:{'set-cookie':setCookie('',env,0),...securityHeaders}});
  if(path==='/api/auth/me'&&method==='GET'){const s=await session(req,env);return s?json({email:s.email,role:'CEO'}):unauthorized();}
  const s=await session(req,env);if(!s)return unauthorized();
  if(path==='/api/dashboard'&&method==='GET'){
   const [approvals,agents,alerts,leads,projects,activity,tasks]=await Promise.all([
    env.DB.prepare('SELECT * FROM approvals ORDER BY created_at DESC LIMIT 100').all(),env.DB.prepare('SELECT * FROM agents ORDER BY rowid').all(),
    env.DB.prepare('SELECT * FROM alerts ORDER BY created_at DESC LIMIT 50').all(),env.DB.prepare('SELECT * FROM leads ORDER BY created_at DESC LIMIT 200').all(),
    env.DB.prepare('SELECT * FROM projects ORDER BY created_at DESC LIMIT 100').all(),env.DB.prepare('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT 100').all(),env.DB.prepare('SELECT tasks.*, agents.name AS agent_name, projects.project_name FROM tasks LEFT JOIN agents ON agents.id=tasks.assigned_agent_id LEFT JOIN projects ON projects.id=tasks.project_id ORDER BY tasks.created_at DESC LIMIT 200').all()
   ]);return json({approvals:approvals.results,agents:agents.results,alerts:alerts.results,leads:leads.results,projects:projects.results,activity:activity.results,tasks:tasks.results});
  }
  if(path==='/api/leads'&&method==='POST'){
   const d=await body(req);if(!String(d.business_name||'').trim())return json({error:'اسم النشاط مطلوب.'},400);
   const duplicate=await env.DB.prepare("SELECT id FROM leads WHERE lower(business_name)=lower(?) AND lower(coalesce(city,''))=lower(coalesce(?,'')) LIMIT 1").bind(String(d.business_name).trim(),d.city||'').first<{id:string}>();
   if(duplicate)return json({error:'يوجد سجل لهذا النشاط في المدينة نفسها. راجع السجل الحالي بدل إنشاء نسخة مكررة.'},409);const id=uid();
   await env.DB.prepare(`INSERT INTO leads (id,business_name,sector,city,website_url,qualification_reason,status) VALUES (?,?,?,?,?,?,?)`).bind(id,String(d.business_name).trim(),d.sector||null,d.city||null,d.website_url||null,d.qualification_reason||null,d.status||'new').run();
   await log(env,s.email,'إضافة عميل محتمل','lead',id,d.business_name);return json({id},201);
  }
  if(path==='/api/projects'&&method==='POST'){
   const d=await body(req);if(!d.client_name||!d.project_name)return json({error:'اسم العميل واسم المشروع مطلوبان.'},400);const id=uid();
   await env.DB.prepare('INSERT INTO projects (id,client_name,project_name,service_type,due_date,status) VALUES (?,?,?,?,?,?)').bind(id,d.client_name,d.project_name,d.service_type||null,d.due_date||null,'planning').run();
   await log(env,s.email,'إنشاء مشروع','project',id,d.project_name);return json({id},201);
  }
  if(path==='/api/tasks'&&method==='POST'){
   const d=await body(req);if(!String(d.title||'').trim())return json({error:'عنوان المهمة مطلوب.'},400);if(!d.assigned_agent_id)return json({error:'اختر الموظف المسؤول عن المهمة.'},400);
   const id=uid();const agent=await env.DB.prepare('SELECT id FROM agents WHERE id=?').bind(d.assigned_agent_id).first();
   if(!agent)return json({error:'الموظف المحدد غير موجود.'},400);
   if(d.project_id){const project=await env.DB.prepare('SELECT id FROM projects WHERE id=?').bind(d.project_id).first();if(!project)return json({error:'المشروع المحدد غير موجود.'},400);}
   await env.DB.prepare('INSERT INTO tasks (id,project_id,title,description,assigned_agent_id,status,priority,due_date,created_by) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,d.project_id||null,String(d.title).trim(),d.description||null,d.assigned_agent_id,'assigned',d.priority||'normal',d.due_date||null,s.email).run();
   await log(env,s.email,'إنشاء مهمة','task',id,String(d.title));return json({id},201);
  }
  if(path.startsWith('/api/tasks/')&&method==='PATCH'){
   const id=path.split('/')[3];const d=await body(req);const allowed=['created','assigned','in_progress','under_review','approved','completed','returned'];
   if(!allowed.includes(d.status))return json({error:'حالة المهمة غير صالحة.'},400);
   const current=await env.DB.prepare('SELECT status FROM tasks WHERE id=?').bind(id).first<{status:string}>();if(!current)return json({error:'المهمة غير موجودة.'},404);
   const transitions:Record<string,string[]>={created:['assigned'],assigned:['in_progress'],in_progress:['under_review'],under_review:['approved','returned'],approved:['completed'],returned:['in_progress'],completed:[]};
   if(!(transitions[current.status]||[]).includes(d.status))return json({error:`لا يمكن نقل المهمة من ${current.status} إلى ${d.status}.`},409);
   if(d.status==='returned'&&!String(d.note||'').trim())return json({error:'اكتب ملاحظات التصحيح قبل إعادة المهمة.'},400);
   const r=await env.DB.prepare('UPDATE tasks SET status=?,updated_at=? WHERE id=? AND status=?').bind(d.status,now(),id,current.status).run();if(!r.meta.changes)return json({error:'تغيرت حالة المهمة. حدّث الصفحة وحاول مجددًا.'},409);
   await log(env,s.email,`تحديث حالة المهمة إلى ${d.status}`,'task',id,d.note||'');return json({ok:true});
  }
  if(path==='/api/approvals'&&method==='POST'){
   const d=await body(req);if(!d.item_title||!d.item_type)return json({error:'نوع العنصر وعنوانه مطلوبان.'},400);const id=uid();
   await env.DB.prepare('INSERT INTO approvals (id,item_type,item_title,item_payload,requested_by,status) VALUES (?,?,?,?,?,?)').bind(id,d.item_type,d.item_title,JSON.stringify(d.payload||{}),d.requested_by||'CEO','pending').run();
   await log(env,s.email,'إضافة عنصر لمركز الموافقات','approval',id,d.item_title);return json({id},201);
  }
  if(path==='/api/alerts'&&method==='POST'){
   const d=await body(req);if(!d.title||!d.body)return json({error:'عنوان التنبيه ومحتواه مطلوبان.'},400);const id=uid();
   await env.DB.prepare('INSERT INTO alerts (id,title,body,severity,related_type,related_id) VALUES (?,?,?,?,?,?)').bind(id,d.title,d.body,d.severity||'normal',d.related_type||null,d.related_id||null).run();
   await log(env,s.email,'إنشاء تنبيه','alert',id,d.title);return json({id},201);
  }
  if(path.startsWith('/api/approvals/')&&method==='PATCH'){
   const id=path.split('/')[3];const d=await body(req);const allowed=['approved','rejected','revision'];if(!allowed.includes(d.status))return json({error:'قرار غير صالح.'},400);
   if(['rejected','revision'].includes(d.status)&&!String(d.note||'').trim())return json({error:'اكتب سبب الرفض أو ملاحظات التعديل.'},400);
   const result=await env.DB.prepare('UPDATE approvals SET status=?,decision_note=?,decided_at=? WHERE id=? AND status=\'pending\'').bind(d.status,d.note||null,now(),id).run();
   if(!result.meta.changes)return json({error:'العنصر غير موجود أو سبق اتخاذ قرار بشأنه.'},404);
   await log(env,s.email,`قرار CEO: ${d.status}`,'approval',id,d.note||'');return json({ok:true});
  }
  if(path.startsWith('/api/agents/')&&method==='PATCH'){
   const id=path.split('/')[3];const d=await body(req);if(!['active','paused'].includes(d.status))return json({error:'حالة غير صالحة.'},400);if(d.status==='active')return json({error:'لا يمكن تشغيل الموظف قبل ربط محرك AI واختبار صلاحياته.'},409);
   const r=await env.DB.prepare('UPDATE agents SET status=?,updated_at=? WHERE id=?').bind(d.status,now(),id).run();if(!r.meta.changes)return json({error:'الموظف غير موجود.'},404);
   await log(env,s.email,`تغيير حالة الموظف إلى ${d.status}`,'agent',id);return json({ok:true});
  }
  if(path.match(/^\/api\/alerts\/[^/]+\/read$/)&&method==='POST'){
   const id=path.split('/')[3];await env.DB.prepare('UPDATE alerts SET read_at=? WHERE id=?').bind(now(),id).run();await log(env,s.email,'قراءة تنبيه','alert',id);return json({ok:true});
  }
  if(path==='/api/reports'&&method==='GET'){
   const date=url.searchParams.get('date')||new Date().toISOString().slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return json({error:'تاريخ التقرير غير صالح.'},400);
   const [leads,projects,tasks,approvals,events]=await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM leads WHERE substr(created_at,1,10)=?").bind(date).first<{total:number}>(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM projects WHERE substr(created_at,1,10)=?").bind(date).first<{total:number}>(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM tasks WHERE substr(created_at,1,10)=?").bind(date).first<{total:number}>(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM approvals WHERE substr(COALESCE(decided_at,created_at),1,10)=? AND status!='pending'").bind(date).first<{total:number}>(),
    env.DB.prepare("SELECT action,actor,entity_type,entity_id,details,created_at FROM activity_log WHERE substr(created_at,1,10)=? ORDER BY created_at DESC LIMIT 100").bind(date).all()
   ]);return json({report_date:date,counts:{leads:leads?.total||0,projects:projects?.total||0,tasks:tasks?.total||0,approvals:approvals?.total||0},events:events.results});
  }
  if(path==='/api/files'&&method==='POST'){
   const form=await req.formData();const file=form.get('file');if(!(file instanceof File))return json({error:'لم يتم اختيار ملف.'},400);if(file.size>15*1024*1024)return json({error:'الحد الأقصى للملف 15MB.'},413);
   const key=`uploads/${new Date().toISOString().slice(0,10)}/${uid()}-${file.name.replace(/[^\w.\-\u0600-\u06FF]/g,'_')}`;await env.FILES.put(key,file.stream(),{httpMetadata:{contentType:file.type||'application/octet-stream'}});await log(env,s.email,'رفع ملف','file',key,file.name);return json({key,name:file.name,size:file.size},201);
  }
  return json({error:'API route not found'},404);
 }
 const asset=await env.ASSETS.fetch(req);return new Response(asset.body,{status:asset.status,headers:{...Object.fromEntries(asset.headers),...corsHeaders}});
 }catch(err){console.error('HAG HQ error',err);return json({error:'حدث خطأ داخلي. راجع سجلات Worker.'},500);}
}};
