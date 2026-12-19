// 1) Paste your Supabase Project URL and anon/publishable key below.
const SUPABASE_URL = "https://cfmwkjjccgqodtxdyzod.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_c6D-ihmpRPWPA_OO8MZFJg_SGtHYTnW";
const ADMIN_STUDENT_ID = "ADMIN001";

const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const emailFor = id => id.trim().toLowerCase() + "@students.classmatehub.invalid";
const validId = id => /^[A-Za-z0-9._-]{1,50}$/.test(id);
let profile = null, resources = [], editing = null, issued = null;
const admin = () => profile?.approved && profile.role === "admin" && profile.student_id === ADMIN_STUDENT_ID;
function msg(id, message, success=false){ $(id).textContent=message; $(id).classList.toggle("success",success); }
function el(tag, className="", value=""){const e=document.createElement(tag);if(className)e.className=className;if(value)e.textContent=value;return e;}
function btn(label, fn, type="secondary"){const b=el("button",type,label);b.type="button";b.addEventListener("click",()=>runBusy(b,fn));return b;}
async function runBusy(control, action){control.disabled=true;try{await action();}catch(e){msg(profile?"dashboardStatus":"status",e?.message||"Something went wrong. Try again.");}finally{control.disabled=false;}}
function empty(parent,text){parent.replaceChildren(el("p","empty",text));}
function fail(error){if(error)throw new Error(error.message||"Request failed.");}
function urlOk(value){try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}}
function clearCredential(){issued=null;$("issuedId").value="";$("issuedPassword").value="";}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));
  $("loginForm").classList.toggle("hidden",b.dataset.tab!=="login");
  $("registerForm").classList.toggle("hidden",b.dataset.tab!=="register");msg("status","");
}));
function form(id, action){$(id).addEventListener("submit",e=>{e.preventDefault();runBusy(e.currentTarget.querySelector('button[type="submit"]'),action);});}
form("registerForm",async()=>{
  if(!db)throw Error("Could not load authentication. Check internet connection.");
  const student_id=$("regId").value.trim().toUpperCase();
  if(!validId(student_id)||student_id===ADMIN_STUDENT_ID)throw Error("Enter a valid student ID.");
  const {error}=await db.from("access_requests").insert({full_name:$("regName").value.trim(),student_id,class_section:$("regClass").value.trim(),contact_email:$("regEmail").value.trim()});
  fail(error);$("registerForm").reset();msg("status","Request sent. Wait for admin approval.",true);
});
form("loginForm",async()=>{
  if(!db)throw Error("Could not load authentication. Check internet connection.");
  msg("status","");
  const id=$("loginId").value.trim();
  if(!validId(id))throw Error("Enter a valid Student ID.");
  const {data,error}=await db.auth.signInWithPassword({email:emailFor(id),password:$("loginPassword").value});
  if(error)throw Error("Login failed. Check your ID/password or ask the admin.");
  $("loginForm").reset();
  await enter(data.user);
});
async function enter(user){
  const {data,error}=await db.from("profiles").select("id,full_name,student_id,role,approved").eq("id",user.id).maybeSingle();
  if(error||!data?.approved){await db.auth.signOut();showLogin();msg("status","This account does not have approved access.");return;}
  profile=data;$("auth").classList.add("hidden");$("dashboard").classList.remove("hidden");
  $("hello").textContent="Hello, "+profile.full_name+"!";$("roleLabel").textContent=admin()?"ADMIN":"STUDENT";
  $("welcomeText").textContent=admin()?"Manage your class resources and student access.":"Find everything you need for class.";
  $("adminPanel").classList.toggle("hidden",!admin());
  msg("dashboardStatus","");
  await loadResources();
  if(admin())await loadAdmin();
}
function showLogin(){profile=null;resources=[];editing=null;clearCredential();if($("credentialDialog").open)$("credentialDialog").close();$("dashboard").classList.add("hidden");$("adminPanel").classList.add("hidden");$("passwordPanel").classList.add("hidden");$("auth").classList.remove("hidden");$("loginForm").reset();$("passwordForm").reset();$("resources").replaceChildren();$("requestList").replaceChildren();$("studentList").replaceChildren();resetResource();}
$("logout").addEventListener("click",()=>runBusy($("logout"),async()=>{const {error}=await db.auth.signOut();fail(error);showLogin();msg("status","Signed out.",true);}));
$("passwordOpen").addEventListener("click",()=>$("passwordPanel").classList.remove("hidden"));
$("passwordClose").addEventListener("click",()=>{$("passwordPanel").classList.add("hidden");$("passwordForm").reset();});
form("passwordForm",async()=>{
  const current=$("currentPassword").value,newPassword=$("newPassword").value;
  if(newPassword.length<12)throw Error("Choose a password with at least 12 characters.");
  const {error:reauth}=await db.auth.signInWithPassword({email:emailFor(profile.student_id),password:current});
  if(reauth)throw Error("Current password is incorrect.");
  const {error}=await db.auth.updateUser({password:newPassword});fail(error);
  $("passwordForm").reset();$("passwordPanel").classList.add("hidden");msg("dashboardStatus","Password changed.",true);
});
async function loadResources(){
  const {data,error}=await db.from("resources").select("*").order("created_at",{ascending:false});
  if(error){resources=[];empty($("resources"),"Resources could not be loaded.");msg("dashboardStatus",error.message);return;}
  resources=data||[];if(admin())$("statResources").textContent=String(resources.length);renderResources();
}
function renderResources(){
  const term=$("search").value.trim().toLowerCase(), cat=$("filterCategory").value;
  const list=resources.filter(r=>(!cat||r.category===cat)&&(!term||(r.title+" "+r.category).toLowerCase().includes(term)));
  const parent=$("resources");parent.replaceChildren();
  if(!list.length){empty(parent,"No matching resources yet.");return;}
  for(const r of list){
    const card=el("article","resource");card.append(el("span","tag",r.category),el("h3","",r.title),el("small","",r.storage_path?"Private PDF":"Web link"));
    if(r.storage_path){
      const open=btn("Download PDF",async()=>{
        const {data,error}=await db.storage.from("hub-pdfs").download(r.storage_path);fail(error);
        const url=URL.createObjectURL(data);const a=el("a");a.href=url;a.download=r.title.replace(/[^a-z0-9 _.-]/gi,"_")+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      },"open");card.append(open);
    }else if(urlOk(r.url)){const a=el("a","open","Open resource ↗");a.href=urlOk(r.url);a.target="_blank";a.rel="noopener noreferrer";card.append(a);}
    else card.append(el("small","","No valid link."));
    if(admin()){const actions=el("div","actions");actions.append(btn("Edit",()=>beginEdit(r)),btn("Delete",()=>removeResource(r),"danger"));card.append(actions);}
    parent.append(card);
  }
}
$("search").addEventListener("input",renderResources);$("filterCategory").addEventListener("change",renderResources);
function switchView(view){document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.view===view));for(const name of ["Publish","Requests","Students"])$("view"+name).classList.toggle("hidden",name.toLowerCase()!==view);}
document.querySelectorAll(".nav-btn").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
function resetResource(){editing=null;$("resourceForm").reset();$("formTitle").textContent="Publish a resource";$("resourceSubmit").textContent="Publish resource";$("cancelEdit").classList.add("hidden");$("fileHint").textContent="Upload a private PDF or publish a website link.";}
$("cancelEdit").addEventListener("click",resetResource);
function beginEdit(r){editing=r;switchView("publish");$("resourceTitle").value=r.title;$("resourceCategory").value=r.category;$("resourceUrl").value=r.storage_path?"":r.url;$("resourceFile").value="";$("formTitle").textContent="Edit resource";$("resourceSubmit").textContent="Save changes";$("fileHint").textContent=r.storage_path?"Leave both fields empty to retain the existing PDF.":"You may change the link or upload a PDF.";$("cancelEdit").classList.remove("hidden");$("viewPublish").scrollIntoView({behavior:"smooth",block:"start"});}
form("resourceForm",async()=>{
  if(!admin())throw Error("Admin access required.");
  const title=$("resourceTitle").value.trim(),category=$("resourceCategory").value,file=$("resourceFile").files[0],raw=$("resourceUrl").value.trim();
  let url=raw?urlOk(raw):"",path=null,uploaded=null;
  if(!title||!category)throw Error("Add a resource title and category.");
  if(raw&&!url)throw Error("Enter a valid HTTP(S) link.");
  if(file&&raw)throw Error("Choose either a URL or a PDF, not both.");
  if(file){
    if(file.size>6*1024*1024||file.type!=="application/pdf")throw Error("Choose a PDF no larger than 6 MB.");
    const marker=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());if(marker!=="%PDF-")throw Error("This file is not a valid PDF.");
    uploaded=crypto.randomUUID()+".pdf";const {error}=await db.storage.from("hub-pdfs").upload(uploaded,file,{contentType:"application/pdf",upsert:false});fail(error);path=uploaded;
  }else if(!raw&&editing?.storage_path){path=editing.storage_path;}
  else if(!raw)throw Error("Enter a link or upload a PDF.");
  const fields={title,category,url,storage_path:path};
  const result=editing?await db.from("resources").update(fields).eq("id",editing.id).select("id").single():await db.from("resources").insert(fields).select("id").single();
  if(result.error){if(uploaded)await db.storage.from("hub-pdfs").remove([uploaded]);throw Error(result.error.message);}
  const oldPath=editing?.storage_path;resetResource();await loadResources();
  if(oldPath&&oldPath!==path){const {error}=await db.storage.from("hub-pdfs").remove([oldPath]);if(error){msg("dashboardStatus","Saved, but the previous PDF could not be removed.");return;}}
  msg("dashboardStatus","Resource saved.",true);
});
async function removeResource(r){
  if(!confirm("Delete this resource?"))return;
  const {error}=await db.from("resources").delete().eq("id",r.id).select("id").single();fail(error);
  if(editing?.id===r.id)resetResource();
  await loadResources();
  if(r.storage_path){const {error:cleanup}=await db.storage.from("hub-pdfs").remove([r.storage_path]);if(cleanup){msg("dashboardStatus","Resource removed, but the stored PDF needs cleanup.");return;}}
  msg("dashboardStatus","Resource deleted.",true);
}
async function loadAdmin(){
  if(!admin())return;
  const [requests,students]=await Promise.all([
    db.from("access_requests").select("id,student_id,full_name,class_section,contact_email,status,created_at").order("created_at",{ascending:false}),
    db.from("profiles").select("id,student_id,full_name,class_section,role,approved").eq("role","student").order("full_name")]);
  if(requests.error||students.error){msg("dashboardStatus","Admin management needs the V2 SQL upgrade. "+(requests.error||students.error).message);return;}
  $("statPending").textContent=requests.data.filter(r=>r.status==="pending").length;$("statTotal").textContent=students.data.length;$("statApproved").textContent=students.data.filter(s=>s.approved).length;
  const rq=$("requestList"), st=$("studentList");rq.replaceChildren();st.replaceChildren();
  for(const r of requests.data){const item=el("article","record"),info=el("div");info.append(el("strong","",r.full_name+" · "+r.student_id),el("small","",r.class_section+" · "+r.contact_email),el("span","tag "+r.status,r.status));item.append(info);if(r.status==="pending"){const actions=el("div","actions");actions.append(btn("Approve",()=>handleRequest(r,"approve"),"primary"),btn("Reject",()=>handleRequest(r,"reject"),"danger"));item.append(actions);}rq.append(item);}
  if(!requests.data.length)empty(rq,"No access requests.");
  for(const s of students.data){const item=el("article","record"),info=el("div");info.append(el("strong","",s.full_name+" · "+s.student_id),el("small","",s.class_section||""),el("span","tag "+(s.approved?"approved":"blocked"),s.approved?"Approved":"Blocked"));const actions=el("div","actions");actions.append(btn(s.approved?"Block":"Unblock",()=>setApproval(s),s.approved?"danger":"primary"),btn("Reset password",()=>resetStudent(s)));item.append(info,actions);st.append(item);}
  if(!students.data.length)empty(st,"No student accounts.");
}
$("refreshAdmin").addEventListener("click",()=>runBusy($("refreshAdmin"),async()=>{await loadResources();await loadAdmin();}));
async function adminAction(body){
  const {data,error}=await db.functions.invoke("hub-admin",{body});
  if(error){let message="Admin action failed. Confirm the hub-admin Edge Function is deployed.";try{const res=await error.context?.json();if(res?.error)message=res.error;}catch{}throw Error(message);}
  if(data?.error)throw Error(data.error);return data;
}
async function handleRequest(r,action){
  if(!confirm(action==="approve"?"Approve "+r.student_id+" after verifying their identity?":"Reject "+r.student_id+"?"))return;
  const result=await adminAction({action,request_id:r.id});await loadAdmin();
  if(result.temporary_password)showCredential(result.student_id,result.temporary_password);
  msg("dashboardStatus",action==="approve"?"Student approved. Share their temporary login privately.":"Request rejected.",true);
}
async function setApproval(s){
  if(!confirm((s.approved?"Block ":"Unblock ")+s.student_id+"?"))return;
  await adminAction({action:"set_approval",student_id:s.student_id,approved:!s.approved});await loadAdmin();msg("dashboardStatus","Student access updated.",true);
}
async function resetStudent(s){if(!confirm("Create a new temporary password for "+s.student_id+"?"))return;const result=await adminAction({action:"reset_password",student_id:s.student_id});showCredential(result.student_id,result.temporary_password);}
function showCredential(id,password){issued={id,password};$("issuedId").value=id;$("issuedPassword").value=password;$("credentialDialog").showModal();}
$("credentialDialog").addEventListener("close",clearCredential);
$("closeCredential").addEventListener("click",()=>$("credentialDialog").close());
$("copyCredential").addEventListener("click",()=>runBusy($("copyCredential"),async()=>{if(!issued)return;await navigator.clipboard.writeText("CLASSMATE HUB\nStudent ID: "+issued.id+"\nTemporary password: "+issued.password+"\nChange your password after signing in.");$("copyCredential").textContent="Copied";setTimeout(()=>$("copyCredential").textContent="Copy credentials",1500);}));
(async()=>{if(!db){msg("status","Could not connect. Check internet access.");return;}try{const {data,error}=await db.auth.getSession();fail(error);if(data.session)await enter(data.session.user);}catch(e){msg("status",e.message);}})();
