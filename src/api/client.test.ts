import { api, unwrap } from "./client";
import { ApiError, errorMessage } from "./errors";
import { refreshSession, session } from "./session";
import { json } from "@/test/utils";

const user = { id: "1", email: "a@example.com", displayName: "A", role: "Owner" } as never;
const auth = (token: string) => ({ accessToken: token, expiresAt: "2026-01-01T00:00:00Z", user });

describe("api client", () => {
  const fetchMock = vi.fn<(input: Request | string, init?: RequestInit) => Promise<Response>>();

  beforeEach(() => {
    session.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  const url = (call: number) => {
    const input = fetchMock.mock.calls[call]![0];
    return typeof input === "string" ? input : input.url;
  };

  it("sends the access token", async () => {
    session.signedIn(auth("first"));
    fetchMock.mockResolvedValueOnce(json([]));

    await unwrap(api.GET("/api/v1/admin/tags"));

    expect((fetchMock.mock.calls[0]![0] as Request).headers.get("Authorization")).toBe("Bearer first");
  });

  it("refreshes once after a 401 and repeats the request with its body", async () => {
    session.signedIn(auth("old"));
    fetchMock
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json(auth("new")))
      .mockResolvedValueOnce(json({ id: "t" }));

    await unwrap(api.POST("/api/v1/admin/tags", { body: { name: "Docker" } }));

    expect(url(1)).toContain("/api/v1/auth/refresh");
    const repeated = fetchMock.mock.calls[2]![0] as Request;
    expect(repeated.headers.get("Authorization")).toBe("Bearer new");
    expect(await repeated.json()).toEqual({ name: "Docker" });
  });

  it("signs out when the refresh fails", async () => {
    session.signedIn(auth("old"));
    fetchMock.mockResolvedValueOnce(json({}, 401)).mockResolvedValueOnce(json({}, 401));

    await expect(unwrap(api.GET("/api/v1/admin/tags"))).rejects.toThrow(ApiError);

    expect(session.get().token).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("runs only one refresh at a time", async () => {
    fetchMock.mockResolvedValue(json(auth("new")));

    const results = await Promise.all([refreshSession(), refreshSession()]);

    expect(results).toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("tries a refresh again after a conflict", async () => {
    fetchMock.mockResolvedValueOnce(json({}, 409)).mockResolvedValueOnce(json(auth("new")));

    expect(await refreshSession()).toBe(true);
    expect(session.get().token).toBe("new");
  });

  it("never stores the token", async () => {
    session.signedIn(auth("secret-token"));

    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("secret-token");
  });

  it("turns problems into plain messages", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ title: "Please check.", code: "validation_failed", errors: { name: ["Enter a name."] } }, 400),
    );

    const error = await unwrap(api.POST("/api/v1/admin/tags", { body: { name: "" } })).catch(
      (e: unknown) => e,
    );

    expect(errorMessage(error)).toBe("Enter a name.");
    expect((error as ApiError).isStale).toBe(false);
    expect(new ApiError(409, { code: "stale_version" }).isStale).toBe(true);
    expect(errorMessage(new TypeError("x"))).toContain("cannot be reached");
    expect(errorMessage("x")).toBe("Something went wrong. Please try again.");
  });
});
