/**
 * CopyrightPage — Halaman "About" statik.
 */
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, User, Phone, Mail, IdCard } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { getTodayStrKL } from "@/lib/utils";
// #2: versi dibaca daripada package.json (sumber tunggal) — paparan tidak
// lagi hanyut apabila versi ditambah (cth 4.0.1).
import { version as appVersion } from "../../package.json";

export default function CopyrightPage() {
  const navigate = useNavigate();
  // Tahun semasa mengikut zon KL, dengan sandaran kalendar tempatan jika
  // format berubah di masa hadapan (elak paparan "© NaN").
  const klYear = Number(getTodayStrKL().slice(0, 4));
  const currentYear = Number.isFinite(klYear) ? klYear : new Date().getFullYear();

  // Kembali ke halaman sebelumnya; sandaran ke papan pemuka jika tiada
  // sejarah dalam aplikasi (cth pautan dalam dibuka terus).
  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/", { replace: true });
  };

  useEffect(() => {
    document.title = "Hak Cipta — QuickRxRecord";
  }, []);

  return (
    <div className="space-y-4 relative">
      <Breadcrumb items={[{ label: "Hak Cipta" }]} />

      {/* Background orb — absolute dalam bekas (selari halaman lain);
          sebelum ini fixed + -z-10 yang melekat pada viewport. */}
      <div
        className="absolute pointer-events-none"
        style={{
          width: 300,
          height: 300,
          top: -60,
          right: -60,
          background: "rgba(228,29,72,0.04)",
          borderRadius: "50%",
          filter: "blur(30px)",
        }}
      />

      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={goBack}
         className="h-11 w-11 rounded-xl flex items-center justify-center transition-colors hover:bg-red-50"
          style={{ color: "#e11d48" }}
          aria-label="Kembali"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1
            className="text-2xl font-bold leading-tight"
            style={{ color: "var(--text-primary)", letterSpacing: "-0.01em" }}
          >
            Hak Cipta
          </h1>
          <p
            className="text-sm font-medium mt-0.5"
            style={{ color: "var(--text-secondary)" }}
          >
            Maklumat pembangun dan notis hak cipta
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div>
        <Card>
          <CardContent className="p-0 relative">
            <div className="p-6 sm:p-8 space-y-6">
              {/* Profile Header */}
              <div className="text-center">
                <div
                  className="w-16 h-16 rounded-2xl mx-auto mb-3 flex items-center justify-center text-white"
                  style={{
                    background:
                      "linear-gradient(135deg, #1877f2, #0d5bd4)",
                    boxShadow: "0 6px 20px rgba(24,119,242,0.3)",
                  }}
                >
                  <User className="w-7 h-7" strokeWidth={2.5} />
                </div>
                <h2
                  className="text-[18px] font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  QuickRxRecord v{appVersion}
                </h2>
                <p
                  className="text-sm font-medium mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Sistem Pengurusan Inventori dan Pesakit
                </p>
              </div>

              {/* Developer Info */}
              <div
                className="rounded-xl p-4 space-y-3"
                style={{ background: "rgba(24,119,242,0.03)" }}
              >
                <InfoRow
                  icon={<IdCard className="w-3.5 h-3.5" />}
                  iconColor="#1877f2"
                  label="Nama"
                  value="Ahmad Fetre Bin Mohammad Zime"
                />
                <InfoRow
                  icon={<Phone className="w-3.5 h-3.5" />}
                  iconColor="#22c55e"
                  label="No. Telefon"
                  value="016-881 3920"
                  href="tel:+60168813920"
                />
                <InfoRow
                  icon={<Mail className="w-3.5 h-3.5" />}
                  iconColor="#22c55e"
                  label="E-mel"
                  value="fetreney2000@gmail.com"
                  href="mailto:fetreney2000@gmail.com"
                />
              </div>

              {/* Copyright Notice */}
              <div
                className="rounded-xl p-4 text-center"
                style={{
                  background: "var(--bg-secondary)",
                  border: "1px solid var(--border-light)",
                }}
              >
                <p
                  className="text-xs"
                  style={{ color: "var(--text-secondary)" }}
                >
                  © {currentYear} QuickRxRecord · Jabatan Farmasi Hospital
                  Keningau. Hak cipta terpelihara.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

interface InfoRowProps {
  icon: React.ReactNode;
  iconColor: string;
  label: string;
  value: string;
  /** Pautan pilihan (tel:/mailto:) — nilai dipaparkan sebagai pautan. */
  href?: string;
}

function InfoRow({ icon, iconColor, label, value, href }: InfoRowProps) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{
          background: `${iconColor}15`,
          color: iconColor,
        }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p
          className="text-[11px] font-medium uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          {label}
        </p>
        {href ? (
          <a
            href={href}
            className="break-words text-sm font-semibold hover:underline"
            style={{ color: "var(--text-primary)" }}
          >
            {value}
          </a>
        ) : (
          <p
            className="break-words text-sm font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            {value}
          </p>
        )}
      </div>
    </div>
  );
}
