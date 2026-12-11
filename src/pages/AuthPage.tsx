import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Info, Loader2 } from 'lucide-react';
import { PennywiseLogo } from '@/components/brand/PennywiseLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFinance } from '@/context/FinanceContext';
import { getGoogleRedirectError, supabase } from '@/lib/supabase';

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
  const [googleStarting, setGoogleStarting] = useState(false);
  const [googleError, setGoogleError] = useState(getGoogleRedirectError);

  const { signInWithEmail, signUpWithEmail, isSupabaseReady, googleAvailable, profile, loading } = useFinance();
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
    if (res.needsEmailConfirmation) {
      setSignupNotice('Check your email for a confirmation link before signing in.');
      return;
    }
    navigate('/onboarding');
  };

  const handleGoogle = async () => {
    if (!supabase || !googleAvailable) return;
    setGoogleError(null);
    setGoogleStarting(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: new URL('/auth', window.location.origin).href },
    });
    if (error) {
      setGoogleError(error.message);
      setGoogleStarting(false);
    }
  };

  if (!loading && profile) {
    return <Navigate to={profile.onboarding_completed ? '/dashboard' : '/onboarding'} replace />;
  }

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
              Sign in or create an account to get started.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isSupabaseReady && (
              <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-3 text-xs text-sky-300 flex items-start gap-2">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <span>Account access is temporarily unavailable. Please try again later.</span>
              </div>
            )}

            {googleAvailable && (
              <Button type="button" variant="outline" className="w-full" onClick={handleGoogle}
                disabled={googleStarting || submitting}>
                {googleStarting && <Loader2 className="h-4 w-4 animate-spin" />}
                Continue with Google
              </Button>
            )}
            {googleError && <p role="alert" className="text-xs text-rose-400">{googleError}</p>}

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

                  <Button type="submit" className="w-full" disabled={submitting || googleStarting || !isSupabaseReady}>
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

                  <Button type="submit" className="w-full" disabled={submitting || googleStarting || !isSupabaseReady}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Create Account
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

