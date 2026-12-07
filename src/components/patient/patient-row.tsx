/**
 * PatientRow — Baris pesakit dengan dwi-mod (desktop/mudah alih).
 * Desktop: grid 5 lajur
 * Mudah alih: card dengan avatar, nama, meta, ChevronRight
 */
import { ArrowRight, IdCard, Activity, Phone } from "lucide-react";
import { cn, formatMyKad, formatPhone } from "@/lib/utils";
import type { Patient } from "@/types";

interface PatientRowProps {
  patient: Patient & { bilangan_item?: number };
  onClick: () => void;
}

export function PatientRow({ patient, onClick }: PatientRowProps) {
  return (
    <>
      {/* Desktop: grid row */}
      <div
        onClick={onClick}
        role="button"
        tabIndex={0}
        aria-label={`Lihat butiran ${patient.nama}`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        className="hidden sm:grid px-4 py-2.5 items-center cursor-pointer transition-colors hover:bg-[rgba(24,119,242,0.05)]"
        style={{
          gridTemplateColumns: "3fr 3fr 3fr 2fr 2fr",
          gap: 12,
          borderBottom: "1px solid var(--border-light)",
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
            style={{
              background: "linear-gradient(135deg, #1877f2, #0d5bd4)",
            }}
          >
            {patient.nama?.[0]?.toUpperCase() || "?"}
          </div>
          <span
            className="text-sm font-medium truncate"
            style={{ color: "var(--text-primary)" }}
          >
            {patient.nama}
          </span>
        </div>
        <span
          className="text-sm truncate"
          style={{ color: "var(--text-primary)" }}
        >
          {patient.nombor_kad_pengenalan ? (
            formatMyKad(patient.nombor_kad_pengenalan)
          ) : (
            <em style={{ color: "var(--text-muted)" }}>-</em>
          )}
        </span>
        <span
          className="text-sm truncate"
          style={{ color: "var(--text-primary)" }}
        >
          {patient.nombor_pendaftaran_hospital || (
            <em style={{ color: "var(--text-muted)" }}>-</em>
          )}
        </span>
        <span
          className="text-sm truncate"
          style={{ color: "var(--text-primary)" }}
        >
          {patient.dokumen_lain || (
            <em style={{ color: "var(--text-muted)" }}>-</em>
          )}
        </span>
        <span
          className="text-sm font-medium tabular-nums"
          style={{ color: "var(--text-primary)" }}
        >
          {patient.bilangan_item ?? 0}
        </span>
      </div>

      {/* Mobile: card row */}
      <div
        onClick={onClick}
        role="button"
        tabIndex={0}
        aria-label={`Lihat butiran ${patient.nama}`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        className={cn(
          "sm:hidden",
          "flex items-center gap-3 px-4 py-3 cursor-pointer",
          "border-b border-[#f0f2f5] transition-colors hover:bg-[rgba(24,119,242,0.05)]"
        )}
      >
        <div
          className="w-9 h-9 rounded-[10px] flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
          style={{
            background: "linear-gradient(135deg, #1877f2, #0d5bd4)",
          }}
        >
          {patient.nama?.[0]?.toUpperCase() || "?"}
        </div>
        <div className="flex-1 min-w-0">
          <p
            className="text-sm font-medium truncate"
            style={{ color: "var(--text-primary)" }}
          >
            {patient.nama}
          </p>
          <div
            className="flex items-center gap-2 text-xs truncate"
            style={{ color: "var(--text-secondary)" }}
          >
            {patient.nombor_kad_pengenalan && (
              <span className="flex items-center gap-0.5">
                <IdCard className="w-3 h-3" />
                {formatMyKad(patient.nombor_kad_pengenalan)}
              </span>
            )}
            {patient.nombor_telefon && (
              <span className="flex items-center gap-0.5">
                <Phone className="w-3 h-3" />
                {formatPhone(patient.nombor_telefon)}
              </span>
            )}
            {/* #6: sandaran No. Hospital — sebelum ini pesakit yang hanya
                mempunyai No. Hospital memaparkan baris meta kosong di mudah alih. */}
            {!patient.nombor_kad_pengenalan && !patient.nombor_telefon && patient.nombor_pendaftaran_hospital && (
              <span className="flex items-center gap-0.5">
                <Activity className="w-3 h-3" />
                {patient.nombor_pendaftaran_hospital}
              </span>
            )}
          </div>
        </div>
        <ArrowRight
          className="w-4 h-4 flex-shrink-0"
          style={{ color: "var(--text-muted)" }}
        />
      </div>
    </>
  );
}