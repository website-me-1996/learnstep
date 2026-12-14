// Export only authored fixture data, never browser/learner records.
import {practiceLabs} from "../practice-catalog.js";
const output=practiceLabs.filter(l=>l.steps).map(l=>({id:l.id,track:l.track,interaction:l.web?.interaction,steps:l.steps.map(s=>({
  id:s.id,kind:s.kind,correct:s.correct,options:s.options,
  reference:s.canonical??(Array.isArray(s.example)?s.example[0]:s.example)
}))}));
console.log(JSON.stringify(output));
