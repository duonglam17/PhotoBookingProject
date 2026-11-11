import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";

export const Footer: React.FC = () => {
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <footer className="bg-slate-900 text-slate-300 pt-16 pb-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
            {/* Col 1: Brand & Bio */}
            <div className="space-y-4 md:col-span-1">
              <Link to="/" className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center text-white font-black text-lg">
                  P
                </div>
                <span className="text-xl font-black text-white tracking-tight">Pdun.Foto</span>
              </Link>
              <p className="text-sm text-slate-400 leading-relaxed">
                Nền tảng kết nối nhiếp ảnh gia chuyên nghiệp và khách hàng nhanh chóng, minh bạch và an tâm nhất Việt Nam.
              </p>
              <div className="flex items-center gap-3 text-xs text-orange-400">
                <span>✦ Đảm bảo dịch vụ</span>
                <span>•</span>
                <span>✦ Bàn giao đúng hẹn</span>
              </div>
            </div>

            {/* Col 2: Khám phá */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Khám phá</h4>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/" className="hover:text-orange-400 transition-colors">
                    Về Pdun.Foto
                  </Link>
                </li>
                <li>
                  <Link to="/photographers" className="hover:text-orange-400 transition-colors">
                    Danh sách nhiếp ảnh gia
                  </Link>
                </li>
                <li>
                  <Link to="/booking" className="hover:text-orange-400 transition-colors">
                    Đặt lịch chụp ảnh
                  </Link>
                </li>
                <li>
                  <Link to="/blogs" className="hover:text-orange-400 transition-colors">
                    Cẩm nang & Blog nhiếp ảnh
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Hỗ trợ & Tài khoản */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Tài khoản & Hỗ trợ</h4>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/auth" className="hover:text-orange-400 transition-colors">
                    Đăng nhập / Đăng ký
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className="hover:text-orange-400 transition-colors">
                    Quên / Đổi mật khẩu
                  </Link>
                </li>
                <li>
                  <Link to="/my-bookings" className="hover:text-orange-400 transition-colors">
                    Tra cứu lịch hẹn
                  </Link>
                </li>
                <li>
                  <a href="mailto:hello@potonow.vn" className="hover:text-orange-400 transition-colors">
                    hello@potonow.vn
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 4: Dịch vụ & Cam kết */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Tiêu chuẩn Pdun</h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Mỗi nhiếp ảnh gia trên hệ thống đều qua thẩm định trang thiết bị, kinh nghiệm và cam kết chất lượng sản phẩm chuẩn studio.
              </p>
              <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs">
                <span className="font-semibold text-orange-400 block mb-1">Đường dây nóng hỗ trợ:</span>
                <span className="text-white font-mono text-sm font-bold">1900 888 999</span>
                <span className="block text-slate-400 text-[11px] mt-0.5">8:00 - 22:00 tất cả các ngày</span>
              </div>
            </div>
          </div>

          {/* Bottom row */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© 2026 Pdun.Foto (POTONOW). Nền tảng Đặt lịch Chụp ảnh Chuyên nghiệp.</p>
            <p>Made with passion for meaningful moments.</p>
          </div>
        </div>
      </footer>

      {/* Floating Contact Buttons */}
      <div className="fixed bottom-6 left-6 z-30 flex flex-col gap-2.5">
        <a
          href="https://m.me/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Liên hệ Messenger"
          className="w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-lg hover:scale-110 transition-transform"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.477 2 2 6.145 2 11.258c0 2.91 1.455 5.517 3.735 7.183v3.559l3.418-1.876c.905.251 1.861.386 2.847.386 5.523 0 10-4.145 10-9.252C22 6.145 17.523 2 12 2zm1.047 12.513l-2.674-2.852-5.217 2.852 5.74-6.095 2.744 2.852 5.148-2.852-5.741 6.095z" />
          </svg>
        </a>
        <a
          href="https://zalo.me/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Liên hệ Zalo"
          className="w-11 h-11 rounded-full bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center font-black text-sm shadow-lg hover:scale-110 transition-transform"
        >
          Z
        </a>
      </div>

      {/* Back to top button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Về đầu trang"
          className="fixed bottom-6 right-6 z-30 w-11 h-11 rounded-full bg-slate-900/90 text-white border border-slate-700 flex items-center justify-center shadow-lg hover:bg-orange-600 transition-colors"
        >
          ↑
        </button>
      )}
    </>
  );
};

