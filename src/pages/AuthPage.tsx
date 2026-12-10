import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, FlaskConical, Info, Loader2 } from 'lucide-react';
import { PennywiseLogo } from '@/components/brand/PennywiseLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFinance } from '@/context/FinanceContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signupSchema = loginSchema.extend({
  fullName: z.string().min(2, 'Enter your full name'),
});

type LoginValues = z.infer<typeof loginSchema>;
type SignupValues = z.infer<typeof signupSchema>;

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const [tab, setTab] = useState<'login' | 'signup'>(initialTab);
  const [serverError, setServerError] = useState<string | null>(null);
  const [signupNotice, setSignupNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { signInWithEmail, signUpWithEmail, enterDemoMode, isSupabaseReady } = useFinance();
  const navigate = useNavigate();

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const signupForm = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  const handleLogin = async (values: LoginValues) => {
    setServerError(null);
    setSubmitting(true);
    const res = await signInWithEmail(values);
    setSubmitting(false);
    if (res.error) {
      setServerError(res.error);
      return;
    }
    navigate('/dashboard');
  };

  const handleSignup = async (values: SignupValues) => {
    setServerError(null);
    setSignupNotice(null);
    setSubmitting(true);
    const res = await signUpWithEmail(values);
    setSubmitting(false);
    if (res.error) {
      setServerError(res.error);
      return;
    }
    setSignupNotice(
      'Account created! If email confirmation is enabled in Supabase, check your inbox or proceed if auto-signed in.'
    );
    navigate('/onboarding');
  };

  const handleDemo = () => {
    enterDemoMode();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link to="/">
            <PennywiseLogo size="lg" showTagline />
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Welcome to Pennywise</CardTitle>
            <CardDescription>
              Sign in with your account or launch the pre-populated demo immediately.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isSupabaseReady && (
              <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-3 text-xs text-sky-300 flex items-start gap-2">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Demo Mode Ready:</span> Supabase keys are
                  not configured in <code>.env.local</code> yet. Click{' '}
                  <strong>Explore Live Demo</strong> below to test all features right away.
                </div>
              </div>
            )}

            <Tabs value={tab} onValueChange={(v) => setTab(v as 'login' | 'signup')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Log In</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form
                  onSubmit={loginForm.handleSubmit(handleLogin)}
                  className="space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="aarav@example.com"
                      {...loginForm.register('email')}
                    />
                    {loginForm.formState.errors.email && (
                      <p className="text-[11px] text-rose-400">
                        {loginForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-password">Password</Label>
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      {...loginForm.register('password')}
                    />
                    {loginForm.formState.errors.password && (
                      <p className="text-[11px] text-rose-400">
                        {loginForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  {serverError && (
                    <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-400">
                      {serverError}
                    </p>
                  )}

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Log In
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form
                  onSubmit={signupForm.handleSubmit(handleSignup)}
                  className="space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name">Full Name</Label>
                    <Input
                      id="signup-name"
                      placeholder="Aarav Sharma"
                      {...signupForm.register('fullName')}
                    />
                    {signupForm.formState.errors.fullName && (
                      <p className="text-[11px] text-rose-400">
                        {signupForm.formState.errors.fullName.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="aarav@example.com"
                      {...signupForm.register('email')}
                    />
                    {signupForm.formState.errors.email && (
                      <p className="text-[11px] text-rose-400">
                        {signupForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      placeholder="Minimum 6 characters"
                      {...signupForm.register('password')}
                    />
                    {signupForm.formState.errors.password && (
                      <p className="text-[11px] text-rose-400">
                        {signupForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  {serverError && (
                    <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-400">
                      {serverError}
                    </p>
                  )}
                  {signupNotice && (
                    <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-400">
                      {signupNotice}
                    </p>
                  )}

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Create Account
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border-subtle" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-bg-card px-2 text-text-muted">Or explore instantly</span>
              </div>
            </div>

            <Button variant="secondary" className="w-full" onClick={handleDemo}>
              <FlaskConical className="h-4 w-4 text-amber-400" />
              Explore Live Demo (67 Sample Txns)
              <ArrowRight className="h-4 w-4 ml-auto" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

