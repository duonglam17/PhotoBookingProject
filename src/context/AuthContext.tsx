import React, { createContext, useContext, useState, useEffect } from "react";
import type { User, UserRole } from "../types";
import { authService } from "../services/api";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUser: (updatedFields: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => {
    return typeof window !== "undefined" ? localStorage.getItem("token") : null;
  });

  const [user, setUser] = useState<User | null>(() => {
    if (typeof window === "undefined") return null;
    const storedToken = localStorage.getItem("token");
    const storedRole = localStorage.getItem("userRole") as UserRole | null;
    const storedId = localStorage.getItem("userId");
    const storedName = localStorage.getItem("userFullName");
    const storedEmail = localStorage.getItem("userEmail") || "";

    if (storedToken && storedRole) {
      return {
        id: storedId ? Number(storedId) : undefined,
        userId: storedId ? Number(storedId) : undefined,
        fullName: storedName || "Người dùng",
        email: storedEmail,
        role: storedRole,
      };
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem("token", newToken);
    localStorage.setItem("userRole", newUser.role);
    if (newUser.id || newUser.userId) {
      localStorage.setItem("userId", String(newUser.id || newUser.userId));
    }
    if (newUser.fullName) {
      localStorage.setItem("userFullName", newUser.fullName);
    }
    if (newUser.email) {
      localStorage.setItem("userEmail", newUser.email);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userId");
    localStorage.removeItem("userFullName");
    localStorage.removeItem("userEmail");
    sessionStorage.removeItem("selectedPhotographerId");
  };

  const updateUser = (updatedFields: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      if (updated.fullName) localStorage.setItem("userFullName", updated.fullName);
      return updated;
    });
  };

  useEffect(() => {
    const handleLogoutEvent = () => {
      logout();
    };
    window.addEventListener("auth:logout", handleLogoutEvent);
    return () => window.removeEventListener("auth:logout", handleLogoutEvent);
  }, []);

  useEffect(() => {
    const verifyAuth = async () => {
      const storedToken = localStorage.getItem("token");
      if (!storedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await authService.getCurrentUser();
        if (res && res.user) {
          const u: User = {
            id: res.user.id || res.user.userId,
            userId: res.user.id || res.user.userId,
            fullName: res.user.fullName,
            email: res.user.email || localStorage.getItem("userEmail") || "",
            role: res.user.role,
            photographerId: res.user.photographerId,
          };
          setUser(u);
          localStorage.setItem("userRole", u.role);
          if (u.fullName) localStorage.setItem("userFullName", u.fullName);
        }
      } catch (err) {
        // If token verification fails, clear auth
        console.warn("Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
      } finally {
        setIsLoading(false);
      }
    };

    verifyAuth();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

