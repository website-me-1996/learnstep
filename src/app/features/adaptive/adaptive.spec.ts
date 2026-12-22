import {it,expect} from 'vitest'
import {day,identify,preferred,readTrials,recommend,topicGroups,topics,type Trial,type Topic} from './adaptive'
import {drill} from './drills'
import {catalog} from '../lessons/intelligence-catalog'
import {ADAPTIVE_TOPICS} from "../../core/sync/progress-sync-data";
const now=Date.now()
const sample=(seed:number,ok=true,method:Trial['method']='visual',at=now):Trial=>({method,topic:'loop',at,seed,ok})
const attempts=[0,1,2,3,4,5].map(i=>sample(i,i%2===0,i%2?'steps':'visual',i<3?now-day:now))
it('requires enough evidence on multiple days for each method',()=>{
 expect(preferred(attempts.slice(0,5),'loop',now).winner).toBeNull()
 expect(preferred(attempts.map(t=>({...t,at:now})),'loop',now).winner).toBeNull()
 expect(preferred(attempts,'loop',now).winner).toBe('visual')
 expect(preferred(attempts,'index',now).winner).toBeNull()
 expect(preferred(attempts,'loop',now+29*day).winner).toBeNull()
})
it('alternates after failure and fades help after two successes',()=>{
 expect(preferred([sample(1,false)],'loop',now).next).toBe('steps')
 expect(preferred([sample(1),sample(2)],'loop',now).next).toBe('solo')
})
it('recalls at a day then a week',()=>{
 expect(preferred([sample(1)],'loop',now+day).next).toBe('recall')
 expect(preferred([sample(2,true,'recall')],'loop',now+6*day).due).toBe(false)
 expect(preferred([sample(2,true,'recall')],'loop',now+7*day).due).toBe(true)
})
it('counts distinct steps, assistance and recovery',()=>{
 const e={track:'database',lessonId:'student-filter',stepId:'a',at:now,kind:'attempt' as const,passed:false}
 expect(recommend([e,e,{...e,passed:true},{...e,stepId:'b',kind:'hint'},{...e,stepId:'b',passed:true},{...e,stepId:'c',at:now-15*day}],[],now)[0]).toMatchObject({topic:'filter',missed:1,first:0,help:1,total:2,pending:0})
 expect(identify('js','unknown')).toBeNull()
})
it('ignores invalid and duplicate trials',()=>{
 expect(readTrials(JSON.stringify([sample(1),sample(1),null,sample(-5),sample(3,true,'steps',now+day)]),now)).toEqual([sample(1)])
})
it('keeps the transfer task different from the demonstration',()=>{
 for(const topic of Object.keys(topics) as Topic[])for(let n=0;n<306;n++){
  const item=drill(topic,n)
  expect(item.code).not.toBe(drill(topic,(n+53)%306).code)
  expect(Number.isInteger(item.answer)).toBe(true)
  expect(item.answer).toBeGreaterThanOrEqual(0)
  expect(item.answer).toBeLessThanOrEqual(9999)
  expect(item.steps.length).toBeGreaterThan(0)
  expect(item.pairs.length).toBeGreaterThan(0)
 }
 expect(drill('loop',17).answer).toBe(3)
})
it('generalizes curriculum identification across all six tracks and matches sync topics',()=>{
 const allKeys=Object.keys(topics) as Topic[]
 expect(allKeys.length).toBe(24)
 expect(allKeys[0]).toBe('loop')
 const grouped=topicGroups.flatMap(g=>g.keys)
 expect(grouped).toHaveLength(allKeys.length)
 expect(new Set(grouped)).toEqual(new Set(allKeys))
 expect(new Set(ADAPTIVE_TOPICS)).toEqual(new Set(allKeys))
 const covered=catalog.filter(l=>identify(l.track,[l.id,l.title,l.skill||''].join(' '))!==null)
 expect(covered.length).toBe(catalog.length)
 expect(identify('js','unknown')).toBeNull()
 expect(identify('unknown-track','for loop')).toBeNull()
})
