const origin="https://dirtycity.xyz";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const url=Deno.env.get("SUPABASE_URL")||"";
const enc=new TextEncoder();
async function hash(value:string){const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,enc.encode(value));return Array.from(new Uint8Array(sig),x=>x.toString(16).padStart(2,"0")).join("");}
async function rpc(name:string,args:unknown){const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify(args)});const result=await r.json();return {ok:r.ok,result};}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!secret||!url)return reply({error:"Service unavailable"},503);
 const o=req.headers.get("origin");if(o&&o!==origin)return reply({error:"Origin not allowed"},403);
 try{
 if(req.method==="GET"){const r=await rpc("ug_public_feed",{});return r.ok?reply({rows:r.result}):reply({error:"Feed unavailable"},503);}
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 if(!req.headers.get("content-type")?.startsWith("application/json"))return reply({error:"JSON required"},415);
 if(Number(req.headers.get("content-length")||0)>4096)return reply({error:"Request too large"},413);
 const reader=req.body?.getReader();if(!reader)return reply({error:"Invalid request"},400);
 let size=0, chunks:Uint8Array[]=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return reply({error:"Request too large"},413);}chunks.push(value);}
 const raw=new Uint8Array(size);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.length;}
 let body;try{body=JSON.parse(new TextDecoder().decode(raw));}catch{return reply({error:"Invalid JSON"},400);}
 if(!body||typeof body!=="object"||!["post","like","report"].includes(body.action)||typeof body.guest!=="string"||!/^[0-9a-f]{64}$/.test(body.guest))return reply({error:"Invalid guest request"},400);
 const target=body.target??null;if(target!==null&&(typeof target!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)))return reply({error:"Invalid post"},400);
 if(body.action==="post"&&(typeof body.message!=="string"||body.message.trim().length<1||body.message.length>500||!["Movie talk","Fan theories","Next chapter","General"].includes(body.channel)))return reply({error:"Invalid message"},400);
 if(body.action!=="post"&&!target)return reply({error:"Post required"},400);
 const network=(req.headers.get("x-forwarded-for")||"unknown").split(",").pop()?.trim()||"unknown";
 const guest=await hash("guest:"+body.guest),net=await hash("network:"+network);
 if(body.nickname!=null&&(typeof body.nickname!=="string"||body.nickname.length>24))return reply({error:"Invalid display name"},400);
 const r=await rpc("ug_named_write",{action:body.action,guest,net,message_body:body.action==="post"?body.message:null,channel:body.action==="post"?body.channel:null,target,nickname:body.action==="post"?(body.nickname||null):null});
 if(!r.ok){const m=String(r.result?.message||"");return reply({error:m.includes("Rate limit")?"Too many requests. Please wait.":m.includes("Invalid display name")?"Choose a nickname of 2–24 letters, numbers, spaces, underscores or hyphens. Official names are reserved.":m.includes("Duplicate")?"Duplicate message.":m.includes("Invalid message")?"Remove links or personal contact details.":"Message or reaction could not be accepted."},m.includes("Rate limit")?429:400);}
 return reply(r.result);
 }catch{return reply({error:"Channel temporarily unavailable"},503);}
});