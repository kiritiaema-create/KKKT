const fs = require("node:fs");
const path = require("node:path");

const migration = fs.readFileSync(
  path.resolve(__dirname, "../../database/gospel_catalog.sql"),
  "utf8",
);
const recoveryPatch = fs.readFileSync(
  path.resolve(
    __dirname,
    "../../database/gospel_catalog_upload_recovery_patch.sql",
  ),
  "utf8",
);
const ownerDataPatch = fs.readFileSync(
  path.resolve(__dirname, "../../database/owner_data_rls_patch.sql"),
  "utf8",
);

describe("gospel catalog SQL security", () => {
  test("checks public album covers through a restricted definer function", () => {
    expect(migration).toMatch(
      /FUNCTION public\.is_public_album_cover\(p_object_path text\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''[\s\S]*?FROM public\.albums AS album[\s\S]*?album\.cover_art_url = p_object_path[\s\S]*?album\.is_public IS TRUE/,
    );
    expect(migration).toMatch(
      /REVOKE ALL ON FUNCTION public\.is_public_album_cover\(text\) FROM PUBLIC/,
    );
    expect(migration).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.is_public_album_cover\(text\) TO anon, authenticated/,
    );
    expect(migration).toMatch(
      /FUNCTION public\.can_read_album_cover\(p_object_path text\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''[\s\S]*?album\.owner_id = auth\.uid\(\)[\s\S]*?album\.is_public IS TRUE[\s\S]*?split_part\(p_object_path, '\/', 2\) = album\.id::text/,
    );
    expect(migration).toMatch(
      /REVOKE ALL ON FUNCTION public\.can_read_album_cover\(text\) FROM PUBLIC/,
    );
    expect(migration).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.can_read_album_cover\(text\) TO anon, authenticated/,
    );
    expect(migration).toMatch(
      /FUNCTION public\.is_owner_album_cover_path\(p_object_path text\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''[\s\S]*?album\.owner_id = auth\.uid\(\)[\s\S]*?split_part\(p_object_path, '\/', 2\) = album\.id::text/,
    );
    expect(migration).toMatch(
      /REVOKE ALL ON FUNCTION public\.is_owner_album_cover_path\(text\) FROM PUBLIC/,
    );
    expect(migration).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.is_owner_album_cover_path\(text\) TO anon, authenticated/,
    );
  });

  test("both storage read policies allow public or owner album covers", () => {
    expect(migration.match(/public\.can_read_album_cover\(name\)/g)).toHaveLength(2);
    expect(
      migration.match(/public\.is_owner_album_cover_path\(name\)/g),
    ).toHaveLength(10);
    expect(recoveryPatch).toMatch(/SECURITY DEFINER[\s\S]*?SET search_path = ''/);
    expect(recoveryPatch).toMatch(
      /REVOKE ALL ON FUNCTION public\.is_public_album_cover\(text\) FROM PUBLIC/,
    );
    expect(recoveryPatch).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.is_public_album_cover\(text\) TO anon, authenticated/,
    );
    expect(
      recoveryPatch.match(/public\.is_public_album_cover\(name\)/g),
    ).toHaveLength(2);
    expect(recoveryPatch.match(/FROM public\.albums/gi)).toHaveLength(1);
    expect(recoveryPatch).toMatch(/BEGIN;[\s\S]*COMMIT;/);
    expect(recoveryPatch).not.toMatch(/storage\.buckets|UPDATE public\.albums/i);
    expect(ownerDataPatch).toMatch(/ALTER POLICY "Gospel catalog media is readable"/);
    expect(ownerDataPatch).toMatch(/ALTER POLICY "Restrict gospel catalog media reads"/);
    expect(ownerDataPatch).toMatch(/BEGIN;[\s\S]*COMMIT;/);
  });

  test("grants track updates while retaining the admin-only RLS guard", () => {
    expect(migration).toMatch(
      /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.tracks TO authenticated/,
    );
    expect(recoveryPatch).toMatch(
      /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.tracks TO authenticated/,
    );
    expect(migration).toMatch(
      /CREATE POLICY "Only admins update gospel catalog tracks"[\s\S]*?FOR UPDATE[\s\S]*?USING \(public\.is_catalog_admin\(\)\)[\s\S]*?WITH CHECK \(public\.is_catalog_admin\(\)\)/,
    );
    expect(migration).toMatch(
      /CREATE POLICY "Restrict gospel catalog track deletes"[\s\S]*?FOR DELETE[\s\S]*?USING \(public\.is_catalog_admin\(\)\)/,
    );
  });
});
