
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  CalendarDays,
  CircleDollarSign,
  Loader2,
  Megaphone,
  Users,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import ApiDashboard from "../api/ApiDashboard";
import { ECOSYSTEM_OPTIONS, LABELS } from "./CRM";
import SearchableSelect from '../components/SearchableSelect';

// Định dạng tiền Việt Nam
const money = (value) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

// Card thống kê doanh thu
function MetricCard({ label, value, icon: Icon, tone }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {label}
          </p>

          <p className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
            {money(value)}
          </p>
        </div>

        <span className={`rounded-xl p-3 ${tone}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </article>
  );
}

// Bộ lọc ngày
function DashboardDateRange({
  from,
  to,
  setFrom,
  setTo,
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-slate-600">
          Từ ngày
        </span>

        <input
          type="date"
          value={from}
          max={to || undefined}
          onChange={(event) => setFrom(event.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-slate-600">
          Đến ngày
        </span>

        <input
          type="date"
          value={to}
          min={from || undefined}
          onChange={(event) => setTo(event.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
      </label>

      {(from || to) && (
        <button
          type="button"
          onClick={() => {
            setFrom("");
            setTo("");
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
        >
          Xóa ngày
        </button>
      )}
    </div>
  );
}

export default function MarketingReportPage() {
  const { user } = useAuth();

  const role = String(user?.role || "").toLowerCase();

  const isAdmin = role === "admin";
  const isManager = role === "manager";

  const hasAccess =
    isAdmin ||
    (isManager && (user?.cmicStudio || user?.cmicMedia));

  // Hệ sinh thái được phân quyền
  const allowedEcosystems = useMemo(() => {
    if (isAdmin) return ECOSYSTEM_OPTIONS;

    return ECOSYSTEM_OPTIONS.filter(({ value }) =>
      value === "CMIC_STUDIO"
        ? user?.cmicStudio
        : user?.cmicMedia
    );
  }, [user, isAdmin]);

  // Mặc định để trống ngày => lấy toàn bộ dữ liệu
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [ecosystem, setEcosystem] = useState("");
  const [label, setLabel] = useState([]);
  const [ads, setAds] = useState(false);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Lấy báo cáo
  const loadReport = useCallback(async () => {
    if (!hasAccess) {
      setLoading(false);
      return;
    }

    // Chỉ kiểm tra khi cả hai ngày đều được chọn
    if (from && to && from > to) {
      setError("Ngày bắt đầu không được lớn hơn ngày kết thúc.");
      setReport(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await ApiDashboard.getMarketingReport({
        from: from || null,
        to: to || null,
        ecosystem,
        label: label.length ? label.join(',') : null,
        ads: ads ? "true" : "",
      });

      if (response?.EC !== 0) {
        throw new Error(
          response?.EM || "Không thể tải báo cáo."
        );
      }

      setReport(response.DT);
    } catch (loadError) {
      setError(
        loadError.message || "Không thể tải báo cáo marketing."
      );

      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [from, to, ecosystem, label, ads, hasAccess]);

  // Tự động tải lại khi thay đổi bộ lọc
  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (!hasAccess) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <h1 className="font-bold text-slate-900">
            Không có quyền truy cập
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Báo cáo Marketing chỉ dành cho Admin và Manager được phân công hệ sinh thái.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-6">
      <div className="mx-auto max-w-[1500px] space-y-5">

        {/* HEADER */}
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:flex-row xl:items-center xl:justify-between sm:p-6">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <Megaphone className="h-6 w-6" />
            </span>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Báo cáo Marketing
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Thống kê khách hàng
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">

            {/* HỆ SINH THÁI */}
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                Hệ sinh thái
              </span>

              <SearchableSelect
                options={[
                  { value: "", label: "Tất cả hệ sinh thái" },
                  ...allowedEcosystems,
                ]}
                value={ecosystem}
                placeholder="Tất cả hệ sinh thái"
                onChange={setEcosystem}
              />
            </label>

            {/* ADS */}
            <label
              className={`flex cursor-pointer select-none items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-colors ${ads
                ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
            >
              <input
                type="checkbox"
                checked={ads}
                onChange={(event) => setAds(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />

              <span>Ads</span>
            </label>

            {/* TRẠNG THÁI */}
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                Trạng thái khách hàng
              </span>

              <SearchableSelect
                multiple
                options={LABELS.map(l => ({ value: l.value, label: l.label }))}
                value={label}
                placeholder="Tất cả trạng thái"
                onChange={setLabel}
              />
            </label>

            {/* NGÀY */}
            <DashboardDateRange
              from={from}
              to={to}
              setFrom={setFrom}
              setTo={setTo}
            />
          </div>
        </header>

        {/* THÔNG BÁO LỖI */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        {/* LOADING */}
        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Đang tổng hợp khách hàng...
          </div>
        ) : (
          report && (
            <>
              {/* TỔNG QUAN */}
              <section className="grid gap-4 md:grid-cols-3">

                <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-slate-500">
                        Tổng khách hàng duy nhất
                      </p>

                      <p className="mt-2 text-2xl font-bold text-slate-900">
                        {Number(report.customerCount || 0).toLocaleString("vi-VN")}
                      </p>
                    </div>

                    <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
                      <Users className="h-5 w-5" />
                    </span>
                  </div>
                </article>


              </section>

              {/* DANH SÁCH KHÁCH HÀNG */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                <div className="border-b border-slate-100 p-4">
                  <h2 className="font-bold text-slate-900">
                    Danh sách khách hàng
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    {from || to
                      ? `Thống kê giao dịch theo ${from && to
                        ? `${from} đến ${to}`
                        : from
                          ? `từ ${from}`
                          : `đến ${to}`
                      }`
                      : "Đang hiển thị toàn bộ lịch sử giao dịch"}
                    {ads ? " (lọc đơn từ Ads)" : ""}.
                    {" "}Số lần mua chỉ tính theo ngày mua (date).
                    {" "}Hệ sinh thái:{" "}
                    {ecosystem
                      ? allowedEcosystems.find((item) => item.value === ecosystem)?.label || ecosystem
                      : allowedEcosystems.map((item) => item.label).join(", ") ||
                        "chưa được phân công"}.
                  </p>
                </div>

                {report.customers.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    Không có khách hàng phù hợp với bộ lọc.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1050px] text-left text-sm">

                      <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">
                            Khách hàng
                          </th>

                          <th className="px-4 py-3">
                            Số điện thoại
                          </th>

                          <th className="px-4 py-3">
                            Hệ sinh thái
                          </th>

                          <th className="px-4 py-3">
                            Trạng thái
                          </th>

                          <th className="px-4 py-3 text-right">
                            Số lần mua
                          </th>

                          <th className="px-4 py-3 text-right">
                            Số tiền mua
                          </th>

                          <th className="px-4 py-3 text-right">
                            Tổng tiền đã mua
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {report.customers.map((customer, index) => (
                          <tr
                            key={
                              customer.id ??
                              `${customer.ecosystem}-${customer.phone}-${index}`
                            }
                            className="hover:bg-slate-50/70"
                          >
                            <td className="px-4 py-3">
                              <span className="block font-semibold text-slate-900">
                                {customer.fullName || "Chưa cập nhật"}
                              </span>

                              <span className="mt-0.5 block text-xs text-slate-500">
                                {customer.email || "—"}
                              </span>
                            </td>

                            <td className="px-4 py-3">
                              {customer.phone || "—"}
                            </td>

                            <td className="px-4 py-3">
                              {String(customer.ecosystem || "").replace("_", " ")}
                            </td>

                            <td className="px-4 py-3">
                              {customer.label || "Chưa gắn trạng thái"}
                            </td>

                            <td className="px-4 py-3 text-right tabular-nums font-semibold">
                              {Number(customer.purchaseCount || 0).toLocaleString("vi-VN")}
                            </td>

                            <td className="px-4 py-3 text-right tabular-nums">
                              {money(customer.periodValue)}
                            </td>

                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                              {money(customer.lifetimeValue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>

                    </table>
                  </div>
                )}
              </section>
            </>
          )
        )}
      </div>
    </main>
  );
}
