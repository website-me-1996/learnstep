import {Component,computed,inject,input,signal,HostListener} from '@angular/core';
import {AppearancePreferencesService} from '../../core/services/appearance-preferences.service';
import {LearnerStorageService,LEARNER_STORAGE} from '../../core/services/learner-storage.service';
import type {LearnerWeeklyEvent} from '../../shared/models/learner-progress';
import {topics,topicsEn,topicGroups,preferred,recommend,readTrials,day,type Topic,type Trial,type Method} from './adaptive';
import {drill} from './drills';

@Component({
 selector:'learnstep-adaptive',
 templateUrl:'./adaptive.component.html',
 styleUrl:'./adaptive.component.css'
})
export class AdaptiveComponent{
 readonly profile=input.required<string>();
 readonly events=input<readonly LearnerWeeklyEvent[]>([]);
 readonly focus=input<Topic|null>(null);
 readonly topics=topics;
 readonly topicsEn=topicsEn;
 readonly groups=topicGroups;
 readonly keys=Object.keys(topics) as Topic[];
 readonly methodNames={solo:'اختبار مستقل',visual:'جدول بصري',steps:'يا كمبيوتر',recall:'مراجعة مؤجّلة'};
 readonly methodNamesEn={solo:'Solo check',visual:'Visual table',steps:'Step trace',recall:'Delayed recall'};
 readonly a=inject(AppearancePreferencesService);
 private reader=inject(LearnerStorageService);
 private storage=inject(LEARNER_STORAGE);
 readonly log=signal<Trial[]>([]);
 readonly warning=signal('');
 readonly chosen=signal<Topic|null>(null);
 readonly phase=signal<'plan'|'demo'|'question'|'result'>('plan');
 readonly now=signal(Date.now());
 readonly rows=computed(()=>recommend(this.events(),this.log(),this.now()));
 readonly topic=computed(()=>this.chosen()??this.focus()??this.rows()[0].topic);
 readonly row=computed(()=>this.rows().find(r=>r.topic===this.topic())!);
 readonly plan=computed(()=>preferred(this.log(),this.topic(),this.now()));
 readonly index=signal(0);
 readonly seed=signal(0);
 readonly method=signal<Method>('visual');
 readonly demo=computed(()=>drill(this.topic(),(this.seed()+53)%306,this.a.locale()==='en'));
 readonly quiz=computed(()=>drill(this.topic(),this.seed(),this.a.locale()==='en'));
 readonly answer=signal<number|null>(null);
 readonly invalid=signal(false);
 readonly owner=signal('');
 topicLabel(key:Topic){return this.a.text(topics[key],topicsEn[key]);}
 methodLabel(method:Method){return this.a.text(this.methodNames[method],this.methodNamesEn[method]);}
 private key(){return 'learnstep-adaptive-v1:'+this.profile()}
 private valid(){
   const active=this.reader.activeProfile();
   return active.ok&&active.value.profile.id===this.profile()
 }
 ngOnInit(){this.reload()}
 @HostListener('window:storage')
 @HostListener('window:focus')
 @HostListener('window:steplearn:progress-imported')
 reload(){
   if(!this.valid()){this.owner.set('');this.log.set([]);this.phase.set('plan');return}
   this.now.set(Date.now());this.owner.set(this.profile());
   try{
    if(!this.storage)throw Error()
    const data=readTrials(this.storage.getItem(this.key()),this.now())
    if(JSON.stringify(data)!==JSON.stringify(this.log()))this.phase.set('plan')
    this.log.set(data);this.warning.set('')
   }catch{this.warning.set(this.a.text('تعذّر قراءة سجل التدريب على هذا الجهاز. لن تُحفظ المحاولة.','Could not read practice history on this device. This attempt will not be saved.'))}
 }
 select(value:string){if(Object.hasOwn(topics,value)){this.chosen.set(value as Topic);this.phase.set('plan')}}
 start(){
   this.reload()
   if(!this.valid())return
   this.chosen.set(this.topic())
   const previous=this.log().filter(t=>t.topic===this.topic())
   let seed=(previous.length?previous.at(-1)!.seed+137:17)%306
   const used=new Set(previous.map(t=>t.seed))
   for(let n=0;n<306&&used.has(seed);n++)seed=(seed+1)%306
   this.index.set(0);this.seed.set(seed);this.answer.set(null);this.invalid.set(false)
   this.method.set(this.plan().next)
   this.phase.set((this.method()==='recall'||this.method()==='solo')?'question':'demo')
 }
 submit(raw:string){
  if(this.phase()!=='question'||!this.valid())return
  const text=raw.trim().replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632))
  if(!/^\d{1,4}$/.test(text)){this.invalid.set(true);return}
  const at=Date.now()
  const trial:Trial={topic:this.topic(),method:this.method(),at,ok:Number(text)===this.quiz().answer,seed:this.seed()}
  this.answer.set(Number(text));this.phase.set('result');this.now.set(at)
  if(this.warning())return
  try{
   if(!this.storage)throw Error()
   const old=readTrials(this.storage.getItem(this.key()),at)
   if(old.some(t=>t.topic===trial.topic&&t.seed===trial.seed)){this.reload();return}
   const next=[...old,trial].slice(-300)
   if(!('setItem' in this.storage)||typeof this.storage.setItem!=='function')throw Error()
   this.storage.setItem(this.key(),JSON.stringify(next));this.log.set(next)
   if(typeof window!=='undefined')window.dispatchEvent(new Event('steplearn:progress-saved'))
  }catch{this.warning.set(this.a.text('تعذّر الحفظ. لن تدخل النتيجة في التوصية.','Save failed. This result will not affect recommendations.'))}
 }
}
