/**
 * Hooks untuk pengurusan pesakit.
 * - usePatients: senarai pesakit dengan carian, isihan, pagination
 * - useAddPatient: tambah pesakit baharu dengan auto-redirect
 * - useCheckDuplicate: semak pendua semasa menaip (debounced)
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";
import { digitsOnly, formatMyKad, formatPhone, getTodayStrKL } from "@/lib/utils";
import { escapeIlikeExact, escapeLikeTerm } from "@/lib/postgrest";
import type { Patient } from "@/types";

const PATIENT_COLUMNS =
  "id, nama, nombor_kad_pengenalan, nombor_pendaftaran_hospital, dokumen_lain, nombor_telefon, alamat, catatan, aktif, merged_into, tarikh_daftar, catatan_nyahaktif, tarikh_nyahaktif, dinyahaktif_oleh, didaftar_oleh, created_at, updated_at";

export type SortDir = "asc" | "desc";

export interface SortState {
  key: string;
  dir: SortDir;
}

/** Saiz halaman lalai Senarai Pesakit (pilihan UI: 25/50/100). */
export const PATIENT_PAGE_SIZE = 50;
export const SEARCH_DEBOUNCE_MS = 400;
const DUPLICATE_DEBOUNCE_MS = 600;

export interface PatientListItem extends Patient {
  bilangan_item?: number;
  dinyahaktif_oleh_nama?: string;
}

export interface PatientsData {
  patients: PatientListItem[];
  total: number;
  totalPages: number;
}

