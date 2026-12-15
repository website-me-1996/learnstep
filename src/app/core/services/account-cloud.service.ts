import {Injectable,inject,signal} from "@angular/core";
import {AngularWorkspaceStorageService} from "./angular-workspace-storage.service";
import {LearnerStorageService} from "./learner-storage.service";
import {AngularWorkspaceRecord} from "../../shared/models/angular-workspace";
import {AccountSnapshot,emptySnapshot,hasLearningData,isLearningKey,MAX_ACCOUNT_BYTES,sortedSnapshot,validSnapshot} from "../../../../account-cloud-data.js";

type Remote={revision:number;savedAt:number|null;snapshot:AccountSnapshot|null};
type Phase="checking"|"unconfigured"|"guest"|"ready"|"needs-consent"|"conflict"|"other-account"|"error"|"offline"|"syncing"|"restore-waiting";
const api="/api/account/v1", metaKey="learnstep-cloud-account-meta-v1";
interface Meta{account:string;baseline:string;}
export function decideCloud(local:string,remote:string|null,baseline:string|null,hasLocal:boolean,adopt=false){
  if(remote===local) return "same";
  if(baseline!==null){
    if(remote===baseline) return "upload";
    if(local===baseline && remote!==null)return "restore";
    return "conflict";
  }
  if(remote!==null)return hasLocal?"conflict":"restore";
  return !hasLocal||adopt?"upload":"consent";
}
async function fingerprint(snapshot:AccountSnapshot){
  const bytes=new TextEncoder().encode(JSON.stringify(sortedSnapshot(snapshot)));
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  return Array.from(digest,x=>x.toString(16).padStart(2,"0")).join("");
}
@Injectable({providedIn:"root"})
export class AccountCloudService {
  private readonly db=inject(AngularWorkspaceStorageService);
  private readonly profiles=inject(LearnerStorageService);
  readonly phase=signal<Phase>("checking");
  readonly account=signal<string|null>(null);
  readonly savedAt=signal<number|null>(null);
  readonly detail=signal("");
  private busy=false;
  private safeRestore:()=>boolean=()=>false;
  private mayDiscover:()=>boolean=()=>false;
  private exportedHash:string|null=null;
  private conflictRevision:number|null=null;
  private exportedRevision:number|null=null;
  private timer?:number;
  private saveTimer?:number;
  private savePending=false;
  private readonly refresh=()=>{void this.sync();};
  private readonly onSaved=()=>{
    // Local-only learners do not need an account lookup after every edit.
    if(!this.account()&&!this.isBound())return;
    this.savePending=true;this.scheduleSaved();
  };
  private scheduleSaved(){
    if(this.timer===undefined||this.busy||this.saveTimer!==undefined||!this.savePending||document.hidden||!navigator.onLine)return;
    this.saveTimer=window.setTimeout(()=>{
      this.saveTimer=undefined;
      if(this.busy||document.hidden||!navigator.onLine)return;
      this.savePending=false;void this.sync();
    },750);
  }
  start(safeRestore:()=>boolean,mayDiscover:()=>boolean){
    if(this.timer!==undefined)return;
    this.safeRestore=safeRestore;
    this.mayDiscover=mayDiscover;
    this.timer=window.setInterval(this.refresh,30000);
    window.addEventListener("online",this.refresh);
    window.addEventListener("steplearn:progress-saved",this.onSaved);
    document.addEventListener("visibilitychange",this.refresh);
    void this.sync();
  }
  stop(){
    if(this.timer!==undefined)window.clearInterval(this.timer);
    this.timer=undefined;
    if(this.saveTimer!==undefined)window.clearTimeout(this.saveTimer);
    this.saveTimer=undefined;this.savePending=false;
    window.removeEventListener("online",this.refresh);
    window.removeEventListener("steplearn:progress-saved",this.onSaved);
    document.removeEventListener("visibilitychange",this.refresh);
  }
  isBound(){try{return !!this.metadata();}catch{return true;}}
  private metadata():Meta|null{
    const raw=localStorage.getItem(metaKey);if(!raw)return null;
    const m=JSON.parse(raw);
    if(typeof m.account!=="string"||typeof m.baseline!=="string")throw Error("metadata");
    return m;
  }
  private mark(account:string,baseline:string){localStorage.setItem(metaKey,JSON.stringify({account,baseline}));}
  async snapshot():Promise<AccountSnapshot>{
    const value=emptySnapshot();
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(isLearningKey(key)){const entry=localStorage.getItem(key);if(entry!==null)value.local[key]=entry;}
    }
    const profiles=this.profiles.profiles();
    if(!profiles.ok)throw Error("profiles");
    for(const p of profiles.value){
      const result=await this.db.read(p.id);
      if(!result.ok)throw Error("workspace");
      if(result.value!==null)value.workspaces[p.id]=result.value;
    }
    if(!validSnapshot(value))throw Error("invalid_snapshot");
    return sortedSnapshot(value);
  }
  private async request(path:string,options:RequestInit={}){
    const response=await fetch(api+path,{credentials:"same-origin",cache:"no-store",...options,signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error("http_"+response.status);
    return response.json();
  }
  private async remote(account:string):Promise<Remote>{
    const value=await this.request("/snapshot",{headers:{"X-Learnstep-Account":account}});
    if(!Number.isSafeInteger(value.revision)||value.revision<0||Boolean(value.revision)!==Boolean(value.snapshot)||
       (value.snapshot!==null&&!validSnapshot(value.snapshot)))throw Error("invalid_snapshot");
    return value;
  }
  async sync(adopt=false,replace=false){
    if(this.busy||document.hidden)return;
    // Guests on ordinary lesson pages must not contact the account API.
    if(!this.account()&&!this.isBound()&&!this.mayDiscover()&&!adopt&&!replace)return;
    if(!navigator.onLine){this.phase.set("offline");return;}
    this.busy=true;
    if(this.saveTimer!==undefined)window.clearTimeout(this.saveTimer);
    this.saveTimer=undefined;this.savePending=false;
    try{
      const status=await this.request("/status");
      if(!status.configured){this.account.set(null);this.phase.set("unconfigured");return;}
      if(typeof status.account!=="string"){this.account.set(null);this.phase.set("guest");return;}
      const account=status.account;this.account.set(account);
      const meta=this.metadata();
      if(meta && meta.account!==account){this.phase.set("other-account");return;}
      this.phase.set("syncing");this.detail.set("");
      const remote=await this.remote(account), local=await this.snapshot();
      const lh=await fingerprint(local), rh=remote.snapshot?await fingerprint(remote.snapshot):null;
      const decision=decideCloud(lh,rh,meta?.baseline??null,hasLearningData(local),adopt);
      this.savedAt.set(remote.savedAt);
      if(decision==="same"){this.mark(account,lh);this.phase.set("ready");return;}
      if(decision==="consent"){this.phase.set("needs-consent");return;}
      if(decision==="conflict"&&!replace){this.conflictRevision=remote.revision;this.phase.set("conflict");return;}
      if(decision==="restore" || (replace&&decision==="conflict"&&remote.snapshot)){
        if(replace && decision==="conflict" && (this.exportedHash!==lh || this.exportedRevision!==remote.revision)){
          this.conflictRevision=remote.revision;this.exportedHash=null;this.exportedRevision=null;
          this.phase.set("conflict");return;
        }
        if(!this.safeRestore()){this.phase.set("restore-waiting");return;}
        if(await fingerprint(await this.snapshot())!==lh){this.phase.set("conflict");return;}
        if(!remote.snapshot||!rh)throw Error("invalid_snapshot");
        // The user may have changed accounts or another device may have written while preparing the restore.
        const currentStatus=await this.request("/status");
        if(currentStatus.account!==account || !currentStatus.configured){this.account.set(null);this.phase.set("error");return;}
        const latest=await this.remote(account);
        if(latest.revision!==remote.revision || await fingerprint(latest.snapshot??emptySnapshot())!==rh){
          this.conflictRevision=latest.revision;this.exportedHash=null;this.exportedRevision=null;this.phase.set("conflict");return;
        }
        if(!this.safeRestore()){this.phase.set("restore-waiting");return;}
        if(await fingerprint(await this.snapshot())!==lh){this.conflictRevision=latest.revision;this.phase.set("conflict");return;}
        await this.restore(remote.snapshot,local);
        this.mark(account,rh);this.phase.set("ready");
        window.location.reload();return;
      }
      if(decision!=="upload"){this.phase.set("conflict");return;}
      const body=JSON.stringify(local);
      if(new TextEncoder().encode(body).length>MAX_ACCOUNT_BYTES)throw Error("limit");
      const saved=await this.request("/snapshot",{method:"PUT",headers:{"Content-Type":"application/json","If-Match":'"'+remote.revision+'"',"X-Learnstep-Account":account},body});
      if(saved.revision!==remote.revision+1||typeof saved.savedAt!=="number")throw Error("unconfirmed");
      this.mark(account,lh);this.savedAt.set(saved.savedAt);this.phase.set("ready");
    }catch(error){
      const message=error instanceof Error?error.message:"error";
      this.detail.set(message);
      if(message==="http_412"){this.exportedHash=null;this.exportedRevision=null;this.conflictRevision=null;}
      this.phase.set(message==="http_412"?"conflict":"error");
    }finally{this.busy=false;this.scheduleSaved();}
  }
  private async restore(remote:AccountSnapshot,prior:AccountSnapshot){
    if(Object.keys(prior.workspaces).some(id=>!(id in remote.workspaces)))throw Error("workspace_conflict");
    const updated:string[]=[];
    try{
      for(const [id,value] of Object.entries(remote.workspaces)){
        if(!this.safeRestore())throw Error("navigation_changed");
        const result=await this.db.write(id,value as AngularWorkspaceRecord);
        if(!result.ok)throw Error("workspace");
        updated.push(id);
      }
      if(!this.safeRestore())throw Error("navigation_changed");
      for(const key of Object.keys(prior.local))if(!(key in remote.local))localStorage.removeItem(key);
      for(const [key,value] of Object.entries(remote.local))localStorage.setItem(key,value);
    }catch(error){
      for(const key of Object.keys(remote.local))if(!(key in prior.local))localStorage.removeItem(key);
      for(const [key,value] of Object.entries(prior.local))localStorage.setItem(key,value);
      for(const id of updated)if(prior.workspaces[id])await this.db.write(id,prior.workspaces[id] as AngularWorkspaceRecord);
      throw error;
    }
  }
  async exportLocal(){
    const value=await this.snapshot();
    this.exportedHash=await fingerprint(value);
    this.exportedRevision=this.conflictRevision;
    const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;link.download="learnstep-local-backup.json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async logout(){
    if(this.busy)return;
    this.busy=true;
    try{await this.request("/logout",{method:"POST"});this.exportedHash=null;this.exportedRevision=null;this.conflictRevision=null;this.account.set(null);this.phase.set("guest");}
    catch{this.phase.set("error");}finally{this.busy=false;}
  }
}
