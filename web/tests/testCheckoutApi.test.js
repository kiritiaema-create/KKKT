jest.mock("@supabase/supabase-js", () => ({
  createClient: jest.fn(),
}));

const { createClient } = require("@supabase/supabase-js");
const handler = require("../pages/api/test-checkout").default;
const trackId = "11111111-1111-4111-8111-111111111111";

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
  };
}

function makeRequest({
  method = "POST",
  authorization = "Bearer user-token",
  body = {
    trackId,
    paymentMethod: "M-Pesa",
    termsAcknowledged: true,
  },
} = {}) {
  return { method, headers: { authorization }, body };
}

let trackQuery;

beforeEach(() => {
  createClient.mockReset();
  process.env.CHECKOUT_TEST_MODE = "true";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
  trackQuery = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({
      data: { id: trackId },
      error: null,
    }),
  };
  createClient.mockReturnValue({
    auth: {
      getUser: jest.fn().mockResolvedValue({
        data: { user: { id: "listener-1" } },
        error: null,
      }),
    },
    from: jest.fn(() => trackQuery),
  });
});

describe("test checkout API", () => {
  test("validates a public approved song but never reports payment or access", async () => {
    const response = makeResponse();

    await handler(makeRequest(), response);

    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({
      mode: "test-only",
      status: "not-paid",
      paymentStarted: false,
      entitlementGranted: false,
    });
    expect(response.body.message).toMatch(/No payment was attempted/);
    expect(trackQuery.eq).toHaveBeenNthCalledWith(1, "id", trackId);
    expect(trackQuery.eq).toHaveBeenNthCalledWith(
      2,
      "review_status",
      "approved",
    );
    expect(trackQuery.eq).toHaveBeenNthCalledWith(3, "is_public", true);
    expect(trackQuery).not.toHaveProperty("insert");
  });

  test("requires test mode, valid session, method, and terms acknowledgement", async () => {
    process.env.CHECKOUT_TEST_MODE = "false";
    let response = makeResponse();
    await handler(makeRequest(), response);
    expect(response.statusCode).toBe(404);
    expect(createClient).not.toHaveBeenCalled();

    process.env.CHECKOUT_TEST_MODE = "true";
    response = makeResponse();
    await handler(makeRequest({ authorization: "" }), response);
    expect(response.statusCode).toBe(401);

    response = makeResponse();
    await handler(
      makeRequest({
        body: { trackId, paymentMethod: "Unknown", termsAcknowledged: true },
      }),
      response,
    );
    expect(response.statusCode).toBe(400);

    response = makeResponse();
    await handler(
      makeRequest({
        body: { trackId, paymentMethod: "M-Pesa", termsAcknowledged: false },
      }),
      response,
    );
    expect(response.statusCode).toBe(400);
  });

  test("does not validate tracks outside the approved public catalog", async () => {
    trackQuery.maybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });
    const response = makeResponse();

    await handler(makeRequest(), response);

    expect(response.statusCode).toBe(404);
    expect(response.body).toEqual({
      error: "This song is not available for testing.",
    });
  });
});
