import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getUsername, setUsername } from "@/lib/user";
import { ShieldCheck } from "lucide-react";

export function LoginPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  })();

  useEffect(() => {
    if (getUsername()) navigate("/welcome", { replace: true });
  }, [navigate]);

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter a username.");
      return;
    }
    setUsername(trimmed);
    navigate("/welcome", { replace: true });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-6xl items-center px-4 py-10">
        <div className="grid w-full gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="hidden lg:flex flex-col justify-center rounded-2xl border border-border/70 bg-card/60 p-10 shadow-soft">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-primary">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-semibold">MMHMS</div>
                <div className="text-xs text-muted-foreground">Multimodal Mental Health Monitoring System</div>
              </div>
            </div>
            <div className="mt-8 text-4xl font-semibold leading-tight">
              A calm space to monitor wellbeing
            </div>
            <div className="mt-3 text-sm text-muted-foreground">
              Real-time, multimodal signals presented with care and clarity.
            </div>
          </div>

          <Card className="w-full bg-card/70 shadow-soft">
            <CardHeader>
              <div className="text-sm text-muted-foreground">
                {greeting} {name.trim() ? name.trim() : "there"}
              </div>
              <CardTitle>Welcome back</CardTitle>
              <CardDescription>Sign in to continue. (Any username/password is accepted for now.)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground">Username</div>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name" />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground">Password</div>
                <Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" type="password" />
              </div>

              {error && <div className="text-sm text-destructive">{error}</div>}

              <div className="grid gap-2">
                <Button onClick={submit} className="w-full">Continue</Button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setName("");
                    setPassword("");
                    setError(null);
                  }}
                >
                  Clear
                </Button>
              </div>

              <div className="text-xs text-muted-foreground">
                This is a local demo login. No credentials are sent to external services.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
