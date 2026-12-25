import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CreditCard,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorPanel,
  PageHeader,
  ProgressBar,
} from '../components/ui.jsx';
import { cn, formatCurrency, formatDate, formatDateTime } from '../lib/utils.js';

const paymentTones = { success: 'success', pending: 'warning', failed: 'danger' };

const subscriptionTones = {
  active: 'success',
  trialing: 'warning',
  past_due: 'danger',
  cancelled: 'danger',
  expired: 'danger',
};

function periodLabel(period) {
  return period === 'yearly' ? 'year' : 'term';
}

function PlanCard({ plan, billingPeriod, periods, subscription, onChoose, loading, disabled }) {
  const price = plan.prices[billingPeriod];
  const accessDays = periods?.[billingPeriod];
  const isCurrent = subscription?.plan === plan.id;
  const isPaid = subscription?.status === 'active' && subscription?.hasAccess;
  const choosingCurrent = isCurrent && isPaid;

  return (
    <Card
      className={cn(
        'relative flex flex-col overflow-hidden p-0',
        plan.popular ? 'border-brand-300 ring-1 ring-brand-200' : undefined
      )}
    >
      {plan.popular ? (
        <div className="flex items-center justify-center gap-1.5 bg-brand-700 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
          <Sparkles className="h-3 w-3" /> Most popular
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-brand-950">
              {plan.name}
            </h2>
            <p className="mt-1 text-[12px] leading-5 text-slate-500">{plan.tagline}</p>
          </div>
          {isCurrent ? (
            <Badge tone={isPaid ? 'success' : 'brand'} dot>
              {isPaid ? 'Current plan' : 'Trial plan'}
            </Badge>
          ) : null}
        </div>

        <div className="mt-5 flex items-end gap-1.5">
          <span className="font-display text-[32px] font-bold tracking-tight text-brand-950">
            {formatCurrency(price)}
          </span>
          <span className="pb-1 text-[12px] font-medium text-slate-500">
            / {periodLabel(billingPeriod)}
          </span>
        </div>
        <p className="mt-0.5 text-[10.5px] text-slate-400">
          {accessDays
            ? `Billed once for ${accessDays} days of access`
            : 'One payment for this billing period'}
        </p>

        <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-5">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5 text-[12px] leading-5 text-slate-600">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" strokeWidth={3} />
              {feature}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-6">
          <Button
            className="w-full"
            variant={plan.popular ? 'primary' : 'secondary'}
            loading={loading}
            disabled={disabled}
            onClick={() => onChoose(plan.id)}
          >
            {choosingCurrent ? 'Renew this plan' : `Choose ${plan.name}`}
            <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="mt-2 text-center text-[10px] text-slate-400">
            {subscription?.status === 'trialing'
              ? 'Your paid period starts after checkout'
              : choosingCurrent
                ? 'Extends your current access'
                : 'Full access, no hidden fees'}
          </p>
        </div>
      </div>
    </Card>
  );
}

export default function Billing() {
  const { school, setSchool, refreshMe, trialDays, trialTerms, trialSessions } = useAuth();
  const queryClient = useQueryClient();
  const [billingPeriod, setBillingPeriod] = useState('termly');
  const [checkingOut, setCheckingOut] = useState('');

  const billingQuery = useQuery({
    queryKey: ['billing'],
    queryFn: () => api.get('/billing').then((response) => response.data),
  });

  const data = billingQuery.data;
  const currentSchool = data?.school || school;
  const subscription = currentSchool?.subscription;
  const plans = data?.plans || [];
  const periods = data?.periods || {};
  const history = data?.history || [];
  const isTrial = subscription?.status === 'trialing' && subscription?.hasAccess;
  const isActive = subscription?.status === 'active' && subscription?.hasAccess;
  const expired = Boolean(subscription) && !subscription.hasAccess;

  async function applySchool(updatedSchool) {
    if (updatedSchool) setSchool(updatedSchool);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['billing'] }),
      queryClient.invalidateQueries({ queryKey: ['overview'] }),
    ]);
    refreshMe().catch(() => {});
  }

  async function handleChoose(planId) {
    setCheckingOut(planId);
    try {
      const { data: checkout } = await api.post('/billing/checkout', {
        plan: planId,
        billingPeriod,
      });

      if (checkout.authorizationUrl) {
        window.location.assign(checkout.authorizationUrl);
      } else {
        toast.error('Paystack did not return a checkout link. Please try again.');
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCheckingOut('');
    }
  }

  if (billingQuery.isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-52 animate-pulse rounded-lg bg-slate-200/70" />
        <Card className="h-44 animate-pulse bg-slate-100/80" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="h-[420px] animate-pulse bg-slate-100/80" />
          <Card className="h-[420px] animate-pulse bg-slate-100/80" />
        </div>
      </div>
    );
  }

  if (billingQuery.isError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Subscription" />
        <ErrorPanel message={getErrorMessage(billingQuery.error)} onRetry={billingQuery.refetch} />
      </div>
    );
  }

  const totalTrialDays = subscription?.trialDurationDays || trialDays;
  const totalTrialTerms = subscription?.trialTerms || trialTerms;
  const totalTrialSessions = subscription?.trialSessions || trialSessions;
  const detailRows = [
    {
      label: isTrial ? 'Trial ends' : isActive ? 'Renews on' : 'Expired on',
      value: formatDate(
        isTrial ? subscription.trialEndsAt : subscription?.currentPeriodEnd || null
      ),
    },
    {
      label: 'Successful payments',
      value: data?.successfulPayments || 0,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Account & billing"
        title="Subscription"
        description={`Your ${totalTrialSessions}-session (${totalTrialTerms}-term, ${totalTrialDays}-day) free trial includes everything. Choose a plan when you are ready to keep full access.`}
        actions={
          <Badge tone={subscriptionTones[expired ? 'expired' : subscription?.status] || 'neutral'} dot>
            {expired ? 'Access paused' : subscription?.label || 'Trial'}
          </Badge>
        }
      />

      <Card className="relative mb-5 overflow-hidden">
        <div className="chalk-panel relative px-5 py-6 text-white sm:px-7">
          <div className="pointer-events-none absolute inset-0 auth-pattern opacity-40" />
          <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-amber-300/70 to-transparent" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-300/15 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-amber-200">
                  {isTrial
                    ? `Free trial · ${totalTrialSessions} session${
                        totalTrialSessions === 1 ? '' : 's'
                      } (${totalTrialTerms} terms)`
                    : isActive
                      ? 'Paid subscription'
                      : 'Subscription ended'}
                </span>
                <span className="text-[11px] text-white/45">
                  {subscription?.plan === 'scale' ? 'Scale plan' : 'Growth plan'}
                </span>
              </div>
              <h2 className="mt-2.5 font-display text-2xl font-bold tracking-tight sm:text-[27px]">
                {isTrial
                  ? `${subscription.trialDaysLeft} day${subscription.trialDaysLeft === 1 ? '' : 's'} left in your free trial`
                  : isActive
                    ? `Your ${subscription?.plan === 'scale' ? 'Scale' : 'Growth'} plan is active`
                    : 'Your subscription needs attention'}
              </h2>
              <p className="mt-1 max-w-xl text-[12.5px] leading-5 text-brand-100/70">
                {isTrial
                  ? `Your ${totalTrialSessions}-session (${totalTrialTerms}-term) trial unlocks every feature until ${formatDate(subscription.trialEndsAt)}. Choose a plan below before then to avoid interruption.`
                  : isActive
                    ? `You have unrestricted access until ${formatDate(subscription.currentPeriodEnd)}. Renew any time to extend.`
                    : 'Access to your school data and features is paused. Renew below to restore full access.'}
              </p>
              {isTrial ? (
                <div className="mt-4 flex items-center gap-3">
                  <ProgressBar
                    value={Math.min(
                      100,
                      ((subscription.trialDaysLeft || 0) / totalTrialDays) * 100
                    )}
                    className="h-1.5 w-40 bg-white/10 sm:w-56"
                    barClassName="bg-amber-400"
                  />
                  <span className="text-[10px] font-semibold text-white/45">
                    {totalTrialDays - (subscription.trialDaysLeft || 0)} of {totalTrialDays} days
                    used
                  </span>
                </div>
              ) : null}
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-3 rounded-2xl border border-white/10 bg-white/[0.055] px-5 py-4 text-white/80 lg:min-w-[320px]">
              {detailRows.map((row) => (
                <div key={row.label}>
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/35">
                    {row.label}
                  </p>
                  <p className="mt-0.5 text-[12.5px] font-semibold text-white">{row.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {!data?.paystackConfigured ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-5 text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-bold">Paystack checkout unavailable.</span> Subscription
            payments are disabled until Paystack is configured on the API. No alternative or
            simulated payment is available.
          </p>
        </div>
      ) : (
        <div
          className={`mb-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[12px] leading-5 ${
            data?.paystackMode === 'test'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-brand-100 bg-brand-50/70 text-brand-800'
          }`}
        >
          {data?.paystackMode === 'test' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <p>
            {data?.paystackMode === 'test' ? (
              <>
                <span className="font-bold">Paystack test mode.</span> Test transactions only; no
                real money will be charged.
              </>
            ) : (
              <>
                Payments are processed securely by Paystack in Nigerian Naira. Your subscription
                starts immediately after a successful payment.
              </>
            )}
          </p>
        </div>
      )}

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-brand-950">
            Choose your plan
          </h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Both plans include the full Kosowe platform for your whole school.
          </p>
        </div>
        <div className="flex w-fit gap-1 rounded-xl bg-slate-100 p-1">
          {[
            { value: 'termly', label: 'Per term', hint: periods.termly ? `${periods.termly} days` : '' },
            { value: 'yearly', label: 'Per year', hint: periods.yearly ? `${periods.yearly} days` : '' },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setBillingPeriod(option.value)}
              className={cn(
                'rounded-lg px-3.5 py-2 text-left transition',
                billingPeriod === option.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              )}
            >
              <span className="block text-[12px] font-bold">{option.label}</span>
              <span className="block text-[9.5px] text-slate-400">{option.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            billingPeriod={billingPeriod}
            periods={periods}
            subscription={subscription}
            onChoose={handleChoose}
            loading={checkingOut === plan.id}
            disabled={!data?.paystackConfigured}
          />
        ))}
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Payment history</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Subscription payments for your school
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <ReceiptText className="h-3.5 w-3.5" /> {history.length} record
            {history.length === 1 ? '' : 's'}
          </span>
        </div>

        {history.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Reference</th>
                  <th>Plan</th>
                  <th>Period</th>
                  <th>Gateway</th>
                  <th>Status</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {history.map((payment) => (
                  <tr key={payment.id || payment.reference}>
                    <td className="whitespace-nowrap text-[11.5px] text-slate-500">
                      {formatDateTime(payment.paidAt || payment.createdAt)}
                    </td>
                    <td className="max-w-[180px] truncate font-mono text-[10.5px] text-slate-500">
                      {payment.reference}
                    </td>
                    <td className="text-[12px] font-semibold capitalize text-slate-700">
                      {payment.plan}
                    </td>
                    <td className="text-[11.5px] capitalize text-slate-500">
                      {payment.billingPeriod}
                    </td>
                    <td>
                      <Badge tone="info">
                        {payment.gateway === 'paystack' ? 'Paystack' : 'Manual'}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={paymentTones[payment.status] || 'neutral'} dot>
                        {payment.status}
                      </Badge>
                    </td>
                    <td className="text-right text-[12px] font-bold text-slate-800">
                      {formatCurrency(payment.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={CreditCard}
            title="No payments yet"
            description="Your subscription payments will appear here once you make your first payment."
            className="py-12"
          />
        )}
      </Card>

      <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-5 text-slate-400">
        <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Need a formal invoice or a custom plan for a school group? Contact RainIO Technologies
        Limited support and we will set it up.
      </p>

    </div>
  );
}
