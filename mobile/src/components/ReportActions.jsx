import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { buildReportHtml } from './ReportCard';
import { Button } from './UI';
import { colors } from '../theme';

export function ReportActions({ report, style }) {
  const { school } = useAuth();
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
        icon={<Ionicons name="share-outline" size={17} color={colors.text} />}
        style={styles.action}
      >
        Share PDF
      </Button>
      <Button
        onPress={printReport}
        loading={busy === 'print'}
        disabled={Boolean(busy)}
        icon={<Ionicons name="print-outline" size={17} color={colors.white} />}
        style={styles.action}
      >
        Print
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 9, marginTop: 14 },
  action: { flex: 1 },
});
