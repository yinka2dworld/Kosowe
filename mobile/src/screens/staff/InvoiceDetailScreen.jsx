import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  Input,
  KeyValue,
  LoadingState,
  ProgressBar,
  Screen,
  SectionHeader,
  SelectField,
  Sheet,
  StackHeader,
} from '../../components/UI';
import {
  classLabel,
  formatDate,
  formatDateTime,
  fullName,
  money,
  statusLabel,
} from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const invoiceTones = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
  void: 'neutral',
};

const methods = [
  { value: 'cash', label: 'Cash' },
  { value: 'transfer', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
  { value: 'paystack', label: 'Paystack' },
  { value: 'other', label: 'Other' },
];

function PaymentSheet({ visible, onClose, invoice, onDone }) {
  const { run, pending } = useAction();
  const balance = Math.max(0, (invoice?.total || 0) - (invoice?.amountPaid || 0));
  const [form, setForm] = useState({
    amount: String(balance || ''),
    method: 'cash',
    reference: '',
    note: '',
  });

  useEffect(() => {
    if (visible) {
      setForm({
        amount: String(Math.max(0, (invoice?.total || 0) - (invoice?.amountPaid || 0)) || ''),
        method: 'cash',
        reference: '',
        note: '',
      });
    }
  }, [visible, invoice]);

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function submit() {
    const amount = Number(form.amount);
    if (!amount || amount <= 0 || amount > balance) return;
    const result = await run(
      () =>
        api.post(`/fees/invoices/${invoice.id}/payments`, {
          amount,
          method: form.method,
          reference: form.reference.trim() || undefined,
          note: form.note.trim() || undefined,
        }),
      {
        success: 'Payment recorded.',
        invalidate: [
          ['invoice', invoice.id],
          ['invoices'],
          ['fee-summary'],
          ['student'],
          ['overview'],
        ],
      }
    );
    if (result) {
      onDone?.();
      onClose();
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Record a payment"
      description={`Outstanding balance: ${money(balance)}`}
      footer={
        <>
          <Button variant="secondary" onPress={onClose} disabled={pending} style={{ flex: 1 }}>
            Cancel
          </Button>
          <Button
            onPress={submit}
            loading={pending}
            disabled={!Number(form.amount) || Number(form.amount) > balance}
            style={{ flex: 1.4 }}
          >
            Record payment
          </Button>
        </>
      }
    >
      <Input
        label="Amount received (₦) *"
        value={form.amount}
        onChangeText={update('amount')}
        keyboardType="number-pad"
        placeholder="0"
      />
      <SelectField
        label="Method"
        value={form.method}
        options={methods}
        onChange={update('method')}
      />
      <Input
        label="Reference"
        value={form.reference}
        onChangeText={update('reference')}
        placeholder="Transfer reference or receipt number"
        autoCapitalize="characters"
      />
      <Input
        label="Note"
        value={form.note}
        onChangeText={update('note')}
        placeholder="Optional note for the finance record"
        multiline
      />
    </Sheet>
  );
}

export default function InvoiceDetailScreen() {
  useTheme();
  const route = useRoute();
  const navigation = useNavigation();
  const { run, pending } = useAction();
  const { invoiceId } = route.params || {};
  const [paymentOpen, setPaymentOpen] = useState(false);

  const detail = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: () => api.get(`/fees/invoices/${invoiceId}`),
    enabled: Boolean(invoiceId),
  });

  const invoice = detail.data?.invoice;
  const balance = invoice ? Math.max(0, invoice.total - invoice.amountPaid) : 0;
  const paidPercent = invoice?.total
    ? Math.min(100, Math.round((invoice.amountPaid / invoice.total) * 100))
    : 0;

  const payments = useMemo(
    () =>
      [...(invoice?.payments || [])].sort(
        (a, b) => new Date(b.paidAt || b.createdAt) - new Date(a.paidAt || a.createdAt)
      ),
    [invoice]
  );

  const refreshControl = (
    <RefreshControl
      refreshing={detail.isRefetching}
      onRefresh={detail.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  function confirmVoid() {
    Alert.alert(
      'Void this invoice?',
      'Voided invoices are kept for audit but excluded from fee totals. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Void invoice',
          style: 'destructive',
          onPress: () =>
            run(() => api.post(`/fees/invoices/${invoiceId}/void`), {
              success: 'Invoice voided.',
              invalidate: [
                ['invoice', invoiceId],
                ['invoices'],
                ['fee-summary'],
                ['student'],
                ['overview'],
              ],
            }),
        },
      ]
    );
  }

  function confirmDelete() {
    Alert.alert(
      'Delete this invoice?',
      'Only invoices without payments can be deleted. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await run(() => api.delete(`/fees/invoices/${invoiceId}`), {
              success: 'Invoice deleted.',
              invalidate: [
                ['invoices'],
                ['fee-summary'],
                ['student'],
                ['overview'],
              ],
              onSuccess: () => navigation.goBack(),
            });
          },
        },
      ]
    );
  }

  if (detail.isLoading) {
    return (
      <Screen refreshControl={refreshControl}>
        <StackHeader title="Invoice" />
        <LoadingState label="Loading invoice…" />
      </Screen>
    );
  }

  if (detail.isError || !invoice) {
    return (
      <Screen refreshControl={refreshControl}>
        <StackHeader title="Invoice" />
        <ErrorState message={getErrorMessage(detail.error)} onRetry={detail.refetch} />
      </Screen>
    );
  }

  return (
    <Screen refreshControl={refreshControl}>
      <StackHeader
        title={invoice.title}
        subtitle={
          invoice.status === 'void'
            ? 'Voided invoice · kept for audit'
            : `${money(balance)} outstanding`
        }
        right={
          <Badge toneName={invoiceTones[invoice.status] || 'neutral'} dot>
            {invoice.status}
          </Badge>
        }
      />

      <Card style={styles.hero} padded={false}>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <Text style={styles.heroTitle}>{invoice.title}</Text>
            <Text style={styles.heroMeta}>
              {invoice.term?.name || 'Term'}
              {invoice.student?.admissionNo ? ` · ${invoice.student.admissionNo}` : ''}
            </Text>
          </View>
          <Text style={styles.heroAmount}>{money(invoice.total)}</Text>
        </View>
        <View style={styles.heroProgress}>
          <View style={styles.progressLabels}>
            <Text style={styles.progressLabel}>
              Paid {money(invoice.amountPaid)} · {paidPercent}%
            </Text>
            <Text style={styles.progressLabel}>
              Balance {money(balance)}
            </Text>
          </View>
          <ProgressBar
            value={paidPercent}
            color={invoice.status === 'paid' ? colors.success : colors.brand500}
            style={{ marginTop: 7 }}
          />
        </View>
        <View style={styles.heroActions}>
          <Button
            size="sm"
            onPress={() => setPaymentOpen(true)}
            disabled={invoice.status === 'void' || balance <= 0}
            style={{ flex: 1 }}
            icon={<Ionicons name="cash-outline" size={15} color={colors.white} />}
          >
            Record payment
          </Button>
          {invoice.status !== 'void' && invoice.amountPaid === 0 ? (
            <Button
              size="sm"
              variant="secondary"
              onPress={confirmVoid}
              disabled={pending}
              style={{ flex: 1 }}
            >
              Void
            </Button>
          ) : null}
          {invoice.amountPaid === 0 ? (
            <Button
              size="sm"
              variant="ghost"
              onPress={confirmDelete}
              disabled={pending}
              textStyle={{ color: colors.danger }}
              style={{ flex: 0.7 }}
            >
              Delete
            </Button>
          ) : null}
        </View>
      </Card>

      <SectionHeader title="Student" />
      <Card>
        <View style={styles.studentRow}>
          <Avatar person={invoice.student} size={46} />
          <View style={styles.flex}>
            <Text style={styles.studentName}>{fullName(invoice.student) || 'Student'}</Text>
            <Text style={styles.studentMeta}>
              {invoice.student?.admissionNo || 'No admission number'} ·{' '}
              {invoice.class?.name || classLabel(invoice.student?.class)}
            </Text>
          </View>
        </View>
        <Divider />
        <View style={styles.twoCols}>
          <KeyValue
            label="Guardian"
            value={invoice.student?.guardian?.name}
            style={styles.col}
          />
          <KeyValue
            label="Guardian phone"
            value={invoice.student?.guardian?.phone}
            style={styles.col}
          />
        </View>
        <KeyValue label="Due date" value={formatDate(invoice.dueDate)} />
        <KeyValue label="Created" value={formatDateTime(invoice.createdAt)} />
      </Card>

      <SectionHeader title="Fee breakdown" subtitle={`${invoice.items?.length || 0} item(s)`} />
      <Card padded={false}>
        {(invoice.items || []).map((item, index) => (
          <View
            key={`${item.name}-${index}`}
            style={[styles.itemRow, index > 0 && styles.rowBorder]}
          >
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.itemAmount}>{money(item.amount)}</Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{money(invoice.total)}</Text>
        </View>
      </Card>

      <SectionHeader
        title="Payment history"
        subtitle={`${payments.length} payment${payments.length === 1 ? '' : 's'} recorded`}
      />
      {payments.length ? (
        <Card padded={false}>
          {payments.map((payment, index) => (
            <View
              key={payment._id || `${payment.amount}-${index}`}
              style={[styles.paymentRow, index > 0 && styles.rowBorder]}
            >
              <View style={styles.paymentIcon}>
                <Ionicons name="cash-outline" size={16} color={colors.success} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.paymentAmount}>{money(payment.amount)}</Text>
                <Text style={styles.paymentMeta}>
                  {statusLabel(payment.method)} ·{' '}
                  {formatDateTime(payment.paidAt || payment.createdAt)}
                </Text>
                {payment.reference ? (
                  <Text style={styles.paymentReference}>Ref: {payment.reference}</Text>
                ) : null}
                {payment.recordedBy ? (
                  <Text style={styles.paymentReference}>
                    Recorded by {fullName(payment.recordedBy)}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </Card>
      ) : (
        <Card>
          <View style={styles.emptyPayments}>
            <Ionicons name="receipt-outline" size={22} color={colors.subtle} />
            <Text style={styles.emptyText}>
              No payments yet. Record the first payment when it is received.
            </Text>
          </View>
        </Card>
      )}

      {invoice.status === 'void' ? (
        <View style={styles.voidNote}>
          <Ionicons name="ban-outline" size={16} color={colors.muted} />
          <Text style={styles.voidText}>
            This invoice is void and excluded from fee totals. It is kept for audit.
          </Text>
        </View>
      ) : null}

      <PaymentSheet
        visible={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        invoice={invoice}
        onDone={detail.refetch}
      />
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  hero: { padding: 0, overflow: 'hidden' },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 15,
    backgroundColor: colors.chalk,
  },
  heroTitle: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 16,
    color: colors.white,
    letterSpacing: -0.2,
  },
  heroMeta: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 10,
    color: 'rgba(216,239,226,0.6)',
  },
  heroAmount: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 20,
    letterSpacing: -0.5,
    color: colors.white,
  },
  heroProgress: { padding: 14, paddingBottom: 4 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  progressLabel: { fontFamily: fonts.semibold, fontSize: 9.5, color: colors.muted },
  heroActions: {
    flexDirection: 'row',
    gap: 7,
    padding: 12,
    paddingTop: 8,
    flexWrap: 'wrap',
  },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  studentName: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
  studentMeta: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10, color: colors.muted },
  twoCols: { flexDirection: 'row' },
  col: { flex: 1 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  itemName: { flex: 1, fontFamily: fonts.medium, fontSize: 12, color: colors.text },
  itemAmount: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  totalLabel: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  totalValue: { fontFamily: fonts.display, fontWeight: '700', fontSize: 17, color: colors.text },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  paymentIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentAmount: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },
  paymentMeta: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    color: colors.muted,
    textTransform: 'capitalize',
  },
  paymentReference: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 9,
    color: colors.subtle,
  },
  emptyPayments: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 260,
  },
  voidNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 14,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  voidText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.muted,
  },
}));
