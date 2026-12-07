/**
 * AddPatientDialog — Dialog untuk mendaftarkan pesakit baharu.
 *
 * Ciri-ciri:
 *  - 6 medan (Nama*, No. KP, No. Hospital, Telefon, Alamat, Catatan)
 *  - Pemformatan automatik (onBlur): toTitleCase, formatMyKad, formatPhone
 *  - Pengesanan pendua masa nyata (debounced 600ms)
 *  - Amaran ambar dengan pautan ke pesakit sedia ada
 *  - Auto-redirect selepas simpan
 */
import { useState, useEffect, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Activity, AlertTriangle, Loader2, ExternalLink } from "lucide-react";
import { cn, toTitleCase, formatMyKad, formatPhone, digitsOnly } from "@/lib/utils";
import { toast } from "sonner";
import {
  EMPTY_NEW_PATIENT,
  useAddPatient,
  useCheckDuplicate,
  type NewPatientForm,
} from "@/hooks/use-patients";

interface AddPatientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const inputStyle: React.CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 13,
  fontWeight: 500,
  color: "var(--text-primary)",
  height: 40,
  padding: "0 12px",
  width: "100%",
  outline: "none",
  transition: "border-color 0.15s, box-shadow 0.15s",
};

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  height: "auto",
  minHeight: 70,
  padding: "8px 12px",
  resize: "vertical",
  fontFamily: "inherit",
};

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: "var(--text-secondary)",
  marginBottom: 4,
  display: "block",
};

