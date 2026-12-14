// D1 is authoritative for account backups. The old encrypted link API is separate.
// Store bounded chunks to stay under D1's 2 MB row limit.
import {MAX_ACCOUNT_BYTES,validSnapshot} from "./account-cloud-data.js";
const encoder=new TextEncoder(),decoder=new TextDecoder("utf-8",{fatal:true}),chunkSize=256*1024;
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),x=>x.toString(16).padStart(2,"0")).join("");
const encode=bytes=>{let raw="";for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(raw);};
const decode=text=>Uint8Array.from(atob(text),x=>x.charCodeAt(0));
const empty=()=>({revision:0,savedAt:null,snapshot:null});
const validAccount=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{43}$/.test(id);
async function read(db,account){
  const out=await db.prepare("SELECT a.revision,a.saved_at,a.byte_count,a.chunk_count,a.digest,c.part,c.payload FROM learner_accounts a LEFT JOIN learner_snapshot_chunks c ON c.account_id=a.account_id AND c.revision=a.revision WHERE a.account_id=? ORDER BY c.part").bind(account).all();
  if(!out.success)throw Error("D1 read failed");
  const rows=out.results;
  if(!rows.length)return empty();
  const meta=rows[0];
  if(!Number.isSafeInteger(meta.revision)||meta.revision<1||meta.byte_count<1||meta.byte_count>MAX_ACCOUNT_BYTES||
     rows.length!==meta.chunk_count||rows.length>16)throw Error("corrupt snapshot");
  const bytes=new Uint8Array(meta.byte_count);let offset=0;
  for(let i=0;i<rows.length;i++){
    const row=rows[i];
    if(row.part!==i||typeof row.payload!=="string")throw Error("missing chunk");
    const chunk=decode(row.payload);
    if(chunk.length!==Math.min(chunkSize,meta.byte_count-offset))throw Error("bad chunk");
    bytes.set(chunk,offset);offset+=chunk.length;
  }
  if(offset!==bytes.length||await sha(bytes)!==meta.digest)throw Error("snapshot digest");
  const snapshot=JSON.parse(decoder.decode(bytes));
  if(!validSnapshot(snapshot))throw Error("snapshot invalid");
  return {revision:meta.revision,savedAt:meta.saved_at,snapshot};
}
async function save(db,account,expected,revision,savedAt,snapshot){
  if(!validSnapshot(snapshot))throw Error("invalid snapshot");
  const bytes=encoder.encode(JSON.stringify(snapshot));
  if(bytes.length>MAX_ACCOUNT_BYTES)throw Error("limit");
  const count=Math.ceil(bytes.length/chunkSize),digest=await sha(bytes),token=crypto.randomUUID();
  // Each statement is in one D1 transaction. The unique write token prevents
  // any stale writer from inserting/deleting chunks after a failed CAS.
  const statements=[db.prepare("INSERT INTO learner_accounts(account_id,revision,saved_at,byte_count,chunk_count,digest,write_id) SELECT ?,?,?,?,?,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM learner_accounts WHERE account_id=? AND revision=?) ON CONFLICT(account_id) DO UPDATE SET revision=excluded.revision,saved_at=excluded.saved_at,byte_count=excluded.byte_count,chunk_count=excluded.chunk_count,digest=excluded.digest,write_id=excluded.write_id WHERE learner_accounts.revision=?").bind(account,revision,savedAt,bytes.length,count,digest,token,expected,account,expected,expected)];
  for(let i=0;i<count;i++)statements.push(db.prepare("INSERT INTO learner_snapshot_chunks(account_id,revision,part,payload) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM learner_accounts WHERE account_id=? AND write_id=?)").bind(account,revision,i,encode(bytes.subarray(i*chunkSize,(i+1)*chunkSize)),account,token));
  statements.push(db.prepare("DELETE FROM learner_snapshot_chunks WHERE account_id=? AND revision<>? AND EXISTS(SELECT 1 FROM learner_accounts WHERE account_id=? AND write_id=?)").bind(account,revision,account,token));
  const results=await db.batch(statements);
  if(results.length!==statements.length||results.some(x=>!x.success))throw Error("D1 write failed");
  return results[0].meta.changes===1;
}
async function requestSnapshot(request){
  if(Number(request.headers.get("Content-Length"))>MAX_ACCOUNT_BYTES||!request.body)return {error:413};
  const reader=request.body.getReader(),parts=[];let size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;
      if(size>MAX_ACCOUNT_BYTES){await reader.cancel();return {error:413};}parts.push(value);}
    const bytes=new Uint8Array(size);let offset=0;
    for(const chunk of parts){bytes.set(chunk,offset);offset+=chunk.length;}
    const snapshot=JSON.parse(decoder.decode(bytes));
    return validSnapshot(snapshot)?{snapshot}:{error:400};
  }catch{return {error:400};}finally{reader.releaseLock();}
}
async function current(db,account,legacy){
  let value=await read(db,account);
  if(value.revision!==0||!legacy)return value;
  // Only import an authenticated account's old snapshot once. Never remove the
  // old object. A concurrent new write wins via the revision-zero CAS.
  const prior=await legacy();
  if(!Number.isSafeInteger(prior?.revision)||prior.revision<0||prior.revision>999999999999)throw Error("legacy revision");
  if(prior.revision===0){if(prior.snapshot!==null)throw Error("legacy snapshot");return value;}
  if(!validSnapshot(prior.snapshot)||!Number.isSafeInteger(prior.savedAt)||prior.savedAt<0)throw Error("legacy invalid");
  await save(db,account,0,prior.revision,prior.savedAt,prior.snapshot);
  return read(db,account);
}
export async function accountD1Snapshot(request,db,account,legacy){
  if(!validAccount(account))return json({error:"account"},403);
  if(!["GET","PUT"].includes(request.method))return json({error:"method"},405);
  try{
    if(request.method==="GET")return json(await current(db,account,legacy));
    const match=/^"(\d{1,12})"$/.exec(request.headers.get("If-Match")||"");
    if(!match)return json({error:"revision_required"},428);
    const body=await requestSnapshot(request);
    if(body.error)return json({error:body.error===413?"limit":"invalid_snapshot"},body.error);
    const prior=await current(db,account,legacy),expected=Number(match[1]);
    if(prior.revision!==expected)return json({error:"revision_changed"},412);
    const revision=expected+1,savedAt=Date.now();
    if(!await save(db,account,expected,revision,savedAt,body.snapshot))return json({error:"revision_changed"},412);
    return json({revision,savedAt});
  }catch{return json({error:"unavailable"},503);}
}
export async function startAccountSession(db,account,sid,expires){
  const result=await db.prepare("INSERT INTO learner_sessions(session_hash,account_id,expires_at) VALUES(?,?,?)").bind(await sha(encoder.encode(sid)),account,expires).run();
  if(!result.success||result.meta.changes!==1)throw Error("session");
}
export async function hasAccountSession(db,account,sid){
  if(typeof sid!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(sid))return false;
  const row=await db.prepare("SELECT 1 AS active FROM learner_sessions WHERE session_hash=? AND account_id=? AND expires_at>?").bind(await sha(encoder.encode(sid)),account,Date.now()).first();
  return row?.active===1;
}
export async function endAccountSession(db,account,sid){
  const result=await db.prepare("DELETE FROM learner_sessions WHERE session_hash=? AND account_id=?").bind(await sha(encoder.encode(sid)),account).run();
  if(!result.success)throw Error("session");
}
