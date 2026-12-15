import { afterEach, describe, expect, it } from "vitest";
import { AppearancePreferencesService, normalizeAppearancePreferences } from "./appearance-preferences.service";

const reward=(id:string)=>JSON.stringify(["attempt","html","html:0",id]);

function memoryStorage(entries: Record<string, string> = {}) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    values
  };
}

describe("appearance preferences compatibility", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("lang");
    document.documentElement.removeAttribute("dir");
    for (const key of ["theme", "siteFont", "siteSize", "siteSpacing"]) {
      delete (document.documentElement.dataset as Record<string, string>)[key];
    }
  });

  it("normalizes the exact legacy preference shape while retaining unknown keys outside the service", () => {
    expect(normalizeAppearancePreferences({
      language: "en",
      theme: "ocean",
      font: "plex",
      size: "extra-large",
      spacing: "roomy",
      sound: false,
      custom: "preserve in storage"
    })).toEqual({
      language: "en",
      theme: "ocean",
      font: "plex",
      size: "extra-large",
      spacing: "roomy",
      sound: false
    });
    expect(normalizeAppearancePreferences({ theme: "invalid", size: "invalid" })).toEqual({
      language: "ar",
      theme: "studio",
      font: "cairo",
      size: "normal",
      spacing: "normal",
      sound: true
    });
  });

  it("loads and saves the legacy preference key and applies root language, direction, theme, and font", () => {
    const storage = memoryStorage({
      "learnstep-preferences-v1": JSON.stringify({ language: "en", theme: "ocean", font: "plex", sound: false }),
      "khotwa-active-learner-v1": "learner-a",
      "learnstep-stars-v1:learner-a": JSON.stringify(["a", "b", "b", "c", "d", "e", "f"].map(reward))
    });
    const service = new AppearancePreferencesService(storage);
    expect(service.preferences()).toEqual({
      language: "en", theme: "ocean", font: "plex", size: "normal", spacing: "normal", sound: false
    });
    expect(service.stars()).toBe(6);
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");
    expect(document.documentElement.dataset["theme"]).toBe("ocean");
    expect(service.setLanguage("ar")).toEqual({ ok: true, persisted: true });
    expect(document.documentElement.dir).toBe("rtl");
    expect(JSON.parse(storage.values.get("learnstep-preferences-v1") ?? "null").language).toBe("ar");
    expect(storage.values.has("khotwa-v1")).toBe(false);
  });

  it("enforces earned-star unlocks and reports blocked persistence", () => {
    const storage = memoryStorage();
    const service = new AppearancePreferencesService(storage);
    expect(service.preferences().theme).toBe("studio");
    expect(service.setTheme("amber")).toEqual({ ok: false, error: "locked-option" });
    expect(service.setTheme("violet")).toEqual({ ok: false, error: "locked-option" });
    expect(service.setFont("plex")).toEqual({ ok: false, error: "locked-option" });

    const blockedStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      }
    };
    const blocked = new AppearancePreferencesService(blockedStorage);
    expect(blocked.setTheme("ocean")).toEqual({ ok: false, error: "storage-unavailable" });
    expect(blocked.preferences().theme).toBe("ocean");
  });

  it("preserves the old free themes and unlocks Amber at exactly thirty unique stars", () => {
    const storage = memoryStorage({"learnstep-preferences-v1":JSON.stringify({theme:"classic"})});
    const service = new AppearancePreferencesService(storage);
    expect(service.preferences().theme).toBe("classic");
    expect(service.setTheme("emerald")).toEqual({ok:true,persisted:true});
    storage.setItem("learnstep-stars-v1:default",JSON.stringify(Array.from({length:29},(_,i)=>reward(String(i)))));
    service.refreshStars();
    expect(service.setTheme("amber")).toEqual({ok:false,error:"locked-option"});
    storage.setItem("learnstep-stars-v1:default",JSON.stringify(Array.from({length:30},(_,i)=>reward(String(i)))));
    service.refreshStars();
    expect(service.setTheme("amber")).toEqual({ok:true,persisted:true});
  });

  it("uses the active learner's exact star thresholds for themes and fonts", () => {
    const storage = memoryStorage({
      "khotwa-active-learner-v1": "learner-a",
      "learnstep-stars-v1:learner-a": JSON.stringify(["a", "b", "c", "d", "e"].map(reward))
    });
    const service = new AppearancePreferencesService(storage);

    expect(service.stars()).toBe(5);
    expect(service.setTheme("violet")).toEqual({ ok: true, persisted: true });
    expect(service.setFont("plex")).toEqual({ ok: false, error: "locked-option" });
    service.refreshStars();
    storage.setItem("learnstep-stars-v1:learner-a", JSON.stringify(["a", "b", "c", "d", "e", "f"].map(reward)));
    service.refreshStars();
    expect(service.setFont("plex")).toEqual({ ok: true, persisted: true });
  });

  it("applies current defaults for locked saved choices without discarding them", () => {
    const storage = memoryStorage({
      "learnstep-preferences-v1": JSON.stringify({ theme: "violet", font: "plex" }),
      "khotwa-active-learner-v1": "learner-a",
      "learnstep-stars-v1:learner-a": JSON.stringify(["a", "b", "c", "d"].map(reward))
    });
    const service = new AppearancePreferencesService(storage);

    expect(service.preferences().theme).toBe("studio");
    expect(service.preferences().font).toBe("cairo");
    expect(service.setLanguage("en")).toEqual({ ok: true, persisted: true });
    expect(JSON.parse(storage.values.get("learnstep-preferences-v1") ?? "null")).toMatchObject({
      theme: "violet",
      font: "plex",
      language: "en"
    });

    storage.setItem("learnstep-stars-v1:learner-a", JSON.stringify(["a", "b", "c", "d", "e", "f"].map(reward)));
    service.refreshStars();
    expect(service.preferences().theme).toBe("violet");
    expect(service.preferences().font).toBe("plex");
  });
});
