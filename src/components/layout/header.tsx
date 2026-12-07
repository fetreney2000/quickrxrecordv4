import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Loader2, User, Plus, Moon, Sun, LogOut } from "lucide-react";
import { AddPatientDialog } from "@/components/patient/add-patient-dialog";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";
import { escapeLikeTerm } from "@/lib/postgrest";
import { formatMyKad, cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-provider";

interface SearchResult {
  id: string;
  nama: string;
  nombor_kad_pengenalan: string | null;
  nombor_pendaftaran_hospital: string | null;
}

export function Header() {
  const { can, signOut } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [showAddPatient, setShowAddPatient] = useState(false);
  // #7: indeks pilihan aktif papan kekunci (-1 = tiada). Ditetapkan semula
  // setiap kali istilah carian berubah supaya tidak menuding ke baris lapuk.
  const [activeIdx, setActiveIdx] = useState(-1);
  useEffect(() => {
    setActiveIdx(-1);
  }, [debounced]);
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme, toggle: toggleTheme } = useTheme();

  const canViewPatients = can("view_patients");

  // Debounce 300ms
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Tutup dropdown dengan Escape (kebolehcapaian papan kekunci).
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open ]);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["patient-search", debounced],
    enabled: canViewPatients && debounced.trim().length >= 2 && open,
    queryFn: async () => {
      const term = escapeLikeTerm(debounced.trim());
      const orFilter = `nama.ilike.%${term}%,nombor_kad_pengenalan.ilike.%${term}%,nombor_pendaftaran_hospital.ilike.%${term}%,nombor_telefon.ilike.%${term}%`;
      const base = supabase
        .from("patients")
        .select("id, nama, nombor_kad_pengenalan, nombor_pendaftaran_hospital", { count: "exact" })
        .eq("aktif", true)
        .is("merged_into", null)
        .or(orFilter);
      const { data, error, count } = await base
        .order("nama", { ascending: true })
        .limit(10);
      if (error) throw error;
      return {
        results: (data ?? []) as SearchResult[],
        total: count ?? 0,
      };
    },
    staleTime: 30_000,
  });

  const results = data?.results ?? [];
  const total = data?.total ?? 0;

  // #7: navigasi anak panah + Enter dalam dropdown hasil.
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!open) setOpen(true);
      if (results.length === 0) return;
      e.preventDefault();
      setActiveIdx((prev) => {
        if (e.key === "ArrowDown") return prev >= results.length - 1 ? 0 : prev + 1;
        return prev <= 0 ? results.length - 1 : prev - 1;
      });
    } else if (e.key === "Enter" && open && activeIdx >= 0 && activeIdx < results.length) {
      e.preventDefault();
      handleSelect(results[activeIdx].id);
    }
  };

  const handleSelect = (id: string) => {
    setOpen(false);
    setQuery("");
    // #2 cangkerang: sumber navigasi dibawa oleh param URL (?from=search);
    // stor nav telah dibuang (tulis-sahaja, tidak pernah dibaca).
    navigate(`/pesakit/${id}?from=search`);
  };

  const handleViewAll = () => {
    setOpen(false);
    navigate(`/pesakit?q=${encodeURIComponent(debounced.trim())}`);
  };

  const showDropdown =
    open && canViewPatients && debounced.trim().length >= 2;

  return (
    <>
      <style>{`
        @keyframes headerOrbFloat1 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(15px, 8px); }
        }
        @keyframes headerOrbFloat2 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(-12px, 10px); }
        }
        @keyframes headerOrbFloat3 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(8px, -12px); }
        }
        @-webkit-keyframes headerOrbFloat1 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(15px, 8px); }
        }
        @-webkit-keyframes headerOrbFloat2 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(-12px, 10px); }
        }
        @-webkit-keyframes headerOrbFloat3 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(8px, -12px); }
        }
        .header-orb-1 { animation: headerOrbFloat1 12s ease-in-out infinite; -webkit-animation: headerOrbFloat1 12s ease-in-out infinite; }
        .header-orb-2 { animation: headerOrbFloat2 15s ease-in-out infinite; -webkit-animation: headerOrbFloat2 15s ease-in-out infinite; }
        .header-orb-3 { animation: headerOrbFloat3 18s ease-in-out infinite; -webkit-animation: headerOrbFloat3 18s ease-in-out infinite; }
        .header-search-input::-webkit-search-decoration,
        .header-search-input::-webkit-search-cancel-button,
        .header-search-input::-webkit-search-results-button,
        .header-search-input::-webkit-search-results-decoration {
          -webkit-appearance: none;
        }
      `}</style>

      <header
        className="sticky top-0 z-40"
        style={{
          background: "var(--card)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          borderBottom: "1px solid var(--border-light)",
          boxShadow:
            "0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)",
          height: 64,
        }}
      >

        <div className="relative h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-3">
          {/* Search bar (centered on desktop, full width on mobile) */}
          {canViewPatients ? (
            <div
              ref={containerRef}
              className="relative flex-1 max-w-[480px] mx-auto"
            >
              <div className="relative">
                <Search
                  className={cn(
                    "absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors",
                    open ? "text-primary" : "text-muted-foreground"
                  )}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                  }}
                  onFocus={() => setOpen(true)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Cari pesakit..."
                  aria-label="Cari pesakit"
                  role="combobox"
                  aria-expanded={showDropdown}
                  aria-controls="header-patient-listbox"
                  aria-autocomplete="list"
                  aria-activedescendant={
                    activeIdx >= 0 && activeIdx < results.length
                      ? `header-patient-option-${results[activeIdx].id}`
                      : undefined
                  }
                  className="header-search-input w-full h-10 pl-10 pr-10 text-sm rounded-[14px] border transition-all outline-none"
                  style={{
                    background: open ? "var(--card)" : "var(--card)",
                    borderColor: open ? "var(--text-blue)" : "rgba(24,119,242,0.25)",
                    color: "var(--text-primary)",
                    boxShadow: open
                      ? "0 0 0 4px rgba(24,119,242,0.12), 0 1px 2px rgba(0,0,0,0.05)"
                      : "0 1px 2px rgba(0,0,0,0.04)",
                  }}
                />
                {isFetching && (
                  <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary animate-spin" />
                )}
              </div>

              {showDropdown && (
                <div
                  className="absolute left-0 right-0 top-full mt-2 bg-background rounded-[14px] border overflow-hidden z-50"
                  style={{
                    borderColor: "var(--border-light)",
                    boxShadow:
                      "0 12px 40px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.06)",
                    maxHeight: 320,
                    overflowY: "auto",
                  }}
                >
                  {isError && !isFetching ? (
                    <div className="py-6 px-4 text-center space-y-3" role="alert">
                      <p className="text-sm font-medium" style={{ color: "#b91c1c" }}>Gagal mencari. Semak sambungan anda.</p>
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); refetch(); }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors"
                        style={{ background: "var(--bg-secondary)", color: "var(--text-primary)", border: "1px solid var(--border-medium)" }}
                      >
                        Cuba Semula
                      </button>
                    </div>
                  ) : results && results.length > 0 ? (
                    <ul id="header-patient-listbox" role="listbox" aria-label="Hasil carian pesakit" className="py-1">
                      {results.map((p, idx) => (
                        <li key={p.id} role="presentation">
                          <button
                            type="button"
                            role="option"
                            id={`header-patient-option-${p.id}`}
                            aria-selected={idx === activeIdx}
                            // Use mousedown to fire before blur
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelect(p.id);
                            }}
                            onMouseMove={() => {
                              if (activeIdx !== idx) setActiveIdx(idx);
                            }}
                            className="w-full text-left px-4 py-2.5 transition-colors border-b last:border-b-0"
                            style={{
                              borderColor: "var(--border-light)",
                              background: idx === activeIdx ? "var(--bg-accent-blue)" : "transparent",
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <User className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                              <p className="text-sm font-semibold text-foreground truncate">
                                {p.nama}
                              </p>
                            </div>
                            {(p.nombor_kad_pengenalan ||
                              p.nombor_pendaftaran_hospital) && (
                              <div className="mt-0.5 ml-6 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                {p.nombor_kad_pengenalan && (
                                  <span>KP: {formatMyKad(p.nombor_kad_pengenalan)}</span>
                                )}
                                {p.nombor_pendaftaran_hospital && (
                                  <span>Hosp: {p.nombor_pendaftaran_hospital}</span>
                                )}
                              </div>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : !isFetching ? (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-sm text-muted-foreground">Tiada pesakit dijumpai.</p>
                      {can("manage_patients") && (
                        <button type="button" onClick={() => { setShowAddPatient(true); setOpen(false); }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors"
                          style={{ background: "linear-gradient(135deg, #1877f2, #0d5bd4)", color: "white", boxShadow: "0 2px 8px rgba(24,119,242,0.25)" }}>
                          <Plus className="w-3 h-3" /> Daftar Pesakit Baharu
                        </button>
                      )}
                    </div>
                  ) : null}
                  {results.length > 0 && total > results.length && (
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); handleViewAll(); }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = "var(--bg-accent-blue)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                      className="w-full text-left px-4 py-2.5 text-sm font-semibold transition-colors border-t"
                      style={{ borderColor: "var(--border-light)", color: "#1877f2" }}
                    >
                      Lihat semua ({total}) hasil
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1" />
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors hover:bg-muted"
            style={{ color: "var(--text-secondary)" }}
            aria-label={theme === "dark" ? "Tukar ke mod terang" : "Tukar ke mod gelap"}
            title={theme === "dark" ? "Tukar ke mod terang" : "Tukar ke mod gelap"}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate("/login", { replace: true });
            }}
            className="md:hidden w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors hover:bg-red-50"
            style={{ color: "#dc2626" }}
            aria-label="Log keluar"
            title="Log keluar"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      <AddPatientDialog open={showAddPatient} onOpenChange={setShowAddPatient} />
      </header>
    </>
  );
}
