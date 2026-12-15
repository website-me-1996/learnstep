declare module "*local-tutor.js" {
  export const localTutor: {
    readonly profile: "light" | "balanced";
    readonly enabled: boolean;
    readonly downloaded: boolean;
    readonly state: "off" | "standby" | "loading" | "ready" | "failed";
    readonly progress?: number;
    readonly lastFailure?: string;
    configureWorker(factory: () => Worker): void;
    subscribe(listener: () => void): () => void;
    selectModel(value: string): boolean;
    enable(): Promise<boolean>;
    disable(): void;
    assess(input: object, options: {current: () => boolean}): Promise<number | null>;
    compose(input: object, options: {current: () => boolean; retryOnFailed?: boolean; onChoice?: (index:number)=>void}): Promise<{choice:number;text?:unknown;timedOut?:boolean}|null>;
  };
}
declare module "*tutor-models.js" {
  export const tutorModels: Record<"light"|"balanced", {name:string;megabytes:number}>;
  export function recommendTutor(device: Navigator, freeBytes: number): "light"|"balanced";
}
