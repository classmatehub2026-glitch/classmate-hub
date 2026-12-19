// 1) Paste your Supabase Project URL and anon/publishable key below.
const SUPABASE_URL = "https://cfmwkjjccgqodtxdyzod.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_c6D-ihmpRPWPA_OO8MZFJg_SGtHYTnW";
const ADMIN_STUDENT_ID = "ADMIN001";
const configured = !SUPABASE_URL.startsWith("PASTE_") && !SUPABASE_ANON_KEY.startsWith("PASTE_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = id => document.getElementById(id);
const status = message => $("status").textContent = message;
function studentEmail(id){ return id.trim().toLowerCase().replace(/[^a-z0-9._-]/g,"") + "@students.classmatehub.invalid"; }

document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));
  $("loginForm").classList.toggle("hidden",btn.dataset.tab!=="login");
  $("registerForm").classList.toggle("hidden",btn.dataset.tab!=="register"); status("");
}));
$("registerForm").addEventListener("submit",async e=>{
  e.preventDefault(); if(!configured)return status("Admin setup pending: connect Supabase first.");
  const payload={full_name:$("regName").value.trim(),student_id:$("regId").value.trim(),class_section:$("regClass").value.trim(),contact_email:$("regEmail").value.trim()};
  const {error}=await db.from("access_requests").insert(payload);
  status(error ? "Request could not be sent. Check the Student ID or try again." : "Request submitted. Wait for admin approval.");
  if(!error)e.target.reset();
});
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault(); if(!configured)return status("Setup pending: add your Supabase URL and key in app.js.");
  const id=$("loginId").value.trim(), password=$("loginPassword").value;
  const {data,error}=await db.auth.signInWithPassword({email:studentEmail(id),password});
if(error)return status(error.message);
  const {data:profile}=await db.from("profiles").select("full_name,student_id,role,approved").eq("id",data.user.id).single();
  if(!profile?.approved){await db.auth.signOut();return status("Your account is waiting for admin approval.");}
  $("auth").classList.add("hidden");$("dashboard").classList.remove("hidden");$("hello").textContent=`Hello, ${profile.full_name}!`;
  $("adminPanel").classList.toggle("hidden",profile.role!=="admin" || profile.student_id!==ADMIN_STUDENT_ID);
  loadResources();
});
async function loadResources(){
  const {data,error}=await db.from("resources").select("title,category,url,created_at").order("created_at",{ascending:false});
  $("resources").innerHTML=error?"<p>Could not load resources.</p>":(data||[]).map(r=>`<article class="resource"><small>${escapeHtml(r.category)}</small><h3>${escapeHtml(r.title)}</h3><a href="${safeUrl(r.url)}" target="_blank" rel="noopener">Open resource ↗</a></article>`).join("") || "<p>No resources published yet.</p>";
}
$("resourceForm").addEventListener("submit",async e=>{
  e.preventDefault();const {error}=await db.from("resources").insert({title:$("resourceTitle").value.trim(),category:$("resourceCategory").value,url:$("resourceUrl").value.trim()});
  if(error)return alert("Publish failed. Confirm admin permissions in the SQL setup.");
  e.target.reset();loadResources();
});
$("logout").addEventListener("click",async()=>{await db.auth.signOut();$("dashboard").classList.add("hidden");$("auth").classList.remove("hidden");});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function safeUrl(s){try{const u=new URL(s);return ["https:","http:"].includes(u.protocol)?u.href:"#"}catch{return "#"}}
if(!configured) status("Starter preview: Supabase connection is not configured yet.");