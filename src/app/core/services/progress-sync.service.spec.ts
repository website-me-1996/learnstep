import { describe, expect, it, vi } from "vitest";
import { ProgressSyncService } from "./progress-sync.service";
import { ProgressSyncPayload } from "../../shared/models/progress-sync";

const emptyProgress: ProgressSyncPayload = {
  version: 1,
  state: {},
  growth: {
    completed: [],
    stages: {},
    readingSteps: {},
    lessonFlow: {},
    answers: {},
    unlocks: []
  },
  stars: [],
  assessments: [],
  adaptive: [],
  coachOutcomes: [],
  csharp: { lessons: {} },
  angular: { completed: [], lessonIndex: 0 }
};

describe("Angular progress-sync adapter", () => {
  it("creates a link locally and only contacts the API when sync is explicitly called", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    const requests: { input: RequestInfo | URL; init?: RequestInit }[] = [];
    const savedAt = 1_800_000_000_000;
    const fetcher: typeof fetch = async (input, init) => {
      requests.push({ input, init });
      if (init?.method === "GET") {
        return Response.json({ revision: 0, sealed: null, savedAt: null });
      }
      return Response.json({ revision: 1, savedAt });
    };
    try {
      const service = new ProgressSyncService(fetcher);
      const code = service.createLinkCode();
      const session = await service.createSession(code);

      expect(code).toMatch(/^LS1-[A-Za-z0-9_-]{43}$/);
      expect(requests).toHaveLength(0);

      const star = JSON.stringify(["attempt", "html", "html:0", "private-step"]);
      const result = await session.sync({ ...emptyProgress, stars: [star] });

      expect(requests.map(request => request.init?.method)).toEqual(["GET", "PUT"]);
      expect(result).toEqual({ progress: { ...emptyProgress, stars: [star] }, savedAt });
      const put = requests[1];
      const headers = new Headers(put.init?.headers);
      expect(headers.get("If-Match")).toBe('"0"');
      expect(headers.get("Authorization")).toMatch(/^Bearer [a-f0-9]{64}$/);
      expect(headers.get("Content-Type")).toBe("application/json");
      const envelope = JSON.parse(String(put.init?.body)) as { v: number; iv: string; data: string; encoding: string };
      expect(envelope).toMatchObject({ v: 1, encoding: "json" });
      expect(envelope.data).not.toContain(star);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("rejects malformed link codes and propagates transport failures", async () => {
    const service = new ProgressSyncService(async () => {
      throw new Error("offline");
    });

    await expect(service.createSession("not-a-link-code")).rejects.toThrow("code");
    const session = await service.createSession(service.createLinkCode());
    await expect(session.sync(emptyProgress)).rejects.toThrow("offline");
  });
});
