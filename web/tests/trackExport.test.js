jest.mock("../supabase/client", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
    },
  },
}));

const { supabase } = require("../supabase/client");
const { exportTracks } = require("../supabase/trackExport");

beforeEach(() => {
  supabase.auth.getSession.mockReset();
  global.fetch = jest.fn();
});

test("exports selected tracks with the signed-in user's token", async () => {
  const blob = new Blob(["zip"]);
  supabase.auth.getSession.mockResolvedValue({
    data: { session: { access_token: "user-token" } },
    error: null,
  });
  global.fetch.mockResolvedValue({
    ok: true,
    blob: async () => blob,
  });

  await expect(exportTracks(["track-1"])).resolves.toBe(blob);
  expect(global.fetch).toHaveBeenCalledWith(
    "/api/zip-tracks",
    expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({
        Authorization: "Bearer user-token",
      }),
      body: JSON.stringify({ trackIds: ["track-1"] }),
    }),
  );
});

test("surfaces export errors and does not request without a session", async () => {
  supabase.auth.getSession.mockResolvedValue({
    data: { session: null },
    error: null,
  });
  await expect(exportTracks(["track-1"])).rejects.toThrow("Sign in");
  expect(global.fetch).not.toHaveBeenCalled();

  supabase.auth.getSession.mockResolvedValue({
    data: { session: { access_token: "user-token" } },
    error: null,
  });
  global.fetch.mockResolvedValue({
    ok: false,
    status: 413,
    json: async () => ({ error: "The selected tracks exceed the export size limit." }),
  });
  await expect(exportTracks(["track-1"])).rejects.toThrow(
    "exceed the export size limit",
  );
});
