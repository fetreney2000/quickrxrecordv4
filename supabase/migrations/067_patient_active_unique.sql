-- ============================================================================
-- 067_patient_active_unique.sql
--
-- Penguatkuasaan pendua di pangkalan data (#9 dasar aplikasi + #10 DB).
-- Aplikasi menyekat pendaftaran/suntingan pendua AKTIF di klien dan mengesahkan
-- semula sebelum tulis, tetapi penguatkuasa muktamad mestilah di DB supaya
-- tulisan terus (SQL/psql/skrip) tidak boleh mencipta pendua senyap.
--
-- Susunan migrasi ini penting:
--   LANGKAH 1 — kanonikalkan data sedia ada (varian format lama seperti huruf
--     kecil / tanpa sengkang dikesan sebagai pendua logik tetapi terlepas
--     daripada indeks unik yang membandingkan nilai mentah).
--   LANGKAH 2 — pencetus normalisasi supaya tulisan masa hadapan sentiasa
--     kanonik walau dari mana pun ia datang.
--   LANGKAH 3 — penguatkuasaan pendua: indeks carian + pencetus yang menolak
--     pendua BAHARU sahaja (baris pendua lama dibenarkan sehingga digabung).
--
--   - Rentetan kosong/whitespace dinormalkan kepada NULL supaya tidak dikira
--     sebagai nilai pendua.
--   - Baris tidak aktif / merged_into NOT NULL dikecualikan supaya aliran
--     nyahaktif + gabungan tidak terjejas.
--
-- REKA BENTUK LONGAR (2026-12): ribuan rekod pendua aktif sedia ada tidak lagi
-- menghalang migrasi ini. Indeks unik digantikan dengan pencetus yang menolak
-- pendua BAHARU sahaja; baris pendua lama dibenarkan kekal sehingga
-- digabungkan secara berperingkat. Selepas pembersihan selesai, indeks unik
-- boleh diaktifkan semula (blok SQL dicomment di LANGKAH 3).
--
-- Untuk melihat kumpulan pendua sedia ada:
--   SELECT nombor_kad_pengenalan, COUNT(*) FROM patients
--   WHERE aktif = true AND merged_into IS NULL AND nombor_kad_pengenalan IS NOT NULL
--   GROUP BY 1 HAVING COUNT(*) > 1;
--   SELECT nombor_pendaftaran_hospital, COUNT(*) FROM patients
--   WHERE aktif = true AND merged_into IS NULL AND nombor_pendaftaran_hospital IS NOT NULL
--   GROUP BY 1 HAVING COUNT(*) > 1;
-- Pendua tersebut boleh digabungkan secara berperingkat (dialog Gabung dalam
-- aplikasi / fungsi merge_patients) tanpa menyekat migrasi ini.
-- ============================================================================

-- ── LANGKAH 1: kanonikalkan data sedia ada ──────────────────────────────────
-- No. Hospital: trim + huruf besar; kosong → NULL.
UPDATE patients
SET nombor_pendaftaran_hospital = NULL
WHERE nombor_pendaftaran_hospital IS NOT NULL
  AND TRIM(nombor_pendaftaran_hospital) = '';

UPDATE patients
SET nombor_pendaftaran_hospital = UPPER(TRIM(nombor_pendaftaran_hospital))
WHERE nombor_pendaftaran_hospital IS NOT NULL;

-- No. KP: trim; kosong → NULL; 12 digit (tanpa mengira sengkang/spasi asal)
-- diformat semula sebagai XXXXXX-XX-XXXX supaya varian format sepadan.
UPDATE patients
SET nombor_kad_pengenalan = NULL
WHERE nombor_kad_pengenalan IS NOT NULL
  AND TRIM(nombor_kad_pengenalan) = '';

UPDATE patients
SET nombor_kad_pengenalan =
  SUBSTRING(d, 1, 6) || '-' || SUBSTRING(d, 7, 2) || '-' || SUBSTRING(d, 9, 4)
FROM (SELECT id, REGEXP_REPLACE(nombor_kad_pengenalan, '[^0-9]', '', 'g') AS d FROM patients) AS norm
WHERE patients.id = norm.id
  AND LENGTH(norm.d) = 12
  AND patients.nombor_kad_pengenalan IS NOT NULL
  AND patients.nombor_kad_pengenalan <> (
    SUBSTRING(norm.d, 1, 6) || '-' || SUBSTRING(norm.d, 7, 2) || '-' || SUBSTRING(norm.d, 9, 4)
  );

-- ── LANGKAH 2: pencetus normalisasi tulisan masa hadapan ────────────────────
CREATE OR REPLACE FUNCTION normalize_patient_identifiers()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_digits TEXT;
BEGIN
  -- No. KP: kosong → NULL; 12 digit → format kanonik.
  IF NEW.nombor_kad_pengenalan IS NOT NULL THEN
    IF TRIM(NEW.nombor_kad_pengenalan) = '' THEN
      NEW.nombor_kad_pengenalan := NULL;
    ELSE
      v_digits := REGEXP_REPLACE(NEW.nombor_kad_pengenalan, '[^0-9]', '', 'g');
      IF LENGTH(v_digits) = 12 THEN
        NEW.nombor_kad_pengenalan :=
          SUBSTRING(v_digits, 1, 6) || '-' || SUBSTRING(v_digits, 7, 2) || '-' || SUBSTRING(v_digits, 9, 4);
      END IF;
    END IF;
  END IF;
  -- No. Hospital: kosong → NULL; selainnya trim + huruf besar.
  IF NEW.nombor_pendaftaran_hospital IS NOT NULL THEN
    IF TRIM(NEW.nombor_pendaftaran_hospital) = '' THEN
      NEW.nombor_pendaftaran_hospital := NULL;
    ELSE
      NEW.nombor_pendaftaran_hospital := UPPER(TRIM(NEW.nombor_pendaftaran_hospital));
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_patient_identifiers ON patients;
CREATE TRIGGER trg_normalize_patient_identifiers
  BEFORE INSERT OR UPDATE OF nombor_kad_pengenalan, nombor_pendaftaran_hospital ON patients
  FOR EACH ROW
  EXECUTE FUNCTION normalize_patient_identifiers();

-- ── LANGKAH 3: penguatkuasaan pendua (longgar sementara) ────────────────────
-- Indeks unik TIDAK dicipta sekarang kerana ribuan pendua aktif sedia ada
-- akan membuatkan CREATE UNIQUE INDEX gagal. Sebagai ganti:
--   a) indeks BIASA untuk carian KP / No. Hospital (bukan penguatkuasa), dan
--   b) pencetus yang menolak pendua BAHARU sahaja.
-- Baris pendua lama kekal dan boleh disunting seperti biasa (selagi identiti
-- tidak diubah), sehingga digabungkan secara berperingkat.
CREATE INDEX IF NOT EXISTS idx_patients_active_kp
  ON patients (nombor_kad_pengenalan)
  WHERE aktif = true AND merged_into IS NULL AND nombor_kad_pengenalan IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_patients_active_hosp
  ON patients (nombor_pendaftaran_hospital)
  WHERE aktif = true AND merged_into IS NULL AND nombor_pendaftaran_hospital IS NOT NULL;