export function usePatients({
  search,
  page,
  sort,
  pageSize = PATIENT_PAGE_SIZE,
  active = true,
}: {
  search: string;
  page: number;
  sort: SortState | null;
  pageSize?: number;
  active?: boolean;
}) {
  return useQuery<PatientsData>({
    queryKey: ["patients", search, page, sort, pageSize, active],
    queryFn: async () => {
      // RPC-first path: server handles counts, name resolution, and sorting
      const sortKey = sort?.key ?? "nama";
      const sortDir = sort?.dir ?? "asc";
      const offset = page * pageSize;
      // MEDIUM-1 (audit carian): lepaskan wildcard LIKE (% _ \) — tanpa
      // ini carian "%" memadankan hampir semua. Tidak seperti escapeLikeTerm
      // (laluan PostgREST, membuang aksara struktur), di sini hanya
      // wildcard dilepaskan supaya nama seperti O'Brien kekal boleh dicari
      // (parameter diikat — tiada risiko suntikan SQL).
      const { data: rpcData, error: rpcErr } = await supabase.rpc(
        "get_patient_list",
        {
          p_search: escapeIlikeExact(search.trim()),
          p_active: active,
          p_sort_key: sortKey,
          p_sort_dir: sortDir,
          p_offset: offset,
          p_limit: pageSize,
        }
      );
      if (!rpcErr) {
        const totalCount =
          rpcData && rpcData.length > 0
            ? Number(rpcData[0]._total_count)
            : 0;
        return {
          patients: (rpcData ?? []).map((r: any) => ({
            id: r.id,
            nama: r.nama,
            nombor_kad_pengenalan: r.nombor_kad_pengenalan,
            nombor_pendaftaran_hospital: r.nombor_pendaftaran_hospital,
            dokumen_lain: r.dokumen_lain,
            nombor_telefon: r.nombor_telefon,
            alamat: r.alamat,
            catatan: r.catatan,
            aktif: r.aktif,
            merged_into: r.merged_into,
            tarikh_daftar: r.tarikh_daftar,
            catatan_nyahaktif: r.catatan_nyahaktif,
            tarikh_nyahaktif: r.tarikh_nyahaktif,
            dinyahaktif_oleh: r.dinyahaktif_oleh,
            created_at: r.created_at,
            updated_at: r.updated_at,
            bilangan_item: Number(r.bilangan_item || 0),
            dinyahaktif_oleh_nama: active
              ? undefined
              : (r.dinyahaktif_oleh_nama ?? undefined),
          })),
          total: totalCount,
          totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
        };
      }
      // Prioritize RPC. Only fall back to legacy when the function truly
      // isn't deployed (42883 / does not exist). Genuine RPC errors throw.
      if (rpcErr.code !== "42883" && !rpcErr.message?.includes("does not exist")) {
        throw rpcErr;
      }

      // Fallback: RPC not yet deployed — legacy client-side queries
      // (lajur eksplisit — elak SELECT * ke atas PHI).
      let query = supabase
        .from("patients")
        .select(PATIENT_COLUMNS, { count: "exact" })
        .eq("aktif", active)
        .is("merged_into", null);

      // Carian (nama, KP, hospital) — istilah dibersihkan (PostgREST injection).
      const trimmed = search.trim();
      if (trimmed) {
        const like = `%${escapeLikeTerm(trimmed)}%`;
        query = query.or(
          `nama.ilike.${like},nombor_kad_pengenalan.ilike.${like},nombor_pendaftaran_hospital.ilike.${like}`
        );
      }

      // Isihan + pemecah seri updated_at (LOW-5): tarikh_nyahaktif hanya
      // berketepatan hari, manakala nyahaktif menulis updated_at=now() dalam
      // kenyataan yang sama — jadi updated_at menghampiri tertib masa
      // nyahaktif sebenar untuk baris yang berkongsi tarikh yang sama.
      // #10: senarai putih kunci isihan laluan sandaran — tolak kunci asing
      // (cth daripada queryKey basi/manual) kepada 'nama' dan bukannya
      // menghantarnya ke PostgREST.
      const ALLOWED_FALLBACK_SORT_KEYS = new Set([
        "nama",
        "nombor_kad_pengenalan",
        "nombor_pendaftaran_hospital",
        "dokumen_lain",
        "tarikh_nyahaktif",
        "updated_at",
      ]);
      const rawFallbackKey = sort?.key ?? "nama";
      const sortKeyFallback = ALLOWED_FALLBACK_SORT_KEYS.has(rawFallbackKey)
        ? rawFallbackKey
        : "nama";
      const sortDirFallback = sort?.dir ?? "asc";
      query = query
        .order(sortKeyFallback, { ascending: sortDirFallback === "asc" })
        .order("updated_at", { ascending: sortDirFallback === "asc" });

      // Pagination
      const from = page * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, count, error } = await query;
      if (error) throw error;

      const patientIds = (data ?? []).map((p: any) => p.id);
      const countMap = new Map<string, number>();
      const profileMap = new Map<string, string>();

      if (patientIds.length > 0) {
        if (active) {
          // Fetch active assignment counts for active patients
          const { data: assignments } = await supabase
            .from("patient_item_assignments")
            .select("patient_id")
            .eq("aktif", true)
            .in("patient_id", patientIds);
          ((assignments ?? []) as any[]).forEach((a) => {
            countMap.set(a.patient_id, (countMap.get(a.patient_id) ?? 0) + 1);
          });
        } else {
          // Fetch deactivator profile names for deactivated patients
          const deactivatorIds = [...new Set(
            (data ?? [])
              .map((p: any) => p.dinyahaktif_oleh)
              .filter((id: string | null): id is string => !!id)
          )];
          if (deactivatorIds.length > 0) {
            const { data: profiles } = await supabase
              .from("profiles")
              .select("id, nama")
              .in("id", deactivatorIds);
            ((profiles ?? []) as any[]).forEach((prof) => {
              profileMap.set(prof.id, prof.nama);
            });
          }
        }
      }

      return {
        patients: ((data ?? []) as Patient[]).map((p) => ({
          ...p,
          bilangan_item: countMap.get(p.id) ?? 0,
          dinyahaktif_oleh_nama: active ? undefined : (profileMap.get((p as any).dinyahaktif_oleh) ?? undefined),
        })),
        total: count ?? 0,
        totalPages: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
      };
    },
    placeholderData: (previousData) => previousData,
    refetchOnWindowFocus: false,
  });
}

