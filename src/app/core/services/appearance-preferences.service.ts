import {distinctStars} from "../domain/reward-identity";
import { Inject, Injectable, InjectionToken, computed, signal } from "@angular/core";
import {
  APPEARANCE_FONTS,
  APPEARANCE_THEMES,
  AppearanceFont,
  AppearancePreferences,
  AppearanceSaveResult,
  AppearanceTheme,
  DEFAULT_APPEARANCE_PREFERENCES,
  LineSpacing,
  TextSize,
  UiLanguage
} from "../../shared/models/appearance-preferences";

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

const PREFERENCES_KEY = "learnstep-preferences-v1";
const ACTIVE_PROFILE_KEY = "khotwa-active-learner-v1";
const STAR_KEY_PREFIX = "learnstep-stars-v1:";
const MAX_STARS = 16_000;
const LIGHT_THEMES: ReadonlySet<AppearanceTheme> = new Set(["frosted-light", "paper", "amber", "blueprint"]);
const LEGACY_THEME_MAP: Readonly<Record<string, AppearanceTheme>> = {
  studio: "frosted-light",
  classic: "emerald-night",
  emerald: "emerald-night",
  graphite: "emerald-night",
  ocean: "midnight-aurora",
  violet: "midnight-aurora"
};

function browserStorage(): PreferenceStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const APPEARANCE_STORAGE = new InjectionToken<PreferenceStorage | null>(
  "APPEARANCE_STORAGE",
  { providedIn: "root", factory: browserStorage }
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizeAppearancePreferences(value: unknown): AppearancePreferences {
  const source = isRecord(value) ? value : {};
  const rawTheme = typeof source["theme"] === "string" ? source["theme"] : "";
  const mappedTheme = LEGACY_THEME_MAP[rawTheme] ?? rawTheme;
  const theme = APPEARANCE_THEMES.find(option => option.id === mappedTheme)?.id
    ?? DEFAULT_APPEARANCE_PREFERENCES.theme;
  const font = APPEARANCE_FONTS.find(option => option.id === source["font"])?.id
    ?? DEFAULT_APPEARANCE_PREFERENCES.font;
  const language: UiLanguage = source["language"] === "en" ? "en" : "ar";
  const size: TextSize = source["size"] === "small" || source["size"] === "large" || source["size"] === "extra-large"
    ? source["size"]
    : "normal";
  const spacing: LineSpacing = source["spacing"] === "roomy" ? "roomy" : "normal";
  const sound = typeof source["sound"] === "boolean" ? source["sound"] : true;
  return { language, theme, font, size, spacing, sound };
}

@Injectable({ providedIn: "root" })
export class AppearancePreferencesService {
  readonly loadError = signal(false);
  private readonly preferencesState = signal({ ...DEFAULT_APPEARANCE_PREFERENCES });
  private readonly storedPreferencesState = signal({ ...DEFAULT_APPEARANCE_PREFERENCES });
  private readonly starsState = signal(0);

  readonly preferences = this.preferencesState.asReadonly();
  readonly stars = this.starsState.asReadonly();
  readonly locale = computed(() => this.preferencesState().language);
  readonly isDark = computed(() => !LIGHT_THEMES.has(this.preferencesState().theme));
  readonly celebrating = signal(false);
  private celebrateTimer?: ReturnType<typeof setTimeout>;
  private transitionTimer?: ReturnType<typeof setTimeout>;
  private lastLightTheme: AppearanceTheme = "frosted-light";
  private lastDarkTheme: AppearanceTheme = "emerald-night";

  celebrate(): void {
    clearTimeout(this.celebrateTimer);
    this.celebrating.set(true);
    this.celebrateTimer = setTimeout(() => this.celebrating.set(false), 1800);
  }

  constructor(@Inject(APPEARANCE_STORAGE) private readonly storage: PreferenceStorage | null) {
    const storedPreferences = this.loadPreferences();
    const stars = this.readEarnedStars();
    this.storedPreferencesState.set(storedPreferences);
    this.starsState.set(stars);
    this.preferencesState.set(this.effectivePreferences(storedPreferences, stars));
    this.applyToDocument(false);
  }

  text(arabic: string, english: string): string {
    return this.preferencesState().language === "en" ? english : arabic;
  }

  themeLabel(theme: typeof APPEARANCE_THEMES[number]): string {
    return this.text(theme.ar, theme.en);
  }

  fontLabel(font: typeof APPEARANCE_FONTS[number]): string {
    return this.text(font.ar, font.en);
  }

  setTheme(theme: AppearanceTheme): AppearanceSaveResult {
    const option = APPEARANCE_THEMES.find(item => item.id === theme);
    if (!option || option.stars > this.starsState()) return { ok: false, error: "locked-option" };
    return this.save({ theme }, true);
  }

  toggleColorScheme(): AppearanceSaveResult {
    const stars = this.starsState();
    const isUnlocked = (id: AppearanceTheme) =>
      (APPEARANCE_THEMES.find(item => item.id === id)?.stars ?? Infinity) <= stars;
    const target: AppearanceTheme = this.isDark()
      ? (isUnlocked(this.lastLightTheme) ? this.lastLightTheme : "frosted-light")
      : (isUnlocked(this.lastDarkTheme) ? this.lastDarkTheme : "emerald-night");
    if (!isUnlocked(target)) {
      return this.save({ theme: target }, true, true);
    }
    return this.setTheme(target);
  }

  setFont(font: AppearanceFont): AppearanceSaveResult {
    const option = APPEARANCE_FONTS.find(item => item.id === font);
    if (!option || option.stars > this.starsState()) return { ok: false, error: "locked-option" };
    return this.save({ font });
  }

  setLanguage(language: UiLanguage): AppearanceSaveResult {
    return this.save({ language });
  }

  setSize(size: TextSize): AppearanceSaveResult {
    return this.save({ size });
  }

  setSpacing(spacing: LineSpacing): AppearanceSaveResult {
    return this.save({ spacing });
  }

  setSound(sound: boolean): AppearanceSaveResult {
    return this.save({ sound });
  }

  reset(): AppearanceSaveResult {
    return this.save({ ...DEFAULT_APPEARANCE_PREFERENCES }, true);
  }

  refreshStars(): void {
    const stars = this.readEarnedStars();
    this.starsState.set(stars);
    this.preferencesState.set(this.effectivePreferences(this.storedPreferencesState(), stars));
    this.applyToDocument(false);
  }

  private loadPreferences(): AppearancePreferences {
    if (!this.storage) {
      this.loadError.set(true);
      return { ...DEFAULT_APPEARANCE_PREFERENCES };
    }
    try {
      const saved = this.storage.getItem(PREFERENCES_KEY);
      return saved === null
        ? { ...DEFAULT_APPEARANCE_PREFERENCES }
        : normalizeAppearancePreferences(JSON.parse(saved) as unknown);
    } catch {
      this.loadError.set(true);
      return { ...DEFAULT_APPEARANCE_PREFERENCES };
    }
  }

  private readEarnedStars(): number {
    if (!this.storage) return 0;
    try {
      const profileId = this.storage.getItem(ACTIVE_PROFILE_KEY) || "default";
      const saved = JSON.parse(this.storage.getItem(STAR_KEY_PREFIX + profileId) || "[]") as unknown;
      if (!Array.isArray(saved)) return 0;
      return Math.min(MAX_STARS, distinctStars(saved).length);
    } catch {
      return 0;
    }
  }

  private save(patch: Partial<AppearancePreferences>, animateTheme = false, allowQuickDark = false): AppearanceSaveResult {
    const next = normalizeAppearancePreferences({ ...this.storedPreferencesState(), ...patch });
    this.storedPreferencesState.set(next);
    const effective = allowQuickDark
      ? { ...this.effectivePreferences(next, this.starsState()), theme: next.theme }
      : this.effectivePreferences(next, this.starsState());
    this.preferencesState.set(effective);
    this.applyToDocument(animateTheme);
    if (!this.storage) return { ok: false, error: "storage-unavailable" };
    try {
      this.storage.setItem(PREFERENCES_KEY, JSON.stringify(next));
      return { ok: true, persisted: true };
    } catch {
      return { ok: false, error: "storage-unavailable" };
    }
  }

  private effectivePreferences(preferences: AppearancePreferences, stars: number): AppearancePreferences {
    const theme = APPEARANCE_THEMES.find(option => option.id === preferences.theme);
    const font = APPEARANCE_FONTS.find(option => option.id === preferences.font);
    return {
      ...preferences,
      theme: theme && (theme.stars <= stars || theme.id === "emerald-night" && preferences.theme === "emerald-night")
        ? preferences.theme
        : DEFAULT_APPEARANCE_PREFERENCES.theme,
      font: font && font.stars <= stars ? preferences.font : DEFAULT_APPEARANCE_PREFERENCES.font
    };
  }

  private applyToDocument(animateTheme = false): void {
    if (typeof document === "undefined") return;
    const preferences = this.preferencesState();
    if (LIGHT_THEMES.has(preferences.theme)) this.lastLightTheme = preferences.theme;
    else this.lastDarkTheme = preferences.theme;

    const applyDom = () => {
      const root = document.documentElement;
      root.lang = preferences.language;
      root.dir = preferences.language === "en" ? "ltr" : "rtl";
      root.dataset["theme"] = preferences.theme;
      root.dataset["siteFont"] = preferences.font;
      root.dataset["siteSize"] = preferences.size;
      root.dataset["siteSpacing"] = preferences.spacing;
      document.querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", APPEARANCE_THEMES.find(theme => theme.id === preferences.theme)?.color ?? "#EAF5F8");
      this.ensureFontStylesheet(preferences.font);
    };

    if (!animateTheme) {
      applyDom();
      return;
    }

    const prefersReduced = typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const docWithTransition = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!prefersReduced && typeof docWithTransition.startViewTransition === "function") {
      try {
        docWithTransition.startViewTransition(applyDom);
        return;
      } catch {}
    }

    const root = document.documentElement;
    if (!prefersReduced) {
      root.classList.add("theme-transitioning");
      clearTimeout(this.transitionTimer);
      this.transitionTimer = setTimeout(() => root.classList.remove("theme-transitioning"), 260);
    }
    applyDom();
  }

  private ensureFontStylesheet(font: AppearanceFont): void {
    if (font !== "noto" && font !== "plex" && font !== "editorial") return;
    if (typeof document === "undefined" || !document.head) return;
    const selector = `link[data-site-font-bundle="${font}"]`;
    if (document.head.querySelector(selector)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `/font-${font}.css`;
    link.dataset["siteFontBundle"] = font;
    document.head.appendChild(link);
  }
}
