import {AccountCloudService} from "./core/services/account-cloud.service";
import {LearningFeedbackService} from "./core/services/learning-feedback.service";
import {LinkedProgressService} from "./features/settings/linked-progress.service";
import { ConfirmationComponent } from "./shared/confirmation.component";
import { ConfirmationService } from "./core/services/confirmation.service";
import { afterEveryRender, Component, DestroyRef, inject, signal } from "@angular/core";
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { AppearancePreferencesService } from "./core/services/appearance-preferences.service";
import { returnToList } from "./core/services/navigation";
import { AppearanceTheme } from "./shared/models/appearance-preferences";
import { PracticeHostComponent } from "./features/practice/practice-host.component";

@Component({
  imports: [ConfirmationComponent, PracticeHostComponent, RouterLink, RouterLinkActive, RouterOutlet],
  selector: "app-root",
  styleUrl: "./app.css",
  templateUrl: "./app.html"
})
export class App {
  readonly rewards=inject(LearningFeedbackService);
  readonly confirmation = inject(ConfirmationService);
  readonly appearance = inject(AppearancePreferencesService);
  readonly cloud = inject(AccountCloudService);
  readonly menuOpen = signal(false);
  private lastDarkTheme: AppearanceTheme = "classic";
  toggleLight(): void {
    const theme = this.appearance.preferences().theme;
    if (theme !== "paper") {
      this.lastDarkTheme = theme;
      this.appearance.setTheme("paper");
    } else if (this.appearance.setTheme(this.lastDarkTheme).ok === false && this.appearance.preferences().theme === "paper") {
      this.appearance.setTheme("classic");
    }
  }
  private path = "";
  private cancel = () => {};

  constructor() {
    afterEveryRender(() => {
      const heading = document.querySelector("main h1, .practice-host:not([hidden]) #practiceLabTitle");
      const name = heading?.textContent?.trim();
      const title = name ? name + " · Learn Step" : "Learn Step";
      if (document.title !== title) document.title = title;
    });
    const ref=inject(DestroyRef);
    const sync=inject(LinkedProgressService);
    const cloud=this.cloud;
    cloud.start(()=>!ref.destroyed && !document.hidden && ["/home","/learning-paths","/progress","/settings"].includes(this.path),()=>["/home","/settings"].includes(this.path));
    ref.onDestroy(()=>cloud.stop());
    // Do not replace stored progress while an editor or exercise is open.
    const available=()=>!cloud.isBound() && !cloud.account() && !ref.destroyed && !document.hidden && navigator.onLine &&
      ["/home","/learning-paths","/progress"].includes(this.path);
    const refresh=()=>{void sync.background(available).then(changed=>{
      if(changed && !ref.destroyed) this.appearance.refreshStars();
    });};
    // Another tab writes the timestamp only after applying all merged records.
    const imported=(event:StorageEvent)=>{
      if(event.newValue && sync.profile && event.key==="learnstep-sync-time-v1:"+sync.profile.id){
        this.appearance.refreshStars();
        window.dispatchEvent(new Event("steplearn:progress-imported"));
      }
    };
    window.addEventListener("storage",imported);
    const timer=window.setInterval(refresh,60000);
    window.addEventListener("online",refresh);
    document.addEventListener("visibilitychange",refresh);
    ref.onDestroy(()=>{
      this.cancel();
      clearInterval(timer);
      window.removeEventListener("storage",imported);
      window.removeEventListener("online",refresh);
      document.removeEventListener("visibilitychange",refresh);
    });
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) {
        this.menuOpen.set(false);
        this.cancel();
        if (this.confirmation.pending()) this.confirmation.answer(false);
      }
      if (!(event instanceof NavigationEnd)) return;
      const previous = this.path;
      this.path = event.urlAfterRedirects.split(/[?#]/)[0];
      if(previous!==this.path){refresh();void cloud.sync();}
      // Query-only step and filter changes must not steal keyboard focus.
      if (previous && previous !== this.path) this.focusPage(previous);
    });
  }

  focusPage(previous = "") {
    this.cancel();
    const shell = document.querySelector(".preview-shell");
    if (!shell) return;
    const restore = returnToList(previous, this.path);
    const abort = new AbortController();
    const find = () => {
      const main = shell.querySelector("main");
      if (restore && main?.getAttribute("aria-busy") === "true") return;
      const title = main?.querySelector<HTMLElement>("h1") ??
        shell.querySelector<HTMLElement>(".practice-host:not([hidden]) #practiceLabTitle, [role=alert]:not([hidden])");
      if (!title || !title.getClientRects().length) return;
      const link = restore && main
        ? Array.from(main.querySelectorAll<HTMLAnchorElement>(".lesson-list a, .course-link, a.lab"))
            .find(item => item.pathname === previous)
        : undefined;
      this.cancel();
      if (link) {
        link.focus({preventScroll:true});
        link.scrollIntoView({block:"center"});
      } else {
        title.tabIndex = -1;
        title.focus({preventScroll:true});
        if (previous) window.scrollTo(0, 0);
        else title.scrollIntoView({block:"start"});
      }
    };
    // Lazy course views render their heading only after the curriculum arrives.
    const observer = new MutationObserver(find);
    const frame = requestAnimationFrame(() => {
      observer.observe(shell, {childList:true, subtree:true, attributes:true, attributeFilter:["hidden","aria-busy"]});
      find();
    });
    const timer = window.setTimeout(() => this.cancel(), 10000);
    this.cancel = () => {
      abort.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      clearTimeout(timer);
      this.cancel = () => {};
    };
    for (const name of ["keydown","pointerdown","wheel"]) {
      window.addEventListener(name, this.cancel, {signal:abort.signal, passive:true});
    }
  }
}