/** Borang data pesakit baharu (dengan semua medan pilihan kosong). */
export interface NewPatientForm {
  nama: string;
  nombor_kad_pengenalan: string;
  nombor_pendaftaran_hospital: string;
  dokumen_lain: string;
  nombor_telefon: string;
  alamat: string;
  catatan: string;
}

export const EMPTY_NEW_PATIENT: NewPatientForm = {
  nama: "",
  nombor_kad_pengenalan: "",
  nombor_pendaftaran_hospital: "",
  dokumen_lain: "",
  nombor_telefon: "",
  alamat: "",
  catatan: "",
};

/** Tambah pesakit baharu dengan auto-redirect ke halaman butiran. */
export function useAddPatient({
  onSuccess,
}: {
  onSuccess?: () => void;
} = {}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (form: NewPatientForm) => {
      // MEDIUM-4: jangan daftar tanpa pelaku direkodkan.
      if (!profile?.id) {
        throw new Error("Sesi tamat tempoh. Sila log masuk semula.");
      }
      // HIGH-2: normalkan di titik cekik (bukan hanya onBlur dialog) supaya
      // nilai tersimpan kanonik walau dari mana pun mutasi dipanggil —
      // supaya nilai tersimpan kanonik walau dari mana pun mutasi dipanggil.
      const kpDigits = digitsOnly(form.nombor_kad_pengenalan);
      const kpNorm = kpDigits ? formatMyKad(kpDigits) : null;
      if (form.nombor_kad_pengenalan.trim() && kpDigits.length !== 12) {
        throw new Error("No. KP mesti 12 digit.");
      }
      const hospNorm = form.nombor_pendaftaran_hospital.trim()
        ? form.nombor_pendaftaran_hospital.trim().toUpperCase()
        : null;
      // #9 + #11: penguatkuasaan pelayan — sekat pendua AKTIF walaupun
      // pemeriksaan klien dipintas (cth panggilan terus). Dua pertanyaan
      // `.eq()` berasingan supaya nilai diikat oleh supabase-js tanpa
      // pelarian manual. Tidak aktif/digabungkan dikecualikan supaya aliran
      // gabungan tidak terjejas.
      if (kpNorm || hospNorm) {
        const guardQueries = [];
        if (kpNorm) {
          guardQueries.push(
            supabase
              .from("patients")
              .select("id")
              .eq("nombor_kad_pengenalan", kpNorm)
              .eq("aktif", true)
              .is("merged_into", null)
              .limit(1)
              .maybeSingle()
          );
        }
        if (hospNorm) {
          guardQueries.push(
            supabase
              .from("patients")
              .select("id")
              .eq("nombor_pendaftaran_hospital", hospNorm)
              .eq("aktif", true)
              .is("merged_into", null)
              .limit(1)
              .maybeSingle()
          );
        }
        const guardResults = await Promise.all(guardQueries);
        const guardErr = guardResults.find((r) => r.error)?.error;
        if (guardErr) {
          // eslint-disable-next-line no-console
          console.warn("Active-duplicate guard check failed", guardErr);
        } else if (guardResults.some((r) => r.data)) {
          throw new Error(
            "No. KP / No. Pendaftaran Hospital ini telah didaftarkan pada rekod aktif — gunakan rekod sedia ada."
          );
        }
      }
      const { data, error } = await supabase
        .from("patients")
        .insert({
          nama: form.nama.trim(),
          nombor_kad_pengenalan: kpNorm,
          nombor_pendaftaran_hospital: hospNorm,
          dokumen_lain: form.dokumen_lain.trim() || null,
          nombor_telefon: form.nombor_telefon.trim()
            ? formatPhone(form.nombor_telefon)
            : null,
          alamat: form.alamat.trim() || null,
          catatan: form.catatan.trim() || null,
          aktif: true,
          tarikh_daftar: getTodayStrKL(),
          didaftar_oleh: profile.id,
        })
        .select("id")
        .single();

      if (error) {
        // Jaring keselamatan: terjemah 23505 samar jika kekangan unik
        // ditambah pada masa hadapan.
        if ((error as { code?: string }).code === "23505") {
          throw new Error(
            "No. KP / No. Pendaftaran Hospital ini telah didaftarkan pada rekod aktif — semak amaran pendua atau gunakan carian."
          );
        }
        throw error;
      }
      if (!data) throw new Error("Tiada respons daripada pangkalan data.");
      return data as { id: string };
    },
    onSuccess: (data) => {
      toast.success("Pesakit berjaya ditambah.");
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      // Navigasi ke halaman butiran pesakit baharu (tanpa ?from= → lalai senarai)
      navigate(`/pesakit/${data.id}`);
      onSuccess?.();
    },
    onError: (err: any) => {
      toast.error(
        err?.message || "Gagal menambah pesakit. Sila cuba lagi."
      );
    },
  });
}