-- Pencetus penguatkuasaan: halang pendua BAHARU tanpa menyentuh yang lama.
-- NOTA: dinamakan "trg_patient_..." supaya ia berjalan SELEPAS
-- "trg_normalize_patient_identifiers" (pencetus BEFORE sejawat berjalan
-- mengikut susunan abjad nama) — semakan mesti melihat nilai ternormal.
CREATE OR REPLACE FUNCTION enforce_patient_identity_unique()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Hanya rekod aktif yang belum digabung tertakluk kepada semakan.
  IF NEW.aktif IS NOT TRUE OR NEW.merged_into IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- UPDATE yang tidak menyentuh identiti/status: benarkan. Ini membolehkan
  -- pendua lama disunting (alamat, telefon, dsb.) tanpa perlu gabung dahulu.
  IF TG_OP = 'UPDATE'
     AND NEW.nombor_kad_pengenalan IS NOT DISTINCT FROM OLD.nombor_kad_pengenalan
     AND NEW.nombor_pendaftaran_hospital IS NOT DISTINCT FROM OLD.nombor_pendaftaran_hospital
     AND NEW.aktif IS NOT DISTINCT FROM OLD.aktif
     AND NEW.merged_into IS NOT DISTINCT FROM OLD.merged_into THEN
    RETURN NEW;
  END IF;

  -- Kunci advisory per-identiti menyirikan tulisan serentak bagi nilai yang
  -- sama (menggantikan keatomikan indeks unik).
  IF NEW.nombor_kad_pengenalan IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(
      hashtext('patients_kp:' || NEW.nombor_kad_pengenalan)::bigint
    );
    IF EXISTS (
      SELECT 1 FROM patients
      WHERE aktif = true
        AND merged_into IS NULL
        AND nombor_kad_pengenalan = NEW.nombor_kad_pengenalan
        AND id <> NEW.id
    ) THEN
      RAISE EXCEPTION
        'No. Kad Pengenalan % sudah digunakan oleh rekod aktif lain. Sila gabungkan rekod pendua terlebih dahulu.',
        NEW.nombor_kad_pengenalan
        USING ERRCODE = 'unique_violation';
    END IF;
  END IF;

  IF NEW.nombor_pendaftaran_hospital IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(
      hashtext('patients_hosp:' || NEW.nombor_pendaftaran_hospital)::bigint
    );
    IF EXISTS (
      SELECT 1 FROM patients
      WHERE aktif = true
        AND merged_into IS NULL
        AND nombor_pendaftaran_hospital = NEW.nombor_pendaftaran_hospital
        AND id <> NEW.id
    ) THEN
      RAISE EXCEPTION
        'No. Pendaftaran Hospital % sudah digunakan oleh rekod aktif lain. Sila gabungkan rekod pendua terlebih dahulu.',
        NEW.nombor_pendaftaran_hospital
        USING ERRCODE = 'unique_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_patient_identity_unique ON patients;
