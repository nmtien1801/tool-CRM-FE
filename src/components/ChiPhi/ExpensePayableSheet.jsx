import React, { useEffect, useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";

const getTodayISODate = () => {
  const today = new Date();
  const offset = today.getTimezoneOffset();
  return new Date(today.getTime() - offset * 60 * 1000).toISOString().split("T")[0];
};

const parseNumericValue = (val) => {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const num = Number(String(val ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(num) ? num : 0;
};

const formatVND = (n) => new Intl.NumberFormat("vi-VN").format(Number(n) || 0);

const toDMY = (value) => {
  if (!value) return "";
  const m = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(value);
};

export const getPayablePayments = (expense) =>
  (Array.isArray(expense?.payablePayments) ? expense.payablePayments : []).filter(Boolean);

/**
 * Props:
 * - open: boolean
 * - expense: khoản chi đang xem (luôn là bản mới nhất)
 * - onClose: () => void
 * - onSavePayments: async (expense, payments, nextPayable) => void  (throw Error nếu lỗi)
 */
export default function ExpensePayableSheet({ open, expense, onClose, onSavePayments }) {
  const [form, setForm] = useState({ date: getTodayISODate(), amount: "" });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ date: getTodayISODate(), amount: "" });
      setError("");
    }
  }, [open, expense?.id]);

  if (!open || !expense) return null;

  const allPayments = getPayablePayments(expense);
  const payments = allPayments
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const paid = allPayments.reduce((sum, p) => sum + parseNumericValue(p.amount), 0);
  const remaining = parseNumericValue(expense.payableAmount);

  const save = async (nextPayments, nextPayable) => {
    setIsSaving(true);
    setError("");
    try {
      await onSavePayments(expense, nextPayments, nextPayable);
      return true;
    } catch (err) {
      console.error("Lỗi cập nhật trả công nợ:", err);
      setError(err?.response?.data?.EM || err?.message || "Không lưu được. Vui lòng thử lại.");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleAdd = async () => {
    if (isSaving) return;
    const amount = parseNumericValue(form.amount);

    if (!form.date) return setError("Vui lòng chọn ngày trả.");
    if (amount <= 0) return setError("Số tiền trả phải lớn hơn 0.");
    if (amount > remaining) {
      return setError(`Số tiền trả vượt quá công nợ còn lại (${formatVND(remaining)} đ).`);
    }

    const ok = await save(
      [...allPayments, { id: `${Date.now()}`, date: form.date, amount }],
      remaining - amount
    );
    if (ok) setForm({ date: getTodayISODate(), amount: "" });
  };

  const handleDelete = async (paymentId) => {
    if (isSaving) return;
    const target = allPayments.find((p) => String(p.id) === String(paymentId));
    if (!target) return;
    // Xóa một lần trả => hoàn lại số tiền vào công nợ còn phải trả
    await save(
      allPayments.filter((p) => String(p.id) !== String(paymentId)),
      remaining + parseNumericValue(target.amount)
    );
  };

  const handlePasteAmount = (e) => {
    const raw = e.clipboardData?.getData("text/plain") || "";
    if (!raw) return;
    e.preventDefault();
    e.stopPropagation();
    setForm((p) => ({ ...p, amount: raw.replace(/[^\d]/g, "") }));
    setError("");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-amber-600">
              Lịch sử trả công nợ
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Khoản chi: <strong>{expense.expenseName}</strong> · Mã: {expense.id}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-rose-500" title="Đóng">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tổng quan */}
        <div className="grid grid-cols-2 gap-3 border-b border-slate-100 px-5 py-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
            <p className="text-[10px] font-bold uppercase text-emerald-700">Đã trả</p>
            <p className="text-base font-bold text-emerald-700">{formatVND(paid)} đ</p>
          </div>
          <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
            <p className="text-[10px] font-bold uppercase text-amber-700">Còn phải trả</p>
            <p className="text-base font-bold text-amber-700">{formatVND(remaining)} đ</p>
          </div>
        </div>

        {/* Form thêm lần trả */}
        <div className="space-y-3 border-b border-slate-100 px-5 py-4">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Ghi nhận lần trả mới
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Ngày trả</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Số tiền trả (VNĐ)
              </label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={form.amount === "" ? "" : formatVND(parseNumericValue(form.amount))}
                onChange={(e) => {
                  setForm((p) => ({ ...p, amount: e.target.value.replace(/[^\d]/g, "") }));
                  setError("");
                }}
                onPaste={handlePasteAmount}
                onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleAdd}
            disabled={isSaving || remaining <= 0}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:bg-slate-300"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {remaining <= 0 ? "Đã trả đủ công nợ" : "Thêm lần trả"}
          </button>
        </div>

        {/* Danh sách các lần trả */}
        <div className="flex-1 overflow-auto px-5 py-4">
          {payments.length === 0 ? (
            <p className="py-8 text-center text-xs italic text-slate-400">Chưa có lần trả công nợ nào.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                  <th className="w-10 px-2 py-2 text-left">STT</th>
                  <th className="px-2 py-2 text-left">Ngày trả</th>
                  <th className="px-2 py-2 text-right">Số tiền đã trả</th>
                  <th className="w-8 px-2 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p, i) => (
                  <tr key={p.id ?? i}>
                    <td className="px-2 py-2 text-slate-400">{i + 1}</td>
                    <td className="px-2 py-2 font-semibold text-slate-800">{toDMY(p.date) || "---"}</td>
                    <td className="px-2 py-2 text-right font-bold text-emerald-600">
                      {formatVND(p.amount)} đ
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleDelete(p.id)}
                        className="text-rose-500 hover:text-rose-700 disabled:opacity-40"
                        title="Xóa lần trả này (hoàn lại vào công nợ)"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200">
                  <td colSpan={2} className="px-2 py-2 text-right text-[11px] font-bold uppercase text-slate-600">
                    Tổng đã trả
                  </td>
                  <td className="px-2 py-2 text-right text-sm font-bold text-emerald-600">
                    {formatVND(paid)} đ
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}