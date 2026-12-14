import {Injectable,inject,signal,DestroyRef} from "@angular/core";
import {createLearningAgents,AgentContext,AgentPlan} from "../../../../learning-agents.js";
import {LEARNER_STORAGE,LearnerStorageService} from "./learner-storage.service";

export type LessonAgentContext=AgentContext;
export type LessonAgentPlan=AgentPlan;

@Injectable({providedIn:"root"})
export class LessonAgentsService {
  private readonly reader=inject(LearnerStorageService);
  private readonly storage=inject(LEARNER_STORAGE) as Storage|null;
  private readonly agents=createLearningAgents({storage:this.storage});
  private readonly version=signal(0);
  private readonly refresh=()=>this.version.update(v=>v+1);
  constructor(){
    window.addEventListener("storage",this.refresh);
    window.addEventListener("steplearn:progress-imported",this.refresh);
    inject(DestroyRef).onDestroy(()=>{
      window.removeEventListener("storage",this.refresh);
      window.removeEventListener("steplearn:progress-imported",this.refresh);
    });
  }
  private active(profile?:string){
    const active=this.reader.activeProfile();
    if(!active.ok||(profile!==undefined&&profile!==active.value.profile.id))return false;
    this.agents.setProfile(active.value.profile.id);
    return true;
  }
  plan(context:AgentContext):AgentPlan|null{
    this.version();
    return this.active()?this.agents.plan(context):null;
  }
  record(profile:string,context:AgentContext,passed:boolean,errorType?:string,line?:number){
    if(!this.active(profile)||typeof passed!=="boolean")return null;
    // Only outcomes supplied by the existing validator; no code or credentials.
    if(["predict","prediction","quiz","diagnose","choice"].includes(context.activity))
      this.agents.answerPrediction(context,passed);
    const plan=this.agents.assess(context,{passed,errorType,line});
    this.refresh();
    return plan;
  }
}
