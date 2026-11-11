import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Layout } from "./components/layout/Layout";
import {
  HomePage,
  PhotographersPage,
  PhotographerProfilePage,
  BookingPage,
  MyBookingsPage,
  PhotographerBookingsPage,
  BlogsPage,
  BlogDetailPage,
  AuthPage,
  ForgotPasswordPage,
  AdminPage,
  DesignSystemPage,
} from "./pages";

// Helper component to handle legacy html file paths (e.g. /pages/auth.html -> /auth)
const LegacyPathRedirect: React.FC = () => {
  const location = useLocation();
  const search = location.search;

  if (location.pathname.includes("auth.html")) {
    return <Navigate to={`/auth${search}`} replace />;
  }
  if (location.pathname.includes("booking.html")) {
    return <Navigate to={`/booking${search}`} replace />;
  }
  if (location.pathname.includes("photographer-profile.html")) {
    return <Navigate to={`/photographer-profile${search}`} replace />;
  }
  if (location.pathname.includes("photographers.html")) {
    return <Navigate to={`/photographers${search}`} replace />;
  }
  if (location.pathname.includes("my-bookings.html")) {
    return <Navigate to={`/my-bookings${search}`} replace />;
  }
  if (location.pathname.includes("photographer-bookings.html")) {
    return <Navigate to={`/photographer-bookings${search}`} replace />;
  }
  if (location.pathname.includes("blogs.html")) {
    return <Navigate to={`/blogs${search}`} replace />;
  }
  if (location.pathname.includes("blog-detail.html")) {
    return <Navigate to={`/blogs${search}`} replace />;
  }
  if (location.pathname.includes("forgot-password.html")) {
    return <Navigate to={`/forgot-password${search}`} replace />;
  }
  if (location.pathname.includes("admin.html")) {
    return <Navigate to={`/admin${search}`} replace />;
  }
  return <Navigate to="/" replace />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="photographers" element={<PhotographersPage />} />
            <Route path="photographers/:id" element={<PhotographerProfilePage />} />
            <Route path="photographer-profile" element={<PhotographerProfilePage />} />
            <Route path="booking" element={<BookingPage />} />
            <Route path="my-bookings" element={<MyBookingsPage />} />
            <Route path="photographer-bookings" element={<PhotographerBookingsPage />} />
            <Route path="blogs" element={<BlogsPage />} />
            <Route path="blogs/:slug" element={<BlogDetailPage />} />
            <Route path="auth" element={<AuthPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="design-system" element={<DesignSystemPage />} />

            {/* Handle legacy HTML redirects */}
            <Route path="pages/*" element={<LegacyPathRedirect />} />
            <Route path="index.html" element={<Navigate to="/" replace />} />

            {/* 404 Fallback */}
            <Route
              path="*"
              element={
                <div className="py-24 text-center space-y-4">
                  <div className="text-5xl font-black text-orange-600">404</div>
                  <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200">
                    Trang không tồn tại
                  </h2>
                  <p className="text-sm text-slate-500">
                    Đường dẫn bạn yêu cầu không khả dụng hoặc đã được di chuyển.
                  </p>
                  <a
                    href="/"
                    className="inline-block px-5 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-xs shadow-md"
                  >
                    Về Trang Chủ
                  </a>
                </div>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
