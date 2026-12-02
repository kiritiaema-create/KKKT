jest.mock("../supabase/client", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
    },
  },
}));

const { supabase } = require("../supabase/client");
const { validateTestCheckout } = require("../supabase/testCheckout");

const response = {
  mode: "test-only",
  status: "not-paid",
  paymentStarted: false,
  entitlementGranted: false,
  message: "No payment was attempted.",
};

beforeEach(() => {
  supabase.auth.getSession.mockReset();
  global.fetch = jest.fn();
});

test("sends a test-only request without accepting a client price", async () => {
  supabase.auth.getSession.mockResolvedValue({
    data: { session: { access_token: "user-token" } },
    error: null,
  });
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => response,
  });

  await expect(
    validateTestCheckout({
      trackId: "11111111-1111-4111-8111-111111111111",
      paymentMethod: "M-Pesa",
    }),
  ).resolves.toEqual(response);

  const [, request] = global.fetch.mock.calls[0];
  expect(request.headers.Authorization).toBe("Bearer user-token");
  expect(JSON.parse(request.body)).toEqual({
    trackId: "11111111-1111-4111-8111-111111111111",
    paymentMethod: "M-Pesa",
    termsAcknowledged: true,
  });
  expect(request.body).not.toContain("amount");
});

test("requires a session and surfaces disabled test checkout errors", async () => {
  supabase.auth.getSession.mockResolvedValue({
    data: { session: null },
    error: null,
  });
  await expect(
    validateTestCheckout({
      trackId: "11111111-1111-4111-8111-111111111111",
      paymentMethod: "M-Pesa",
    }),
  ).rejects.toThrow("Sign in");
  expect(global.fetch).not.toHaveBeenCalled();

  supabase.auth.getSession.mockResolvedValue({
    data: { session: { access_token: "user-token" } },
    error: null,
  });
  global.fetch.mockResolvedValue({
    ok: false,
    status: 404,
    json: async () => ({ error: "Test checkout is disabled." }),
  });
  await expect(
    validateTestCheckout({
      trackId: "11111111-1111-4111-8111-111111111111",
      paymentMethod: "M-Pesa",
    }),
  ).rejects.toThrow("disabled");
});
