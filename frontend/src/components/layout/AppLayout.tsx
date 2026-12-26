import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  FolderOpen,
  FileSearch,
  ListChecks,
  ShieldCheck,
  FileText,
  Gauge,
  Users,
  CheckSquare,
  CalendarClock,
  Download,
  Settings,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Badge, Button } from "@/components/ui/Primitives";

const NAV_ITEMS = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/organization", label: "Organization Profile", icon: Building2 },
  { to: "/app/documents", label: "Document Library", icon: FolderOpen },
  { to: "/app/rfps", label: "RFP Workspace", icon: FileSearch },
  { to: "/app/requirements", label: "Requirement Explorer", icon: ListChecks },
  { to: "/app/compliance", label: "Compliance & Gaps", icon: ShieldCheck },
  { to: "/app/proposals", label: "Proposal Workspace", icon: FileText },
  { to: "/app/readiness", label: "Readiness Evaluation", icon: Gauge },
  { to: "/app/team", label: "Team Collaboration", icon: Users },
  { to: "/app/tasks", label: "Task Management", icon: CheckSquare },
  { to: "/app/deadlines", label: "Deadline Calendar", icon: CalendarClock },
  { to: "/app/exports", label: "Reports & Exports", icon: Download },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

export const AppLayout: React.FC = () => {
  const { user, organizations, activeOrg, switchOrg, logout, loadDemoIntoAccount } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const navigate = useNavigate();

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      await loadDemoIntoAccount();
      navigate("/app/dashboard");
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-border bg-card">
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <Link to="/app/dashboard" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="text-base text-foreground">GrantFlow AI</span>
        </Link>
        <button className="lg:hidden text-muted-foreground" onClick={() => setSidebarOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-border p-3">
        <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Active Organization
        </label>
        {organizations.length > 0 ? (
          <select
            value={activeOrg?.organization_id || ""}
            onChange={(e) => switchOrg(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {organizations.map((org) => (
              <option key={org.organization_id} value={org.organization_id}>
                {org.organization_name} ({org.role})
              </option>
            ))}
          </select>
        ) : (
          <Button size="sm" variant="outline" className="w-full" onClick={() => navigate("/onboarding")}>
            Create Organization
          </Button>
        )}
        {activeOrg?.is_demo && (
          <div className="mt-2">
            <Badge variant="violet" className="w-full justify-center">
              Demonstration Workspace
            </Badge>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border p-3 space-y-2">
        {!activeOrg?.is_demo && (
          <Button variant="outline" size="sm" className="w-full" loading={loadingDemo} onClick={handleLoadDemo}>
            <Sparkles className="h-3.5 w-3.5" />
            Load Demo Workspace
          </Button>
        )}
        <div className="flex items-center justify-between px-1 pt-1">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">{user?.full_name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/60 px-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-medium text-muted-foreground">
              {activeOrg ? `${activeOrg.organization_name} • ${activeOrg.role}` : "No Organization Selected"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              title="Toggle theme"
              className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
