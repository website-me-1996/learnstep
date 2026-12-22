import {AfterViewInit, Component, ElementRef, inject, input, OnChanges, OnDestroy, output, signal, ViewChild} from "@angular/core";
import {basicSetup, EditorView} from "codemirror";
import {Compartment, EditorState} from "@codemirror/state";
import {StreamLanguage} from "@codemirror/language";
import {csharp} from "@codemirror/legacy-modes/mode/clike";
import {css} from "@codemirror/lang-css";
import {html} from "@codemirror/lang-html";
import {javascript} from "@codemirror/lang-javascript";
import {json} from "@codemirror/lang-json";
import {AppearancePreferencesService} from "../../../core/services/appearance-preferences.service";
import {FocusAiService} from "../../../core/services/focus-ai.service";

function language(path:string) {
  switch(path.split(".").pop()){
    case "cs": return StreamLanguage.define(csharp);
    case "ts": return javascript({typescript:true});
    case "css": case "scss": return css();
    case "html": case "svg": return html();
    case "json": return json();
    default: return [];
  }
}

@Component({
  selector:"learnstep-source-editor",
  template:`
    <div #host dir="ltr"></div>
    @if(!locked()){
      <div class="symbols" role="group" [attr.aria-label]="a.text('رموز الكود','Code symbols')" dir="ltr">
        @for(symbol of symbols;track symbol){
          <button type="button" (click)="insert(symbol)">{{symbol}}</button>
        }
      </div>
    }
    @if(tooLong()){<span role="alert">{{a.text('تجاوزت الحد الأقصى للحروف','Character limit exceeded')}} · {{limit()}}</span>}
  `,
  styles:[`
    :host{display:block;min-width:0}
    [dir=ltr]{text-align:left}
    .symbols{display:none}
    @media(max-width:760px),(pointer:coarse){
      .symbols{display:flex;flex-wrap:wrap;gap:.25rem;margin-block:.5rem}
      button{font:1rem monospace;min-width:44px;min-height:44px;border:1px solid var(--app-line);
        border-radius:.5rem;background:var(--app-raised);color:var(--app-ink)}
    }
  `]
})
export class SourceEditorComponent implements AfterViewInit, OnChanges, OnDestroy {
  readonly a=inject(AppearancePreferencesService);
  private readonly focusAi=inject(FocusAiService,{optional:true});
  readonly path=input.required<string>();
  readonly source=input.required<string>();
  readonly locked=input.required<boolean>();
  readonly limit=input.required<number>();
  readonly edited=output<string>();
  readonly symbols=["(",")","{","}",";","=",'"',"<",">"];
  @ViewChild("host") host!:ElementRef<HTMLElement>;
  private view?:EditorView;
  private readonly editable=new Compartment();
  private filename="";
  readonly tooLong=signal(false);

  private permissions(){
    return [EditorState.readOnly.of(this.locked()),EditorView.editable.of(!this.locked())];
  }

  private state(){
    this.filename=this.path();
    this.tooLong.set(false);
    return EditorState.create({
      doc:this.source(),
      extensions:[basicSetup,language(this.filename),EditorView.lineWrapping,
        this.editable.of(this.permissions()),
        EditorView.contentAttributes.of({"aria-label":this.filename,dir:"ltr",spellcheck:"false"}),
        EditorView.theme({
          "&":{maxHeight:"26rem",background:"#fff",color:"#12251f",borderRadius:".5rem",fontSize:"1rem"},
          ".cm-content":{minHeight:"12rem",caretColor:"#152924"},
          ".cm-scroller":{overflow:"auto"},
          "&.cm-focused":{outline:"3px solid var(--app-accent)"}
        }),
        EditorState.changeFilter.of(tr=>{
          if(!tr.docChanged) return true;
          this.tooLong.set(tr.newDoc.length>this.limit());
          return !this.locked() && !this.tooLong();
        }),
        EditorView.updateListener.of(update=>{
          if(update.docChanged && !this.locked()){
            let inserted=0;
            let deleted=0;
            update.changes.iterChanges((fromA,toA,_fromB,_toB,insertedText)=>{
              deleted+=toA-fromA;
              inserted+=insertedText.length;
            });
            this.focusAi?.recordEditorDelta(inserted,deleted);
            this.edited.emit(update.state.doc.toString());
          }
        })
      ]
    });
  }

  ngAfterViewInit(){
    this.view=new EditorView({state:this.state(),parent:this.host.nativeElement});
  }

  ngOnChanges(){
    const view=this.view;
    if(!view) return;
    // Do not let Undo recover the previous file, exercise or playground.
    if(this.path()!==this.filename || view.state.doc.toString()!==this.source().replace(/\r\n?/g,"\n")){
      view.setState(this.state());
    }else if(view.state.readOnly!==this.locked()){
      view.dispatch({effects:this.editable.reconfigure(this.permissions())});
    }
  }

  insert(symbol:string){
    if(!this.view || this.locked()) return;
    this.view.dispatch(this.view.state.replaceSelection(symbol));
    this.view.focus();
  }
  ngOnDestroy(){this.view?.destroy();}
}
