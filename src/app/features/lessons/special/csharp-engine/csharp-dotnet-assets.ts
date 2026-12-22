// Compiler files are public, immutable inputs. No student code is sent to fetch.
export interface DotnetManifestFile {
  file: string;
  bytes: number;
  sha256: string;
}

export interface DotnetManifest {
  schemaVersion: number;
  files: DotnetManifestFile[];
  references: string[];
}

export interface DotnetAssets {
  files: { file: string; bytes: ArrayBuffer }[];
  references: string[];
}

export interface LoadDotnetAssetsOptions {
  signal?: AbortSignal;
  onStatus?: (message: string) => void;
  fetch?: typeof globalThis.fetch;
}

let cachedAssets: DotnetAssets | undefined;
const allowed = /^(?:worker\.js|_framework\/[A-Za-z0-9_.-]+\.(?:js|wasm)|refs\/[A-Za-z0-9_.-]+\.dll)$/;

export function compilerFiles(manifest: Partial<DotnetManifest> | null | undefined): DotnetManifestFile[] {
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.files) || !Array.isArray(manifest.references)) {
    throw new Error("قائمة ملفات .NET غير صالحة.");
  }
  const files = manifest.files.filter(file => allowed.test(file.file));
  if (
    files.length > 600 ||
    files.length < 3 ||
    new Set(files.map(file => file.file)).size !== files.length ||
    files.some(
      file =>
        !Number.isSafeInteger(file.bytes) ||
        file.bytes < 1 ||
        file.bytes > 20_000_000 ||
        !/^[a-f0-9]{64}$/.test(file.sha256)
    )
  ) {
    throw new Error("قائمة ملفات .NET غير صالحة.");
  }
  if (
    files.reduce((sum, file) => sum + file.bytes, 0) > 80_000_000 ||
    !files.some(file => file.file === "_framework/dotnet.js") ||
    !files.some(file => file.file === "worker.js") ||
    !manifest.references.length ||
    manifest.references.some(name => !files.some(file => file.file === `refs/${name}`))
  ) {
    throw new Error("قائمة ملفات .NET غير مكتملة.");
  }
  return files;
}

async function fetchVerifiedAsset(
  fetcher: typeof globalThis.fetch,
  file: DotnetManifestFile,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const attempts: RequestInit[] = [
    { signal, credentials: "omit" },
    { signal, credentials: "omit", cache: "reload" }
  ];
  for (const init of attempts) {
    const response = await fetcher(`/csharp-dotnet/${file.file}`, init);
    if (!response.ok) throw new Error(`تعذّر تحميل ملف .NET: ${file.file}`);
    const bytes = await response.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), v =>
      v.toString(16).padStart(2, "0")
    ).join("");
    if (bytes.byteLength === file.bytes && hash === file.sha256) return bytes;
  }
  throw new Error("ملف .NET غير مطابق للإصدار. حدّث الصفحة وأعد المحاولة.");
}

export async function loadDotnetAssets({
  signal,
  onStatus = () => {},
  fetch: fetcher = globalThis.fetch
}: LoadDotnetAssetsOptions = {}): Promise<DotnetAssets> {
  if (cachedAssets) return cachedAssets;
  const manifestResponse = await fetcher("/csharp-dotnet/manifest.json", {
    signal,
    credentials: "omit",
    cache: "no-cache"
  });
  if (!manifestResponse.ok) throw new Error("تعذّر تحميل قائمة ملفات .NET.");
  const manifest = (await manifestResponse.json()) as DotnetManifest;
  const inventory = compilerFiles(manifest);
  const files = new Array<{ file: string; bytes: ArrayBuffer }>(inventory.length);
  let next = 0;
  let loaded = 0;
  onStatus("جاري تحميل ملفات .NET…");
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < inventory.length) {
        const index = next++;
        const file = inventory[index];
        const bytes = await fetchVerifiedAsset(fetcher, file, signal);
        files[index] = { file: file.file, bytes };
        loaded++;
        if (loaded % 20 === 0 || loaded === inventory.length) {
          onStatus(`تحميل .NET: ${Math.round((loaded / inventory.length) * 100)}٪`);
        }
      }
    })
  );
  if (signal?.aborted) throw new Error("أُوقف تحميل .NET.");
  cachedAssets = { files, references: manifest.references };
  return cachedAssets;
}
