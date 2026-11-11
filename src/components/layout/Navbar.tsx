import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Badge } from "../atoms/Badge";
import { Button } from "../atoms/Button";

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const isPhotographer = user?.role === "photographer";
  const isAdmin = user?.role === "admin";

  const handleLogout = () => {
    logout();
    setUserDropdownOpen(false);
    navigate("/");
  };

  const isActive = (path: string) => {
    if (path === "/" && location.pathname !== "/") return false;
    return location.pathname.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group" aria-label="Pdun.Foto Trang chủ">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white font-black text-xl shadow-md shadow-orange-500/20 group-hover:scale-105 transition-transform">
            P
          </div>
          <div>
            <span className="text-lg font-black tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-1">
              Pdun.Foto
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                SPA
              </span>
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-1.5" aria-label="Điều hướng chính">
          <Link
            to="/"
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              isActive("/") && location.pathname === "/"
                ? "text-orange-600 bg-orange-50 dark:bg-orange-950/30"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            Trang chủ
          </Link>

          <Link
            to="/photographers"
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              isActive("/photographers")
                ? "text-orange-600 bg-orange-50 dark:bg-orange-950/30"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            Nhiếp ảnh gia
          </Link>

          {/* Booking Link - Hidden for photographers */}
          {!isPhotographer && (
            <Link
              to="/booking"
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                isActive("/booking")
                  ? "text-orange-600 bg-orange-50 dark:bg-orange-950/30"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Đặt lịch
            </Link>
          )}

          {/* Client bookings */}
          {isAuthenticated && !isPhotographer && !isAdmin && (
            <Link
              to="/my-bookings"
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                isActive("/my-bookings")
                  ? "text-orange-600 bg-orange-50 dark:bg-orange-950/30"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Lịch của tôi
            </Link>
          )}

          {/* Photographer Schedule */}
          {isAuthenticated && isPhotographer && (
            <Link
              to="/photographer-bookings"
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                isActive("/photographer-bookings")
                  ? "text-orange-600 bg-orange-50 dark:bg-orange-950/30"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Lịch nhận chụp
            </Link>
          )}

          <Link
            to="/blogs"
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              isActive("/blogs")
                ? "text-orange-600 bg-orange-50 dark:bg-orange-950/30"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            Blogs
          </Link>

          {/* Admin panel link */}
          {isAuthenticated && isAdmin && (
            <Link
              to="/admin"
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                isActive("/admin")
                  ? "text-orange-600 bg-orange-50 dark:bg-orange-950/30"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Quản trị Admin
            </Link>
          )}
        </nav>

        {/* Right Action / Auth Buttons */}
        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2.5 p-1.5 pr-3 rounded-full border border-slate-200 dark:border-slate-700 hover:border-orange-300 hover:bg-orange-50/50 dark:hover:bg-slate-800 transition-all text-left"
                aria-expanded={userDropdownOpen}
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-orange-500 to-amber-500 text-white font-bold text-xs flex items-center justify-center uppercase shadow-sm">
                  {user.fullName ? user.fullName.charAt(0) : "U"}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 max-w-[120px] truncate leading-tight">
                    {user.fullName}
                  </span>
                  <span className="text-[10px] text-slate-400 capitalize">
                    {isPhotographer ? "Thợ ảnh" : isAdmin ? "Quản trị viên" : "Khách hàng"}
                  </span>
                </div>
                <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Dropdown Menu */}
              {userDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                  onMouseLeave={() => setUserDropdownOpen(false)}
                >
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs text-slate-400">Đăng nhập với vai trò</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{user.email}</p>
                  </div>

                  {isPhotographer && (
                    <>
                      <Link
                        to="/photographer-profile?me=1"
                        onClick={() => setUserDropdownOpen(false)}
                        className="block px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        ◎ Hồ sơ thợ của tôi
                      </Link>
                      <Link
                        to="/photographer-bookings"
                        onClick={() => setUserDropdownOpen(false)}
                        className="block px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        📅 Lịch chụp nhận được
                      </Link>
                    </>
                  )}

                  {!isPhotographer && !isAdmin && (
                    <Link
                      to="/my-bookings"
                      onClick={() => setUserDropdownOpen(false)}
                      className="block px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      📋 Đơn lịch của tôi
                    </Link>
                  )}

                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setUserDropdownOpen(false)}
                      className="block px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      ⚙️ Bảng điều khiển Quản trị
                    </Link>
                  )}

                  <Link
                    to="/forgot-password"
                    onClick={() => setUserDropdownOpen(false)}
                    className="block px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    🔑 Đổi mật khẩu
                  </Link>

                  <div className="border-t border-slate-100 dark:border-slate-800 my-1"></div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    ← Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/auth">
                <Button variant="primary" size="sm" className="bg-orange-600 hover:bg-orange-700 text-white shadow-sm shadow-orange-600/20">
                  Đăng nhập / Đăng ký
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          aria-label="Mở menu điều hướng"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            {mobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 pt-2 pb-6 space-y-2">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-semibold text-slate-800 dark:text-slate-200"
          >
            Trang chủ
          </Link>
          <Link
            to="/photographers"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-semibold text-slate-800 dark:text-slate-200"
          >
            Nhiếp ảnh gia
          </Link>
          {!isPhotographer && (
            <Link
              to="/booking"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-semibold text-slate-800 dark:text-slate-200"
            >
              Đặt lịch
            </Link>
          )}
          {isAuthenticated && !isPhotographer && (
            <Link
              to="/my-bookings"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-semibold text-slate-800 dark:text-slate-200"
            >
              Lịch của tôi
            </Link>
          )}
          {isAuthenticated && isPhotographer && (
            <Link
              to="/photographer-bookings"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-semibold text-slate-800 dark:text-slate-200"
            >
              Lịch nhận chụp
            </Link>
          )}
          <Link
            to="/blogs"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-semibold text-slate-800 dark:text-slate-200"
          >
            Blogs
          </Link>

          {isAuthenticated && isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-semibold text-orange-600"
            >
              Bảng quản trị Admin
            </Link>
          )}

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            {isAuthenticated && user ? (
              <div className="space-y-2">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {user.fullName} ({user.email})
                </div>
                {isPhotographer && (
                  <Link
                    to="/photographer-profile?me=1"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-sm text-slate-600 dark:text-slate-400 py-1"
                  >
                    Hồ sơ thợ của tôi
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="block text-sm font-bold text-rose-600 py-1"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center py-2.5 bg-orange-600 text-white rounded-xl font-bold shadow-sm"
              >
                Đăng nhập / Đăng ký
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

