import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { photographerService, blogService } from "../services/api";
import type { PhotographerProfile, BlogPost } from "../types";
import { Button } from "../components/atoms/Button";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";
import { PhotographerCard } from "../components/organisms/PhotographerCard";

export const HomePage: React.FC = () => {
  const navigate = useNavigate();

  // Quick search form state
  const [searchCategory, setSearchCategory] = useState("");
  const [searchDate, setSearchDate] = useState("");
  const [searchLocation, setSearchLocation] = useState("");

  // Featured photographers
  const [photographers, setPhotographers] = useState<PhotographerProfile[]>([]);
  const [loadingPhotographers, setLoadingPhotographers] = useState(true);

  // Recent blogs
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loadingBlogs, setLoadingBlogs] = useState(true);

  useEffect(() => {
    let isMounted = true;

    // Load featured photographers
    photographerService
      .getPhotographers({ page: 1, limit: 6, sort: "rating" })
      .then((res) => {
        if (isMounted) {
          setPhotographers(res.data || []);
          setLoadingPhotographers(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoadingPhotographers(false);
      });

    // Load recent blogs
    blogService
      .getPosts(undefined, 1, 3)
      .then((res) => {
        if (isMounted) {
          setBlogs(res.posts || []);
          setLoadingBlogs(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoadingBlogs(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchCategory) params.set("category", searchCategory);
    if (searchDate) params.set("date", searchDate);
    if (searchLocation) params.set("location", searchLocation.trim());
    navigate(`/booking?${params.toString()}`);
  };

  const categories = [
    {
      name: "Cá nhân",
      slug: "ca-nhan",
      image: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=85",
      desc: "Chân dung, lookbook cá nhân nổi bật",
    },
    {
      name: "Cặp đôi",
      slug: "cap-doi",
      image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=85",
      desc: "Khoảnh khắc lãng mạn, ảnh cưới, kỷ niệm",
    },
    {
      name: "Gia đình",
      slug: "gia-dinh",
      image: "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=600&q=85",
      desc: "Lưu giữ tiếng cười ấm áp của mọi thành viên",
    },
    {
      name: "Nhóm bạn",
      slug: "nhom-ban",
      image: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=600&q=85",
      desc: "Kỷ yếu, dã ngoại, kỷ niệm thanh xuân",
    },
    {
      name: "Sự kiện",
      slug: "su-kien",
      image: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=600&q=85",
      desc: "Tiệc sinh nhật, hội thảo, khai trương",
    },
    {
      name: "Sinh viên",
      slug: "sinh-vien",
      image: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=600&q=85",
      desc: "Gói chụp trẻ trung, ưu đãi học sinh - sinh viên",
    },
  ];

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-orange-50 via-amber-50/40 to-transparent dark:from-slate-900 dark:via-slate-900/60 pt-16 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Hero Text */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 text-xs font-bold uppercase tracking-wider">
                <span>✦</span> KHOẢNH KHẮC CỦA RIÊNG BẠN
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
                Đặt lịch chụp hình <br />
                <span className="text-orange-600 bg-clip-text text-transparent bg-gradient-to-r from-orange-600 to-amber-500">
                  cùng Pdun.Foto
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Khám phá hàng trăm nhiếp ảnh gia tài năng, minh bạch giá cả và bảng gói dịch vụ. Lưu giữ những điều đáng nhớ nhất theo cách của riêng bạn.
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
                <Link to="/booking">
                  <Button variant="primary" size="lg" className="bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-lg shadow-orange-600/30">
                    Bắt đầu đặt lịch ngay →
                  </Button>
                </Link>
                <Link to="/photographers">
                  <Button variant="outline" size="lg" className="font-semibold">
                    Xem thợ ảnh nổi bật
                  </Button>
                </Link>
              </div>

              {/* Quick Trust Badges */}
              <div className="pt-6 border-t border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-slate-500">
                <div className="flex items-center gap-1.5 font-medium">
                  <span className="text-emerald-600 font-bold">✓</span> Hơn 500+ buổi chụp thành công
                </div>
                <div className="flex items-center gap-1.5 font-medium">
                  <span className="text-amber-500 font-bold">★</span> Đánh giá trung bình 4.9/5.0
                </div>
                <div className="flex items-center gap-1.5 font-medium">
                  <span className="text-indigo-600 font-bold">✦</span> Đảm bảo nhận ảnh đúng hạn
                </div>
              </div>
            </div>

            {/* Right Hero Image Frame */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md rounded-3xl overflow-hidden shadow-2xl shadow-orange-500/10 border-4 border-white dark:border-slate-800">
                <img
                  src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85"
                  alt="Pdun.Foto Buổi chụp hình ngoại cảnh"
                  className="w-full h-[420px] object-cover hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-6">
                  <div className="text-white space-y-1">
                    <p className="text-xs uppercase font-bold tracking-wider text-orange-400">Gợi ý hôm nay</p>
                    <p className="text-lg font-bold">Concept Hoàng Hôn Phố Cổ</p>
                    <p className="text-xs text-slate-200">Bởi Nhiếp ảnh gia Lê Hoàng Long</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Search Bar */}
          <div className="mt-14 max-w-4xl mx-auto">
            <form
              onSubmit={handleQuickSearch}
              className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
            >
              <div className="sm:col-span-4 px-3 py-1">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Thể loại chụp
                </label>
                <select
                  value={searchCategory}
                  onChange={(e) => setSearchCategory(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
                >
                  <option value="">Bạn muốn chụp gì?</option>
                  <option value="ca-nhan">Cá nhân</option>
                  <option value="cap-doi">Cặp đôi</option>
                  <option value="gia-dinh">Gia đình</option>
                  <option value="nhom-ban">Nhóm bạn</option>
                  <option value="su-kien">Sự kiện</option>
                  <option value="sinh-vien">Sinh viên</option>
                </select>
              </div>

              <div className="sm:col-span-3 px-3 py-1 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Thời gian
                </label>
                <input
                  type="date"
                  value={searchDate}
                  onChange={(e) => setSearchDate(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3 px-3 py-1 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Địa điểm
                </label>
                <input
                  type="text"
                  placeholder="Hà Nội, TP.HCM..."
                  value={searchLocation}
                  onChange={(e) => setSearchLocation(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none placeholder:text-slate-400"
                />
              </div>

              <div className="sm:col-span-2 pt-2 sm:pt-0">
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full h-12 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-md shadow-orange-600/20"
                >
                  Tìm lịch →
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* About Story Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" id="about">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-12 border border-slate-200/80 dark:border-slate-800 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 rounded-2xl overflow-hidden h-[340px]">
            <img
              src="https://images.unsplash.com/photo-1516726817505-f5ed825624d8?auto=format&fit=crop&w=800&q=85"
              alt="Câu chuyện Pdun.Foto"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <span className="text-xs font-bold text-orange-600 uppercase tracking-wider">CÂU CHUYỆN PDUN.FOTO</span>
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              Chụp là thích! <br />
              <span className="text-orange-600 italic">Thích là chụp!</span>
            </h2>
            <div className="space-y-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>Bạn đang muốn sở hữu một bộ ảnh độc đáo, ấn tượng và phù hợp ngân sách?</p>
              <p>Bạn băn khoăn giữa vô số dịch vụ chụp hình trôi nổi, thiếu minh bạch về chất lượng và thời gian bàn giao ảnh?</p>
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                Đừng lo, Pdun.Foto ra đời để giải quyết điều đó: Kết nối trực tiếp bạn với thợ ảnh đã qua kiểm duyệt hồ sơ, hợp đồng rõ ràng, cam kết link ảnh gốc và ảnh chỉnh sửa đầy đủ!
              </p>
            </div>
            <div className="pt-2">
              <Link to="/photographers">
                <Button variant="outline" size="sm" className="font-semibold">
                  Khám phá hồ sơ thợ ảnh →
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Reasons Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
          <span className="text-xs font-bold text-orange-600 uppercase tracking-wider">VÌ SAO CHỌN CHÚNG TÔI</span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
            3 lý do để tin tưởng đặt lịch tại Pdun.Foto
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 flex items-center justify-center font-bold text-lg">
              ✦
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Đảm bảo chất lượng dịch vụ</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Pdun.Foto xác minh thông tin, thiết bị máy ảnh và portfolio của từng nhiếp ảnh gia để bạn có trải nghiệm an tâm nhất.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center font-bold text-lg">
              ✓
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Tổ chức buổi chụp nhanh chóng</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Dễ dàng tìm kiếm theo khu vực và thời gian rảnh, nhận phản hồi xác nhận lịch chỉ trong ít phút.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center font-bold text-lg">
              ◷
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Quy trình cực kỳ đơn giản</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Theo dõi lịch chụp, quản lý link Google Drive ảnh gốc và ảnh chỉnh sửa ngay trên trang cá nhân của bạn.
            </p>
          </div>
        </div>
      </section>

      {/* Diverse Categories Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold text-orange-600 uppercase tracking-wider">TÌM CẢM HỨNG CHO BẠN</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              Đa dạng thể loại chụp hình
            </h2>
          </div>
          <Link to="/photographers" className="text-sm font-bold text-orange-600 hover:text-orange-700">
            Xem tất cả thể loại →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map((c) => (
            <Link
              key={c.slug}
              to={`/booking?category=${encodeURIComponent(c.slug)}`}
              className="group relative rounded-2xl overflow-hidden aspect-[4/5] shadow-sm hover:shadow-xl transition-all"
            >
              <img
                src={c.image}
                alt={c.name}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex flex-col justify-end p-3.5 text-white">
                <span className="font-bold text-sm group-hover:text-orange-400 transition-colors">
                  {c.name}
                </span>
                <span className="text-[10px] text-slate-300 line-clamp-1">{c.desc}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Photographers Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold text-orange-600 uppercase tracking-wider">GẶP GỠ NHỮNG NGƯỜI KỂ CHUYỆN</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              Nhiếp ảnh gia nổi bật
            </h2>
          </div>
          <Link to="/photographers">
            <Button variant="outline" size="sm" className="font-semibold">
              Xem toàn bộ danh sách →
            </Button>
          </Link>
        </div>

        {loadingPhotographers ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Skeleton height={280} className="w-full rounded-2xl" />
            <Skeleton height={280} className="w-full rounded-2xl" />
            <Skeleton height={280} className="w-full rounded-2xl" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {photographers.slice(0, 6).map((p) => (
              <PhotographerCard
                key={p.id || p.photographerId}
                photographer={p}
                onViewProfile={(item) => navigate(`/photographers/${item.id || item.photographerId}`)}
                onBookClick={(item) => {
                  sessionStorage.setItem("selectedPhotographerId", String(item.id || item.photographerId));
                  navigate(`/booking?photographerId=${item.id || item.photographerId}`);
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent Blogs Section */}
      {blogs.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold text-orange-600 uppercase tracking-wider">CẨM NANG & KINH NGHIỆM</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                Bài viết & Bí kíp chụp ảnh mới nhất
              </h2>
            </div>
            <Link to="/blogs" className="text-sm font-bold text-orange-600 hover:text-orange-700">
              Đọc thêm các bài viết khác →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {blogs.map((b) => (
              <Link
                key={b.slug}
                to={`/blogs/${b.slug}`}
                className="group flex flex-col bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-lg transition-all"
              >
                <div className="h-48 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={b.feature_image || "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=600&q=80"}
                    alt={b.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    {b.category_name && (
                      <Badge variant="primary" size="sm" className="mb-2">
                        {b.category_name}
                      </Badge>
                    )}
                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 group-hover:text-orange-600 transition-colors line-clamp-2">
                      {b.title}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                      {b.excerpt || "Khám phá ngay bài viết để trang bị thêm nhiều mẹo tạo dáng và chọn trang phục..."}
                    </p>
                  </div>
                  <div className="pt-2 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>{b.author_name || "PDUN Editorial"}</span>
                    <span>{b.reading_time || "4 phút đọc"}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

