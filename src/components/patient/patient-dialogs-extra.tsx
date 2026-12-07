/**
 * Dialog tambahan untuk PatientDetailPage.
 * Stop Assignment, Edit Supply, Delete Supply
 */
import { useEffect, useState } from "react";
import { useSupplyDurations } from "@/hooks/use-patient-detail";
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
import {
  X,
  Edit,
  Trash2,
  AlertTriangle,
  Loader2,
} from "lucide-react";

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: "var(--text-secondary)",
  marginBottom: 4,
  display: "block",
};
const inputBaseStyle: React.CSSProperties = {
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
};

// Stop Assignment Dialog
export function StopAssignmentDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSubmit: (sebab: string) => void;
  isPending: boolean;
}) {
  const [sebab, setSebab] = useState("");
  useEffect(() => {
    if (!open) setSebab("");
  }, [open]);
  const canSubmit = sebab.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
              style={{
                background: "linear-gradient(135deg, #dc2626, #b91c1c)",
                boxShadow: "0 4px 12px rgba(220,38,38,0.3)",
              }}
            >
              <X className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>Tamatkan Penggunaan Item</DialogTitle>
            </div>
          </div>
        </DialogHeader>
        <div className="my-4 space-y-3">
          <div
            className="flex items-start gap-2 p-3 rounded-xl"
            style={{
              background: "rgba(220,38,38,0.08)",
              border: "1px solid rgba(220,38,38,0.25)",
            }}
          >
            <AlertTriangle
              className="w-4 h-4 flex-shrink-0 mt-0.5"
              style={{ color: "#dc2626" }}
            />
              <p className="text-xs" style={{ color: "#991b1b" }}>
              Tindakan ini tidak boleh dibatalkan. Pesakit tidak akan
              dibekalkan ubat ini lagi melainkan anda mendaftarkan semula.
            </p>
          </div>
          <div>
            <Label style={labelStyle} htmlFor="stop-sebab">Sebab Tamat *</Label>
            <Input
              id="stop-sebab"
              value={sebab}
              maxLength={200}
              onChange={(e) => setSebab(e.target.value)}
              style={inputBaseStyle}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={() => canSubmit && onSubmit(sebab.trim())}
            disabled={!canSubmit || isPending}
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Ya, Tamatkan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Edit Assignment Note Dialog
export function EditAssignmentNoteDialog({
  open,
  onOpenChange,
  currentNote,
  itemName,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  currentNote: string | null;
  itemName: string;
  onSubmit: (catatan: string) => void;
  isPending: boolean;
}) {
  const [catatan, setCatatan] = useState("");
  useEffect(() => {
    if (open) setCatatan(currentNote ?? "");
  }, [open, currentNote]);
  const isSame = catatan.trim() === (currentNote ?? "").trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
              style={{
                background: "linear-gradient(135deg, #1877f2, #0d5bd4)",
                boxShadow: "0 4px 12px rgba(24,119,242,0.3)",
              }}
            >
              <Edit className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>Kemaskini Catatan</DialogTitle>
            </div>
          </div>
        </DialogHeader>
        <div className="my-4 space-y-3">
          <div
            className="rounded-xl px-3 py-2.5"
            style={{
              background: "rgba(24,119,242,0.06)",
              border: "1px solid rgba(24,119,242,0.16)",
            }}
          >
            <p
              className="text-2xs font-semibold uppercase tracking-wide"
              style={{ color: "var(--text-secondary)" }}
            >
              Item
            </p>
            <p className="text-sm font-bold mt-0.5" style={{ color: "#1877f2" }}>
              {itemName || "—"}
            </p>
          </div>
          <div>
            <Label style={labelStyle} htmlFor="assignment-catatan">
              Catatan Penggunaan
            </Label>
            <textarea
              id="assignment-catatan"
              value={catatan}
              maxLength={500}
              rows={4}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan mengenai penggunaan item oleh pesakit..."
              style={{
                ...inputBaseStyle,
                height: "auto",
                minHeight: 90,
                padding: "10px 12px",
                resize: "vertical",
              }}
            />
            <p className="text-2xs mt-1" style={{ color: "var(--text-muted)" }}>
              Kosongkan medan untuk memadam catatan.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            title="Batal kemaskini catatan"
          >
            Batal
          </Button>
          <Button
            onClick={() => onSubmit(catatan.trim())}
            disabled={isSame || isPending}
            title="Simpan catatan"
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Edit Supply Record Dialog
export function EditSupplyDialog({
  supply,
  onClose,
  onSubmit,
  isPending,
}: {
  supply: {
    id: string;
    assignment_id: string;
    dos: string;
    kuantiti: number;
    tempoh_dibekal: string | null;
    catatan_bekalan: string | null;
  } | null;
  onClose: () => void;
  onSubmit: (data: {
    supplyId: string;
    dos: string;
    kuantiti: number;
    tempoh: string;
    catatan: string;
  }) => void;
  isPending: boolean;
}) {
  const [dos, setDos] = useState("");
  // #5: gunakan rentetan supaya medan boleh dikosongkan semasa menaip —
  // versi nombor sebelum ini (`parseInt(...) || 1`) mengunci nilai kepada 1
  // dan pengguna tidak dapat memadam medan. Pengesahan dibuat semasa hantar.
  const [kuantiti, setKuantiti] = useState("");
  const [tempohNilai, setTempohNilai] = useState("");
  const [tempohUnit, setTempohUnit] = useState("");
  const [catatan, setCatatan] = useState("");

  const { data: durations = [] } = useSupplyDurations();

  // Parse existing tempoh into value + unit
  useEffect(() => {
    if (supply) {
      setDos(supply.dos);
      setKuantiti(String(supply.kuantiti ?? ""));
      setCatatan(supply.catatan_bekalan ?? "");
      // Parse tempoh_dibekal (e.g. "30 Hari" → value="30", unit="Hari")
      const existingTempoh = supply.tempoh_dibekal ?? "";
      const parts = existingTempoh.trim().split(/\s+/);
      if (parts.length >= 2) {
        setTempohNilai(parts[0]);
        const unit = parts.slice(1).join(" ");
        setTempohUnit(unit);
      } else {
        setTempohNilai(existingTempoh);
        setTempohUnit("");
      }
    }
  }, [supply]);

  // Defaultkan unit tempoh bila senarai dimuat dan unit semasa tiada —
  // selaras dengan SupplyDialog. Elak submit "30 " / "30 UnitAsing".
  useEffect(() => {
    if (
      durations.length > 0 &&
      tempohUnit &&
      !durations.some((d) => d.nama === tempohUnit)
    ) {
      setTempohUnit(durations[0]?.nama ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durations]);

  // Combine tempoh value + unit
  const tempoh = tempohNilai.trim()
    ? `${tempohNilai.trim()} ${tempohUnit}`.trim()
    : "";
  // Sekat simpan bila nilai diisi tetapi unit tiada dalam senarai
  // (tetingkap sebelum senarai dimuat, atau data legasi).
  const tempohUnitValid =
    !tempohNilai.trim() || durations.some((d) => d.nama === tempohUnit);
  // #11: tempoh mesti nombor positif jika diisi.
  const tempohNilaiValid =
    !tempohNilai.trim() ||
    (Number.isFinite(Number(tempohNilai)) && Number(tempohNilai) > 0);
  // #5: kuantiti mesti integer >= 1. Semakan stok peningkatan dikuatkuasakan
  // pelayan (023 menyemak baki sebelum menambah); klien hanya menyekat input
  // tidak sah supaya tiada panggilan RPC yang sia-sia.
  const kuantitiNum = Number(kuantiti);
  const kuantitiValid =
    kuantiti.trim() !== "" &&
    Number.isInteger(kuantitiNum) &&
    kuantitiNum >= 1;

  if (!supply) return null;

  return (
    <Dialog open={!!supply} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
              style={{
                background: "linear-gradient(135deg, #1877f2, #0d5bd4)",
                boxShadow: "0 4px 12px rgba(24,119,242,0.3)",
              }}
            >
              <Edit className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>Edit Rekod Bekalan</DialogTitle>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Kemaskini kuantiti, tempoh bekalan dan catatan
              </p>
            </div>
          </div>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!tempohUnitValid || !tempohNilaiValid || !kuantitiValid) return;
            onSubmit({
              supplyId: supply.id,
              dos: dos.trim(),
              kuantiti: kuantitiNum,
              tempoh: tempoh.trim(),
              catatan: catatan.trim(),
            });
          }}
          className="space-y-3 mt-2"
        >
          <div>
            <Label style={labelStyle} htmlFor="editsupply-dos">Dos</Label>
            <Input
              id="editsupply-dos"
              value={dos}
              readOnly
              style={{ ...inputBaseStyle, background: "var(--bg-secondary)", cursor: "not-allowed" }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <Label style={labelStyle} htmlFor="editsupply-tempoh">Tempoh</Label>
              <div className="flex gap-1.5">
                <Input
                  id="editsupply-tempoh"
                  value={tempohNilai}
                  onChange={(e) => setTempohNilai(e.target.value)}
                  style={{ ...inputBaseStyle, flex: 1 }}
                />
                <select
                  value={tempohUnit}
                  onChange={(e) => setTempohUnit(e.target.value)}
                  style={{
                    ...inputBaseStyle,
                    width: "auto",
                    minWidth: 90,
                    appearance: "auto",
                  }}
                >
                  {durations.map((d) => (
                    <option key={d.id} value={d.nama}>
                      {d.nama}
                    </option>
                  ))}
                </select>
              </div>
              {!tempohNilaiValid && (
                <p className="text-2xs mt-1" style={{ color: "#dc2626" }}>
                  Tempoh mesti nombor positif.
                </p>
              )}
            </div>
            <div>
              <Label style={labelStyle} htmlFor="editsupply-kuantiti">Kuantiti *</Label>
              <Input
                id="editsupply-kuantiti"
                type="number"
                min={1}
                step={1}
                value={kuantiti}
                onChange={(e) => setKuantiti(e.target.value)}
                onFocus={(e) => e.target.select()}
                aria-invalid={!kuantitiValid}
                style={{ ...inputBaseStyle, borderColor: kuantitiValid ? undefined : "#dc2626" }}
              />
              {!kuantitiValid && (
                <p className="text-2xs mt-1" style={{ color: "#dc2626" }}>
                  Kuantiti mesti nombor bulat sekurang-kurangnya 1.
                </p>
              )}
            </div>
          </div>
          <div>
            <Label style={labelStyle} htmlFor="editsupply-catatan">Catatan</Label>
            <Input
              id="editsupply-catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              style={inputBaseStyle}
            />
          </div>
        </form>
        <DialogFooter className="mt-4">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button
            onClick={() => {
              if (!tempohUnitValid || !tempohNilaiValid || !kuantitiValid) return;
              onSubmit({
                supplyId: supply.id,
                dos: dos.trim(),
                kuantiti: kuantitiNum,
                tempoh: tempoh.trim(),
                catatan: catatan.trim(),
              });
            }}
            disabled={isPending || !tempohUnitValid || !tempohNilaiValid || !kuantitiValid}
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Delete Supply Record Dialog
export function DeleteSupplyDialog({
  target,
  onClose,
  onConfirm,
  isPending,
}: {
  target: { id: string; assignmentId: string } | null;
  onClose: () => void;
  onConfirm: () => void;
  isPending: boolean;
}) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
              style={{
                background: "linear-gradient(135deg, #dc2626, #b91c1c)",
                boxShadow: "0 4px 12px rgba(220,38,38,0.3)",
              }}
            >
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>Padam Rekod Bekalan</DialogTitle>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Tindakan ini tidak boleh diterbalikkan
              </p>
            </div>
          </div>
        </DialogHeader>
        <div className="my-4">
          <div
            className="flex items-start gap-2 p-3 rounded-xl"
            style={{
              background: "rgba(220,38,38,0.08)",
              border: "1px solid rgba(220,38,38,0.25)",
            }}
          >
            <AlertTriangle
              className="w-4 h-4 flex-shrink-0 mt-0.5"
              style={{ color: "#dc2626" }}
            />
            <p className="text-xs" style={{ color: "#991b1b" }}>
              Adakah anda pasti untuk memadam rekod bekalan ini? Tindakan
              ini tidak boleh dibatalkan.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Ya, Padam
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
