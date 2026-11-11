import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authService } from "../services/api";
import { Button } from "../components/atoms/Button";
import { FormField } from "../components/molecules/FormField";

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMsg("Vui lòng nhập địa chỉ email của bạn.");
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await authService.requestPasswordReset(email.trim());
      setSuccessMsg(res.message || "Mã xác thực đã được gửi về email của bạn. Vui lòng kiểm tra hộp thư!");
      setStep(2);
      setCooldown(60);
    } catch (err: any) {
      setErrorMsg(err.message || "Không thể gửi mã xác nhận. Hãy thử lại sau!");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) {
      setErrorMsg("Vui lòng nhập mã OTP xác thực.");
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg("Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Mật khẩu xác nhận không khớp.");
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await authService.resetPassword({
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      });

      alert(res.message || "Đặt lại mật khẩu thành công! Vui lòng đăng nhập với mật khẩu mới.");
      navigate("/auth");
    } catch (err: any) {
      setErrorMsg(err.message || "Đặt lại mật khẩu thất bại. Mã OTP có thể đã hết hạn.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center text-xl font-bold mx-auto">
            🔑
          </div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
            {step === 1 ? "Quên mật khẩu?" : "Nhập mã xác thực OTP"}
          </h2>
          <p className="text-xs text-slate-500">
            {step === 1
              ? "Nhập email đăng ký để nhận mã OTP khôi phục quyền truy cập tài khoản."
              : `Mã OTP gồm 6 chữ số đã được gửi tới email ${email}.`}
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            {successMsg}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <FormField
              label="Địa chỉ Email"
              type="email"
              required
              placeholder="example@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isLoading}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-md shadow-orange-600/30"
            >
              Gửi mã OTP khôi phục
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <FormField
              label="Mã xác thực OTP (6 chữ số)"
              required
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />

            <FormField
              label="Mật khẩu mới"
              type="password"
              required
              placeholder="Tối thiểu 6 ký tự"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />

            <FormField
              label="Xác nhận mật khẩu mới"
              type="password"
              required
              placeholder="Nhập lại mật khẩu mới"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isLoading}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-md shadow-orange-600/30"
            >
              Xác nhận đổi mật khẩu
            </Button>

            <div className="flex items-center justify-between text-xs pt-2">
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={handleRequestOtp}
                className="text-orange-600 font-semibold disabled:text-slate-400"
              >
                {cooldown > 0 ? `Gửi lại mã sau (${cooldown}s)` : "Gửi lại mã OTP"}
              </button>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-slate-500 hover:text-slate-800"
              >
                Đổi email khác
              </button>
            </div>
          </form>
        )}

        <div className="text-center pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <Link to="/auth" className="text-slate-500 hover:text-orange-600 font-semibold">
            ← Quay lại màn hình Đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
};

