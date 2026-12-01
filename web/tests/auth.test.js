jest.mock("../supabase/client", () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: jest.fn(),
      updateUser: jest.fn(),
    },
  },
}));

const { supabase } = require("../supabase/client");
const {
  isRecoveryRedirect,
  requestPasswordReset,
  updateRecoveredPassword,
} = require("../supabase/auth");

describe("password recovery", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  test("requests a recovery email for the app reset route", async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({ error: null });

    await requestPasswordReset(
      "listener@example.com",
      "https://gospel.example/reset-password?flow=recovery",
    );

    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
      "listener@example.com",
      { redirectTo: "https://gospel.example/reset-password?flow=recovery" },
    );
  });

  test("accepts only a Supabase recovery callback URL", () => {
    expect(
      isRecoveryRedirect("?flow=recovery", "#access_token=token&type=recovery"),
    ).toBe(true);
    expect(isRecoveryRedirect("", "#access_token=token&type=recovery")).toBe(
      false,
    );
    expect(isRecoveryRedirect("?flow=recovery", "")).toBe(false);
  });

  test("surfaces Supabase recovery email errors", async () => {
    const error = new Error("Email rate limit exceeded");
    supabase.auth.resetPasswordForEmail.mockResolvedValue({ error });

    await expect(
      requestPasswordReset(
        "listener@example.com",
        "http://localhost:3000/reset-password?flow=recovery",
      ),
    ).rejects.toBe(error);
  });

  test("updates the password through the recovery session", async () => {
    supabase.auth.updateUser.mockResolvedValue({ error: null });

    await updateRecoveredPassword("new-password");

    expect(supabase.auth.updateUser).toHaveBeenCalledWith({
      password: "new-password",
    });
  });
});
