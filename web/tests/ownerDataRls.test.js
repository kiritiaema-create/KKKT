const fs = require("node:fs");
const path = require("node:path");

const read = (file) =>
  fs.readFileSync(path.resolve(__dirname, file), "utf8");

const canonical = read("../../database/security_hardening.sql");
const catalog = read("../../database/gospel_catalog.sql");
const patch = read("../../database/owner_data_rls_patch.sql");

describe("owner-scoped database security", () => {
  for (const [label, sql] of [
    ["canonical hardening SQL", canonical],
    ["additive staging patch", patch],
  ]) {
    test(`${label} enables RLS and constrains album ownership`, () => {
      for (const table of ["albums", "album_tracks", "tags", "track_tags"]) {
        expect(sql).toMatch(
          new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`),
        );
      }

      expect(sql).toMatch(
        /CREATE POLICY "Albums readable by owner or public"[\s\S]*?is_public IS TRUE OR owner_id = auth\.uid\(\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Owners create albums"[\s\S]*?WITH CHECK \(owner_id = auth\.uid\(\)\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Owners update albums"[\s\S]*?USING \(owner_id = auth\.uid\(\)\)[\s\S]*?WITH CHECK \(owner_id = auth\.uid\(\)\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Owners delete albums"[\s\S]*?USING \(owner_id = auth\.uid\(\)\)/,
      );
    });

    test(`${label} only exposes public album links to approved public tracks`, () => {
      expect(sql).toMatch(
        /CREATE POLICY "Album tracks readable with visible album and track"[\s\S]*?album\.is_public IS TRUE OR album\.owner_id = auth\.uid\(\)[\s\S]*?track\.is_public IS TRUE AND track\.review_status = 'approved'/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Owners add their tracks to albums"[\s\S]*?album\.owner_id = auth\.uid\(\)[\s\S]*?track\.owner_id = auth\.uid\(\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Owners reorder album tracks"[\s\S]*?album\.owner_id = auth\.uid\(\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Owners remove album tracks"[\s\S]*?album\.owner_id = auth\.uid\(\)/,
      );
    });

    test(`${label} keeps tags and track-tag links private to their owner`, () => {
      expect(sql).toMatch(
        /CREATE POLICY "Users read their own tags"[\s\S]*?owner_id = auth\.uid\(\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Users create their own tags"[\s\S]*?WITH CHECK \(owner_id = auth\.uid\(\)\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Users update their own tags"[\s\S]*?USING \(owner_id = auth\.uid\(\)\)[\s\S]*?WITH CHECK \(owner_id = auth\.uid\(\)\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Users delete their own tags"[\s\S]*?USING \(owner_id = auth\.uid\(\)\)/,
      );
      expect(sql).toMatch(
        /CREATE POLICY "Users tag their visible tracks with own tags"[\s\S]*?tag\.owner_id = auth\.uid\(\)[\s\S]*?track\.owner_id = auth\.uid\(\)[\s\S]*?track\.review_status = 'approved'/,
      );
      for (const policy of [
        "Restrict album reads to owner or public",
        "Restrict album inserts to owner",
        "Restrict album updates to owner",
        "Restrict album deletes to owner",
        "Restrict album track reads to visible album and track",
        "Restrict album track inserts to owners",
        "Restrict album track reordering to owners",
        "Restrict album track removals to owners",
        "Restrict tag reads to owner",
        "Restrict tag inserts to owner",
        "Restrict tag updates to owner",
        "Restrict tag deletes to owner",
        "Restrict track tag reads to owner and visible track",
        "Restrict track tag inserts to owner and visible track",
        "Restrict track tag deletes to owner and visible track",
      ]) {
        expect(sql).toMatch(
          new RegExp(`CREATE POLICY "${policy}"[\\s\\S]*?AS RESTRICTIVE`),
        );
      }
    });
  }

  test("grants only the app-required table and column privileges", () => {
    expect(canonical).toMatch(
      /REVOKE ALL ON TABLE public\.albums, public\.album_tracks, public\.tags, public\.track_tags\s+FROM PUBLIC, anon, authenticated/,
    );
    expect(patch).toMatch(
      /REVOKE ALL ON TABLE public\.albums, public\.album_tracks, public\.tags, public\.track_tags\s+FROM PUBLIC, anon, authenticated/,
    );
    for (const sql of [canonical, patch]) {
      expect(sql).toMatch(
        /GRANT UPDATE \(title, description, cover_art_url, is_public\)\s+ON TABLE public\.albums TO authenticated/,
      );
      expect(sql).toMatch(
        /GRANT INSERT \(album_id, track_id, position\)\s+ON TABLE public\.album_tracks TO authenticated/,
      );
      expect(sql).toMatch(
        /GRANT UPDATE \(position\) ON TABLE public\.album_tracks TO authenticated/,
      );
      expect(sql).toMatch(
        /GRANT INSERT \(owner_id, name, category\) ON TABLE public\.tags TO authenticated/,
      );
      expect(sql).not.toMatch(/GRANT ALL/i);
      expect(sql).not.toMatch(/GRANT [^;]* ON TABLE public\.tags TO anon/i);
      expect(sql).not.toMatch(/GRANT [^;]* ON TABLE public\.track_tags TO anon/i);
    }
    expect(catalog).toMatch(/GRANT SELECT ON TABLE public\.tracks TO anon/);
    expect(catalog).toMatch(
      /CREATE POLICY "Restrict gospel catalog track reads"[\s\S]*?review_status = 'approved' AND is_public = true/,
    );
    expect(patch).toMatch(
      /GRANT SELECT ON TABLE public\.tracks TO anon, authenticated/,
    );
    expect(patch).toMatch(/ALTER TABLE public\.tracks ENABLE ROW LEVEL SECURITY/);
    expect(patch).toMatch(/Restrict gospel catalog track reads/);
  });

  test("staging patch is transactional, additive, and matches app tag columns", () => {
    expect(patch).toMatch(/BEGIN;[\s\S]*COMMIT;\s*$/);
    expect(patch).not.toMatch(/\b(DROP TABLE|TRUNCATE|DELETE FROM|UPDATE public\.)\b/i);

    const tagQueries = read("../supabase/queries/tags.ts");
    expect(tagQueries).toMatch(/owner_id: z\.string\(\)/);
    expect(tagQueries).toMatch(/\.eq\("owner_id", owner_id\)/);
    expect(tagQueries).not.toMatch(/\.eq\("user_id"/);
    expect(tagQueries).not.toMatch(/user_id:\s*z\.string/);
  });

  test("album-cover storage remains public only when public and writable only by its owner", () => {
    for (const sql of [catalog, patch]) {
      expect(sql).toMatch(
        /FUNCTION public\.can_read_album_cover\(p_object_path text\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''[\s\S]*?album\.owner_id = auth\.uid\(\)[\s\S]*?album\.is_public IS TRUE[\s\S]*?split_part\(p_object_path, '\/', 2\) = album\.id::text/,
      );
      expect(sql).toMatch(
        /FUNCTION public\.is_owner_album_cover_path\(p_object_path text\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''[\s\S]*?album\.owner_id = auth\.uid\(\)[\s\S]*?split_part\(p_object_path, '\/', 2\) = album\.id::text/,
      );
      expect(sql).toMatch(
        /Only admins upload gospel catalog media[\s\S]*?public\.is_catalog_admin\(\)[\s\S]*?bucket_id = 'covers' AND public\.is_owner_album_cover_path\(name\)/,
      );
      expect(sql).toMatch(
        /Restrict gospel catalog media inserts[\s\S]*?public\.is_catalog_admin\(\)[\s\S]*?bucket_id = 'covers' AND public\.is_owner_album_cover_path\(name\)/,
      );
      for (const name of [
        "Only admins update gospel catalog media",
        "Restrict gospel catalog media updates",
        "Only admins delete gospel catalog media",
        "Restrict gospel catalog media deletes",
      ]) {
        expect(sql).toMatch(
          new RegExp(
            `${sql === patch ? "ALTER" : "CREATE"} POLICY "${name}"[\\s\\S]*?public\\.is_catalog_admin\\(\\)[\\s\\S]*?bucket_id = 'covers' AND public\\.is_owner_album_cover_path\\(name\\)`,
          ),
        );
      }
      expect(sql).not.toMatch(
        /bucket_id = 'tracks' AND public\.is_owner_album_cover_path/,
      );
    }
  });
});
