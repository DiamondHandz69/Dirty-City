const $ = id => document.getElementById(id);
const cfg = window.UNDERGROUND_CONFIG || {};
let db, session, captchaToken = "", replyTo = null, replyCategory = null, busy = false;
const notice = message => { $("notice").textContent = message; };
const ready = () => { $("send").disabled = busy || !db || (!session && !captchaToken); $("message").disabled = !db; };
function element(tag, text, cls) { const node = document.createElement(tag); if(text != null) node.textContent = text; if(cls) node.className = cls; return node; }
function resetReply(){ replyTo=null; replyCategory=null; $("category").disabled=false; $("replying").hidden=true; $("cancel").hidden=true; }
$("cancel").onclick=resetReply;
function render(rows){
  const root=$("feed"); root.replaceChildren();
  const groups=new Map();
  for(const row of rows){ if(row.parent_id){const list=groups.get(row.parent_id)||[];list.push(row);groups.set(row.parent_id,list);} }
  function make(row, isReply){
    const node=element("div",null,"post"+(isReply?" reply":""));
    node.append(element("span",row.alias,"name"),element("span"," · "+row.category,"subtle"));
    const time=element("time"," · "+new Date(row.created_at).toLocaleString()); time.dateTime=row.created_at;node.append(time);
    node.append(element("p",row.body));
    if(!isReply){const btn=element("button","Reply");btn.type="button";btn.onclick=()=>{replyTo=row.id;replyCategory=row.category;$("category").value=row.category;$("category").disabled=true;$("replying").textContent="Replying to "+row.alias;$("replying").hidden=false;$("cancel").hidden=false;$("message").focus();};node.append(btn);}
    const like=element("button","♡ "+row.likes);like.type="button";like.onclick=async()=>{if(!session){notice("Send a transmission or complete the guest check first.");return;}like.disabled=true;try{const {error}=await db.rpc("ug_like",{target:row.id});if(error)throw error;await load();}catch{notice("Reaction unavailable. Try again.");}finally{like.disabled=false;}};node.append(like);
    return node;
  }
  for(const row of rows.filter(r=>!r.parent_id)){root.append(make(row,false));for(const child of groups.get(row.id)||[])root.append(make(child,true));}
}
async function load(){ $("refresh").disabled=true;try{const {data,error}=await db.rpc("ug_feed");if(error)throw error;render(data||[]);$("feed-status").textContent=data?.length?"Latest approved transmissions":"No approved transmissions yet. Be the first."; }catch{$("feed-status").textContent="Could not load transmissions. Try refreshing.";}finally{$("refresh").disabled=false;} }
$("refresh").onclick=load;
async function ensureGuest(){if(session)return; if(!captchaToken)throw Error("guest check"); const {data,error}=await db.auth.signInAnonymously({options:{captchaToken}});if(error||!data.session){captchaToken="";window.turnstile?.reset();throw Error("guest check failed");}session=data.session; $("captcha").hidden=true;}
$("compose").onsubmit=async event=>{event.preventDefault();if(busy||!db)return;const body=$("message").value.trim();if(!body||body.length>500)return;busy=true;ready();try{await ensureGuest();const {error}=await db.rpc("ug_submit",{message_body:body,channel:replyCategory||$("category").value,parent:replyTo});if(error)throw error;$("message").value="";resetReply();notice("Transmission received. It will appear after moderation.");await load();}catch{notice("Transmission not accepted. Check the guest verification, remove links, or wait before trying again.");}finally{busy=false;ready();}};
async function boot(){
 if(!cfg.url||!cfg.publishableKey||!cfg.captchaSiteKey){notice("The Underground is preparing to open. Posting is not enabled yet.");$("feed-status").textContent="Community messages will appear here when the channel opens.";return;}
 try{
  const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2.49.4");
  db=createClient(cfg.url,cfg.publishableKey);
  const {data,error}=await db.auth.getSession();if(error)throw error;session=data.session;
  if(!session){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.onload=resolve;s.onerror=reject;document.head.append(s);});window.turnstile.render("#captcha",{sitekey:cfg.captchaSiteKey,callback:token=>{captchaToken=token;ready();},"expired-callback":()=>{captchaToken="";ready();},"error-callback":()=>{captchaToken="";ready();}});}else{$("captcha").hidden=true;}
  notice("Channel open. Your transmission will be reviewed before it appears.");ready();await load();
 }catch{db=null;ready();notice("The channel is temporarily offline.");$("feed-status").textContent="Please try again later.";}
}
boot();
