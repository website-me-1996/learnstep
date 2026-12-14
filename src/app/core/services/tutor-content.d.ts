declare module "*tutor-content.js" {
  export interface BenefitOption {summary:string;detail:string;code:string;result:string;english:string;next:string;modelLabel:string;angle:number}
  export function buildBenefitOptions(context:{track:string;publicConcept:string;task?:string;lessonFact?:string},submission:string,more?:boolean,previous?:number):BenefitOption[];
}
