/**
 * PatientDetailPage — Halaman butiran pesakit.
 */
import { useMemo, useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Pill,
  Edit,
  Save,
  Plus,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  User,
  Users,
  Activity,
  Calendar,
  Merge,
  IdCard,
  Building2,
  FileText,
  Phone,
  MapPin,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { FoldableCard } from "@/components/ui/foldable-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { useAuth } from "@/hooks/use-auth";
import {
  formatDate,
  formatMyKad,
  formatPhone,
  digitsOnly,
  getInitials,
  toTitleCase,
  myKadToDob,
  formatAge,
  formatItemDisplay,
  formatSupplyAge,
} from "@/lib/utils";
import {
  usePatient,
  usePatientAssignments,
  useItemForms,
  useUpdatePatient,
  useDeactivatePatient,
  useAddAssignment,
  useStopAssignment,
  useUpdateDose,
  useUpdateAssignmentNote,
  useSupplyMedicationMulti,
  useDeleteSupplyRecord,
  useUpdateSupplyRecord,
  useBulkDeleteSupplyRecords,
  useLatestActivityDates,
  useLatestDoseHistoryDos,
  useDeclineSupply,
  useDeleteDeclination,
  type AssignmentWithItem,
  type PatientWithDeactivatedBy,
} from "@/hooks/use-patient-detail";
import { InfoField, StatCardMini } from "@/components/patient/patient-info-helpers";
import { AssignmentItem } from "@/components/patient/assignment-item";
import { DeclineSupplyDialog, DeleteDeclinationDialog } from "@/components/patient/decline-supply-dialog";
import {
  DeactivateDialog,
  AddAssignmentDialog,
  SupplyDialog,
  UpdateDoseDialog,
} from "@/components/patient/patient-dialogs";
import {
  StopAssignmentDialog,
  EditSupplyDialog,
  EditAssignmentNoteDialog,
  DeleteSupplyDialog,
} from "@/components/patient/patient-dialogs-extra";
import { MergeDialog } from "@/components/patient/merge-dialog";
import {
  useCheckDuplicate,
  type NewPatientForm,
  type DuplicateMatch,
} from "@/hooks/use-patients";
import { toast } from "sonner";
import type { Patient } from "@/types";

const ASSIGNMENT_PAGE_SIZE = 50;
const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4, display: "block" };
const inputBaseStyle: React.CSSProperties = {   background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 13, fontWeight: 500, color: "var(--text-primary)", height: 40, padding: "0 12px", width: "100%", outline: "none" };

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { can } = useAuth();
  const canEdit = can("manage_patients");
  // #5: asingkan kebenaran mengikut domain — hari ini 3 peranan bukan-klinik
  // memegang kesemuanya (neutral tingkah laku), tetapi pemisahan masa depan
  // tidak akan bocor/terlebih sekat.
  const canMerge = can("merge_patients"); // gabung rekod pendua
  const canSupply = can("manage_supply"); // bekal / decline / sejarah bekalan
  const canAssign = can("manage_assignments"); // tambah / stop / dos tugasan
  const [isMobile, setIsMobile] = useState(false);

  // Determine breadcrumb from URL params
  const from = searchParams.get("from");
  const itemName = searchParams.get("item");
  const itemId = searchParams.get("itemId");

  // #22: matchMedia menggantikan resize listener — tiada setState setiap
  // piksel; pelayar mencetus hanya apabila breakpoint berubah.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const apply = (e: { matches: boolean }) => setIsMobile(e.matches);
    apply(mq);
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const { data: patient, isLoading, isError, refetch } = usePatient(id);
  // #15: dedahkan ralat query sokongan — sebelum ini gagal senyap dengan
  // default [] dan UI papar "Tiada item" yang mengelirukan tanpa retry.
  const { data: assignments = [], isError: assignmentsError, refetch: refetchAssignments } = usePatientAssignments(id);
  // #7: katalog item tidak lagi dimuat di latar — dialog tambah item membuat
  // carian pelayan sendiri (had 50) semasa dibuka.
  const { data: itemForms = [], isError: formsError, refetch: refetchForms } = useItemForms();
  const supportError = assignmentsError || formsError;
  const retrySupport = () => {
    if (assignmentsError) refetchAssignments();
    if (formsError) refetchForms();
  };
  const assignmentIds = useMemo(() => assignments.map((a) => a.id), [assignments]);
  const { data: latestActivityDates } = useLatestActivityDates(assignmentIds);
  const { data: latestDosMap } = useLatestDoseHistoryDos(assignmentIds);
  // #6: lencana mencerminkan aktiviti terakhir (bekalan ATAU "Tak Perlu Bekal"),
  // bukan bekalan sebenar terakhir sahaja.
  const activityAgeMap = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const a of assignments) {
      map.set(a.id, formatSupplyAge(latestActivityDates?.get(a.id)));
    }
    return map;
  }, [assignments, latestActivityDates]);
  const updatePatient = useUpdatePatient(id);
  const deactivatePatient = useDeactivatePatient(id);
  const addAssignment = useAddAssignment(id);
  const stopAssignment = useStopAssignment(id);
  const updateDoseMut = useUpdateDose(id);
  const updateNoteMut = useUpdateAssignmentNote(id);
  const supplyMut = useSupplyMedicationMulti(id);
  const deleteSupplyMut = useDeleteSupplyRecord(id);
  const bulkDeleteSupplyMut = useBulkDeleteSupplyRecords(id);
  const updateSupplyMut = useUpdateSupplyRecord(id);
  const declineMut = useDeclineSupply(id);
  const deleteDeclinationMut = useDeleteDeclination(id);

  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState<Partial<Patient>>({});
  const [openDeactivate, setOpenDeactivate] = useState(false);
  const [openAddAssignment, setOpenAddAssignment] = useState(false);
  const [openSupply, setOpenSupply] = useState<string | null>(null);
  const [openUpdateDose, setOpenUpdateDose] = useState<string | null>(null);
  const [openEditNote, setOpenEditNote] = useState<string | null>(null);
  const [openDecline, setOpenDecline] = useState<string | null>(null);
  const [openStopAssign, setOpenStopAssign] = useState<string | null>(null);
  const [editSupplyRecord, setEditSupplyRecord] = useState<{ id: string; assignment_id: string; dos: string; kuantiti: number; tempoh_dibekal: string | null; catatan_bekalan: string | null; } | null>(null);
  const [deleteSupplyId, setDeleteSupplyId] = useState<{ id: string; assignmentId: string; } | null>(null);
  const [deleteDeclinationId, setDeleteDeclinationId] = useState<{ id: string; assignmentId: string; } | null>(null);
  const [openMerge, setOpenMerge] = useState(false);
  const [assignmentPage, setAssignmentPage] = useState(0);
  const [expandedAssignment, setExpandedAssignment] = useState<string | null>(null);

  const formsMap = useMemo(() => { const map = new Map<string, string>(); itemForms.forEach((f) => map.set(f.id, f.nama)); return map; }, [itemForms]);
  const activeItemIds = useMemo(() => { const set = new Set<string>(); assignments.filter((a) => a.aktif).forEach((a) => set.add(a.item_id)); return set; }, [assignments]);
  const getItemDisplayName = useCallback((item: AssignmentWithItem["item"]) => {
    return formatItemDisplay(item, item?.id_bentuk ? formsMap.get(item.id_bentuk) : null);
  }, [formsMap]);
  const stats = useMemo(() => { const total = assignments.length; const active = assignments.filter((a) => a.aktif).length; return { total, active, inactive: total - active }; }, [assignments]);
  const sortedAssignments = useMemo(() => [...assignments].sort((a, b) => { if (a.aktif !== b.aktif) return a.aktif ? -1 : 1; return new Date(b.tarikh_mula_guna).getTime() - new Date(a.tarikh_mula_guna).getTime(); }), [assignments]);
  const pagedAssignments = useMemo(() => { const from = assignmentPage * ASSIGNMENT_PAGE_SIZE; return sortedAssignments.slice(from, from + ASSIGNMENT_PAGE_SIZE); }, [sortedAssignments, assignmentPage]);
  const assignmentTotalPages = Math.max(1, Math.ceil(sortedAssignments.length / ASSIGNMENT_PAGE_SIZE));
  // #9: apit halaman bila senarai mengecil (cth selepas merge/invalidate) —
  // elak "Halaman 3 daripada 2" dengan senarai kosong.
  useEffect(() => {
    setAssignmentPage((p) => Math.min(p, assignmentTotalPages - 1));
  }, [assignmentTotalPages]);
  // #8: bersihkan tugasan terbuka yang telah hilang (cth selepas gabungan /
  // tamat / padam) — elak panel sejarah tergantung pada ID yang tidak wujud.
  useEffect(() => {
    if (expandedAssignment && !assignments.some((a) => a.id === expandedAssignment)) {
      setExpandedAssignment(null);
    }
  }, [assignments, expandedAssignment]);
  const supplyAssignment = useMemo(() => {
    const a = assignments.find((x) => x.id === openSupply) ?? null;
    if (!a) return null;
    const effective = latestDosMap?.get(a.id) || a.dos || null;
    return effective !== a.dos ? { ...a, dos: effective } : a;
  }, [assignments, openSupply, latestDosMap]);
  const updateDoseAssignment = useMemo(() => {
    const assignment = assignments.find((a) => a.id === openUpdateDose) ?? null;
    if (!assignment) return null;
    const latestDose = latestDosMap?.get(assignment.id) || assignment.dos || null;
    return latestDose !== assignment.dos ? { ...assignment, dos: latestDose } : assignment;
  }, [assignments, openUpdateDose, latestDosMap]);
  const editNoteAssignment = useMemo(() => assignments.find((a) => a.id === openEditNote) ?? null, [assignments, openEditNote]);

  const startEdit = () => { if (!patient) return; setEditData({ nama: patient.nama, nombor_kad_pengenalan: patient.nombor_kad_pengenalan, nombor_pendaftaran_hospital: patient.nombor_pendaftaran_hospital, dokumen_lain: patient.dokumen_lain, nombor_telefon: patient.nombor_telefon, alamat: patient.alamat, catatan: patient.catatan }); setEditMode(true); };
  const cancelEdit = () => { setEditMode(false); setEditData({}); };
  // #13: semakan pendua sebaris untuk borang sunting — cermin AddPatientDialog.
  // Rekod sendiri dikecualikan; hanya padanan REKOD LAIN dilaporkan.
  const editDuplicateForm: NewPatientForm = {
    nama: editData.nama ?? "",
    nombor_kad_pengenalan: editData.nombor_kad_pengenalan ?? "",
    nombor_pendaftaran_hospital: editData.nombor_pendaftaran_hospital ?? "",
    dokumen_lain: editData.dokumen_lain ?? "",
    nombor_telefon: editData.nombor_telefon ?? "",
    alamat: editData.alamat ?? "",
    catatan: editData.catatan ?? "",
  };
  const { matches: editDuplicates, checking: editDupChecking } = useCheckDuplicate(
    editDuplicateForm,
    id
  );
  const hasEditActiveDuplicate = editDuplicates.some((d) => !d.isInactive && !d.primary);
  const saveEdit = () => {
    if (!editData.nama?.trim()) { toast.error("Nama pesakit diperlukan."); return; }
    if (editKpError) { toast.error(editKpError); return; }
    if (editPhoneError) { toast.error(editPhoneError); return; }
    if (editMode && editDupChecking) { toast.error("Sedang menyemak rekod pendua. Sila tunggu sebentar."); return; }
    if (editMode && hasEditActiveDuplicate) { toast.error("No. KP / No. Pendaftaran Hospital ini telah digunakan oleh rekod aktif lain."); return; }
    updatePatient.mutate({ ...editData, nama: toTitleCase(editData.nama ?? ""), nombor_kad_pengenalan: formatMyKad(editData.nombor_kad_pengenalan), nombor_telefon: formatPhone(editData.nombor_telefon), nombor_pendaftaran_hospital: editData.nombor_pendaftaran_hospital?.toUpperCase(), alamat: toTitleCase(editData.alamat) } as Partial<Patient>, { onSuccess: () => { setEditMode(false); setEditData({}); } });
  };
  // #13: validasi sebaris — cermin AddPatientDialog. KP kosong atau tepat
  // 12 digit; telefon kosong atau 9–12 digit. Tanpa ini, formatMyKad
  // memotong senyap (>12 digit) kemudian mutasi menolak via toast dengan
  // editData yang sudah diubah.
  const editKpDigits = digitsOnly(editData.nombor_kad_pengenalan);
  const editKpError =
    (editData.nombor_kad_pengenalan ?? "").trim() && editKpDigits.length !== 12
      ? "No. KP mesti 12 digit."
      : null;
  const editPhoneDigits = digitsOnly(editData.nombor_telefon);
  const editPhoneError =
    (editData.nombor_telefon ?? "").trim() &&
    (editPhoneDigits.length < 9 || editPhoneDigits.length > 12)
      ? "No. telefon mesti 9–12 digit."
      : null;
  const isEditValid = !!editData.nama?.trim() && !editKpError && !editPhoneError && !editDupChecking && !hasEditActiveDuplicate;

  // #7: pengawal aktif semasa submit — tugasan/pesakit boleh dinyahaktifkan
  // serentak sementara dialog terbuka (butang pembuka yang tersembunyi tidak
  // melindungi). Semak semula sebelum setiap mutasi.
  const guardActiveAssignment = (assignmentId: string | null, aksi: string): boolean => {
    const a = assignments.find((x) => x.id === assignmentId);
    if (!a?.aktif) {
      toast.error(`Tugasan telah ditamatkan. ${aksi} dibatalkan.`);
      return false;
    }
    if (!patient?.aktif) {
      toast.error("Pesakit telah dinyahaktifkan. Tindakan dibatalkan.");
      return false;
    }
    return true;
  };

  // Destinasi Kembali mengikut konteks ketibaan: dari stok (/stok/:itemId
  // dengan ?from=item) kembali ke sana, selainnya ke senarai pesakit.
  // #8: sahkan itemId ialah UUID sebelum membina pautan — tolak nilai
  // rawak/manual supaya tidak menavigasi ke /stok/xyz yang tidak sah.
  const validItemId =
    itemId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(itemId)
      ? itemId
      : null;
  const backTo = from === "item" && validItemId ? `/stok/${validItemId}` : "/pesakit";
  const backTitle = from === "item" && itemName && validItemId ? `Kembali ke ${itemName}` : "Kembali ke senarai";

  // Build breadcrumb items based on navigation source
  const breadcrumbItems = useMemo(() => {
    const items: { label: string; href?: string }[] = [];
    if (from === "item" && itemName && validItemId) {
      items.push({ label: "Senarai Inventori", href: "/stok" });
      items.push({ label: itemName, href: `/stok/${validItemId}` });
    } else if (from === "search") {
      // From search: just show patient name
    } else {
      // From list: show Senarai Pesakit
      items.push({ label: "Senarai Pesakit", href: "/pesakit" });
    }
    if (patient) items.push({ label: patient.nama });
    return items;
  }, [from, itemName, validItemId, patient]);

  if (isLoading) {
    return (
      <div className="space-y-4 p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="w-12 h-12 rounded-2xl" />
          <div className="space-y-2 flex-1">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl p-3 space-y-2" style={{ background: "var(--card)" }}>
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-12" />
            </div>
          ))}
        </div>
        <div className="rounded-xl p-4" style={{ background: "var(--card)" }}>
          <Skeleton className="h-5 w-40 mb-4" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-3 border-b border-[#f0f2f5]">
              <Skeleton className="w-9 h-9 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!patient) {
    return <div className="flex flex-col items-center justify-center min-h-[60vh] gap-2" style={{ color: "var(--text-secondary)" }}>
      <User className="w-10 h-10 opacity-40" />
      <p className="text-sm font-medium">
        {isError ? "Gagal memuatkan data pesakit. Semak sambungan anda." : "Pesakit tidak dijumpai."}
      </p>
      <div className="flex gap-2 mt-3">
        {isError && (
          <Button onClick={() => refetch()} title="Cuba semula">Cuba Semula</Button>
        )}
        <Button variant="outline" onClick={() => navigate(backTo)} title={backTitle}>Kembali</Button>
      </div>
    </div>;
  }

  return (
    <div className="space-y-4" style={{ paddingBottom: isMobile ? 100 : 0 }}>
      <div style={{ position: "absolute", top: -80, right: -80, width: 300, height: 300, borderRadius: "50%", background: "radial-gradient(circle, rgba(24,119,242,0.08) 0%, transparent 70%)", filter: "blur(30px)", pointerEvents: "none", zIndex: 0 }} />

      <Breadcrumb items={breadcrumbItems} />

      {supportError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl px-4 py-3" role="alert" style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.25)" }}>
          <p className="text-xs font-medium" style={{ color: "#b91c1c" }}>
            Gagal memuatkan data tugasan/item. Paparan mungkin tidak lengkap.
          </p>
          <Button size="sm" variant="outline" onClick={retrySupport} title="Cuba semula">
            Cuba Semula
          </Button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg flex-shrink-0" style={{ background: "linear-gradient(135deg, #1877f2, #0d5bd4)", boxShadow: "0 4px 12px rgba(24,119,242,0.3)" }}>{getInitials(patient.nama)}</div>
          <div className="min-w-0">
            <h1 className="font-bold leading-tight truncate" style={{ color: "var(--text-primary)", letterSpacing: "-0.01em", fontSize: isMobile ? 18 : 22 }}>{patient.nama}</h1>
            <p className="text-sm font-medium mt-0.5" style={{ color: "var(--text-secondary)" }}>{patient.aktif ? "Aktif" : "Tidak Aktif"} · {patient.nombor_kad_pengenalan ? formatMyKad(patient.nombor_kad_pengenalan) : "Tiada KP"}{patient.nombor_kad_pengenalan && <> · Umur: {formatAge(myKadToDob(patient.nombor_kad_pengenalan))}</>}</p>
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <Button variant="outline" onClick={() => navigate(backTo)} title={backTitle} className="min-h-11"><ArrowLeft className="w-3.5 h-3.5" /> Kembali</Button>
          {canMerge && patient.aktif && <Button variant="outline" onClick={() => setOpenMerge(true)} title="Gabung pesakit" className="min-h-11"><Merge className="w-3.5 h-3.5" /> Gabung</Button>}
          {canEdit && patient.aktif && <Button variant="destructive" onClick={() => setOpenDeactivate(true)} title="Nyahaktifkan pesakit" className="min-h-11 col-span-2 sm:col-span-1"><ShieldAlert className="w-3.5 h-3.5" /> Nyahaktif</Button>}
        </div>
      </div>

      <div><FoldableCard title={<span className="flex items-center gap-2 min-w-0"><User className="w-4 h-4 flex-shrink-0" style={{ color: "#1877f2" }} /> <span className="truncate">Maklumat Pesakit</span></span>}
        headerExtra={canEdit && !editMode && patient.aktif ? <Button size="sm" variant="outline" onClick={startEdit} title="Edit maklumat pesakit"><Edit className="w-3.5 h-3.5" /> Edit</Button> : editMode ? <div className="flex items-center gap-2"><Button size="sm" variant="outline" onClick={cancelEdit} title="Batal edit">Batal</Button><Button size="sm" onClick={saveEdit} disabled={updatePatient.isPending || !isEditValid} title="Simpan perubahan"><Save className="w-3.5 h-3.5" /> Simpan</Button></div> : null}>
        {editMode ? <EditForm editData={editData} setEditData={setEditData} duplicates={editDuplicates} duplicateChecking={editDupChecking} hasActiveDuplicate={hasEditActiveDuplicate} /> : <ViewInfo patient={patient} />}
      </FoldableCard></div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <StatCardMini icon={Pill} color="#1877f2" label="Jumlah Item" value={stats.total} />
        <StatCardMini icon={Activity} color="#10b981" label="Item Aktif" value={stats.active} />
        <StatCardMini icon={Users} color="#7c3aed" label="Status" value={patient.aktif ? "Aktif" : "Tidak Aktif"} />
        <StatCardMini icon={Calendar} color="#f59e0b" label="Tarikh Daftar" value={formatDate(patient.tarikh_daftar)} />
      </div>

      <div><FoldableCard title={<span className="flex flex-wrap items-center gap-2"><Pill className="w-4 h-4 flex-shrink-0" style={{ color: "#1877f2" }} /> <span>Item Didaftarkan</span><Badge variant="green" className="text-2xs">{stats.active} aktif</Badge>{stats.inactive > 0 && <Badge variant="slate" className="text-2xs">{stats.inactive} tamat</Badge>}</span>}
        headerExtra={canAssign && patient.aktif ? <Button size="sm" onClick={() => setOpenAddAssignment(true)} style={{ background: "linear-gradient(135deg, #1877f2, #0d5bd4)" }} title="Tambah item baharu untuk pesakit"><Plus className="w-3.5 h-3.5" /> Tambah Item</Button> : null}>
        {assignments.length === 0 ? <div className="flex flex-col items-center justify-center py-12 gap-2" style={{ color: "var(--text-muted)" }}><Pill className="w-10 h-10 opacity-40" /><p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>Tiada item didaftarkan</p>{canAssign && patient.aktif && <p className="text-xs">Klik "Tambah Item" untuk mula.</p>}</div> : <>
          <div className="divide-y divide-[#f0f2f5]">{pagedAssignments.map((a) => <AssignmentItem key={a.id} assignment={a} expanded={expandedAssignment === a.id} onToggle={() => setExpandedAssignment(expandedAssignment === a.id ? null : a.id)} onSupply={() => setOpenSupply(a.id)} onUpdateDose={() => setOpenUpdateDose(a.id)} onEditNote={() => setOpenEditNote(a.id)} onStop={() => setOpenStopAssign(a.id)} onDecline={() => setOpenDecline(a.id)} onDeleteDeclination={(id) => setDeleteDeclinationId({ id, assignmentId: a.id })} onEditSupply={(s) => setEditSupplyRecord(s)}           onDeleteSupply={(idOrIds) => {
                                const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
                                if (ids.length === 1) {
                                  setDeleteSupplyId({ id: ids[0], assignmentId: a.id });
                                } else {
                                  // LOW-4: satu transaksi atomik + satu toast ringkasan.
                                  bulkDeleteSupplyMut.mutate({ supplyIds: ids, assignmentId: a.id });
                                }
                              }} canSupply={canSupply && patient.aktif} canAssign={canAssign && patient.aktif} formsMap={formsMap} lastActivityAge={activityAgeMap.get(a.id) ?? null} />)}</div>
           {assignmentTotalPages > 1 && <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-[#f0f2f5]"><p className="text-xs" style={{ color: "var(--text-secondary)" }}>Halaman {assignmentPage + 1} daripada {assignmentTotalPages}</p><div className="flex items-center gap-1"><Button variant="outline" size="sm" disabled={assignmentPage === 0} onClick={() => setAssignmentPage((p) => Math.max(0, p - 1))} className="h-11 w-11 p-0 sm:h-8 sm:w-auto sm:px-2" style={{ opacity: assignmentPage === 0 ? 0.4 : 1 }} title="Halaman sebelumnya"><ChevronLeft className="w-3.5 h-3.5" /></Button><Button variant="outline" size="sm" disabled={assignmentPage >= assignmentTotalPages - 1} onClick={() => setAssignmentPage((p) => Math.min(assignmentTotalPages - 1, p + 1))} className="h-11 w-11 p-0 sm:h-8 sm:w-auto sm:px-2" style={{ opacity: assignmentPage >= assignmentTotalPages - 1 ? 0.4 : 1 }} title="Halaman seterusnya"><ChevronRight className="w-3.5 h-3.5" /></Button></div></div>}
        </>}
      </FoldableCard></div>

      <DeactivateDialog open={openDeactivate} onOpenChange={setOpenDeactivate} onConfirm={(catatan) => deactivatePatient.mutate({ catatan }, { onSuccess: () => setOpenDeactivate(false) })} isPending={deactivatePatient.isPending} patientName={patient.nama} />
      <AddAssignmentDialog open={openAddAssignment} onOpenChange={setOpenAddAssignment} activeItemIds={activeItemIds} onSubmit={(data) => addAssignment.mutate(data, { onSuccess: () => setOpenAddAssignment(false) })} isPending={addAssignment.isPending} formsMap={formsMap} />
      {supplyAssignment && <SupplyDialog open={!!openSupply} onOpenChange={(o) => !o && setOpenSupply(null)} assignment={supplyAssignment} formsMap={formsMap} onSubmit={(data) => { if (!guardActiveAssignment(supplyAssignment.id, "Bekalan")) return; supplyMut.mutate({ ...data, assignmentId: supplyAssignment.id, itemId: supplyAssignment.item_id }, { onSuccess: () => setOpenSupply(null) }); }} isPending={supplyMut.isPending} />}
      {updateDoseAssignment && <UpdateDoseDialog open={!!openUpdateDose} onOpenChange={(o) => !o && setOpenUpdateDose(null)} currentDose={updateDoseAssignment.dos} onSubmit={(data) => { if (!guardActiveAssignment(updateDoseAssignment.id, "Kemaskini dos")) return; updateDoseMut.mutate({ ...data, assignmentId: updateDoseAssignment.id }, { onSuccess: () => setOpenUpdateDose(null) }); }} isPending={updateDoseMut.isPending} />}
      {editNoteAssignment && <EditAssignmentNoteDialog open={!!openEditNote} onOpenChange={(o) => !o && setOpenEditNote(null)} currentNote={editNoteAssignment.catatan_penggunaan} itemName={getItemDisplayName(editNoteAssignment.item)} onSubmit={(catatan) => { if (!guardActiveAssignment(editNoteAssignment.id, "Kemaskini catatan")) return; updateNoteMut.mutate({ assignmentId: editNoteAssignment.id, catatan }, { onSuccess: () => setOpenEditNote(null) }); }} isPending={updateNoteMut.isPending} />}
      <StopAssignmentDialog open={!!openStopAssign} onOpenChange={(o) => !o && setOpenStopAssign(null)} onSubmit={(sebab) => { const id = openStopAssign; if (!id || !guardActiveAssignment(id, "Tamatkan tugasan")) return; stopAssignment.mutate({ assignmentId: id, sebab }, { onSuccess: () => setOpenStopAssign(null) }); }} isPending={stopAssignment.isPending} />
      <EditSupplyDialog supply={editSupplyRecord} onClose={() => setEditSupplyRecord(null)} onSubmit={(data) => { const rec = editSupplyRecord; if (!rec || !guardActiveAssignment(rec.assignment_id, "Kemaskini bekalan")) return; updateSupplyMut.mutate({ ...data, assignmentId: rec.assignment_id }, { onSuccess: () => setEditSupplyRecord(null) }); }} isPending={updateSupplyMut.isPending} />
      <DeleteSupplyDialog target={deleteSupplyId} onClose={() => setDeleteSupplyId(null)} onConfirm={() => { const t = deleteSupplyId; if (!t || !guardActiveAssignment(t.assignmentId, "Padam bekalan")) return; deleteSupplyMut.mutate({ supplyId: t.id, assignmentId: t.assignmentId }, { onSuccess: () => setDeleteSupplyId(null) }); }} isPending={deleteSupplyMut.isPending} />
      {openDecline && <DeclineSupplyDialog
        open={!!openDecline}
        onOpenChange={(o) => !o && setOpenDecline(null)}
        assignmentLabel={(() => { const a = assignments.find((x) => x.id === openDecline); return a ? formatItemDisplay(a.item, a.item?.id_bentuk ? formsMap.get(a.item.id_bentuk) : null) : ""; })()}
        isPending={declineMut.isPending}
        onSubmit={(sebab, catatan, tempoh) => { if (!guardActiveAssignment(openDecline, "Tak Perlu Bekal")) return; declineMut.mutate({ assignmentId: openDecline, sebab, tempoh, catatan }, { onSuccess: () => setOpenDecline(null) }); }}
      />}
      <DeleteDeclinationDialog
        open={!!deleteDeclinationId}
        onClose={() => setDeleteDeclinationId(null)}
        onConfirm={() => { const t = deleteDeclinationId; if (!t || !guardActiveAssignment(t.assignmentId, "Padam penolakan")) return; deleteDeclinationMut.mutate({ declinationId: t.id, assignmentId: t.assignmentId }, { onSuccess: () => setDeleteDeclinationId(null) }); }}
        isPending={deleteDeclinationMut.isPending}
      />
      <MergeDialog open={openMerge} onOpenChange={setOpenMerge} primaryPatient={patient} />
    </div>
  );
}

function ViewInfo({ patient }: { patient: PatientWithDeactivatedBy }) {
  return <div className="space-y-3">
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <InfoField icon={IdCard} label="No. Kad Pengenalan" value={patient.nombor_kad_pengenalan ? formatMyKad(patient.nombor_kad_pengenalan) : null} />
      <InfoField icon={Building2} label="No. Pendaftaran Hospital" value={patient.nombor_pendaftaran_hospital} />
      <InfoField icon={FileText} label="Dokumen Lain" value={patient.dokumen_lain} />
      <InfoField icon={Phone} label="No. Telefon" value={patient.nombor_telefon ? formatPhone(patient.nombor_telefon) : null} />
    </div>
    <InfoField icon={Calendar} label="Tarikh Daftar" value={formatDate(patient.tarikh_daftar)} />
    <InfoField icon={User} label="Didaftarkan Oleh" value={patient.didaftar_oleh_profile?.nama ?? "—"} />
    <InfoField icon={MapPin} label="Alamat" value={patient.alamat} block />
    <InfoField icon={ClipboardList} label="Catatan" value={patient.catatan} block />
    {!patient.aktif && (
      <div
        className="rounded-xl p-3 space-y-2"
        style={{
          background: "rgba(217,119,6,0.08)",
          border: "1px solid rgba(217,119,6,0.25)",
        }}
      >
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "#92400e" }}>
          Maklumat Nyahaktif
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <p style={{ color: "var(--text-secondary)" }}>Tarikh Nyahaktif</p>
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{formatDate(patient.tarikh_nyahaktif)}</p>
          </div>
          <div>
            <p style={{ color: "var(--text-secondary)" }}>Dinyahaktif Oleh</p>
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{patient.dinyahaktif_oleh_profile?.nama ?? "—"}</p>
          </div>
          {patient.catatan_nyahaktif && (
            <div>
              <p style={{ color: "var(--text-secondary)" }}>Sebab</p>
              <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{patient.catatan_nyahaktif}</p>
            </div>
          )}
        </div>
      </div>
    )}
  </div>;
}