CREATE TRIGGER trg_patient_identity_unique
  BEFORE INSERT OR UPDATE OF
    nombor_kad_pengenalan, nombor_pendaftaran_hospital, aktif, merged_into
  ON patients
  FOR EACH ROW
  EXECUTE FUNCTION enforce_patient_identity_unique();

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- PENGESAHAN SELEPAS MIGRASI:
--   SELECT tgname FROM pg_trigger
--   WHERE tgrelid = 'patients'::regclass AND NOT tgisinternal;
--   -- cubaan pendua aktif BAHARU mesti gagal dengan 23505:
--   -- INSERT INTO patients (nama, nombor_kad_pengenalan, aktif)
--   -- VALUES ('Ujian', '<KP sedia ada>', true);
--   -- suntingan rekod pendua LAMA (tanpa ubah identiti) mesti berjaya:
--   -- UPDATE patients SET nombor_telefon = '0123456789' WHERE id = '<id pendua>';
--
-- SELEPAS SEMUA PENDUA DIGABUNGKAN — aktifkan semula penguatkuasaan penuh:
--   CREATE UNIQUE INDEX IF NOT EXISTS uq_patients_active_kp
--     ON patients (nombor_kad_pengenalan)
--     WHERE aktif = true AND merged_into IS NULL AND nombor_kad_pengenalan IS NOT NULL;
--   CREATE UNIQUE INDEX IF NOT EXISTS uq_patients_active_hosp
--     ON patients (nombor_pendaftaran_hospital)
--     WHERE aktif = true AND merged_into IS NULL AND nombor_pendaftaran_hospital IS NOT NULL;
--   DROP TRIGGER IF EXISTS trg_patient_identity_unique ON patients;
-- ============================================================================
