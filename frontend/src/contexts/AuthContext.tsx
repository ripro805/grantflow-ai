import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

export interface User {
  id: string;
  email: string;
  full_name: string;
  job_title: string;
}

export interface OrgSummary {
  id: string;
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  is_demo: boolean;
  role: string;
}

interface AuthContextType {
  user: User | null;
  organizations: OrgSummary[];
  activeOrg: OrgSummary | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    full_name: string;
    password: string;
    job_title?: string;
    organization_name?: string;
  }) => Promise<void>;
  enterDemo: () => Promise<void>;
  loadDemoIntoAccount: () => Promise<void>;
  logout: () => Promise<void>;
  switchOrg: (orgId: string) => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [organizations, setOrganizations] = useState<OrgSummary[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(() => localStorage.getItem("gf_active_org_id"));
  const [loading, setLoading] = useState(true);

  const syncSession = (data: { user: User; organizations: OrgSummary[]; access?: string; refresh?: string; active_organization_id?: string }) => {
    if (data.access) localStorage.setItem("gf_access_token", data.access);
    if (data.refresh) localStorage.setItem("gf_refresh_token", data.refresh);
    setUser(data.user);
    setOrganizations(data.organizations || []);
    const preferred = data.active_organization_id || localStorage.getItem("gf_active_org_id");
    const valid = (data.organizations || []).find((o) => o.organization_id === preferred) || data.organizations?.[0];
    if (valid) {
      localStorage.setItem("gf_active_org_id", valid.organization_id);
      setActiveOrgId(valid.organization_id);
    } else {
      localStorage.removeItem("gf_active_org_id");
      setActiveOrgId(null);
    }
  };

  const refreshMe = async () => {
    const token = localStorage.getItem("gf_access_token");
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get("/auth/me/");
      syncSession(res.data);
    } catch {
      localStorage.removeItem("gf_access_token");
      localStorage.removeItem("gf_refresh_token");
      setUser(null);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMe();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post("/auth/login/", { email, password });
    syncSession(res.data);
  };

  const register = async (payload: {
    email: string;
    full_name: string;
    password: string;
    job_title?: string;
    organization_name?: string;
  }) => {
    const res = await api.post("/auth/register/", payload);
    syncSession(res.data);
  };

  const enterDemo = async () => {
    const res = await api.post("/demo/enter/");
    syncSession(res.data);
  };

  const loadDemoIntoAccount = async () => {
    const res = await api.post("/demo/load/");
    setOrganizations(res.data.organizations || []);
    if (res.data.demo_organization_id) {
      localStorage.setItem("gf_active_org_id", res.data.demo_organization_id);
      setActiveOrgId(res.data.demo_organization_id);
    }
  };

  const logout = async () => {
    const refresh = localStorage.getItem("gf_refresh_token");
    try {
      await api.post("/auth/logout/", { refresh });
    } catch {
      // ignore
    }
    localStorage.removeItem("gf_access_token");
    localStorage.removeItem("gf_refresh_token");
    localStorage.removeItem("gf_active_org_id");
    setUser(null);
    setOrganizations([]);
    setActiveOrgId(null);
  };

  const switchOrg = (orgId: string) => {
    localStorage.setItem("gf_active_org_id", orgId);
    setActiveOrgId(orgId);
    window.location.reload();
  };

  const activeOrg = organizations.find((o) => o.organization_id === activeOrgId) || organizations[0] || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        organizations,
        activeOrg,
        loading,
        login,
        register,
        enterDemo,
        loadDemoIntoAccount,
        logout,
        switchOrg,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
