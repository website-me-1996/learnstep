declare module "*learning-agents.js" {
  export interface AgentContext {track:string;lessonId:string;stepId:string;concept:string;task?:string;activity:string;completedLessons?:number}
  export interface AgentPlan {
    level:"foundational"|"practicing"|"confident";
    levelLabel:string;
    exercise:{concept:string;task:string;visual:string;approach:string};
    evaluation:{passed:boolean;errorType:string|null;category:string|null;hint:string|null;hintStage:number}|null;
    next:{action:"apply"|"retry"|"advance";label:string};
  }
  export function createLearningAgents(options?:{storage?:Pick<Storage,"getItem"|"setItem">|null;profileId?:string}):{
    plan(context:AgentContext):AgentPlan;
    assess(context:AgentContext,result:{passed:boolean;errorType?:string;line?:number}):AgentPlan;
    answerPrediction(context:AgentContext,correct:boolean):AgentPlan;
    setProfile(profile:string):void;
  };
}
