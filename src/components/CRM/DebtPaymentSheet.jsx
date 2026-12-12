import React, { useEffect, useState } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';

const getTodayISODate = () => {
  const today = new Date();
  const offset = today.getTimezoneOffset();
  return new Date(today.getTime() - offset * 60 * 1000).toISOString().split('T')[0];
};

const parseNumericValue = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const num = Number(String(val ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(num) ? num : 0;
};

const formatVND = (n) => new Intl.NumberFormat('vi-VN').format(Number(n) || 0);

const toDMY = (value) => {
  if (!value) return '';
  const m = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(value);
};

const getDebtPayments = (history) =>
  (Array.isArray(history?.debtPayments) ? history.debtPayments : []).filter(Boolean);

/**
 * Props:
 * - open: boolean
 * - customer: object khách hàng
 * - history: giao dịch (purchase history) đang xem, luôn là bản mới nhất
 * - receivableDays: số ngày từ ngày giao dịch đến ngày tất toán, hoặc null
 * - onClose: () => void
 * - onSavePayments: async (history, payments, nextDebt) => void  (throw Error nếu lỗi)
 */
export default function DebtPaymentSheet({
  open,
  customer,
  history,
  receivableDays,
  onClose,
  onSavePayments
}) {
  const [form, setForm] = useState({ date: getTodayISODate(), amount: '' });
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Reset form mỗi lần mở sheet hoặc đổi giao dịch
  useEffect(() => {
    if (open) {
      setForm({ date: getTodayISODate(), amount: '' });
      setError('');
    }
  }, [open, history?.id]);

  if (!open || !customer || !history) return null;

  const payments = getDebtPayments(history)
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const collected = payments.reduce((sum, p) => sum + parseNumericValue(p.amount), 0);
  const remaining = parseNumericValue(history.receivableDebt);

  const save = async (nextPayments, nextDebt) => {
    setIsSaving(true);
    setError('');
    try {
      await onSavePayments(history, nextPayments, nextDebt);
      return true;
    } catch (err) {
      console.error('Lỗi cập nhật thu công nợ:', err);
      setError(err?.response?.data?.EM || err?.message || 'Không lưu được. Vui lòng thử lại.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleAdd = async () => {
    if (isSaving) return;
    const amount = parseNumericValue(form.amount);

    if (!form.date) return setError('Vui lòng chọn ngày thu.');
    if (amount <= 0) return setError('Số tiền thu phải lớn hơn 0.');
    if (amount > remaining) {
      return setError(`Số tiền thu vượt quá công nợ còn lại (${formatVND(remaining)} đ).`);
    }

    const ok = await save(
      [...getDebtPayments(history), { id: `${Date.now()}`, date: form.date, amount }],
      remaining - amount
    );
    if (ok) setForm({ date: getTodayISODate(), amount: '' });
  };

  const handleDelete = async (paymentId) => {
    if (isSaving) return;
    const target = getDebtPayments(history).find((p) => String(p.id) === String(paymentId));
    if (!target) return;
    // Xóa một lần thu => hoàn lại số tiền vào công nợ còn phải thu
    await save(
      getDebtPayments(history).filter((p) => String(p.id) !== String(paymentId)),
      remaining + parseNumericValue(target.amount)
    );
  };

  const handlePasteAmount = (e) => {
    const raw = e.clipboardData?.getData('text/plain') || '';
    if (!raw) return;
    e.preventDefault();
    e.stopPropagation();
    setForm((p) => ({ ...p, amount: raw.replace(/[^\d]/g, '') }));
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50" onClick={onClose}>
      <div
        className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-rose-600 uppercase tracking-wider">
              Lịch sử thu công nợ
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Khách hàng: <strong>{customer.fullName}</strong> · Mã GD: {history.id}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-rose-500" title="Đóng">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tổng quan */}
        <div className="grid grid-cols-3 gap-3 px-5 py-4 border-b border-slate-100">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
            <p className="text-[10px] font-bold text-emerald-700 uppercase">Đã thu</p>
            <p className="text-base font-bold text-emerald-700">{formatVND(collected)} đ</p>
          </div>
          <div className="rounded-xl border border-rose-100 bg-rose-50 p-3">
            <p className="text-[10px] font-bold text-rose-700 uppercase">Còn phải thu</p>
            <p className="text-base font-bold text-rose-700">{formatVND(remaining)} đ</p>
          </div>
          <div className="rounded-xl border border-sky-100 bg-sky-50 p-3">
            <p className="text-[10px] font-bold text-sky-700 uppercase">Số ngày thu hồi</p>
            <p className="text-base font-bold text-sky-700">
              {remaining > 0
                ? 'Chưa thu đủ'
                : receivableDays == null
                  ? '---'
                  : `${receivableDays} ngày`}
            </p>
          </div>
        </div>

        {/* Form thêm lần thu */}
        <div className="px-5 py-4 border-b border-slate-100 space-y-3">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Ghi nhận lần thu mới</h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Ngày thu</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Số tiền thu (VNĐ)
              </label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={form.amount === '' ? '' : formatVND(parseNumericValue(form.amount))}
                onChange={(e) => {
                  setForm((p) => ({ ...p, amount: e.target.value.replace(/[^\d]/g, '') }));
                  setError('');
                }}
                onPaste={handlePasteAmount}
                onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 font-medium px-3 py-2 rounded-xl text-xs">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleAdd}
            disabled={isSaving || remaining <= 0}
            className="w-full bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1.5"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {remaining <= 0 ? 'Đã thu đủ công nợ' : 'Thêm lần thu'}
          </button>
        </div>

        {/* Danh sách các lần thu */}
        <div className="flex-1 overflow-auto px-5 py-4">
          {payments.length === 0 ? (
            <p className="text-center text-xs text-slate-400 italic py-8">Chưa có lần thu công nợ nào.</p>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-600 uppercase">
                  <th className="px-2 py-2 text-left w-10">STT</th>
                  <th className="px-2 py-2 text-left">Ngày thu</th>
                  <th className="px-2 py-2 text-right">Số tiền đã thu</th>
                  <th className="px-2 py-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p, i) => (
                  <tr key={p.id ?? i}>
                    <td className="px-2 py-2 text-slate-400">{i + 1}</td>
                    <td className="px-2 py-2 font-semibold text-slate-800">{toDMY(p.date) || '---'}</td>
                    <td className="px-2 py-2 text-right font-bold text-emerald-600">
                      {formatVND(p.amount)} đ
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleDelete(p.id)}
                        className="text-rose-500 hover:text-rose-700 disabled:opacity-40"
                        title="Xóa lần thu này (hoàn lại vào công nợ)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200">
                  <td colSpan={2} className="px-2 py-2 text-right text-[11px] font-bold text-slate-600 uppercase">
                    Tổng đã thu
                  </td>
                  <td className="px-2 py-2 text-right font-bold text-emerald-600 text-sm">
                    {formatVND(collected)} đ
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="flex justify-end px-5 py-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold px-4 py-2 rounded-xl"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}