export type DuplicateMatchType = "kad_pengenalan" | "hospital";

export interface DuplicateMatch {
  type: DuplicateMatchType;
  patient: Patient;
  /** Rekod padanan tidak aktif (boleh digabungkan, tidak boleh diaktifkan semula). */
  isInactive: boolean;
  /** Jika padanan telah digabungkan — pautan harus ke primer, bukan sekunder. */
  primary: { id: string; nama: string } | null;
}

/**
 * Carian pendua masa nyata dengan debounce 600ms.
 * Mengembalikan `{ matches, match, checking }` — `matches` menyenaraikan
 * SEMUA padanan (KP dan Hospital boleh sepadan dengan pesakit berbeza),
 * `match` ialah padanan pertama untuk keserasian pemanggil lama.
 * `checking` kekal true selagi input belum disemak (termasuk tetingkap
 * debounce), supaya penghantar tidak boleh memintas semakan dengan klik
 * Simpan sebelum semakan selesai.
 *
 * `#13`: `excludeId` mengecualikan rekod sendiri — digunakan oleh borang
 * sunting supaya KP/Hospital sedia ada pesakit tidak dilaporkan sebagai
 * pendua dirinya.
 */
export function useCheckDuplicate(form: NewPatientForm, excludeId?: string): {
  matches: DuplicateMatch[];
  match: DuplicateMatch | null;
  checking: boolean;
} {
  // #4: debounce HANYA medan pengecam (KP/Hospital) — menaip nama/alamat/
  // catatan sebelum ini menetapkan semula pemasa 600ms dan melambatkan
  // semakan pendua tanpa sebab. Medan lain tidak menjejaskan semakan.
  const kpRaw = form.nombor_kad_pengenalan;
  const hospRaw = form.nombor_pendaftaran_hospital;
  const [debouncedKp, setDebouncedKp] = useState(kpRaw);
  const [debouncedHosp, setDebouncedHosp] = useState(hospRaw);
  const [results, setResults] = useState<DuplicateMatch[]>([]);
  const [checking, setChecking] = useState(false);

  // Debounce perubahan pengecam sahaja
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedKp(kpRaw);
      setDebouncedHosp(hospRaw);
    }, DUPLICATE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [kpRaw, hospRaw]);

  useEffect(() => {
    const kp = debouncedKp.trim();
    const hosp = debouncedHosp.trim();

    if (!kp && !hosp) {
      setResults([]);
      setChecking(false);
      return;
    }

    let cancelled = false;
    setChecking(true);
    (async () => {
      // HIGH-2: bandingkan dalam bentuk kanonik (sama seperti simpanan) —
      // jika tidak, varian format (mentah vs bersempang, huruf kecil)
      // terlepas daripada semakan.
      const kpNorm = kp ? formatMyKad(digitsOnly(kp)) : "";
      const hospNorm = hosp ? hosp.trim().toUpperCase() : "";
      if (!kpNorm && !hospNorm) {
        if (!cancelled) {
          setResults([]);
          setChecking(false);
        }
        return;
      }
      // #11: dua pertanyaan `.eq()` berasingan (selari) dan bukannya senarai
      // `or()` — nilai dihantar sebagai parameter terikat oleh supabase-js,
      // jadi tiada pelarian manual diperlukan. Sebelum ini `escapeLikeTerm`
      // membuang aksara seperti `%_,()"` daripada nilai `eq`, mencacatkan
      // padanan bagi kod yang sah mengandungi aksara tersebut.
      const DUPLICATE_COLUMNS =
        "id, nama, nombor_kad_pengenalan, nombor_pendaftaran_hospital, aktif, merged_into";
      const queries = [];
      if (kpNorm) {
        queries.push(
          supabase
            .from("patients")
            .select(DUPLICATE_COLUMNS)
            .eq("nombor_kad_pengenalan", kpNorm)
            .limit(3)
        );
      }
      if (hospNorm) {
        queries.push(
          supabase
            .from("patients")
            .select(DUPLICATE_COLUMNS)
            .eq("nombor_pendaftaran_hospital", hospNorm)
            .limit(3)
        );
      }
      const settled = await Promise.all(queries);

      if (cancelled) return;
      const firstError = settled.find((r) => r.error)?.error;
      if (firstError) {
        // eslint-disable-next-line no-console
        console.warn("Duplicate check error:", firstError);
        setChecking(false);
        return;
      }
      // #3: gabung kedua-dua hasil — KP dan No. Hospital boleh sepadan
      // dengan pesakit BERBEZA; had 1 sebelum ini menyembunyikan padanan kedua.
      // #13: ketepikan rekod sendiri (borang sunting) sebelum mengelas.
      const rows = (settled.flatMap((r) => (r.data ?? []) as Patient[]) as Patient[])
        .filter((p) => (excludeId ? p.id !== excludeId : true))
        .slice(0, 6);
      if (rows.length === 0) {
        setResults([]);
        setChecking(false);
        return;
      }
      // Nyahduplikasi mengikut ID (satu baris setiap pesakit); jika KP dan
      // Hospital kedua-duanya sepadan dengan pesakit yang sama, utamakan
      // jenis kad_pengenalan.
      const seen = new Set<string>();
      const typed = rows.flatMap((p) => {
        if (seen.has(p.id)) return [];
        seen.add(p.id);
        const type: DuplicateMatchType =
          kpNorm && p.nombor_kad_pengenalan === kpNorm
            ? "kad_pengenalan"
            : "hospital";
        // Abaikan baris yang tidak sepadan dengan mana-mana input (pertahanan
        // tambahan jika pelayan memulangkan baris longgar).
        if (
          !(type === "kad_pengenalan"
            ? kpNorm && p.nombor_kad_pengenalan === kpNorm
            : hospNorm &&
              (p.nombor_pendaftaran_hospital ?? "").toUpperCase() === hospNorm)
        ) {
          return [];
        }
        return [{ p, type } as const];
      });
      // LOW-5: selesaikan primer untuk pautan yang betul — amaran tidak
      // harus menghala ke sekunder yang telah digabungkan.
      const resolved = await Promise.all(
        typed.map(async ({ p, type }) => {
          let primary: { id: string; nama: string } | null = null;
          if (p.merged_into) {
            const { data: prim } = await supabase
              .from("patients")
              .select("id, nama")
              .eq("id", p.merged_into)
              .maybeSingle();
            if (prim) primary = prim as { id: string; nama: string };
          }
          return {
            type,
            patient: p,
            isInactive: !p.aktif,
            primary,
          } as DuplicateMatch;
        })
      );
      if (cancelled) return;
      setResults(resolved);
      setChecking(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedKp, debouncedHosp]);

  // Sementara debounce belum mengejar input mentah, anggap semakan belum
  // selesai supaya penghantar tidak boleh memintasnya.
  const rawKey = `${form.nombor_kad_pengenalan.trim()}|${form.nombor_pendaftaran_hospital.trim()}`;
  const debouncedKey = `${debouncedKp.trim()}|${debouncedHosp.trim()}`;
  const pending = rawKey !== debouncedKey && rawKey !== "|";

  return { matches: results, match: results[0] ?? null, checking: checking || pending };
}
