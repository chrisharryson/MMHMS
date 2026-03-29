import { NavLink, Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { useState } from "react";
import { Activity, BarChart3, FileText, Settings, TimerReset, User, Menu, X, LogOut, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";
import { clearUsername, getUsername } from "@/lib/user";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const nav = [
  { to: "/welcome", label: "Welcome", icon: Activity },
  { to: "/live", label: "Live", icon: Activity },
  { to: "/upload", label: "Upload", icon: UploadCloud },
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/sessions", label: "History", icon: TimerReset },
  { to: "/reports", label: "Reports", icon: FileText },
];

function NavItem({ to, label, icon: Icon }: { to: string; label: string; icon: any }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2 rounded-full px-3 py-2 text-sm transition",
          isActive
            ? "bg-primary/15 text-foreground"
            : "text-muted-foreground hover:bg-secondary/30 hover:text-foreground"
        )
      }
    >
      <Icon className="h-4 w-4" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

export function AppShell() {
  const username = getUsername() || "Guest";
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const hideGreeting = location.pathname === "/login" || location.pathname === "/welcome";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border/40 bg-card/50 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4">
          <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <div className="p-2 bg-primary/10 rounded-lg">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="font-semibold text-foreground">MMHMS</div>
              <div className="text-xs text-muted-foreground">Multimodal Mental Health Monitoring System</div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-2">
            {nav.map((n) => (
              <Button key={n.to} asChild variant="ghost" size="sm" className="gap-2">
                <Link to={n.to}>
                  <n.icon className="w-4 h-4" />
                  {n.label}
                </Link>
              </Button>
            ))}

            <div className="relative py-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2">
                    <Settings className="w-4 h-4" />
                    Settings
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="text-sm">
                    Signed in as <span className="font-semibold text-foreground">{username}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuLabel>Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/settings" className="cursor-pointer w-full flex items-center">
                      <Settings className="mr-2 h-4 w-4" />
                      <span>Preferences</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/reports" className="cursor-pointer w-full flex items-center">
                      <FileText className="mr-2 h-4 w-4" />
                      <span>Reports</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive cursor-pointer"
                    onClick={() => {
                      clearUsername();
                      navigate("/login", { replace: true });
                    }}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </nav>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen((v) => !v)}>
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </Button>
          </div>
        </div>

          {/* Mobile Navigation */}
        {mobileOpen ? (
          <div className="md:hidden border-t border-border/20 bg-card/80 backdrop-blur-sm p-4 space-y-2">
            <div className="rounded-full border border-border/60 bg-secondary/20 px-3 py-1 text-sm text-muted-foreground">
              Signed in as <span className="font-semibold text-foreground">{username}</span>
            </div>
            {nav.map((n) => (
              <Button key={n.to} asChild variant="ghost" size="sm" className="w-full justify-start gap-2">
                <Link to={n.to} onClick={() => setMobileOpen(false)}>
                  <n.icon className="w-4 h-4" />
                  {n.label}
                </Link>
              </Button>
            ))}
            <Button asChild variant="ghost" size="sm" className="w-full justify-start gap-2">
              <Link to="/settings" onClick={() => setMobileOpen(false)}>
                <Settings className="w-4 h-4" />
                Settings
              </Link>
            </Button>
            <Button
              onClick={() => {
                clearUsername();
                navigate("/login", { replace: true });
                setMobileOpen(false);
              }}
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 text-destructive hover:text-destructive"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </Button>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6">
        {!hideGreeting ? (
          <div className="mb-4 rounded-2xl border border-border/60 bg-card/60 px-4 py-3 text-sm text-muted-foreground">
            Hey <span className="font-semibold text-foreground">{username}</span> — glad you’re here.
          </div>
        ) : null}
        <Outlet />
      </main>
    </div>
  );
}
