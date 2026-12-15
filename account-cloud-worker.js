import {accountD1Snapshot,startAccountSession,hasAccountSession,endAccountSession} from "./account-d1-storage.js";
import {MAX_ACCOUNT_BYTES,validSnapshot} from "./account-cloud-data.js";
const prefix="/api/account/v1";
const encoder=new TextEncoder(), decoder=new TextDecoder("utf-8",{fatal:true});
const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",...headers}});
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async value=>b64(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(value))));
const configured=env=>env.ACCOUNT_D1_ENABLED==="true" && !!env.LEARNERS_DB && typeof env.ACCOUNT_SESSION_SECRET==="string" && env.ACCOUNT_SESSION_SECRET.length>=43 &&
  !!env.GOOGLE_CLIENT_ID && !!env.GOOGLE_CLIENT_SECRET && /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(env.ACCOUNT_ORIGIN||"");
const cookie=(name,value,age)=>name+"="+value+"; Path=/; Max-Age="+age+"; HttpOnly; Secure; SameSite=Lax";
function readCookie(request,name){
  return (request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1)||"";
}
async function key(secret){return crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
async function sign(value,secret){
  const body=b64(encoder.encode(JSON.stringify(value)));
  return body+"."+b64(new Uint8Array(await crypto.subtle.sign("HMAC",await key(secret),encoder.encode(body))));
}
async function readSigned(raw,secret,kind){
  try{
    if(raw.length>4096) return null;
    const [body,sig,...extra]=raw.split(".");
    if(extra.length||!body||!sig||!await crypto.subtle.verify("HMAC",await key(secret),unb64(sig),encoder.encode(body))) return null;
    const value=JSON.parse(decoder.decode(unb64(body)));
    return value.kind===kind && Number.isSafeInteger(value.exp) && value.exp>Date.now()?value:null;
  }catch{return null;}
}
const redirect=(url,cookies=[])=>{
  const headers=new Headers({"Location":url,"Cache-Control":"no-store","Referrer-Policy":"no-referrer"});
  for(const c of cookies) headers.append("Set-Cookie",c);
  return new Response(null,{status:303,headers});
};
const loginName="__Host-learnstep-login", sessionName="__Host-learnstep-account";
async function session(request,env){
  const value=await readSigned(readCookie(request,sessionName),env.ACCOUNT_SESSION_SECRET,"session");
  if(!value||typeof value.sub!=="string"||value.sub.length>255||typeof value.account!=="string")return null;
  return await hasAccountSession(env.LEARNERS_DB,value.account,value.sid)?value:null;
}
// Reuse the signed, unexpired and revocable D1 session. Return only the account hash.
export async function authenticatedTutorAccount(request,env){
  if(!configured(env)||new URL(request.url).origin!==env.ACCOUNT_ORIGIN)return null;
  const active=await session(request,env);
  return active&&/^[A-Za-z0-9_-]{43}$/.test(active.account)?active.account:null;
}
// Provider failures are reduced to fixed codes. Never expose descriptions,
// response bodies, credentials, authorization codes or account identifiers.
class OAuthFailure extends Error {
  constructor(reason){super("OAuth request failed");this.reason=reason;}
}
async function requestJson(url,options,stage){
  let response;
  // Workers with older compatibility dates do not support redirect:"error".
  // Manual mode never follows a redirect carrying OAuth credentials.
  try{response=await fetch(url,{...options,redirect:"manual",signal:AbortSignal.timeout(10000)});}
  catch(error){throw new OAuthFailure(stage+(error?.name==="TimeoutError"||error?.name==="AbortError"?"_timeout":"_network"));}
  if(response.status>=300&&response.status<400){
    await response.body?.cancel().catch(()=>{});
    throw new OAuthFailure(stage+"_redirect");
  }
  if(!response.ok){
    if(stage==="token"){
      let error;
      try{error=(await response.json()).error;}catch{}
      if(["invalid_client","invalid_grant","redirect_uri_mismatch","unauthorized_client"].includes(error))throw new OAuthFailure("token_"+error);
    }
    throw new OAuthFailure(stage+"_rejected");
  }
  try{return await response.json();}catch{throw new OAuthFailure(stage+"_response");}
}
export async function accountCloud(request,env){
  const url=new URL(request.url), path=url.pathname;
  // Read-only deployment readiness. Never return identity, table data or secrets.
  if(path===prefix+"/health" && request.method==="GET"){
    if(url.origin!==env.ACCOUNT_ORIGIN)return json({error:"origin"},403);
    let schemaReady=false;
    try{
      if(env.LEARNERS_DB){
        const result=await env.LEARNERS_DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('learner_accounts','learner_snapshot_chunks','learner_sessions')").all();
        schemaReady=result.success&&result.results.length===3;
      }
    }catch{}
    const ready=Boolean(schemaReady&&configured(env)&&env.LEARNER_PROGRESS);
    return json({ready,schemaReady,loginConfigured:Boolean(configured(env)),legacyBinding:Boolean(env.LEARNER_PROGRESS)},ready?200:503);
  }
  if(path===prefix+"/status" && request.method==="GET" && !configured(env)) return json({configured:false,account:null});
  if(!configured(env)||!env.LEARNER_PROGRESS) return json({error:"account_unavailable"},503);
  if(url.origin!==env.ACCOUNT_ORIGIN) return json({error:"origin"},403);
  const origin=request.headers.get("Origin");
  if(origin && origin!==url.origin) return json({error:"origin"},403);
  if(request.method!=="GET" && origin!==url.origin) return json({error:"origin_required"},403);
  const secret=env.ACCOUNT_SESSION_SECRET;
  if(path===prefix+"/login" && request.method==="GET"){
    const state=random(), verifier=random();
    const signed=await sign({kind:"login",state,verifier,exp:Date.now()+600000},secret);
    const target=new URL("https://accounts.google.com/o/oauth2/v2/auth");
    for(const [k,v] of Object.entries({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:url.origin+prefix+"/callback",response_type:"code",scope:"openid email",state,code_challenge:await hash(verifier),code_challenge_method:"S256",prompt:"select_account"})) target.searchParams.set(k,v);
    return redirect(target.href,[cookie(loginName,signed,600)]);
  }
  if(path===prefix+"/callback" && request.method==="GET"){
    const finish=(ok,c=[],reason="unexpected")=>{
      const target=new URL("/settings",url.origin);
      target.searchParams.set("cloud",ok?"signed-in":"error");
      if(!ok){
        target.searchParams.set("reason",reason);
        console.warn("learnstep_oauth_failure",reason);
      }
      return redirect(target.href,[cookie(loginName,"",0),...c]);
    };
    let stage="callback";
    try{
      if(url.searchParams.has("error"))return finish(false,[],url.searchParams.get("error")==="access_denied"?"access_denied":"provider_callback");
      const raw=readCookie(request,loginName);
      if(!raw)return finish(false,[],"login_cookie_missing");
      const login=await readSigned(raw,secret,"login");
      if(!login)return finish(false,[],"login_cookie_invalid");
      const code=url.searchParams.get("code");
      if(!code||code.length>4096)return finish(false,[],"code_missing");
      if(login.state!==url.searchParams.get("state"))return finish(false,[],"state_mismatch");
      stage="token";
      const tokens=await requestJson("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:url.origin+prefix+"/callback",grant_type:"authorization_code",code_verifier:login.verifier})},"token");
      if(typeof tokens?.access_token!=="string"||!tokens.access_token)return finish(false,[],"token_response");
      stage="userinfo";
      const user=await requestJson("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+tokens.access_token}},"userinfo");
      if(typeof user?.sub!=="string"||!user.sub||user.sub.length>255||user.email_verified!==true)return finish(false,[],"userinfo_identity");
      stage="session";
      const account=await hash("learnstep-account:google:"+user.sub);
      const sid=random(),exp=Date.now()+7*86400000;
      await startAccountSession(env.LEARNERS_DB,account,sid,exp);
      const signed=await sign({kind:"session",sub:user.sub,account,sid,exp},secret);
      return finish(true,[cookie(sessionName,signed,7*86400)]);
    }catch(error){return finish(false,[],error instanceof OAuthFailure?error.reason:stage==="session"?"session_failed":"unexpected");}
  }
  let active;
  try{active=await session(request,env);}catch{return json({error:"unavailable"},503);}
  if(path===prefix+"/status" && request.method==="GET") return json({configured:true,account:active?.account??null});
  if(path===prefix+"/logout" && request.method==="POST"){
    try{if(active)await endAccountSession(env.LEARNERS_DB,active.account,active.sid);}
    catch{return json({error:"unavailable"},503);}
    return json({ok:true},200,{"Set-Cookie":cookie(sessionName,"",0)});
  }
  if(path!==prefix+"/snapshot") return json({error:"not_found"},404);
  if(!active) return json({error:"login_required"},401);
  if(request.headers.get("X-Learnstep-Account")!==active.account) return json({error:"account_changed"},409);
  if(!["GET","PUT"].includes(request.method)) return json({error:"method"},405);
  if(request.method==="PUT" && !/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||"")) return json({error:"content_type"},415);
  try{
    const legacy=async()=>{
      const stub=env.LEARNER_PROGRESS.get(env.LEARNER_PROGRESS.idFromName("account-v1:"+active.account));
      const response=await stub.fetch(new Request(url.origin+"/internal/account-snapshot"));
      if(!response.ok)throw Error("legacy unavailable");
      return response.json();
    };
    return await accountD1Snapshot(request,env.LEARNERS_DB,active.account,legacy);
  }catch{return json({error:"unavailable"},503);}
}
async function boundedBody(request){
  if(Number(request.headers.get("Content-Length"))>MAX_ACCOUNT_BYTES || !request.body) throw Error("limit");
  const reader=request.body.getReader(), parts=[]; let size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
      if(size>MAX_ACCOUNT_BYTES){await reader.cancel();throw Error("limit");}parts.push(value);}
  }finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  return bytes;
}
// Each value is capped at 64 KiB; the complete snapshot and metadata commit atomically.
const chunkSize=64*1024, metaKey="account-v1:meta", chunkKey=i=>"account-v1:chunk:"+i;
export async function accountSnapshot(request,storage){
  if(request.method==="GET"){
    return storage.transaction(async tx=>{
      const meta=await tx.get(metaKey);
      if(!meta) return json({revision:0,savedAt:null,snapshot:null});
      const chunks=await tx.get(Array.from({length:meta.chunks},(_,i)=>chunkKey(i)));
      const bytes=new Uint8Array(meta.bytes);let offset=0;
      for(let i=0;i<meta.chunks;i++){const part=chunks.get(chunkKey(i));if(!(part instanceof Uint8Array))return json({error:"storage"},500);bytes.set(part,offset);offset+=part.length;}
      if(offset!==meta.bytes)return json({error:"storage"},500);
      return json({revision:meta.revision,savedAt:meta.savedAt,snapshot:JSON.parse(decoder.decode(bytes))});
    });
  }
  if(request.method!=="PUT")return json({error:"method"},405);
  const match=/^"(\d{1,12})"$/.exec(request.headers.get("If-Match")||"");
  if(!match)return json({error:"revision_required"},428);
  let bytes;
  try{bytes=await boundedBody(request);}catch{return json({error:"limit"},413);}
  try{if(!validSnapshot(JSON.parse(decoder.decode(bytes))))return json({error:"invalid_snapshot"},400);}catch{return json({error:"invalid_snapshot"},400);}
  return storage.transaction(async tx=>{
    const prior=await tx.get(metaKey),revision=prior?.revision??0;
    if(Number(match[1])!==revision)return json({error:"revision_changed"},412);
    const count=Math.ceil(bytes.length/chunkSize), values={};
    for(let i=0;i<count;i++) values[chunkKey(i)]=bytes.slice(i*chunkSize,(i+1)*chunkSize);
    const meta={revision:revision+1,savedAt:Date.now(),bytes:bytes.length,chunks:count};
    values[metaKey]=meta;
    await tx.put(values);
    if(prior?.chunks>count)await tx.delete(Array.from({length:prior.chunks-count},(_,i)=>chunkKey(count+i)));
    return json({revision:meta.revision,savedAt:meta.savedAt});
  });
}
