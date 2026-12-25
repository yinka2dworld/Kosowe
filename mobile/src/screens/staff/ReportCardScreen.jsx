import { useQuery } from '@tanstack/react-query';
import { StyleSheet } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { ReportCardView } from '../../components/ReportCard';
import { ReportActions } from '../../components/ReportActions';
import { createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

import {
  Card,
  ErrorState,
  LoadingState,
  Screen,
  StackHeader,
} from '../../components/UI';

export default function ReportCardScreen() {
  useTheme();
  const route = useRoute();
  const { studentId, studentName, termId } = route.params || {};

  const report = useQuery({
    queryKey: ['report', studentId, termId || 'current'],
    queryFn: () =>
      api.get(`/results/report/${studentId}${termId ? `?termId=${termId}` : ''}`),
    enabled: Boolean(studentId),
  });

  return (
    <Screen>
      <StackHeader
        title={studentName ? `Report card — ${studentName.split(' ')[0]}` : 'Report card'}
        subtitle="Published scores only · class position included"
      />

      {report.isLoading ? <LoadingState label="Building the report card…" /> : null}
      {report.isError ? (
        <ErrorState message={getErrorMessage(report.error)} onRetry={report.refetch} />
      ) : null}

      {report.data ? (
        <>
          <Card style={styles.card}>
            <ReportCardView report={report.data} />
          </Card>
          <ReportActions report={report.data} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  card: { padding: 16 },
}));
