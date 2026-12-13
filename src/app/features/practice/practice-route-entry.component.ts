import { Component, computed, inject } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { toSignal } from "@angular/core/rxjs-interop";
import { practiceLabs } from "../../../../practice-catalog.js";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LabComponent } from "./lab.component";

@Component({
  imports:[LabComponent,RouterLink],
  template:`
    @if(query().get('classic')!=='1'){
      @if(selected();as lab){
        @for(item of [lab];track item.id){
          <learnstep-lab [lab]="item" [next]="next()" />
        }
      } @else {
        <main><h1>{{a.text('التمرين غير موجود.','Exercise not found.')}}</h1>
        <a routerLink="/practice">{{a.text('كل التمارين','All exercises')}}</a></main>
      }
    }
  `
})
export class PracticeRouteEntryComponent {
  readonly a=inject(AppearancePreferencesService);
  private readonly route=inject(ActivatedRoute);
  readonly query=toSignal(this.route.queryParamMap,{initialValue:this.route.snapshot.queryParamMap});
  readonly params=toSignal(this.route.paramMap,{initialValue:this.route.snapshot.paramMap});
  readonly selected=computed(()=>practiceLabs.find(l=>!l.href && l.id===this.params().get("labId") && l.track===this.params().get("track")));
  readonly next=computed(()=>{
    const lab=this.selected();
    if(!lab) return undefined;
    const level=this.query().get("level"),topic=this.query().get("topic");
    const list=practiceLabs.filter(l=>l.track===lab.track && (!level||l.level===level) && (!topic||l.topic===topic));
    const i=list.indexOf(lab);
    return i<0?undefined:list[i+1];
  });
}
