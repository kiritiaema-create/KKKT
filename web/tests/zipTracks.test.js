jest.mock("@supabase/supabase-js", () => ({
  createClient: jest.fn(),
}));

const { createClient } = require("@supabase/supabase-js");
const handler = require("../pages/api/zip-tracks").default;
const JSZip = require("jszip");

const trackId = "11111111-1111-4111-8111-111111111111";

function makeQuery(result) {
  const query = {
    select: jest.fn(() => query),
    in: jest.fn(() => query),
    eq: jest.fn(() => query),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return query;
}

function makeResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
  };
}

function makeRequest({ method = "POST", authorization, body = {} } = {}) {
  return { method, headers: { authorization }, body };
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
  global.fetch = jest.fn();
  const query = makeQuery({
    data: [
      {
        id: trackId,
        title: "../Praise",
        file_url: "approved/praise.mp3",
        file_size: 4,
      },
    ],
    error: null,
  });
  const client = {
    auth: {
      getUser: jest.fn().mockResolvedValue({
        data: { user: { id: "user-1" } },
        error: null,
      }),
    },
    from: jest.fn(() => query),
    storage: {
      from: jest.fn(() => ({
        createSignedUrl: jest.fn().mockResolvedValue({
          data: { signedUrl: "https://project.example.test/signed-track" },
          error: null,
        }),
      })),
    },
  };
  createClient.mockReturnValue(client);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("track ZIP API", () => {
  test("requires a signed-in user before exporting", async () => {
    const response = makeResponse();

    await handler(makeRequest({ body: { trackIds: [trackId] } }), response);

    expect(response.statusCode).toBe(401);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("accepts only POST requests", async () => {
    const response = makeResponse();

    await handler(makeRequest({ method: "GET" }), response);

    expect(response.statusCode).toBe(405);
    expect(response.headers.Allow).toBe("POST");
  });

  test("rejects caller-supplied URLs instead of fetching them", async () => {
    const response = makeResponse();

    await handler(
      makeRequest({
        authorization: "Bearer user-token",
        body: { urls: [{ title: "remote", file_url: "http://127.0.0.1" }] },
      }),
      response,
    );

    expect(response.statusCode).toBe(400);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("exports only signed URLs for approved tracks returned by Supabase", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    let read = false;
    global.fetch.mockResolvedValue({
      ok: true,
      headers: { get: () => String(bytes.byteLength) },
      body: {
        getReader: () => ({
          read: async () => {
            if (read) return { done: true };
            read = true;
            return { done: false, value: bytes };
          },
          cancel: jest.fn(),
        }),
      },
    });
    const response = makeResponse();

    await handler(
      makeRequest({
        authorization: "Bearer user-token",
        body: { trackIds: [trackId] },
      }),
      response,
    );

    expect(response.statusCode).toBe(200);
    expect(Buffer.isBuffer(response.body)).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      "https://project.example.test/signed-track",
      expect.objectContaining({ redirect: "error" }),
    );
    expect(createClient).toHaveBeenCalledWith(
      "https://project.example.test",
      "test-anon-key",
      expect.objectContaining({
        global: { headers: { Authorization: "Bearer user-token" } },
      }),
    );
    const archive = await JSZip.loadAsync(response.body);
    expect(Object.keys(archive.files)).toEqual([
      "__Praise-11111111.mp3",
    ]);
    const query = createClient.mock.results[0].value.from.mock.results[0].value;
    expect(query.eq).toHaveBeenNthCalledWith(1, "review_status", "approved");
    expect(query.eq).toHaveBeenNthCalledWith(2, "is_public", true);
  });
});
