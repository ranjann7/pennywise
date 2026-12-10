import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Target } from 'lucide-react';
import { PennywiseLogo } from '@/components/brand/PennywiseLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useFinance } from '@/context/FinanceContext';
import { FINANCIAL_GOALS } from '@/lib/categories';

const onboardingSchema = z.object({
  full_name: z.string().min(2, 'Please enter your full name'),
  monthly_income: z.number().min(0, 'Income cannot be negative'),
  monthly_budget: z.number().min(500, 'Enter a monthly spending budget (min 500)'),
  savings_goal: z.number().min(0, 'Savings target cannot be negative'),
  currency: z.enum(['INR', 'USD', 'EUR']),
  financial_goal: z.string().min(2, 'Select a financial goal'),
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

export function OnboardingPage() {
  const { profile, completeOnboarding } = useFinance();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      full_name: profile?.full_name || '',
      monthly_income: profile?.monthly_income || 55000,
      monthly_budget: profile?.monthly_budget || 35000,
      savings_goal: profile?.savings_goal || 15000,
      currency: profile?.currency || 'INR',
      financial_goal: profile?.financial_goal || FINANCIAL_GOALS[0],
    },
  });

  const selectedCurrency = watch('currency');
  const selectedGoal = watch('financial_goal');

  const onSubmit = async (values: OnboardingValues) => {
    await completeOnboarding(values);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex justify-center">
          <PennywiseLogo size="lg" showTagline />
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-accent text-xs font-semibold">
              <Target className="h-4 w-4" />
              <span>Personalize your financial baseline</span>
            </div>
            <CardTitle className="text-xl">Tell us about your monthly plan</CardTitle>
            <CardDescription>
              Pennywise uses these targets to calculate your remaining budget, savings rate,
              and proactive overrun alerts.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input id="full_name" {...register('full_name')} />
                  {errors.full_name && (
                    <p className="text-[11px] text-rose-400">{errors.full_name.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="monthly_income">Monthly Income (₹)</Label>
                  <Input
                    id="monthly_income"
                    type="number"
                    {...register('monthly_income', { valueAsNumber: true })}
                  />
                  {errors.monthly_income && (
                    <p className="text-[11px] text-rose-400">
                      {errors.monthly_income.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="monthly_budget">Monthly Spending Budget (₹)</Label>
                  <Input
                    id="monthly_budget"
                    type="number"
                    {...register('monthly_budget', { valueAsNumber: true })}
                  />
                  {errors.monthly_budget && (
                    <p className="text-[11px] text-rose-400">
                      {errors.monthly_budget.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="savings_goal">Monthly Savings Target (₹)</Label>
                  <Input id="savings_goal" type="number" {...register('savings_goal', { valueAsNumber: true })} />
                  {errors.savings_goal && (
                    <p className="text-[11px] text-rose-400">
                      {errors.savings_goal.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Preferred Currency</Label>
                  <Select
                    value={selectedCurrency}
                    onValueChange={(v) =>
                      setValue('currency', v as 'INR' | 'USD' | 'EUR')
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INR">INR (₹) — Indian Rupee</SelectItem>
                      <SelectItem value="USD">USD ($) — US Dollar</SelectItem>
                      <SelectItem value="EUR">EUR (€) — Euro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Primary Financial Goal</Label>
                  <Select
                    value={selectedGoal}
                    onValueChange={(v) => setValue('financial_goal', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FINANCIAL_GOALS.map((goal) => (
                        <SelectItem key={goal} value={goal}>
                          {goal}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <Button type="submit" size="lg" disabled={isSubmitting}>
                  Launch Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
