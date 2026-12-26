import {AccountCloudService} from "./core/services/account-cloud.service";
import {LearnerStorageService} from "./core/services/learner-storage.service";
import { ConfirmationComponent } from "./shared/confirmation.component";
import { ConfirmationService } from "./core/services/confirmation.service";
import { afterEveryRender, Component, ComponentRef, computed, DestroyRef, ElementRef, inject, Injector, signal, viewChild, ViewContainerRef } from "@angular/core";
import { NavigationEnd, NavigationSkipped, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { SwUpdate } from "@angular/service-worker";
import { AppearancePreferencesService } from "./core/services/appearance-preferences.service";
import { returnToList } from "./core/services/navigation";
import { PracticeHostComponent } from "./features/practice/practice-host.component";

@Component({
  imports: [ConfirmationComponent, PracticeHostComponent, RouterLink, RouterLinkActive, RouterOutlet],
  selector: "app-root",
  styleUrl: "./app.css",
  templateUrl: "./app.html"
})
export class App {
  readonly confirmation = inject(ConfirmationService);
  readonly appearance = inject(AppearancePreferencesService);
  readonly cloud = inject(AccountCloudService);
  private path = "";
  private readonly routePath = signal("");
  readonly wide = signal(false);
  readonly mobileMenuOpen = signal(false);
  readonly sidebarCollapsed = signal(false);
  readonly sidebar = computed(() => this.wide() && !!this.cloud.account() &&
    ["/home", "/dashboard", "/profile", "/learning-paths", "/project", "/practice", "/progress", "/settings"].includes(this.routePath()));
  readonly showFooter = computed(() => {
    const p = this.routePath();
    return ["", "/", "/home", "/dashboard", "/learning-paths", "/practice", "/project", "/progress", "/settings", "/profile"].includes(p) ||
      /^\/learning-paths\/[^/]+$/.test(p);
  });
  readonly footerTracks = [
    { route: "/learning-paths/html", label: "HTML" },
    { route: "/learning-paths/css", label: "CSS" },
    { route: "/learning-paths/js", label: "JavaScript" },
    { route: "/learning-paths/database", label: "SQL" },
    { route: "/learning-paths/angular", label: "Angular" },
    { route: "/learning-paths/csharp", label: "C#" }
  ] as const;
  readonly menuExpanded = computed(() => this.wide() ? !this.sidebarCollapsed() : this.mobileMenuOpen());
  readonly menuToggle = viewChild<ElementRef<HTMLButtonElement>>("menuToggle");
  readonly searchHost = viewChild("searchHost", { read: ViewContainerRef });
  private searchRef?: ComponentRef<{ open(): void; close(): void; isOpen(): boolean }>;
  private openingSearch = false;
  readonly navItems = [
    {route:"/home",ar:"الرئيسية",en:"Home",icon:"home"},
    {route:"/learning-paths",ar:"المسارات",en:"Learning paths",icon:"paths"},
    {route:"/practice",ar:"التمارين",en:"Practice",icon:"code"},
    {route:"/project",ar:"مشروعاتي",en:"Projects",icon:"folder"},
    {route:"/progress",ar:"تقدمي",en:"Progress",icon:"chart"}
  ] as const;
  
  async openSearch(): Promise<void> {
    if (this.searchRef) {
      this.searchRef.instance.open();
      return;
    }
    if (this.openingSearch) return;
    const host = this.searchHost();
    if (!host) return;
    this.openingSearch = true;
    try {
      const { GlobalSearchDialogComponent } = await import("./shared/global-search-dialog.component");
      this.searchRef = host.createComponent(GlobalSearchDialogComponent);
    } finally {
      this.openingSearch = false;
    }
  }

  toggleMenu(): void {
    if (this.sidebar()) this.sidebarCollapsed.update(value => !value);
    else if (!this.wide()) this.mobileMenuOpen.update(value => !value);
  }

  dismissMenu(event: Event): void {
    if (event.defaultPrevented || this.wide() || !this.mobileMenuOpen() || this.confirmation.pending()) return;
    event.preventDefault();
    event.stopPropagation();
    this.mobileMenuOpen.set(false);
    this.menuToggle()?.nativeElement.focus();
  }
  private cancel = () => {};

  constructor() {
    afterEveryRender(() => {
      const heading = document.querySelector("main h1, .practice-host:not([hidden]) #practiceLabTitle");
      const name = heading?.textContent?.trim();
      const title = name ? name + " · Learn Step" : "Learn Step";
      if (document.title !== title) document.title = title;
    });
    const ref=inject(DestroyRef);
    const swUpdate = inject(SwUpdate, { optional: true });
    if (swUpdate?.isEnabled) {
      swUpdate.versionUpdates.pipe(takeUntilDestroyed(ref)).subscribe(event => {
        if (event.type === "VERSION_READY") {
          void swUpdate.activateUpdate().then(() => window.location.reload());
        }
      });
      void swUpdate.checkForUpdate().catch(() => {});
    }
    const media=window.matchMedia("(min-width: 1100px)");
    this.wide.set(media.matches);
    const resize=()=>{this.wide.set(media.matches);this.mobileMenuOpen.set(false);};
    media.addEventListener("change",resize);
    ref.onDestroy(()=>media.removeEventListener("change",resize));
    const injector = inject(Injector);
    const learnerStorage = inject(LearnerStorageService);
    const cloud=this.cloud;
    cloud.start(()=>!ref.destroyed && !document.hidden && ["/home","/dashboard", "/profile","/learning-paths","/progress","/settings"].includes(this.path),()=>["/home","/dashboard", "/profile","/settings"].includes(this.path));
    ref.onDestroy(()=>cloud.stop());
    // Do not replace stored progress while an editor or exercise is open.
    const available=()=>!cloud.isBound() && !cloud.account() && !ref.destroyed && !document.hidden && navigator.onLine &&
      ["/home","/dashboard", "/profile","/learning-paths","/progress"].includes(this.path);
    const hasLegacyAutoSync=()=>{
      try{
        const active=learnerStorage.activeProfile();
        if(!active.ok)return false;
        const id=active.value.profile.id;
        return globalThis.localStorage?.getItem("learnstep-auto-sync-v1:"+id)==="1" &&
          !!globalThis.localStorage?.getItem("learnstep-sync-code-v1:"+id);
      }catch{return false;}
    };
    const refresh=()=>{
      if(!available()||!hasLegacyAutoSync())return;
      void import("./features/settings/linked-progress.service").then(({LinkedProgressService})=>{
        if(ref.destroyed||!available())return;
        void injector.get(LinkedProgressService).background(available).then(changed=>{
          if(changed && !ref.destroyed) this.appearance.refreshStars();
        });
      }).catch(()=>{});
    };
    // Another tab writes the timestamp only after applying all merged records.
    const imported=(event:StorageEvent)=>{
      const active=learnerStorage.activeProfile();
      if(event.newValue && active.ok && event.key==="learnstep-sync-time-v1:"+active.value.profile.id){
        this.appearance.refreshStars();
        window.dispatchEvent(new Event("steplearn:progress-imported"));
      }
    };
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        void this.openSearch();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    window.addEventListener("storage",imported);
    const timer=window.setInterval(refresh,60000);
    window.addEventListener("online",refresh);
    document.addEventListener("visibilitychange",refresh);
    ref.onDestroy(()=>{
      this.cancel();
      clearInterval(timer);
      window.removeEventListener("keydown", onGlobalKey);
      window.removeEventListener("storage",imported);
      window.removeEventListener("online",refresh);
      document.removeEventListener("visibilitychange",refresh);
    });
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) {
        this.cancel();
        if (this.confirmation.pending()) this.confirmation.answer(false);
      }
      if (event instanceof NavigationSkipped) {
        if (this.mobileMenuOpen()) {this.mobileMenuOpen.set(false);this.menuToggle()?.nativeElement.focus();}
        return;
      }
      if (!(event instanceof NavigationEnd)) return;
      this.mobileMenuOpen.set(false);
      const previous = this.path;
      this.path = event.urlAfterRedirects.split(/[?#]/)[0];
      this.routePath.set(this.path);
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
    // Observe only during pending focus restoration; coalesce mutation bursts into one lookup per frame.
    let frame:number|undefined;
    const schedule=()=>{if(frame!==undefined||abort.signal.aborted)return;frame=requestAnimationFrame(()=>{frame=undefined;find();});};
    const observer=new MutationObserver(schedule);
    observer.observe(shell,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","aria-busy"]});
    schedule();
    const timer = window.setTimeout(() => this.cancel(), 10000);
    this.cancel = () => {
      abort.abort();
      if(frame!==undefined)cancelAnimationFrame(frame);
      observer.disconnect();
      clearTimeout(timer);
      this.cancel = () => {};
    };
    for (const name of ["keydown","pointerdown","wheel"]) {
      window.addEventListener(name, this.cancel, {signal:abort.signal, passive:true});
    }
  }
}
