import { useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { useBootstrap } from '../../lib/hooks';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  ProgressBar,
  Screen,
  SearchInput,
  Segmented,
  SelectField,
  StackHeader,
  StatTile,
} from '../../components/UI';
import {
  classLabel,
  formatDate,
  fullName,
  money,
  plural,
} from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const invoiceTones = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
  void: 'neutral',
};

export default function FeesScreen({ embedded = false }) {
  useTheme();
  const navigation = useNavigation();
  const bootstrap = useBootstrap();
  const [termId, setTermId] = useState('');
  const [classId, setClassId] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!termId && bootstrap.data?.current?.term?.id) {
      setTermId(bootstrap.data.current.term.id);
    }
  }, [termId, bootstrap.data]);

  useEffect(() => {
    const timeout = setTimeout(() => setSearchQuery(search.trim()), 350);
    return () => clearTimeout(timeout);
  }, [search]);

  const terms = bootstrap.data?.terms || [];
  const classes = bootstrap.data?.classes || [];

  const termOptions = useMemo(() => {
    const sessionMap = Object.fromEntries(
      (bootstrap.data?.sessions || []).map((session) => [String(session.id), session.name])
    );
    return terms.map((term) => ({
      value: term.id,
      label: [
        term.name,
        term.session?.name || sessionMap[String(term.session)] || '',
      ]
        .filter(Boolean)
        .join(' · '),
    }));
  }, [terms, bootstrap.data]);

  const summary = useQuery({
    queryKey: ['fee-summary', termId, classId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (termId) params.set('termId', termId);
      if (classId !== 'all') params.set('classId', classId);
      return api.get(`/fees/summary?${params.toString()}`);
    },
    enabled: bootstrap.isSuccess,
  });

  const invoices = useQuery({
    queryKey: ['invoices', termId, classId, status, searchQuery],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '50' });
      if (termId) params.set('termId', termId);
      if (classId !== 'all') params.set('classId', classId);
      if (status !== 'all') params.set('status', status);
      if (searchQuery) params.set('search', searchQuery);
      return api.get(`/fees/invoices?${params.toString()}`);
    },
    enabled: bootstrap.isSuccess,
  });

  const refreshControl = (
    <RefreshControl
      refreshing={invoices.isRefetching || summary.isRefetching}
      onRefresh={() => {
        bootstrap.refetch();
        summary.refetch();
        invoices.refetch();
      }}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  const feeSummary = summary.data?.summary;
  const items = invoices.data?.items || [];
  const selectedTerm = summary.data?.term;

  return (
    <Screen refreshControl={refreshControl}>
      {embedded ? (
        <PageHeader
          eyebrow="Finance"
          title="Fees"
          description="Invoices, payments and collection health — per term and class."
          action={
            <Button
              size="sm"
              onPress={() => navigation.navigate('InvoiceCreate')}
              icon={<Ionicons name="add" size={16} color={colors.white} />}
            >
              New invoice
            </Button>
          }
        />
      ) : (
        <StackHeader
          title="Fees"
          subtitle="Invoices, payments and collection health."
          right={
            <Button
              size="sm"
              onPress={() => navigation.navigate('InvoiceCreate')}
              icon={<Ionicons name="add" size={16} color={colors.white} />}
            >
              New
            </Button>
          }
        />
      )}

      {bootstrap.isLoading ? <LoadingState label="Loading finance setup…" /> : null}
      {bootstrap.isError ? (
        <ErrorState message={getErrorMessage(bootstrap.error)} onRetry={bootstrap.refetch} />
      ) : null}

      {bootstrap.data ? (
        <>
          <Card style={styles.filters}>
            <SelectField
              label="Term"
              value={termId}
              options={termOptions}
              onChange={(value) => {
                setTermId(value);
                setStatus('all');
              }}
              placeholder="All terms"
            />
            <SelectField
              label="Class"
              value={classId}
              options={[
                { value: 'all', label: 'All classes' },
                ...classes.map((klass) => ({
                  value: klass.id,
                  label: klass.name,
                  description: plural(klass.studentCount || 0, 'student'),
                })),
              ]}
              onChange={setClassId}
              style={{ marginBottom: 0 }}
            />
          </Card>

          {summary.isLoading ? <LoadingState label="Adding up the term…" /> : null}
          {summary.isError ? (
            <ErrorState
              message={getErrorMessage(summary.error)}
              onRetry={summary.refetch}
            />
          ) : null}

          {feeSummary ? (
            <Card style={styles.overview}>
              <View style={styles.overviewHeader}>
                <View style={styles.flex}>
                  <Text style={styles.overviewEyebrow}>
                    {selectedTerm?.name || 'All terms'}
                    {classId !== 'all'
                      ? ` · ${classes.find((klass) => klass.id === classId)?.name || 'Class'}`
                      : ''}
                  </Text>
                  <Text style={styles.overviewTitle}>
                    {feeSummary.collectionRate || 0}% collected
                  </Text>
                </View>
                <Badge toneName="brand" dot>
                  {plural(feeSummary.invoiceCount || 0, 'invoice')}
                </Badge>
              </View>
              <ProgressBar value={feeSummary.collectionRate || 0} style={{ marginTop: 10 }} />
              <View style={styles.moneyRow}>
                <View style={styles.moneyBlock}>
                  <Text style={styles.moneyLabel}>Billed</Text>
                  <Text style={styles.moneyValue}>{money(feeSummary.billed)}</Text>
                </View>
                <View style={styles.moneyBlock}>
                  <Text style={styles.moneyLabel}>Collected</Text>
                  <Text style={[styles.moneyValue, { color: colors.success }]}>
                    {money(feeSummary.collected)}
                  </Text>
                </View>
                <View style={styles.moneyBlock}>
                  <Text style={styles.moneyLabel}>Outstanding</Text>
                  <Text style={[styles.moneyValue, { color: colors.danger }]}>
                    {money(feeSummary.outstanding)}
                  </Text>
                </View>
              </View>
            </Card>
          ) : null}

          <View style={styles.statsGrid}>
            <StatTile
              label="Unpaid"
              value={feeSummary?.status?.unpaid?.count || 0}
              hint={money(feeSummary?.status?.unpaid?.amount)}
              icon="alert-circle-outline"
              toneName="danger"
              style={styles.stat}
            />
            <StatTile
              label="Part paid"
              value={feeSummary?.status?.partial?.count || 0}
              hint={money(feeSummary?.status?.partial?.amount)}
              icon="pie-chart-outline"
              toneName="warning"
              style={styles.stat}
            />
            <StatTile
              label="Fully paid"
              value={feeSummary?.status?.paid?.count || 0}
              hint={money(feeSummary?.status?.paid?.amount)}
              icon="checkmark-circle-outline"
              toneName="success"
              style={styles.stat}
            />
            <StatTile
              label="Voided"
              value={feeSummary?.status?.void?.count || 0}
              hint="Excluded from totals"
              icon="ban-outline"
              toneName="neutral"
              style={styles.stat}
            />
          </View>

          <Text style={styles.sectionLabel}>Invoice register</Text>
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search student name or admission number…"
          />
          <Segmented
            options={[
              { value: 'all', label: 'All' },
              { value: 'unpaid', label: 'Unpaid' },
              { value: 'partial', label: 'Partial' },
              { value: 'paid', label: 'Paid' },
              { value: 'void', label: 'Void' },
            ]}
            value={status}
            onChange={setStatus}
            style={{ marginTop: 10 }}
          />

          <View style={styles.list}>
            {invoices.isLoading ? <LoadingState label="Loading invoices…" /> : null}
            {invoices.isError ? (
              <ErrorState
                message={getErrorMessage(invoices.error)}
                onRetry={invoices.refetch}
              />
            ) : null}

            {!invoices.isLoading && !invoices.isError && !items.length ? (
              <Card>
                <EmptyState
                  icon="receipt-outline"
                  title="No invoices found"
                  description="Create an invoice for a class or a single student to start collecting fees."
                  action={
                    <Button
                      size="sm"
                      onPress={() => navigation.navigate('InvoiceCreate')}
                    >
                      Create invoice
                    </Button>
                  }
                />
              </Card>
            ) : null}

            {items.map((invoice) => {
              const balance = Math.max(0, invoice.total - invoice.amountPaid);
              return (
                <Card
                  key={invoice.id}
                  style={styles.invoiceCard}
                  onPress={() =>
                    navigation.navigate('InvoiceDetail', { invoiceId: invoice.id })
                  }
                >
                  <View style={styles.invoiceHeader}>
                    <View style={styles.flex}>
                      <Text style={styles.invoiceStudent} numberOfLines={1}>
                        {fullName(invoice.student) || 'Student'}
                      </Text>
                      <Text style={styles.invoiceMeta} numberOfLines={1}>
                        {invoice.student?.admissionNo
                          ? `${invoice.student.admissionNo} · `
                          : ''}
                        {classLabel(invoice.student?.class)}
                      </Text>
                    </View>
                    <Badge toneName={invoiceTones[invoice.status] || 'neutral'} dot>
                      {invoice.status}
                    </Badge>
                  </View>

                  <Text style={styles.invoiceTitle} numberOfLines={1}>
                    {invoice.title}
                  </Text>

                  <View style={styles.invoiceFooter}>
                    <View style={styles.invoiceAmounts}>
                      <Text style={styles.invoiceTotal}>{money(invoice.total)}</Text>
                      <Text style={styles.invoiceBalance}>
                        {invoice.status === 'void'
                          ? 'Voided'
                          : balance > 0
                            ? `${money(balance)} outstanding`
                            : 'Fully paid'}
                      </Text>
                    </View>
                    <View style={styles.invoiceDate}>
                      <Text style={styles.invoiceDateLabel}>
                        {invoice.dueDate ? 'Due' : 'Created'}
                      </Text>
                      <Text style={styles.invoiceDateValue}>
                        {formatDate(invoice.dueDate || invoice.createdAt)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
                  </View>
                </Card>
              );
            })}
          </View>

          {invoices.data?.pagination && invoices.data.pagination.total > items.length ? (
            <Text style={styles.paginationNote}>
              Showing {items.length} of {invoices.data.pagination.total} invoices. Search or filter
              to narrow the list.
            </Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  filters: { padding: 14 },
  overview: { marginTop: 10, padding: 14 },
  overviewHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  overviewEyebrow: {
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.brand700,
  },
  overviewTitle: {
    marginTop: 3,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 23,
    letterSpacing: -0.6,
    color: colors.text,
  },
  moneyRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  moneyBlock: { flex: 1 },
  moneyLabel: {
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  moneyValue: {
    marginTop: 2,
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.text,
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  stat: { width: '48.6%' },
  sectionLabel: {
    marginTop: 20,
    marginBottom: 9,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 15,
    letterSpacing: -0.2,
    color: colors.text,
  },
  list: { marginTop: 12, gap: 8 },
  invoiceCard: { padding: 13, borderRadius: radius.md + 2 },
  invoiceHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  invoiceStudent: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  invoiceMeta: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    color: colors.muted,
  },
  invoiceTitle: {
    marginTop: 8,
    fontFamily: fonts.semibold,
    fontSize: 11.5,
    color: colors.muted,
  },
  invoiceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 9,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  invoiceAmounts: { flex: 1 },
  invoiceTotal: { fontFamily: fonts.display, fontWeight: '700', fontSize: 14, color: colors.text },
  invoiceBalance: { marginTop: 1, fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
  invoiceDate: { alignItems: 'flex-end' },
  invoiceDateLabel: {
    fontFamily: fonts.bold,
    fontSize: 7.5,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  invoiceDateValue: { marginTop: 1, fontFamily: fonts.medium, fontSize: 9.5, color: colors.muted },
  paginationNote: {
    marginTop: 10,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
    color: colors.subtle,
  },
}));
