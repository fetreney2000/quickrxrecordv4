-- ============================================================================
-- 068_inventory_list_tiebreak.sql
--
-- Pengikat tertib halaman (audit Senarai Inventori #7, cermin 066 Senarai
-- Pesakit): ORDER BY sebelum ini hanya mengikut lajur pilihan (cth nama).
-- Baris yang berkongsi nilai yang sama boleh anjak antara halaman semasa
-- muat semula. Tambah pengikat `sub.id` dengan arah yang sama supaya
-- susunan deterministik. Bentuk RETURNS tidak berubah, jadi CREATE OR
-- REPLACE memadai dan grant 042 dikekalkan.
-- ============================================================================

CREATE OR REPLACE FUNCTION get_inventory_list(
  p_search TEXT DEFAULT NULL,
  p_sort_key TEXT DEFAULT 'nama_item',
  p_sort_dir TEXT DEFAULT 'asc',
  p_offset BIGINT DEFAULT 0,
  p_limit BIGINT DEFAULT 50
)
RETURNS TABLE (
  id UUID, kod_item TEXT, nama_item TEXT, nama_dagangan TEXT,
  kekuatan TEXT, kuota INTEGER, id_bentuk UUID, bentuk TEXT,
  total_stock BIGINT, dispensable_stock BIGINT, bilangan_pesakit BIGINT,
  _total_count BIGINT
)
LANGUAGE plpgsql STABLE
AS $$
DECLARE
  v_sql TEXT;
  v_sort_expr TEXT;
  v_dir TEXT;
BEGIN
  IF lower(p_sort_dir) = 'desc' THEN
    v_dir := 'DESC';
  ELSE
    v_dir := 'ASC';
  END IF;

  CASE p_sort_key
    WHEN 'kod_item' THEN v_sort_expr := 'sub.kod_item';
    WHEN 'nama_item' THEN v_sort_expr := 'sub.nama_item';
    WHEN 'quota' THEN v_sort_expr := 'sub.kuota NULLS LAST';
    WHEN 'stock' THEN v_sort_expr := 'sub.total_stock';
    WHEN 'remaining' THEN
      v_sort_expr := 'COALESCE(sub.kuota, 2147483647) - sub.bilangan_pesakit';
    ELSE v_sort_expr := 'sub.nama_item';
  END CASE;

  v_sql := format(
    'SELECT sub.id, sub.kod_item, sub.nama_item, sub.nama_dagangan,
            sub.kekuatan, sub.kuota, sub.id_bentuk, sub.bentuk,
            sub.total_stock, sub.dispensable_stock,
            sub.bilangan_pesakit, sub._total_count
     FROM (
       SELECT
         i.id, i.kod_item, i.nama_item, i.nama_dagangan,
         i.kekuatan, i.kuota, i.id_bentuk, f.nama AS bentuk,
         (SELECT COALESCE(SUM(ib.kuantiti) FILTER (WHERE NOT ib.dilupuskan), 0)
          FROM item_batches ib WHERE ib.item_id = i.id)::BIGINT AS total_stock,
         (SELECT COALESCE(SUM(ib.kuantiti) FILTER (
            WHERE NOT ib.dilupuskan AND ib.tarikh_luput >= CURRENT_DATE), 0)
          FROM item_batches ib WHERE ib.item_id = i.id)::BIGINT AS dispensable_stock,
         (SELECT COUNT(*) FROM patient_item_assignments pia
          WHERE pia.item_id = i.id AND pia.aktif = true)::BIGINT AS bilangan_pesakit,
         COUNT(*) OVER() AS _total_count
       FROM items i
       LEFT JOIN item_forms f ON f.id = i.id_bentuk
       WHERE i.aktif = true
         AND ($1 IS NULL OR $1 = ''''
           OR i.kod_item ILIKE ''%%'' || $1 || ''%%''
           OR i.nama_item ILIKE ''%%'' || $1 || ''%%''
           OR i.nama_dagangan ILIKE ''%%'' || $1 || ''%%''
           OR i.kekuatan ILIKE ''%%'' || $1 || ''%%'')
     ) sub
     ORDER BY %s %s, sub.id %s
     LIMIT %s OFFSET %s',
    v_sort_expr, v_dir, v_dir, p_limit, p_offset
  );

  RETURN QUERY EXECUTE v_sql
  USING p_search;
END; $$;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- PENGESAHAN SELEPAS MIGRASI:
--   SELECT * FROM get_inventory_list(NULL, 'nama_item', 'asc', 0, 3);
--   -- baris berkongsi nama yang sama mengekalkan tertib id yang stabil.
-- ============================================================================
