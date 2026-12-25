import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../lib/api';
import { buildClassReportHtml, buildReportHtml } from './ReportCard';
import { Button } from './UI';
import { createThemedStyles } from '../theme';

export function ReportActions({ report, style }) {
  const { school } = useAuth();
  const { colors: themeColors } = useTheme();
  const { show } = useToast();
  const [busy, setBusy] = useState('');

  async function sharePdf() {
    if (!report) return;
    setBusy('share');
    try {
      const { uri } = await Print.printToFileAsync({
        html: buildReportHtml(report, school),
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share report card',
          UTI: 'com.adobe.pdf',
        });
      } else {
        show(`PDF saved to ${uri}`, 'success');
      }
    } catch (error) {
      show(error?.message || 'Could not create the report card PDF.', 'error');
    } finally {
      setBusy('');
    }
  }

  async function printReport() {
    if (!report) return;
    setBusy('print');
    try {
      await Print.printAsync({ html: buildReportHtml(report, school) });
    } catch (error) {
      show(error?.message || 'Printing is not available on this device.', 'error');
    } finally {
      setBusy('');
    }
  }

  return (
    <View style={[styles.row, style]}>
      <Button
        variant="secondary"
        onPress={sharePdf}
        loading={busy === 'share'}
        disabled={Boolean(busy)}
        icon={<Ionicons name="share-outline" size={17} color={themeColors.text} />}
        style={styles.action}
      >
        Share PDF
      </Button>
      <Button
        onPress={printReport}
        loading={busy === 'print'}
        disabled={Boolean(busy)}
        icon={<Ionicons name="print-outline" size={17} color={themeColors.white} />}
        style={styles.action}
      >
        Print
      </Button>
    </View>
  );
}

export function ClassReportActions({ classId, termId, disabled = false, style }) {
  const { school } = useAuth();
  const { colors: themeColors } = useTheme();
  const { show } = useToast();
  const [busy, setBusy] = useState('');

  async function getHtml() {
    const params = new URLSearchParams({ classId, termId });
    const data = await api.get(`/results/class-report?${params.toString()}`);
    if (!data.reports?.length) throw new Error('No class reports are available to export.');
    return buildClassReportHtml(data.reports, school);
  }

  async function sharePdf() {
    setBusy('share');
    try {
      const { uri } = await Print.printToFileAsync({ html: await getHtml() });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share class reports',
          UTI: 'com.adobe.pdf',
        });
      } else {
        show(`PDF saved to ${uri}`, 'success');
      }
    } catch (error) {
      show(error?.message || 'Could not create the class report PDF.', 'error');
    } finally {
      setBusy('');
    }
  }

  async function printReports() {
    setBusy('print');
    try {
      await Print.printAsync({ html: await getHtml() });
    } catch (error) {
      show(error?.message || 'Printing is not available on this device.', 'error');
    } finally {
      setBusy('');
    }
  }

  return (
    <View style={[styles.row, style]}>
      <Button
        variant="secondary"
        onPress={sharePdf}
        loading={busy === 'share'}
        disabled={disabled || Boolean(busy) || !classId || !termId}
        icon={<Ionicons name="share-outline" size={17} color={themeColors.text} />}
        style={styles.action}
      >
        Share class PDF
      </Button>
      <Button
        onPress={printReports}
        loading={busy === 'print'}
        disabled={disabled || Boolean(busy) || !classId || !termId}
        icon={<Ionicons name="print-outline" size={17} color={themeColors.white} />}
        style={styles.action}
      >
        Print class reports
      </Button>
    </View>
  );
}

const styles = createThemedStyles(() => ({
  row: { flexDirection: 'row', gap: 9, marginTop: 14 },
  action: { flex: 1 },
}));
