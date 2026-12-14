import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Loader2,
  Lock,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
  Wallet
} from "lucide-react";
import ApiExpenses from "../api/ApiExpenses";
import ApiDebt from "../api/ApiDebt";
import { useAuth } from "../context/AuthContext";
import SearchableSelect from "../components/SearchableSelect";
import ExpensePayableSheet, { getPayablePayments } from "../components/ChiPhi/ExpensePayableSheet";
import Pagination from "../components/Pagination";

const ECOSYSTEM_OPTIONS = [
  { value: "CHUNG", label: "CHUNG" },
  { value: "CMIC_STUDIO", label: "CMIC STUDIO" },
  { value: "CMIC_MEDIA", label: "CMIC MEDIA" },
];

const toSelectOptions = (list) =>
  list.map((item) =>
    typeof item === "string" ? { value: item, label: item } : item,
  );

const CATEGORY_OPTIONS = toSelectOptions([
  "Nhân sự",
  "Sản phẩm",
  "Marketing",
  "Kế toán",
  "Vận chuyển",
  "Văn phòng",
  "Tài nguyên",
  "Hoàn tiền",
  "Đầu tư",
  "Khác",
]);
const TYPE_OPTIONS = toSelectOptions(["Cố định", "Biến đổi", "Phát sinh"]);
const PAYMENT_OPTIONS = toSelectOptions(["Chuyển khoản", "Tiền mặt", "Trả sau"]);
const STATUS_OPTIONS = toSelectOptions(["Đang về", "Tồn kho", "Đã bán", "N/A"]);

const EMPTY_FORM = {
  ecosystem: "",
  expenseName: "",
  category: "",
  sourceName: "",
  unitCost: "",
  quantity: "1",
  expenseType: "",
  payableAmount: "",
  payableDays: "",
  purchaseDate: "",
  paymentDate: "",
  paymentMethod: "",
  status: "N/A",
};

const cleanNumber = (value) => {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  const rounded = Math.round(num * 100) / 100;
  return String(rounded);
};

const money = (value) => {
  if (value === "" || value === null || value === undefined) return "0 ₫";
  const cleaned = cleanNumber(value);
  const [intPart, decPart] = cleaned.split(".");
  const formattedInt = Number(intPart || 0).toLocaleString("vi-VN");
  return decPart ? `${formattedInt},${decPart} ₫` : `${formattedInt} ₫`;
};

const dateLabel = (value) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN") : "—";

// Số ngày = ngày trả cuối cùng - ngày nhập hàng + 1.
// Trả về null nếu còn nợ hoặc thiếu / sai ngày.
const getPayableDays = ({ payableAmount, purchaseDate, paymentDate, payments = [] }) => {
  if (Number(payableAmount) > 0) return null;

  const toDay = (value) => String(value || "").slice(0, 10);
  const paidDates = payments.map((payment) => toDay(payment?.date)).filter(Boolean);
  // Không có lịch sử trả nợ thì dùng "Ngày trả tiền"
  const lastPaid = paidDates.sort().at(-1) || toDay(paymentDate);

  const days =
    (Date.parse(lastPaid) - Date.parse(toDay(purchaseDate))) / 86400000;
  return Number.isFinite(days) && days >= 0 ? days + 1 : null;
};

function ExpenseField({ label, children, className = "", action = null }) {
  return (
    <div className={`block ${className}`}>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="block text-xs font-semibold text-slate-600">
          {label}
        </span>
        {action}
      </div>
      {children}
    </div>
  );
}