function EditForm({ editData, setEditData, duplicates, duplicateChecking, hasActiveDuplicate }: { editData: Partial<Patient>; setEditData: (v: Partial<Patient>) => void; duplicates: DuplicateMatch[]; duplicateChecking: boolean; hasActiveDuplicate: boolean }) {
  const kpDigits = digitsOnly(editData.nombor_kad_pengenalan);
  const kpError =
    (editData.nombor_kad_pengenalan ?? "").trim() && kpDigits.length !== 12
      ? "No. KP mesti 12 digit."
      : null;
  const phoneDigits = digitsOnly(editData.nombor_telefon);
  const phoneError =
    (editData.nombor_telefon ?? "").trim() &&
    (phoneDigits.length < 9 || phoneDigits.length > 12)
      ? "No. telefon mesti 9–12 digit."
      : null;
  return <div className="space-y-3">
    <div><Label style={labelStyle} htmlFor="edit-nama">Nama *</Label><Input id="edit-nama" value={editData.nama ?? ""} onChange={(e) => setEditData({ ...editData, nama: e.target.value })} onBlur={(e) => setEditData({ ...editData, nama: toTitleCase(e.target.value) })} style={inputBaseStyle} /></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div><Label style={labelStyle} htmlFor="edit-kp">No. Kad Pengenalan</Label><Input id="edit-kp" value={editData.nombor_kad_pengenalan ?? ""} onChange={(e) => setEditData({ ...editData, nombor_kad_pengenalan: e.target.value })} onBlur={(e) => setEditData({ ...editData, nombor_kad_pengenalan: formatMyKad(e.target.value) })} aria-invalid={!!kpError} style={{ ...inputBaseStyle, borderColor: kpError ? "#dc2626" : undefined }} />{kpError && <p className="text-2xs mt-1" style={{ color: "#dc2626" }}>{kpError}</p>}</div>
      <div><Label style={labelStyle} htmlFor="edit-hospital">No. Pendaftaran Hospital</Label><Input id="edit-hospital" value={editData.nombor_pendaftaran_hospital ?? ""} onChange={(e) => setEditData({ ...editData, nombor_pendaftaran_hospital: e.target.value })} onBlur={(e) => setEditData({ ...editData, nombor_pendaftaran_hospital: e.target.value.toUpperCase() })} style={inputBaseStyle} /></div>
      <div><Label style={labelStyle} htmlFor="edit-dokumen">Dokumen Lain</Label><Input id="edit-dokumen" value={editData.dokumen_lain ?? ""} onChange={(e) => setEditData({ ...editData, dokumen_lain: e.target.value })} style={inputBaseStyle} /></div>
      <div><Label style={labelStyle} htmlFor="edit-telefon">No. Telefon</Label><Input id="edit-telefon" value={editData.nombor_telefon ?? ""} onChange={(e) => setEditData({ ...editData, nombor_telefon: e.target.value })} onBlur={(e) => setEditData({ ...editData, nombor_telefon: formatPhone(e.target.value) })} aria-invalid={!!phoneError} style={{ ...inputBaseStyle, borderColor: phoneError ? "#dc2626" : undefined }} />{phoneError && <p className="text-2xs mt-1" style={{ color: "#dc2626" }}>{phoneError}</p>}</div>
    </div>
    {/* #13: amaran pendua sebaris — rekod LAIN (diri sendiri dikecualikan). */}
    {duplicateChecking && duplicates.length === 0 && (
      <p className="text-2xs" role="status" style={{ color: "var(--text-muted)" }}>Menyemak rekod pendua...</p>
    )}
    {duplicates.length > 0 && (
      <div className="rounded-xl p-2.5 space-y-1.5" role="alert" style={{ background: hasActiveDuplicate ? "rgba(220,38,38,0.06)" : "rgba(245,158,11,0.08)", border: hasActiveDuplicate ? "1px solid rgba(220,38,38,0.25)" : "1px solid rgba(245,158,11,0.25)" }}>
        {duplicates.map((d) => (
          <p key={d.patient.id} className="text-2xs" style={{ color: hasActiveDuplicate ? "#b91c1c" : "#92400e" }}>
            {d.type === "kad_pengenalan" ? "No. KP" : "No. Hospital"} telah digunakan oleh rekod aktif lain: <strong>{d.patient.nama}</strong>
            {d.primary ? <> (telah digabungkan ke <strong>{d.primary.nama}</strong>)</> : d.isInactive ? " (tidak aktif)" : ""}.
            {hasActiveDuplicate && " Simpan disekat — gunakan rekod sedia ada."}
          </p>
        ))}
      </div>
    )}
    <div><Label style={labelStyle} htmlFor="edit-alamat">Alamat</Label><textarea id="edit-alamat" value={editData.alamat ?? ""} onChange={(e) => setEditData({ ...editData, alamat: e.target.value })} onBlur={(e) => setEditData({ ...editData, alamat: toTitleCase(e.target.value) })} className="w-full text-sm" style={{ ...inputBaseStyle, height: 70, padding: '8px 12px', fontFamily: 'inherit', resize: 'vertical' }} rows={2} /></div>
    <div><Label style={labelStyle} htmlFor="edit-catatan">Catatan</Label><textarea id="edit-catatan" value={editData.catatan ?? ""} onChange={(e) => setEditData({ ...editData, catatan: e.target.value })} className="w-full text-sm" style={{ ...inputBaseStyle, height: 70, padding: '8px 12px', fontFamily: 'inherit', resize: 'vertical' }} rows={2} /></div>
  </div>;
}
