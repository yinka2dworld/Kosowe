import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import api, { getErrorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Badge, Button, Card, PageHeader } from '../components/ui.jsx';
import { formatCurrency, formatDateTime } from '../lib/utils.js';

export default function BillingVerify() {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get('reference') || searchParams.get('trxref') || '';
  const { setSchool } = useAuth();
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({
    status: reference ? 'verifying' : 'missing',
    data: null,
    message: '',
  });

  useEffect(() => {
    if (!reference) {
      setState({ status: 'missing', data: null, message: '' });
      return undefined;
    }

    let cancelled = false;
    setState({ status: 'verifying', data: null, message: '' });

    api
      .post('/billing/verify', { reference })
      .then(({ data }) => {
        if (cancelled) return;
        if (data.school) setSchool(data.school);
        queryClient.invalidateQueries({ queryKey: ['billing'] });
        queryClient.invalidateQueries({ queryKey: ['overview'] });
        setState({ status: 'success', data, message: data.message || 'Subscription activated.' });
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: 'error', data: null, message: getErrorMessage(error) });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reference, attempt, queryClient, setSchool]);

  const payment = state.data?.payment;

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Payment confirmation"
        description="We are confirming your Paystack payment and activating your subscription."
        actions={
          <Link
            to="/billing"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-500 transition hover:text-brand-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to billing
          </Link>
        }
      />

      <Card className="mx-auto max-w-xl overflow-hidden">
        {state.status === 'verifying' ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50">
              <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
            </span>
            <h2 className="mt-5 font-display text-xl font-bold text-brand-950">Verifying payment…</h2>
            <p className="mt-1.5 max-w-sm text-[13px] leading-6 text-slate-500">
              This usually takes a few seconds. Please keep this page open while we confirm the
              transaction with Paystack.
            </p>
            {reference ? (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[10.5px] text-slate-500">
                {reference}
              </p>
            ) : null}
          </div>
        ) : null}

        {state.status === 'success' ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600">
              <CheckCircle2 className="h-8 w-8" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-brand-950">
              Subscription activated
            </h2>
            <p className="mt-1.5 max-w-sm text-[13px] leading-6 text-slate-500">
              {state.message} {state.data?.alreadyProcessed ? 'This payment was already confirmed.' : ''}
            </p>

            {payment ? (
              <div className="mt-6 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Payment
                  </span>
                  <Badge tone="success" dot>
                    Success
                  </Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                      Plan
                    </p>
                    <p className="mt-0.5 text-[12.5px] font-semibold capitalize text-slate-800">
                      {payment.plan} · {payment.billingPeriod}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                      Amount
                    </p>
                    <p className="mt-0.5 text-[12.5px] font-bold text-slate-800">
                      {formatCurrency(payment.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                      Reference
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10.5px] text-slate-600">
                      {payment.reference}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                      Paid
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-semibold text-slate-700">
                      {formatDateTime(payment.paidAt || payment.createdAt)}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
              <Link to="/dashboard">
                <Button className="w-full sm:w-auto">Go to dashboard</Button>
              </Link>
              <Link to="/billing">
                <Button variant="secondary" className="w-full sm:w-auto">
                  View billing
                </Button>
              </Link>
            </div>
          </div>
        ) : null}

        {state.status === 'error' ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-rose-50 text-rose-600">
              <AlertTriangle className="h-8 w-8" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-brand-950">
              We could not confirm this payment
            </h2>
            <p className="mt-1.5 max-w-sm text-[13px] leading-6 text-slate-500">{state.message}</p>
            {reference ? (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[10.5px] text-slate-500">
                {reference}
              </p>
            ) : null}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>
                <RotateCcw className="h-4 w-4" /> Try again
              </Button>
              <Link to="/billing">
                <Button className="w-full sm:w-auto">
                  <CreditCard className="h-4 w-4" /> Back to billing
                </Button>
              </Link>
            </div>
            <p className="mt-5 text-[11px] leading-5 text-slate-400">
              If you were charged and this persists, contact RainIO Technologies Limited support
              with the payment reference above.
            </p>
          </div>
        ) : null}

        {state.status === 'missing' ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-amber-50 text-amber-600">
              <AlertTriangle className="h-8 w-8" />
            </span>
            <h2 className="mt-5 font-display text-xl font-bold text-brand-950">
              No payment reference found
            </h2>
            <p className="mt-1.5 max-w-sm text-[13px] leading-6 text-slate-500">
              This page is used after returning from Paystack. Start a checkout from the billing page
              and you will be brought back here automatically.
            </p>
            <Link to="/billing" className="mt-6">
              <Button>
                <CreditCard className="h-4 w-4" /> Go to billing
              </Button>
            </Link>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