export default function ExpensesPage() {
  const { user } = useAuth();
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [onlyPayable, setOnlyPayable] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [payableSheetId, setPayableSheetId] = useState(null);

  const formSectionRef = useRef(null);

  const loadExpenses = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setLoading(true);
      setError("");
      const response = await ApiExpenses.getExpenses();
      if (response?.EC !== 0) {
        throw new Error(response?.EM || "Không thể tải danh sách chi phí.");
      }
      setExpenses(Array.isArray(response.DT) ? response.DT : []);
    } catch (loadError) {
      setError(loadError.message || "Không thể tải danh sách chi phí.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      loadExpenses();
    }
  }, [isAdmin, loadExpenses]);

  const visibleExpenses = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("vi");
    return expenses.filter((item) => {
      const matchesSearch =
        !keyword ||
        [item.expenseName, item.sourceName, item.ecosystem].some((value) =>
          String(value || "").toLocaleLowerCase("vi").includes(keyword),
        );

      const isInRange = (value) => {
        if (!value) return false;
        const date = String(value).slice(0, 10);
        return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo);
      };

      const matchesDate =
        (!dateFrom && !dateTo) ||
        isInRange(item.purchaseDate) ||
        isInRange(item.paymentDate);

      return (
        matchesSearch &&
        matchesDate &&
        (!onlyPayable || Number(item.payableAmount) > 0) &&
        (categoryFilter.length === 0 || categoryFilter.includes(item.category)) &&
        (!statusFilter || item.status === statusFilter)
      );
    });
  }, [expenses, search, categoryFilter, statusFilter, onlyPayable, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(visibleExpenses.length / pageSize));
  const pagedExpenses = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return visibleExpenses.slice(startIndex, startIndex + pageSize);
  }, [visibleExpenses, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, statusFilter, onlyPayable, dateFrom, dateTo, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  if (!user || !isAdmin) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="mb-4 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-rose-600 shadow-xs">
          <Lock className="h-12 w-12 stroke-[1.5]" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">Không có quyền truy cập</h1>
        <p className="mt-1 text-sm text-slate-500">Quản lý chi phí chỉ dành cho Admin.</p>
      </main>
    );
  }

  const estimatedTotal = (Number(form.unitCost) || 0) * (Number(form.quantity) || 0);

  const editingExpense = expenses.find((item) => item.id === editingId);
  const formPayableDays = getPayableDays({
    ...form,
    payments: editingExpense ? getPayablePayments(editingExpense) : [],
  });

  const resetForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setError("");
  };

  const openEdit = (expense) => {
    setEditingId(expense.id);
    setForm({
      ecosystem: expense.ecosystem || "",
      expenseName: expense.expenseName || "",
      category: expense.category || "",
      sourceName: expense.sourceName || "",
      unitCost: cleanNumber(expense.unitCost),
      quantity: cleanNumber(expense.quantity) || "1",
      expenseType: expense.expenseType || "",
      payableAmount: cleanNumber(expense.payableAmount),
      payableDays: cleanNumber(expense.payableDays),
      purchaseDate: expense.purchaseDate ? String(expense.purchaseDate).slice(0, 10) : "",
      paymentDate: expense.paymentDate ? String(expense.paymentDate).slice(0, 10) : "",
      paymentMethod: expense.paymentMethod || "",
      status: expense.status || "N/A",
    });
    setError("");
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (
      !form.ecosystem ||
      !form.category ||
      !form.expenseType ||
      !form.paymentMethod ||
      !form.status
    ) {
      setError("Vui lòng chọn đầy đủ các trường bắt buộc.");
      return;
    }

    setSaving(true);
    try {
      const payableVal = Number(form.payableAmount) || 0;
      const payload = {
        ...form,
        unitCost: Number(form.unitCost),
        quantity: Number(form.quantity),
        payableAmount: payableVal,
        payableDays: formPayableDays ?? 0,
        isPayable: payableVal > 0,
      };
      const response = editingId
        ? await ApiExpenses.updateExpense(editingId, payload)
        : await ApiExpenses.createExpense(payload);
      if (response?.EC !== 0) {
        throw new Error(response?.EM || "Không thể lưu chi phí.");
      }
      resetForm();
      await loadExpenses();
    } catch (saveError) {
      setError(saveError.message || "Không thể lưu chi phí.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (expense) => {
    if (!window.confirm(`Xóa khoản chi "${expense.expenseName}"?`)) return;
    try {
      setError("");
      const response = await ApiExpenses.deleteExpense(expense.id);
      if (response?.EC !== 0) {
        throw new Error(response?.EM || "Không thể xóa chi phí.");
      }
      if (editingId === expense.id) {
        resetForm();
      }
      setExpenses((current) => current.filter((item) => item.id !== expense.id));
    } catch (deleteError) {
      setError(deleteError.message || "Không thể xóa chi phí.");
    }
  };

  // --- SHEET CÔNG NỢ PHẢI TRẢ ---
  const payableSheetExpense =
    expenses.find((item) => String(item.id) === String(payableSheetId)) || null;

  // Component con gọi hàm này; throw lỗi để component con tự hiển thị
  const handleSavePayablePayments = async (expense, payments, nextPayable) => {
    const existingPayments = getPayablePayments(expense);
    const savedPayments = [];

    for (const payment of payments) {
      const existing = existingPayments.find(
        (item) => String(item.id) === String(payment.id),
      );
      if (existing) {
        savedPayments.push(existing);
        continue;
      }

      const response = await ApiDebt.createDebt({
        type: "tra",
        expenseId: expense.id,
        date: payment.date,
        amount: payment.amount,
      });
      if (response?.EC !== 0) {
        throw new Error(response?.EM || "Không thể ghi nhận lần trả công nợ.");
      }
      savedPayments.push(response.DT);
    }

    for (const payment of existingPayments) {
      if (payments.some((item) => String(item.id) === String(payment.id))) {
        continue;
      }
      const response = await ApiDebt.deleteDebt(payment.id);
      if (response?.EC !== 0) {
        throw new Error(response?.EM || "Không thể xóa lần trả công nợ.");
      }
    }

    const hasPayableDebt =
      nextPayable > 0 || savedPayments.length > 0 || expense.isPayable;
    const paidCents = savedPayments.reduce((total, payment) => {
      const amount = Number(payment.amount);
      return total + (Number.isFinite(amount) ? Math.round(amount * 100) : 0);
    }, 0);
    const totalCost = hasPayableDebt
      ? paidCents / 100
      : Number(expense.totalCost) || 0;
    const quantity = Number(expense.quantity);
    const unitCost = hasPayableDebt
      ? quantity > 0
        ? Math.round((totalCost / quantity) * 100) / 100
        : 0
      : expense.unitCost;

    setExpenses((current) =>
      current.map((item) =>
        String(item.id) === String(expense.id)
          ? {
            ...item,
            payablePayments: savedPayments,
            payableAmount: nextPayable,
            isPayable: nextPayable > 0,
            totalCost,
            unitCost,
          }
          : item,
      ),
    );
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100";

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-6">
      <div className="m-auto space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <span>{error}</span>
            <button type="button" onClick={() => setError("")} aria-label="Đóng thông báo">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* TOP: Form Thêm / Cập nhật khoản chi */}
        <section
          ref={formSectionRef}
          aria-labelledby="expense-form-title"
          className={`rounded-2xl border bg-white shadow-sm transition ${editingId ? "border-indigo-300 ring-2 ring-indigo-100" : "border-slate-200"
            }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div>
                <h1 id="expense-form-title" className="font-bold text-slate-900">
                  {editingId ? "Cập nhật khoản chi" : "Thêm khoản chi"}
                </h1>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ExpenseField label="Hệ sinh thái *">
                <SearchableSelect
                  options={ECOSYSTEM_OPTIONS}
                  value={form.ecosystem || ""}
                  placeholder="-- Chọn hệ sinh thái --"
                  onChange={(value) => setForm({ ...form, ecosystem: value })}
                  className="w-full"
                />
              </ExpenseField>

              <ExpenseField label="Tên chi phí *">
                <input
                  required
                  maxLength={200}
                  value={form.expenseName}
                  onChange={(event) => setForm({ ...form, expenseName: event.target.value })}
                  placeholder="Ví dụ: Chi phí chạy quảng cáo"
                  className={inputClass}
                />
              </ExpenseField>

              <ExpenseField label="Hạng mục *">
                <SearchableSelect
                  options={CATEGORY_OPTIONS}
                  value={form.category || ""}
                  placeholder="-- Chọn hạng mục --"
                  onChange={(value) => setForm({ ...form, category: value })}
                  className="w-full"
                />
              </ExpenseField>

              <ExpenseField label="Nguồn hàng">
                <input
                  maxLength={200}
                  value={form.sourceName}
                  onChange={(event) => setForm({ ...form, sourceName: event.target.value })}
                  placeholder="Nhà cung cấp / nguồn hàng"
                  className={inputClass}
                />
              </ExpenseField>

              <ExpenseField label="Đơn giá (VNĐ) *">
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.unitCost}
                  onChange={(event) => setForm({ ...form, unitCost: event.target.value })}
                  placeholder="0"
                  className={inputClass}
                />
              </ExpenseField>

              <ExpenseField label="Số lượng *">
                <input
                  required
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={form.quantity}
                  onChange={(event) => setForm({ ...form, quantity: event.target.value })}
                  className={inputClass}
                />
              </ExpenseField>

              <ExpenseField label="Thể loại *">
                <SearchableSelect
                  options={TYPE_OPTIONS}
                  value={form.expenseType || ""}
                  placeholder="-- Chọn thể loại --"
                  onChange={(value) => setForm({ ...form, expenseType: value })}
                  className="w-full"
                />
              </ExpenseField>

              <ExpenseField label="Thanh toán *">
                <SearchableSelect
                  options={PAYMENT_OPTIONS}
                  value={form.paymentMethod || ""}
                  placeholder="-- Chọn hình thức thanh toán --"
                  onChange={(value) => setForm({ ...form, paymentMethod: value })}
                  className="w-full"
                />
              </ExpenseField>

              <ExpenseField label="Ngày nhập hàng">
                <input
                  type="date"
                  value={form.purchaseDate}
                  onChange={(event) => setForm({ ...form, purchaseDate: event.target.value })}
                  className={inputClass}
                />
              </ExpenseField>

              <ExpenseField label="Ngày trả tiền">
                <input
                  type="date"
                  value={form.paymentDate}
                  onChange={(event) => setForm({ ...form, paymentDate: event.target.value })}
                  className={inputClass}
                />
              </ExpenseField>

              <ExpenseField label="Số ngày tất toán công nợ">
                <input
                  readOnly
                  value={formPayableDays ?? ""}
                  placeholder="Tự động tính"
                  className={`${inputClass} bg-slate-50`}
                />
              </ExpenseField>

              <ExpenseField label="Tình trạng *">
                <SearchableSelect
                  options={STATUS_OPTIONS}
                  value={form.status || ""}
                  placeholder="-- Chọn tình trạng --"
                  onChange={(value) => setForm({ ...form, status: value })}
                  className="w-full"
                />
              </ExpenseField>

              <ExpenseField
                label="Công nợ phải trả (VNĐ)"
                action={
                  estimatedTotal > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, payableAmount: cleanNumber(estimatedTotal) })
                      }
                      className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                    >
                      Nợ toàn bộ
                    </button>
                  )
                }
              >
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.payableAmount}
                  onChange={(event) => setForm({ ...form, payableAmount: event.target.value })}
                  placeholder="0 (Không nợ)"
                  className={inputClass}
                />
              </ExpenseField>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3 rounded-xl bg-indigo-50 px-4 py-2.5">
                  <span className="text-xs font-semibold text-indigo-700">
                    Chi phí tổng dự kiến:
                  </span>
                  <span className="text-lg font-bold text-indigo-900 tabular-nums">
                    {money(estimatedTotal)}
                  </span>
                </div>

                {Number(form.payableAmount) > 0 && (
                  <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-amber-700">
                      Còn nợ:
                    </span>
                    <span className="text-sm font-bold text-amber-900 tabular-nums">
                      {money(form.payableAmount)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  {editingId ? "Hủy" : "Làm mới"}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? "Lưu thay đổi" : "Tạo khoản chi"}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* BOTTOM: Table Danh sách khoản chi */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3.5 border-b border-slate-200/80 bg-slate-50/40 px-4 py-3.5 xl:flex-row xl:items-center xl:justify-between">
            {/* Tiêu đề */}
            <div className="flex items-center justify-between gap-3 shrink-0">
              <h2 className="text-base font-semibold tracking-tight text-slate-900">
                Danh sách khoản chi
              </h2>
            </div>

            {/* Cụm tìm kiếm & bộ lọc */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Tìm kiếm */}
              <div className="relative w-full sm:w-60 lg:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm tên, nguồn hàng..."
                  className={`${inputClass} h-10 w-full rounded-xl border-slate-200 bg-white pl-9 pr-3 text-sm shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15`}
                />
              </div>

              {/* Công nợ */}
              <label
                className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-medium transition select-none ${onlyPayable
                  ? "border-indigo-200 bg-indigo-50/80 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
              >
                <input
                  type="checkbox"
                  checked={onlyPayable}
                  onChange={(event) => setOnlyPayable(event.target.checked)}
                  className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="whitespace-nowrap">Công nợ</span>
              </label>

              {/* Hạng mục */}
              <div className="w-full sm:w-44">
                <SearchableSelect
                  multiple
                  options={CATEGORY_OPTIONS}
                  value={categoryFilter || []}
                  placeholder="Tất cả hạng mục"
                  onChange={(value) => setCategoryFilter(value)}
                  className="h-10 w-full"
                />
              </div>

              {/* Tình trạng */}
              <div className="w-full sm:w-40">
                <SearchableSelect
                  options={STATUS_OPTIONS}
                  value={statusFilter || ""}
                  placeholder="Tất cả tình trạng"
                  onChange={(value) => setStatusFilter(value)}
                  className="h-10 w-full"
                />
              </div>

              {/* Khoảng ngày */}
              <div className="flex w-full items-center gap-1.5 sm:w-auto">
                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(event) => setDateFrom(event.target.value)}
                  title="Từ ngày trả tiền"
                  className={`${inputClass} h-10 min-w-0 flex-1 rounded-xl border-slate-200 bg-white px-2.5 text-sm text-slate-700 sm:w-36 sm:flex-none`}
                />
                <span className="text-xs font-medium text-slate-400">–</span>
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(event) => setDateTo(event.target.value)}
                  title="Đến ngày trả tiền"
                  className={`${inputClass} h-10 min-w-0 flex-1 rounded-xl border-slate-200 bg-white px-2.5 text-sm text-slate-700 sm:w-36 sm:flex-none`}
                />

                {(dateFrom || dateTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateFrom("");
                      setDateTo("");
                    }}
                    aria-label="Xóa lọc ngày"
                    title="Xóa lọc ngày"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Số dòng hiển thị */}
              <div className="w-28 shrink-0">
                <SearchableSelect
                  options={[5, 10, 20, 50].map((size) => ({
                    value: size,
                    label: `${size} dòng`,
                  }))}
                  value={pageSize}
                  placeholder="Số dòng"
                  onChange={(value) => setPageSize(Number(value))}
                  className="h-10 w-full"
                  clearable={false}
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" /> Đang tải chi phí...
            </div>
          ) : visibleExpenses.length === 0 ? (
            <div className="flex min-h-56 flex-col items-center justify-center px-4 text-center">
              <ArrowDownToLine className="mb-3 h-8 w-8 text-slate-300" />
              <p className="font-semibold text-slate-700">Chưa có khoản chi phù hợp</p>
              <p className="mt-1 text-sm text-slate-500">
                Thêm khoản chi mới ở biểu mẫu phía trên để bắt đầu theo dõi.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[1800px] text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-3">Tên chi phí</th>
                    <th className="px-4 py-3">Hạng mục</th>
                    <th className="px-4 py-3">Nguồn hàng</th>
                    <th className="px-4 py-3">Ngày nhập hàng</th>
                    <th className="px-4 py-3">Ngày trả tiền</th>
                    <th className="px-4 py-3 text-right">Số ngày tất toán công nợ</th>
                    <th className="px-4 py-3 text-right">Đơn giá</th>
                    <th className="px-4 py-3 text-right">SL</th>
                    <th className="px-4 py-3 text-right">Tổng chi</th>
                    <th className="px-5 py-3 text-right">Công nợ phải trả</th>
                    <th className="px-4 py-3 text-center">Xem công nợ</th>
                    <th className="px-4 py-3">Thể loại</th>
                    <th className="px-4 py-3">Thanh toán</th>
                    <th className="px-4 py-3">Tình trạng</th>
                    <th className="px-4 py-3">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedExpenses.map((expense) => {
                    const isEditingRow = editingId === expense.id;
                    const payableAmount = Number(expense.payableAmount) || 0;
                    return (
                      <tr
                        key={expense.id}
                        className={`transition ${isEditingRow ? "bg-indigo-50/60" : "hover:bg-slate-50/70"
                          }`}
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-900">{expense.expenseName}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {(expense.ecosystem || "").replace("_", " ")}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">{expense.category}</td>
                        <td className="px-4 py-3.5">{expense.sourceName || "—"}</td>
                        <td className="px-4 py-3.5">{dateLabel(expense.purchaseDate)}</td>
                        <td className="px-4 py-3.5">{dateLabel(expense.paymentDate)}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          {payableAmount > 0
                            ? "Chưa trả đủ"
                            : getPayableDays({
                              ...expense,
                              payments: getPayablePayments(expense),
                            }) ?? "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          {money(expense.unitCost)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">{expense.quantity}</td>
                        <td className="px-4 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                          {money(expense.totalCost)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          {payableAmount > 0 ? (
                            <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                              {money(payableAmount)}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => setPayableSheetId(expense.id)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
                            title="Xem lịch sử trả công nợ"
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            Xem công nợ
                            {getPayablePayments(expense).length > 0 && (
                              <span className="rounded-full bg-amber-600 px-1.5 text-[10px] leading-4 text-white">
                                {getPayablePayments(expense).length}
                              </span>
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="block">{expense.expenseType}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span>{expense.paymentMethod}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {expense.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(expense)}
                              aria-label={`Sửa ${expense.expenseName}`}
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(expense)}
                              aria-label={`Xóa ${expense.expenseName}`}
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!loading && (
            <Pagination
              currentPage={currentPage}
              setCurrentPage={setCurrentPage}
              pageSize={pageSize}
              totalItems={visibleExpenses.length}
              totalPages={totalPages}
              itemLabel="khoản chi"
            />
          )}
        </section>
      </div>

      <ExpensePayableSheet
        open={!!payableSheetExpense}
        expense={payableSheetExpense}
        onClose={() => setPayableSheetId(null)}
        onSavePayments={handleSavePayablePayments}
      />

    </main>
  );
}