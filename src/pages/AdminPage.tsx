import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { adminService } from "../services/api";
import type { AdminMetrics, PhotographerProfile, Booking, BlogPost, BlogCategory } from "../types";
import { Button } from "../components/atoms/Button";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";

export const AdminPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"reviews" | "photographers" | "bookings" | "blogs" | "analytics">("reviews");

  // Metrics
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  // Tab 1: Pending reviews
  const [pendingPhotographers, setPendingPhotographers] = useState<PhotographerProfile[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Tab 2: All photographers
  const [allPhotographers, setAllPhotographers] = useState<PhotographerProfile[]>([]);
  const [photoFilterStatus, setPhotoFilterStatus] = useState("all");
  const [loadingAllPhotos, setLoadingAllPhotos] = useState(false);

  // Tab 3: Bookings
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingFilterStatus, setBookingFilterStatus] = useState("");
  const [loadingBookings, setLoadingBookings] = useState(false);

  // Tab 4: Blogs
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [blogCategories, setBlogCategories] = useState<BlogCategory[]>([]);
  const [loadingBlogs, setLoadingBlogs] = useState(false);
  const [showCreateBlogModal, setShowCreateBlogModal] = useState(false);
  const [newBlog, setNewBlog] = useState({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    feature_image: "",
    category_id: 1,
    author_name: "Admin",
    status: "published" as "published" | "draft",
  });

  // Tab 5: Analytics
  const [analyticsData, setAnalyticsData] = useState<any>(null);

  // Check Admin permission
  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/auth");
      return;
    }
    if (user?.role !== "admin") {
      alert("Bạn không có quyền truy cập vào trang Quản trị hệ thống.");
      navigate("/");
    }
  }, [isAuthenticated, user, navigate]);

  const loadDashboard = useCallback(async () => {
    setLoadingMetrics(true);
    try {
      const data = await adminService.getDashboard();
      if (data && data.metrics) {
        setMetrics(data.metrics);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMetrics(false);
    }
  }, []);

  const loadPendingReviews = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const data = await adminService.listPhotographers("pending");
      setPendingPhotographers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  const loadPhotographers = useCallback(async () => {
    setLoadingAllPhotos(true);
    try {
      const data = await adminService.listPhotographers(photoFilterStatus);
      setAllPhotographers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAllPhotos(false);
    }
  }, [photoFilterStatus]);

  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const data = await adminService.listBookings({ status: bookingFilterStatus || undefined });
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBookings(false);
    }
  }, [bookingFilterStatus]);

  const loadBlogs = useCallback(async () => {
    setLoadingBlogs(true);
    try {
      const [bList, cList] = await Promise.all([
        adminService.listBlogs(),
        adminService.listBlogCategories(),
      ]);
      setBlogs(Array.isArray(bList) ? bList : []);
      setBlogCategories(Array.isArray(cList) ? cList : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBlogs(false);
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    try {
      const data = await adminService.getAnalytics();
      setAnalyticsData(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (activeTab === "reviews") loadPendingReviews();
    if (activeTab === "photographers") loadPhotographers();
    if (activeTab === "bookings") loadBookings();
    if (activeTab === "blogs") loadBlogs();
    if (activeTab === "analytics") loadAnalytics();
  }, [activeTab, loadPendingReviews, loadPhotographers, loadBookings, loadBlogs, loadAnalytics]);

  const handleUpdatePhotoStatus = async (id: number, status: "pending" | "active" | "inactive" | "rejected") => {
    try {
      await adminService.updatePhotographerStatus(id, status);
      alert(`Đã cập nhật trạng thái thợ ảnh thành công!`);
      loadDashboard();
      if (activeTab === "reviews") loadPendingReviews();
      if (activeTab === "photographers") loadPhotographers();
    } catch (err: any) {
      alert(err.message || "Không thể cập nhật trạng thái.");
    }
  };

  const handleCreateBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlog.title.trim()) {
      alert("Vui lòng nhập tiêu đề bài viết!");
      return;
    }
    const slug = newBlog.slug.trim() || newBlog.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    try {
      await adminService.createBlog({ ...newBlog, slug });
      alert("Tạo bài viết thành công!");
      setShowCreateBlogModal(false);
      loadBlogs();
    } catch (err: any) {
      alert(err.message || "Không thể tạo bài viết.");
    }
  };

  const handleDeleteBlog = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa bài viết này không?")) return;
    try {
      await adminService.deleteBlog(id);
      loadBlogs();
    } catch (err: any) {
      alert(err.message || "Không thể xóa bài viết.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <Badge variant="primary" size="sm" className="mb-2 bg-slate-900 text-white">
            PDUN.FOTO / ADMIN
          </Badge>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Bảng Quản Trị Hệ Thống
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kiểm duyệt hồ sơ thợ ảnh, quản lý lịch đặt chụp, nội dung blog và thống kê lưu lượng.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => { loadDashboard(); }}>
          ↻ Làm mới dữ liệu
        </Button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Hồ sơ thợ ảnh</span>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100">
            {loadingMetrics ? "..." : metrics?.totalPhotographers || 0}
          </div>
          <span className="text-[11px] text-amber-600 font-semibold block">
            {metrics?.pendingPhotographers || 0} chờ duyệt
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Đang hoạt động</span>
          <div className="text-2xl font-black text-emerald-600">
            {loadingMetrics ? "..." : metrics?.activePhotographers || 0}
          </div>
          <span className="text-[11px] text-slate-400 block">Tài khoản nhận lịch</span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Tổng buổi chụp</span>
          <div className="text-2xl font-black text-indigo-600">
            {loadingMetrics ? "..." : metrics?.totalBookings || 0}
          </div>
          <span className="text-[11px] text-slate-400 block">
            {metrics?.completedBookings || 0} đã hoàn thành
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Khách hàng</span>
          <div className="text-2xl font-black text-orange-600">
            {loadingMetrics ? "..." : metrics?.totalClients || 0}
          </div>
          <span className="text-[11px] text-slate-400 block">Đã đăng ký</span>
        </div>
      </div>

      {/* Admin Nav Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("reviews")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === "reviews"
              ? "bg-orange-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
          }`}
        >
          <span>Xét duyệt hồ sơ</span>
          {metrics && metrics.pendingPhotographers > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-white text-orange-600 text-[10px] font-black">
              {metrics.pendingPhotographers}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("photographers")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === "photographers"
              ? "bg-orange-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
          }`}
        >
          Tài khoản thợ
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("bookings")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === "bookings"
              ? "bg-orange-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
          }`}
        >
          Lịch chụp hệ thống
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("blogs")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === "blogs"
              ? "bg-orange-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
          }`}
        >
          Bài viết Blog
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("analytics")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === "analytics"
              ? "bg-orange-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
          }`}
        >
          📊 Lưu lượng & Thống kê
        </button>
      </div>

      {/* Tab 1: Review Pending Photographers */}
      {activeTab === "reviews" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Hồ sơ thợ ảnh đang chờ kiểm duyệt ({pendingPhotographers.length})
            </h3>
          </div>

          {loadingReviews ? (
            <div className="space-y-3">
              <Skeleton height={100} className="w-full rounded-2xl" />
              <Skeleton height={100} className="w-full rounded-2xl" />
            </div>
          ) : pendingPhotographers.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400">
              <p className="font-semibold text-sm">Hiện không có hồ sơ nào đang chờ duyệt.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingPhotographers.map((p) => (
                <div
                  key={p.id || p.photographerId}
                  className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={p.avatar || p.portfolioUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"}
                      alt={p.fullName || p.name}
                      className="w-16 h-16 rounded-xl object-cover"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-base text-slate-900 dark:text-slate-100">{p.fullName || p.name}</h4>
                        <Badge variant="warning" size="sm">Chờ duyệt</Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        📍 {Array.isArray(p.locations) ? p.locations.join(", ") : p.location || "Chưa rõ"} • Kinh nghiệm: {p.experience}
                      </p>
                      <p className="text-xs text-slate-400">
                        Thiết bị: {p.equipment || "Chưa cập nhật"} • SĐT: {p.phone || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleUpdatePhotoStatus(Number(p.id || p.photographerId), "active")}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                    >
                      ✓ Duyệt hồ sơ
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleUpdatePhotoStatus(Number(p.id || p.photographerId), "rejected")}
                      className="text-xs"
                    >
                      ✕ Từ chối
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: All Photographers */}
      {activeTab === "photographers" && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Danh sách tài khoản thợ ảnh
            </h3>
            <select
              value={photoFilterStatus}
              onChange={(e) => setPhotoFilterStatus(e.target.value)}
              className="text-xs font-semibold p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="pending">Chờ duyệt</option>
              <option value="inactive">Ngừng hoạt động</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase font-bold">
                <tr>
                  <th className="p-3">Thợ ảnh</th>
                  <th className="p-3">Khu vực</th>
                  <th className="p-3">Kinh nghiệm</th>
                  <th className="p-3">Đánh giá</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {allPhotographers.map((p) => (
                  <tr key={p.id || p.photographerId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                    <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                      {p.fullName || p.name}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-400">
                      {Array.isArray(p.locations) ? p.locations.join(", ") : p.location || "Toàn quốc"}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-400">{p.experience}</td>
                    <td className="p-3 text-amber-500 font-bold">★ {(p.rating || p.avgRating || 5.0).toFixed(1)}</td>
                    <td className="p-3">
                      <Badge variant={p.status === "active" ? "success" : p.status === "pending" ? "warning" : "neutral"} size="sm">
                        {p.status}
                      </Badge>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      {p.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => handleUpdatePhotoStatus(Number(p.id || p.photographerId), "inactive")}
                          className="text-rose-600 hover:underline font-semibold"
                        >
                          Khóa tài khoản
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUpdatePhotoStatus(Number(p.id || p.photographerId), "active")}
                          className="text-emerald-600 hover:underline font-semibold"
                        >
                          Mở khóa
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: System Bookings */}
      {activeTab === "bookings" && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Quản lý toàn bộ lịch chụp ({bookings.length})
            </h3>
            <select
              value={bookingFilterStatus}
              onChange={(e) => setBookingFilterStatus(e.target.value)}
              className="text-xs font-semibold p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="pending">Chờ xác nhận</option>
              <option value="confirmed">Đã xác nhận</option>
              <option value="completed">Đã hoàn thành</option>
              <option value="cancelled">Đã hủy</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase font-bold">
                <tr>
                  <th className="p-3">Mã đơn</th>
                  <th className="p-3">Khách hàng</th>
                  <th className="p-3">Thợ ảnh</th>
                  <th className="p-3">Ngày & Giờ</th>
                  <th className="p-3">Địa điểm</th>
                  <th className="p-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bookings.map((b) => (
                  <tr key={b.bookingId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                    <td className="p-3 font-mono font-bold text-orange-600">{b.bookingCode}</td>
                    <td className="p-3">{b.clientName || "Khách hàng"}</td>
                    <td className="p-3">{b.photographerName || "Chuyên gia PDUN"}</td>
                    <td className="p-3">{b.bookingDate} {b.startTime?.slice(0, 5)}</td>
                    <td className="p-3 truncate max-w-xs">{b.location}</td>
                    <td className="p-3">
                      <Badge variant={b.status === "confirmed" ? "success" : b.status === "cancelled" ? "danger" : "warning"} size="sm">
                        {b.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 4: Blogs Management */}
      {activeTab === "blogs" && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Danh sách bài viết Blog ({blogs.length})
            </h3>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowCreateBlogModal(true)}
              className="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs"
            >
              ＋ Viết bài mới
            </Button>
          </div>

          <div className="space-y-3">
            {blogs.map((b) => (
              <div
                key={b.id || b.post_id || b.slug}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40 flex items-center justify-between gap-4"
              >
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">{b.title}</h4>
                  <p className="text-xs text-slate-400">/{b.slug} • Danh mục: {b.category_name || "Chung"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDeleteBlog(Number(b.id || b.post_id))}
                    className="text-xs"
                  >
                    Xóa
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Create Blog Modal */}
          {showCreateBlogModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Tạo bài viết Blog mới</h3>
                  <button type="button" onClick={() => setShowCreateBlogModal(false)} className="text-slate-400 hover:text-slate-700">✕</button>
                </div>

                <form onSubmit={handleCreateBlog} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-500 mb-1">Tiêu đề bài viết *</label>
                    <input
                      type="text"
                      required
                      value={newBlog.title}
                      onChange={(e) => setNewBlog({ ...newBlog, title: e.target.value })}
                      placeholder="Top 10 địa điểm chụp ảnh cưới đẹp tại Hà Nội"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-500 mb-1">Đường dẫn tĩnh (Slug)</label>
                    <input
                      type="text"
                      value={newBlog.slug}
                      onChange={(e) => setNewBlog({ ...newBlog, slug: e.target.value })}
                      placeholder="top-10-dia-diem-chup-anh-cuoi"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-500 mb-1">Danh mục bài viết</label>
                    <select
                      value={newBlog.category_id}
                      onChange={(e) => setNewBlog({ ...newBlog, category_id: Number(e.target.value) })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      {blogCategories.map((c) => (
                        <option key={c.category_id} value={c.category_id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-500 mb-1">Tóm tắt ngắn (Excerpt)</label>
                    <textarea
                      rows={2}
                      value={newBlog.excerpt}
                      onChange={(e) => setNewBlog({ ...newBlog, excerpt: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-500 mb-1">Nội dung bài viết (HTML / Text)</label>
                    <textarea
                      rows={6}
                      value={newBlog.content}
                      onChange={(e) => setNewBlog({ ...newBlog, content: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button variant="ghost" size="sm" type="button" onClick={() => setShowCreateBlogModal(false)}>Hủy</Button>
                    <Button variant="primary" size="sm" type="submit">Đăng bài viết</Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab 5: Analytics */}
      {activeTab === "analytics" && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            📊 Thông số lưu lượng & Thiết bị truy cập
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
              <span className="text-xs text-slate-400 font-bold uppercase">Desktop</span>
              <p className="text-2xl font-black text-slate-800 dark:text-slate-200 mt-1">
                {analyticsData?.deviceBreakdown?.desktop || 68}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
              <span className="text-xs text-slate-400 font-bold uppercase">Mobile</span>
              <p className="text-2xl font-black text-orange-600 mt-1">
                {analyticsData?.deviceBreakdown?.mobile || 28}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
              <span className="text-xs text-slate-400 font-bold uppercase">Tablet</span>
              <p className="text-2xl font-black text-indigo-600 mt-1">
                {analyticsData?.deviceBreakdown?.tablet || 4}%
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

