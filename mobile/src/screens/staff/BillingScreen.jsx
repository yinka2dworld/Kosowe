import { useMemo, useState } from 'react';
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  InfoBanner,
  LoadingState,
  ProgressBar,
  Screen,
  SectionHeader,
  Segmented,
  StackHeader,
} from '../../components/UI';
import {
  formatDate,
  formatDateTime,
  money,
  statusLabel,
} from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const paymentTones = {
  success: 'success',
  pending: 'warning',
  failed: 'danger',
};

const subscriptionTones = {
  active: 'success',
  trialing: 'warning',
  past_due: 'danger',
  cancelled: 'danger',
  expired: 'danger',
};

function planLabel(plan) {
  return statusLabel(plan);
}

export default function BillingScreen() {
  useTheme();
  const { school, setSchool, refreshMe, trialDays, trialTerms, trialSessions } = useAuth();
  const { show } = useToast();
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState('termly');
  const [busyPlan, setBusyPlan] = useState('');

  const billing = useQuery({
    queryKey: ['billing'],
    queryFn: () => api.get('/billing'),
  });

  const refreshControl = (
    <RefreshControl
      refreshing={billing.isRefetching}
      onRefresh={() => {
        billing.refetch();
        refreshMe().catch(() => {});
      }}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  const data = billing.data;
  const subscription = data?.school?.subscription || school?.subscription;
  const plans = data?.plans || [];

  const trialProgress = useMemo(() => {
    if (!subscription?.trialEndsAt) return 0;
    return Math.max(
      0,
      Math.min(
        100,
        ((subscription.trialDaysLeft || 0) /
          (subscription.trialDurationDays || trialDays || 270)) *
          100
      )
    );
  }, [subscription, trialDays]);

  const periodProgress = useMemo(() => {
    if (!subscription?.currentPeriodEnd) return 0;
    const total = subscription.billingPeriod === 'yearly' ? 365 : 90;
    return Math.max(0, Math.min(100, ((subscription.periodDaysLeft || 0) / total) * 100));
  }, [subscription]);

  function applyActivation(response) {
    if (response?.school) setSchool(response.school);
    queryClient.invalidateQueries({ queryKey: ['billing'] });
    queryClient.invalidateQueries({ queryKey: ['overview'] });
    queryClient.invalidateQueries({ queryKey: ['school'] });
    refreshMe().catch(() => {});
  }

  async function verify(reference) {
    try {
      const response = await api.post('/billing/verify', { reference });
      applyActivation(response);
      show(response.message || 'Subscription activated.', 'success');
    } catch (error) {
      show(
        `${getErrorMessage(error)} If you paid successfully, reopen Billing and contact RainIO Technologies Limited support with reference ${reference}.`,
        'error'
      );
    } finally {
      billing.refetch();
    }
  }

  async function checkout(plan) {
    setBusyPlan(plan.id);
    try {
      const response = await api.post('/billing/checkout', {
        plan: plan.id,
        billingPeriod: period,
      });

      await WebBrowser.openBrowserAsync(response.authorizationUrl, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        toolbarColor: colors.chalk,
        controlsColor: colors.white,
      });
      await verify(response.reference);
    } catch (error) {
      show(getErrorMessage(error), 'error');
    } finally {
      setBusyPlan('');
    }
  }

  const statusTone = subscriptionTones[subscription?.status] || 'neutral';
  const renewalLabel =
    subscription?.status === 'trialing'
      ? `${subscription.trialDaysLeft || 0} day${
          subscription.trialDaysLeft === 1 ? '' : 's'
        } left in your ${trialSessions}-session (${trialTerms}-term) free trial`
      : subscription?.hasAccess
        ? `${subscription.periodDaysLeft || 0} day${
            subscription.periodDaysLeft === 1 ? '' : 's'
          } left in this period`
        : 'Subscription needs attention';

  return (
    <Screen refreshControl={refreshControl}>
      <StackHeader
        title="Billing"
        subtitle="Manage your Kosowe subscription and payment history."
      />

      {billing.isLoading ? <LoadingState label="Loading billing details…" /> : null}
      {billing.isError ? (
        <ErrorState message={getErrorMessage(billing.error)} onRetry={billing.refetch} />
      ) : null}

      {data ? (
        <>
          <Card style={styles.current} padded={false}>
            <View style={styles.currentTop}>
              <View style={styles.flex}>
                <Text style={styles.currentEyebrow}>CURRENT SUBSCRIPTION</Text>
                <Text style={styles.currentPlan}>
                  {planLabel(subscription?.plan)} plan
                </Text>
                <Text style={styles.currentSchool}>{data.school?.name}</Text>
              </View>
              <Badge toneName={statusTone} dot>
                {subscription?.status === 'trialing' ? 'Trial' : subscription?.label || 'Active'}
              </Badge>
            </View>

            <View style={styles.currentBody}>
              <View style={styles.progressLabels}>
                <Text style={styles.progressTitle}>{renewalLabel}</Text>
                <Text style={styles.progressMeta}>
                  {subscription?.status === 'trialing'
                    ? subscription?.trialEndsAt
                      ? `Ends ${formatDate(subscription.trialEndsAt)}`
                      : ''
                    : subscription?.currentPeriodEnd
                      ? `Renews ${formatDate(subscription.currentPeriodEnd)}`
                      : ''}
                </Text>
              </View>
              <ProgressBar
                value={
                  subscription?.status === 'trialing' ? trialProgress : periodProgress
                }
                color={
                  subscription?.status === 'trialing' ? colors.warning : colors.brand500
                }
                style={{ marginTop: 9 }}
              />
              <View style={styles.currentMeta}>
                <Text style={styles.currentMetaLabel}>
                  Billing: {statusLabel(subscription?.billingPeriod || 'termly')}
                </Text>
                <Text style={styles.currentMetaLabel}>
                  {data.successfulPayments || 0} successful payment
                  {data.successfulPayments === 1 ? '' : 's'}
                </Text>
              </View>
              {subscription?.status === 'trialing' ? (
                <Text style={styles.trialNote}>
                  Free trial: {trialSessions} full session
                  {trialSessions === 1 ? '' : 's'} ({trialTerms} terms,{' '}
                  {subscription.trialDurationDays || trialDays} days) · all modules unlocked
                </Text>
              ) : null}
            </View>
          </Card>

          {!subscription?.hasAccess ? (
            <InfoBanner
              toneName="danger"
              icon="lock-closed"
              title="Your school is paused"
              style={{ marginTop: 12 }}
            >
              Access to your school data is paused. Choose a plan below to restore full
              access.
            </InfoBanner>
          ) : null}

          <SectionHeader title="Choose a plan" subtitle="Simple pricing in Nigerian naira" />
          <Segmented
            options={[
              { value: 'termly', label: 'Per term' },
              { value: 'yearly', label: 'Per year · save 10%' },
            ]}
            value={period}
            onChange={setPeriod}
          />

          <View style={styles.planList}>
            {plans.map((plan) => {
              const price = plan.prices?.[period];
              const popular = plan.popular;
              return (
                <Card
                  key={plan.id}
                  style={[styles.planCard, popular && styles.planPopular]}
                >
                  <View style={styles.planHeader}>
                    <View style={styles.flex}>
                      <View style={styles.planTitleRow}>
                        <Text style={styles.planName}>{plan.name}</Text>
                        {popular ? (
                          <Badge toneName="warning" dot>
                            Most popular
                          </Badge>
                        ) : null}
                      </View>
                      <Text style={styles.planTagline}>{plan.tagline}</Text>
                    </View>
                    <View style={styles.planPriceBlock}>
                      <Text style={styles.planPrice}>{money(price)}</Text>
                      <Text style={styles.planPeriod}>
                        per {period === 'yearly' ? 'year' : 'term'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.featureList}>
                    {(plan.features || []).map((feature) => (
                      <View key={feature} style={styles.featureRow}>
                        <Ionicons
                          name="checkmark-circle"
                          size={15}
                          color={colors.brand600}
                        />
                        <Text style={styles.featureText}>{feature}</Text>
                      </View>
                    ))}
                  </View>

                  <Button
                    variant={popular ? 'primary' : 'secondary'}
                    loading={busyPlan === plan.id}
                    disabled={Boolean(busyPlan) || !data.paystackConfigured}
                    onPress={() => checkout(plan)}
                    style={{ marginTop: 13 }}
                  >
                    {subscription?.plan === plan.id && subscription?.hasAccess
                      ? `Renew ${plan.name}`
                      : `Choose ${plan.name}`}
                  </Button>
                </Card>
              );
            })}
          </View>

          <InfoBanner
            toneName={
              !data.paystackConfigured || data.paystackMode === 'test' ? 'warning' : 'brand'
            }
            icon={
              !data.paystackConfigured
                ? 'flask'
                : data.paystackMode === 'test'
                  ? 'warning'
                  : 'shield-checkmark'
            }
            title={
              !data.paystackConfigured
                ? 'Paystack checkout unavailable'
                : data.paystackMode === 'test'
                  ? 'Paystack test mode'
                  : 'Secure Paystack checkout'
            }
            style={{ marginTop: 14 }}
          >
            {!data.paystackConfigured
              ? 'Subscription payments are disabled until Paystack is configured on the API. No alternative or simulated payment is available.'
              : data.paystackMode === 'test'
                ? 'This uses Paystack test keys. Test transactions only; no real money will be charged.'
                : 'Payments are processed by Paystack. You will return to Kosowe after payment to confirm the subscription.'}
          </InfoBanner>

          <SectionHeader title="Payment history" />
          {data.history?.length ? (
            <Card padded={false}>
              {data.history.map((payment, index) => (
                <View
                  key={payment.reference || index}
                  style={[styles.historyRow, index > 0 && styles.historyBorder]}
                >
                  <View style={styles.historyIcon}>
                    <Ionicons
                      name={
                        payment.status === 'success'
                          ? 'checkmark'
                          : payment.status === 'failed'
                            ? 'close'
                            : 'time-outline'
                      }
                      size={15}
                      color={
                        payment.status === 'success'
                          ? colors.success
                          : payment.status === 'failed'
                            ? colors.danger
                            : colors.warning
                      }
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.historyTitle}>
                      {planLabel(payment.plan)} · {statusLabel(payment.billingPeriod)}
                    </Text>
                    <Text style={styles.historyMeta}>
                      {formatDateTime(payment.paidAt || payment.createdAt)} ·{' '}
                      {payment.gateway === 'paystack' ? 'Paystack' : 'Manual'}
                    </Text>
                    {payment.reference ? (
                      <Text style={styles.historyRef}>{payment.reference}</Text>
                    ) : null}
                  </View>
                  <View style={styles.historyRight}>
                    <Text style={styles.historyAmount}>{money(payment.amount)}</Text>
                    <Badge toneName={paymentTones[payment.status] || 'neutral'}>
                      {payment.status}
                    </Badge>
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <Card>
              <EmptyState
                icon="card-outline"
                title="No payments yet"
                description="Your subscription payments will appear here once you choose a plan."
                style={{ paddingVertical: 22 }}
              />
            </Card>
          )}

          <Text style={styles.footer}>
            Kosowe by RainIO Technologies Limited · Payments secured by Paystack
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  current: { overflow: 'hidden' },
  currentTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 16,
    backgroundColor: colors.chalk,
  },
  currentEyebrow: {
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 1.2,
    color: 'rgba(216,239,226,0.55)',
  },
  currentPlan: {
    marginTop: 4,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 21,
    letterSpacing: -0.5,
    color: colors.white,
  },
  currentSchool: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: 'rgba(216,239,226,0.6)',
  },
  currentBody: { padding: 14 },
  progressLabels: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  progressTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 11.5, color: colors.text },
  progressMeta: { fontFamily: fonts.regular, fontSize: 9, color: colors.subtle, textAlign: 'right' },
  currentMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 9,
  },
  currentMetaLabel: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
  trialNote: {
    marginTop: 9,
    fontFamily: fonts.medium,
    fontSize: 9.5,
    lineHeight: 14,
    color: colors.brand700,
  },
  planList: { gap: 10, marginTop: 12 },
  planCard: { padding: 15 },
  planPopular: { borderColor: colors.brand400, backgroundColor: colors.brand50 },
  planHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  planTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  planName: { fontFamily: fonts.display, fontWeight: '700', fontSize: 17, color: colors.text },
  planTagline: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.muted,
  },
  planPriceBlock: { alignItems: 'flex-end' },
  planPrice: { fontFamily: fonts.display, fontWeight: '700', fontSize: 18, letterSpacing: -0.4, color: colors.text },
  planPeriod: { fontFamily: fonts.regular, fontSize: 8.5, color: colors.subtle },
  featureList: { marginTop: 11, gap: 6 },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  featureText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.muted,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  historyBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyTitle: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.text },
  historyMeta: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 9,
    lineHeight: 13,
    color: colors.muted,
  },
  historyRef: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 8.5,
    color: colors.subtle,
  },
  historyRight: { alignItems: 'flex-end', gap: 4 },
  historyAmount: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.text },
  footer: {
    marginTop: 20,
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.subtle,
  },
}));