export function AddPatientDialog({ open, onOpenChange }: AddPatientDialogProps) {
  const navigate = useNavigate();
  const [form, setForm] = useState<NewPatientForm>(EMPTY_NEW_PATIENT);
  const addPatient = useAddPatient({
    onSuccess: () => {
      onOpenChange(false);
      setForm(EMPTY_NEW_PATIENT);
    },
  });
  const { matches: duplicates, match: duplicate, checking: duplicateChecking } = useCheckDuplicate(form);

  // Mulakan borang kosong setiap kali dialog dibuka — elak data basi
  // daripada sesi sebelumnya. Reset semasa buka (bukan semasa tutup)
  // supaya animasi tutup tidak berkelip.
  useEffect(() => {
    if (open) setForm(EMPTY_NEW_PATIENT);
  }, [open]);

  const updateField = <K extends keyof NewPatientForm>(
    key: K,
    value: NewPatientForm[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleBlurNama = () => {
    setForm((p) => ({ ...p, nama: toTitleCase(p.nama) }));
  };
  const handleBlurKp = () => {
    setForm((p) => ({ ...p, nombor_kad_pengenalan: formatMyKad(p.nombor_kad_pengenalan) }));
  };
  const handleBlurPhone = () => {
    setForm((p) => ({ ...p, nombor_telefon: formatPhone(p.nombor_telefon) }));
  };
  const handleBlurHospital = () => {
    setForm((p) => ({
      ...p,
      nombor_pendaftaran_hospital: p.nombor_pendaftaran_hospital.toUpperCase(),
    }));
  };
  const handleBlurAlamat = () => {
    setForm((p) => ({ ...p, alamat: toTitleCase(p.alamat) }));
  };

  // Pengesahan medan (audit): KP mesti 12 digit jika diisi, telefon 9–12
  // digit jika diisi. Mesej dipaparkan sebaris + submit disekat.
  const kpDigits = digitsOnly(form.nombor_kad_pengenalan);
  const phoneDigits = digitsOnly(form.nombor_telefon);
  const kpError =
    form.nombor_kad_pengenalan.trim() && kpDigits.length !== 12
      ? "No. KP mesti 12 digit."
      : null;
  const phoneError =
    form.nombor_telefon.trim() &&
    (phoneDigits.length < 9 || phoneDigits.length > 12)
      ? "No. telefon mesti 9–12 digit."
      : null;

  // #9: dasar pendua — rekod AKTIF dengan KP/Hospital yang sama disekat di
  // klien (pelayan kekal sebagai penguatkuasa muktamad jika kekangan unik
  // separa ditambah pada masa hadapan). Rekod tidak aktif/digabungkan masih
  // dibenarkan dengan amaran.
  const hasActiveDuplicate = duplicates.some((d) => !d.isInactive && !d.primary);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (duplicateChecking) {
      toast.error("Sedang menyemak rekod pendua. Sila tunggu sebentar.");
      return;
    }
    if (hasActiveDuplicate) {
      toast.error("Rekod aktif dengan No. KP / No. Hospital yang sama telah wujud. Gunakan rekod sedia ada.");
      return;
    }
    if (!form.nama.trim()) {
      toast.error("Nama pesakit diperlukan.");
      return;
    }
    if (kpError) {
      toast.error(kpError);
      return;
    }
    if (phoneError) {
      toast.error(phoneError);
      return;
    }
    addPatient.mutate(form);
  };

  const isValid =
    form.nama.trim().length > 0 && !kpError && !phoneError && !duplicateChecking && !hasActiveDuplicate;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0"
              style={{
                background: "linear-gradient(135deg, #1877f2, #0d5bd4)",
                boxShadow: "0 4px 12px rgba(24,119,242,0.3)",
              }}
            >
              <Activity className="w-5 h-5" strokeWidth={2.5} />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                Daftar Pesakit Baharu
              </DialogTitle>
              <p
                className="text-xs mt-0.5"
                style={{ color: "var(--text-secondary)" }}
              >
                Masukkan maklumat pesakit untuk mendaftarkan rekod baharu
              </p>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 mt-2">
          {/* Nama */}
          <div>
            <Label htmlFor="nama" className="mb-1" style={labelStyle}>
              Nama <span style={{ color: "#dc2626" }}>*</span>
            </Label>
            <Input
              id="nama"
              value={form.nama}
              maxLength={100}
              onChange={(e) => updateField("nama", e.target.value)}
              onBlur={handleBlurNama}
              required
              style={inputStyle}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = "#1877f2";
                e.currentTarget.style.boxShadow =
                  "0 0 0 3px rgba(24,119,242,0.1)";
              }}
              onBlurCapture={(e) => {
                e.currentTarget.style.borderColor = "var(--border)";
                e.currentTarget.style.boxShadow = "none";
              }}
            />
          </div>

          {/* Grid: KP + Hospital */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="kp" className="mb-1" style={labelStyle}>
                No. Kad Pengenalan
              </Label>
              <Input
                id="kp"
                value={form.nombor_kad_pengenalan}
                maxLength={14}
                inputMode="numeric"
                placeholder="XXXXXX-XX-XXXX"
                aria-invalid={!!kpError}
                onChange={(e) =>
                  updateField("nombor_kad_pengenalan", e.target.value)
                }
                onBlur={handleBlurKp}
                style={{
                  ...inputStyle,
                  borderColor: kpError ? "#dc2626" : undefined,
                }}
              />
              {kpError && (
                <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{kpError}</p>
              )}
            </div>
            <div>
              <Label htmlFor="hospital" className="mb-1" style={labelStyle}>
                No. Pendaftaran Hospital
              </Label>
              <Input
                id="hospital"
                value={form.nombor_pendaftaran_hospital}
                maxLength={30}
                onChange={(e) =>
                  updateField("nombor_pendaftaran_hospital", e.target.value)
                }
                onBlur={handleBlurHospital}
                style={{
                  ...inputStyle,
                  textTransform: "uppercase",
                }}
              />
            </div>
          </div>

          {/* Dokumen Lain */}
          <div>
            <Label htmlFor="dokumen" className="mb-1" style={labelStyle}>
              Dokumen Lain
            </Label>
            <Input
              id="dokumen"
              value={form.dokumen_lain}
              maxLength={50}
              onChange={(e) => updateField("dokumen_lain", e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Telefon */}
          <div>
            <Label htmlFor="telefon" className="mb-1" style={labelStyle}>
              No. Telefon
            </Label>
            <Input
              id="telefon"
              value={form.nombor_telefon}
              maxLength={15}
              inputMode="tel"
              aria-invalid={!!phoneError}
              onChange={(e) => updateField("nombor_telefon", e.target.value)}
              onBlur={handleBlurPhone}
              style={{
                ...inputStyle,
                borderColor: phoneError ? "#dc2626" : undefined,
              }}
            />
            {phoneError && (
              <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{phoneError}</p>
            )}
          </div>

          {/* Alamat */}
          <div>
            <Label htmlFor="alamat" className="mb-1" style={labelStyle}>
              Alamat
            </Label>
            <textarea
              id="alamat"
              value={form.alamat}
              maxLength={200}
              onChange={(e) => updateField("alamat", e.target.value)}
              onBlur={handleBlurAlamat}
              style={textareaStyle}
              rows={2}
            />
          </div>

          {/* Catatan */}
          <div>
            <Label htmlFor="catatan" className="mb-1" style={labelStyle}>
              Catatan
            </Label>
            <textarea
              id="catatan"
              value={form.catatan}
              maxLength={500}
              onChange={(e) => updateField("catatan", e.target.value)}
              style={textareaStyle}
              rows={2}
            />
          </div>

          {/* Penunjuk semakan pendua sedang berjalan */}
          {duplicateChecking && duplicates.length === 0 && (
            <div
              className="flex items-center gap-2 px-1 text-xs"
              role="status"
              style={{ color: "var(--text-muted)" }}
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Menyemak rekod pendua...
            </div>
          )}

          {/* Amaran pendua — senaraikan SEMUA padanan (#3) */}
          {duplicates.length > 0 && (
            <div
              className="flex items-start gap-2 p-3 rounded-xl"
              style={{
                background: "rgba(245,158,11,0.08)",
                border: "1px solid rgba(245,158,11,0.25)",
              }}
            >
              <AlertTriangle
                className="w-4 h-4 flex-shrink-0 mt-0.5"
                style={{ color: "#d97706" }}
              />
              <div className="flex-1 text-xs space-y-3">
                <p
                  className="font-semibold"
                  style={{ color: "#92400e" }}
                >
                  {duplicates.length > 1
                    ? `${duplicates.length} rekod sedia ada sepadan dengan input anda:`
                    : `Pesakit dengan ${
                        duplicates[0].type === "kad_pengenalan"
                          ? "No. Kad Pengenalan"
                          : "No. Pendaftaran Hospital"
                      } yang sama telah didaftarkan:`}
                </p>
                {duplicates.map((dup) => (
                  <div key={dup.patient.id}>
                    <p className="font-medium" style={{ color: "#92400e" }}>
                      {dup.type === "kad_pengenalan"
                        ? "No. Kad Pengenalan"
                        : "No. Pendaftaran Hospital"}{" "}
                      sepadan:
                    </p>
                    <p style={{ color: "#a16207" }}>
                      <strong>{dup.patient.nama}</strong>
                      {dup.patient.nombor_kad_pengenalan && (
                        <> · KP: {dup.patient.nombor_kad_pengenalan}</>
                      )}{" "}
                      {dup.primary ? (
                        <span
                          className="inline-block font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                          style={{ background: "rgba(107,114,128,0.12)", color: "#4b5563" }}
                        >
                          Telah digabungkan
                        </span>
                      ) : (
                        dup.isInactive && (
                          <span
                            className="inline-block font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                            style={{ background: "rgba(220,38,38,0.10)", color: "#b91c1c" }}
                          >
                            Tidak aktif
                          </span>
                        )
                      )}
                    </p>
                    {dup.primary ? (
                      <p className="mt-1" style={{ color: "#a16207" }}>
                        Rekod ini telah digabungkan ke{" "}
                        <strong>{dup.primary.nama}</strong> — gunakan rekod
                        utama tersebut.
                      </p>
                    ) : dup.isInactive ? (
                      <p className="mt-1" style={{ color: "#a16207" }}>
                        Rekod sedia ada tidak aktif dan tidak boleh diaktifkan
                        semula — teruskan pendaftaran baharu jika perlu.
                      </p>
                    ) : (
                      <p
                        className="mt-1 font-semibold"
                        style={{ color: "#b91c1c" }}
                      >
                        Rekod aktif dengan pengenalan yang sama telah wujud —
                        pendaftaran disekat. Gunakan rekod sedia ada.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigate(
                          `/pesakit/${dup.primary?.id ?? dup.patient.id}`
                        );
                        onOpenChange(false);
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold"
                      style={{ color: "#92400e" }}
                      title={
                        dup.primary
                          ? "Lihat rekod utama pesakit"
                          : "Lihat butiran pesakit sedia ada"
                      }
                    >
                      {dup.primary ? "Lihat rekod utama" : "Lihat butiran pesakit"}
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={addPatient.isPending}
            title="Batal pendaftaran"
          >
            Batal
          </Button>
          <Button
            type="button"
            disabled={!isValid || addPatient.isPending}
            onClick={handleSubmit}
            title="Simpan dan daftar pesakit"
          >
            {addPatient.isPending && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            )}
            {addPatient.isPending ? "Menyimpan..." : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
