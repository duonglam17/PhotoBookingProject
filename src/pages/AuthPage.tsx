import React, { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { authService, uploadService } from "../services/api";
import { Button } from "../components/atoms/Button";
import { FormField } from "../components/molecules/FormField";

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [activeTab, setActiveTab] = useState<"login" | "client-register" | "photographer-register">("login");

  // Login form state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Client Register state
  const [clientFullName, setClientFullName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientPassword, setClientPassword] = useState("");
  const [clientConfirmPassword, setClientConfirmPassword] = useState("");
  const [loadingClientReg, setLoadingClientReg] = useState(false);
  const [clientRegError, setClientRegError] = useState<string | null>(null);

  // Photographer Register state
  const [photoFullName, setPhotoFullName] = useState("");
  const [photoDob, setPhotoDob] = useState("");
  const [photoEmail, setPhotoEmail] = useState("");
  const [photoPhone, setPhotoPhone] = useState("");
  const [photoPassword, setPhotoPassword] = useState("");
  const [photoConfirmPassword, setPhotoConfirmPassword] = useState("");
  const [photoLocation, setPhotoLocation] = useState("");
  const [photoExperience, setPhotoExperience] = useState("");
  const [photoEquipment, setPhotoEquipment] = useState("");
  const [photoPortfolioUrl, setPhotoPortfolioUrl] = useState("");
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [loadingPhotoReg, setLoadingPhotoReg] = useState(false);
  const [photoRegStatus, setPhotoRegStatus] = useState<string | null>(null);
  const [photoRegError, setPhotoRegError] = useState<string | null>(null);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingLogin(true);
    setLoginError(null);

    try {
      const res = await authService.login({
        email: loginEmail.trim(),
        password: loginPassword,
      });

      if (res && res.token && res.user) {
        login(res.token, {
          id: res.user.id,
          userId: res.user.id,
          fullName: res.user.fullName,
          email: loginEmail.trim(),
          role: res.user.role,
          photographerId: res.user.photographerId,
        });

        // Redirect appropriately
        const from = (location.state as any)?.from?.pathname;
        if (from) {
          navigate(from);
        } else if (res.user.role === "admin") {
          navigate("/admin");
        } else if (res.user.role === "photographer") {
          navigate("/photographer-bookings");
        } else {
          navigate("/");
        }
      }
    } catch (err: any) {
      setLoginError(err.message || "Email hoặc mật khẩu không chính xác.");
    } finally {
      setLoadingLogin(false);
    }
  };

  // Handle Client Register
  const handleClientRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clientPassword !== clientConfirmPassword) {
      setClientRegError("Mật khẩu xác nhận không khớp!");
      return;
    }

    setLoadingClientReg(true);
    setClientRegError(null);

    try {
      const res = await authService.register({
        fullName: clientFullName.trim(),
        email: clientEmail.trim(),
        phone: clientPhone.trim(),
        password: clientPassword,
        role: "client",
      });

      alert(res.message || "Đăng ký thành công! Bạn có thể đăng nhập ngay bây giờ.");
      setActiveTab("login");
      setLoginEmail(clientEmail.trim());
    } catch (err: any) {
      setClientRegError(err.message || "Đăng ký thất bại. Vui lòng thử lại!");
    } finally {
      setLoadingClientReg(false);
    }
  };

  // Handle File selection for photographer
  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 12) {
      alert("Chỉ được chọn tối đa 12 ảnh.");
      return;
    }
    setPhotoFiles(files);
    const urls = files.map((f) => URL.createObjectURL(f));
    setPhotoPreviews(urls);
  };

  // Handle Photographer Register
  const handlePhotographerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (photoPassword !== photoConfirmPassword) {
      setPhotoRegError("Mật khẩu xác nhận không khớp!");
      return;
    }
    if (photoFiles.length === 0) {
      setPhotoRegError("Vui lòng chọn từ 1 đến 12 ảnh đại diện cho tay máy của bạn!");
      return;
    }

    setLoadingPhotoReg(true);
    setPhotoRegError(null);
    setPhotoRegStatus("Đang tải ảnh mẫu lên hệ thống...");

    try {
      const uploadedUrls: string[] = [];
      for (const file of photoFiles) {
        const url = await uploadService.uploadImage(file);
        uploadedUrls.push(url);
      }

      setPhotoRegStatus("Đang khởi tạo hồ sơ nhiếp ảnh gia...");

      const res = await authService.register({
        fullName: photoFullName.trim(),
        dob: photoDob || undefined,
        email: photoEmail.trim(),
        phone: photoPhone.trim(),
        password: photoPassword,
        location: photoLocation.trim(),
        experience: photoExperience.trim(),
        equipment: photoEquipment.trim(),
        portfolioUrl: photoPortfolioUrl.trim() || undefined,
        photoUrls: uploadedUrls,
        role: "photographer",
      });

      alert(res.message || "Đăng ký hồ sơ thợ ảnh thành công! Vui lòng đăng nhập.");
      setActiveTab("login");
      setLoginEmail(photoEmail.trim());
    } catch (err: any) {
      setPhotoRegError(err.message || "Đăng ký thất bại.");
    } finally {
      setLoadingPhotoReg(false);
      setPhotoRegStatus(null);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-orange-50/40 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-6">
        {/* Brand Icon & Heading */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white font-black text-2xl mx-auto shadow-md shadow-orange-500/20">
            P
          </div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
            {activeTab === "login"
              ? "Chào mừng trở lại!"
              : activeTab === "client-register"
              ? "Tạo tài khoản Khách hàng"
              : "Gia nhập làm Nhiếp ảnh gia"}
          </h2>
          <p className="text-xs text-slate-500">
            {activeTab === "login"
              ? "Đăng nhập để theo dõi lịch chụp và trao đổi cùng nhiếp ảnh gia."
              : "Điền thông tin bên dưới để bắt đầu trải nghiệm tại Pdun.Foto."}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("login")}
            className={`flex-1 py-2 rounded-lg transition-all ${
              activeTab === "login"
                ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("client-register")}
            className={`flex-1 py-2 rounded-lg transition-all ${
              activeTab === "client-register"
                ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Khách hàng
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("photographer-register")}
            className={`flex-1 py-2 rounded-lg transition-all ${
              activeTab === "photographer-register"
                ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Thợ ảnh
          </button>
        </div>

        {/* 1. Login Tab */}
        {activeTab === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <FormField
              label="Email"
              type="email"
              required
              placeholder="example@gmail.com"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
            />

            <FormField
              label="Mật khẩu"
              type="password"
              required
              placeholder="••••••••"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-400">
                <input type="checkbox" className="rounded text-orange-600 focus:ring-orange-500" />
                <span>Ghi nhớ đăng nhập</span>
              </label>
              <Link to="/forgot-password" className="text-orange-600 font-bold hover:underline">
                Quên mật khẩu?
              </Link>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold">
                {loginError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loadingLogin}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-md shadow-orange-600/30"
            >
              Đăng nhập ngay
            </Button>
          </form>
        )}

        {/* 2. Client Register Tab */}
        {activeTab === "client-register" && (
          <form onSubmit={handleClientRegister} className="space-y-3.5">
            <FormField
              label="Họ và tên *"
              required
              placeholder="Nguyễn Văn A"
              value={clientFullName}
              onChange={(e) => setClientFullName(e.target.value)}
            />

            <FormField
              label="Địa chỉ Email *"
              type="email"
              required
              placeholder="name@example.com"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
            />

            <FormField
              label="Số điện thoại *"
              type="tel"
              required
              placeholder="0912345678"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
            />

            <FormField
              label="Mật khẩu *"
              type="password"
              required
              placeholder="Tối thiểu 6 ký tự"
              value={clientPassword}
              onChange={(e) => setClientPassword(e.target.value)}
            />

            <FormField
              label="Xác nhận mật khẩu *"
              type="password"
              required
              placeholder="Nhập lại mật khẩu"
              value={clientConfirmPassword}
              onChange={(e) => setClientConfirmPassword(e.target.value)}
            />

            {clientRegError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold">
                {clientRegError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loadingClientReg}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-md shadow-orange-600/30"
            >
              Đăng ký tài khoản Khách
            </Button>
          </form>
        )}

        {/* 3. Photographer Register Tab */}
        {activeTab === "photographer-register" && (
          <form onSubmit={handlePhotographerRegister} className="space-y-3.5">
            <FormField
              label="Họ và tên thợ ảnh *"
              required
              placeholder="Lê Hoàng Long"
              value={photoFullName}
              onChange={(e) => setPhotoFullName(e.target.value)}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Ngày sinh *"
                type="date"
                required
                value={photoDob}
                onChange={(e) => setPhotoDob(e.target.value)}
              />
              <FormField
                label="Khu vực hoạt động *"
                required
                placeholder="Hà Nội, TP.HCM..."
                value={photoLocation}
                onChange={(e) => setPhotoLocation(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Email *"
                type="email"
                required
                placeholder="long@example.com"
                value={photoEmail}
                onChange={(e) => setPhotoEmail(e.target.value)}
              />
              <FormField
                label="Số điện thoại *"
                type="tel"
                required
                placeholder="0901234567"
                value={photoPhone}
                onChange={(e) => setPhotoPhone(e.target.value)}
              />
            </div>

            <FormField
              label="Số năm kinh nghiệm *"
              required
              placeholder="3 năm chụp ảnh cưới, sự kiện..."
              value={photoExperience}
              onChange={(e) => setPhotoExperience(e.target.value)}
            />

            <FormField
              label="Thiết bị máy ảnh & ống kính *"
              required
              placeholder="Sony A7 IV, Lens 85mm f/1.4..."
              value={photoEquipment}
              onChange={(e) => setPhotoEquipment(e.target.value)}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Mật khẩu *"
                type="password"
                required
                placeholder="••••••••"
                value={photoPassword}
                onChange={(e) => setPhotoPassword(e.target.value)}
              />
              <FormField
                label="Xác nhận mật khẩu *"
                type="password"
                required
                placeholder="••••••••"
                value={photoConfirmPassword}
                onChange={(e) => setPhotoConfirmPassword(e.target.value)}
              />
            </div>

            {/* Photos Upload */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">
                Tải lên ảnh mẫu Portfolio (1 - 12 ảnh) *
              </label>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handlePhotoFileChange}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100 cursor-pointer"
              />

              {photoPreviews.length > 0 && (
                <div className="grid grid-cols-4 gap-2 mt-2">
                  {photoPreviews.map((src, i) => (
                    <img key={i} src={src} alt="Preview" className="w-full h-14 object-cover rounded-lg" />
                  ))}
                </div>
              )}
            </div>

            {photoRegStatus && (
              <p className="text-xs font-semibold text-orange-600 animate-pulse">{photoRegStatus}</p>
            )}

            {photoRegError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold">
                {photoRegError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loadingPhotoReg}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-md shadow-orange-600/30"
            >
              Gửi hồ sơ đăng ký thợ ảnh
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

