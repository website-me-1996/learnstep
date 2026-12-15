declare module "*hybrid-tutor-policy.js" {
  export interface CloudWeeklyEvidence {purpose:"weekly";track:string;family:string;attempts:number;tasks:number;firstPass:number;passedTasks:number;recovered:number;unresolved:number;hints:number;predictions:number;correctPredictions:number;repeatedWeakness:boolean}
  export function cloudWeeklyEvidence(input:unknown):CloudWeeklyEvidence|null;
  export function chooseTrustedWorkout(evidence:{enough:boolean;family:string;attempts:number;tasks:number;firstPass:number;passedTasks:number;recovered:number;unresolved:number;hints:number;predictions:number;correctPredictions:number;repeatedWeakness:boolean},options:readonly {id?:string}[]):{id:string;index:number;reason:string;source:"trusted_evidence";minutes:number}|null;
}
