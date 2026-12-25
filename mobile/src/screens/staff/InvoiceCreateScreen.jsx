import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { api } from '../../lib/api';
import { useBootstrap } from '../../lib/hooks';
import { useAction } from '../../lib/useAction';
import {
  Button,
  Card,
  EmptyState,
  InfoBanner,
  Input,
  Screen,
  SearchInput,
  SectionHeader,
  Segmented,
  SelectField,
  StackHeader,
} from '../../components/UI';
import { classLabel, fullName, money } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

function newItem() {
  return { name: '', amount: '' };
}

export default function InvoiceCreateScreen() {
  useTheme();
  const navigation = useNavigation();
  const bootstrap = useBootstrap();
  const { run, pending } = useAction();
  const [title, setTitle] = useState('');
  const [targetType, setTargetType] = useState('class');
  const [classId, setClassId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [termId, setTermId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState([{ name: 'Tuition', amount: '' }]);
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const timeout = setTimeout(() => setSearchQuery(search.trim()), 350);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (!classId && bootstrap.data?.classes?.length) {
      setClassId(bootstrap.data.classes[0].id);
    }
    if (!termId && bootstrap.data?.current?.term?.id) {
      setTermId(bootstrap.data.current.term.id);
    }
  }, [bootstrap.data, classId, termId]);

  const students = useQuery({
    queryKey: ['students', 'invoice-picker', searchQuery],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '100', status: 'active' });
      if (searchQuery) params.set('search', searchQuery);
      return api.get(`/students?${params.toString()}`);
    },
    enabled: targetType === 'student',
  });

  const classes = bootstrap.data?.classes || [];

  const termOptions = useMemo(() => {
    const sessionMap = Object.fromEntries(
      (bootstrap.data?.sessions || []).map((session) => [String(session.id), session.name])
    );
    return (bootstrap.data?.terms || []).map((term) => ({
      value: term.id,
      label: [
        term.name,
        term.session?.name || sessionMap[String(term.session)] || '',
      ]
        .filter(Boolean)
        .join(' · '),
    }));
  }, [bootstrap.data]);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [items]
  );

  function updateItem(index, field) {
    return (value) =>
      setItems((previous) =>
        previous.map((item, itemIndex) =>
          itemIndex === index ? { ...item, [field]: value } : item
        )
      );
  }

  function addItem() {
    setItems((previous) => [...previous, newItem()]);
  }

  function removeItem(index) {
    setItems((previous) =>
      previous.length === 1 ? previous : previous.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  async function submit() {
    const cleanItems = items
      .map((item) => ({ name: item.name.trim(), amount: Number(item.amount) || 0 }))
      .filter((item) => item.name && item.amount > 0);

    const payload = {
      title: title.trim(),
      items: cleanItems,
      termId: termId || undefined,
      dueDate: dueDate.trim() || undefined,
    };
    if (targetType === 'class') payload.classId = classId;
    else payload.studentId = studentId;

    const result = await run(() => api.post('/fees/invoices', payload), {
      success: 'Invoice created.',
      invalidate: [['invoices'], ['fee-summary'], ['student'], ['overview']],
    });
    if (result) navigation.goBack();
  }

  const canSubmit =
    title.trim().length >= 2 &&
    items.some((item) => item.name.trim() && Number(item.amount) > 0) &&
    (targetType === 'class' ? Boolean(classId) : Boolean(studentId));

  return (
    <Screen>
      <StackHeader
        title="New invoice"
        subtitle="Bill a whole class or a single student for this term."
      />

      {bootstrap.isLoading ? <Text style={styles.loading}>Loading classes…</Text> : null}

      <Card>
        <Text style={styles.sectionLabel}>Invoice details</Text>
        <Input
          label="Title *"
          value={title}
          onChangeText={setTitle}
          placeholder="Enter invoice title"
          autoCapitalize="words"
        />
        <SelectField
          label="Term"
          value={termId}
          options={termOptions}
          onChange={setTermId}
          placeholder="Current term"
        />
        <Input
          label="Due date"
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="YYYY-MM-DD (optional)"
          keyboardType="numbers-and-punctuation"
          hint="Leave blank if there is no fixed deadline."
        />
      </Card>

      <SectionHeader title="Who is being billed?" />
      <Segmented
        options={[
          { value: 'class', label: 'A whole class' },
          { value: 'student', label: 'One student' },
        ]}
        value={targetType}
        onChange={(value) => {
          setTargetType(value);
          setStudentId('');
        }}
      />

      {targetType === 'class' ? (
        <Card style={{ marginTop: 10 }}>
          <SelectField
            label="Class *"
            value={classId}
            options={classes.map((klass) => ({
              value: klass.id,
              label: klass.name,
              description: `${klass.studentCount || 0} active students`,
            }))}
            onChange={setClassId}
            style={{ marginBottom: 0 }}
          />
          <Text style={styles.hint}>
            Every active student in this class receives the invoice. Students who already have an
            invoice with the same title this term are skipped.
          </Text>
        </Card>
      ) : (
        <Card style={{ marginTop: 10 }}>
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search for a student…"
          />
          {students.isLoading ? (
            <Text style={styles.loading}>Searching students…</Text>
          ) : null}
          <View style={styles.studentList}>
            {(students.data?.items || []).map((student) => {
              const selected = String(student.id) === String(studentId);
              return (
                <Pressable
                  key={student.id}
                  onPress={() => setStudentId(student.id)}
                  style={({ pressed }) => [
                    styles.studentRow,
                    selected && styles.studentRowActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.studentName}>{fullName(student)}</Text>
                    <Text style={styles.studentMeta}>
                      {student.admissionNo} · {classLabel(student.class)}
                    </Text>
                  </View>
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={selected ? colors.brand700 : colors.subtle}
                  />
                </Pressable>
              );
            })}
            {!students.isLoading && !(students.data?.items || []).length ? (
              <EmptyState
                icon="people-outline"
                title="No students found"
                description="Try a different search, or admit the student first."
                style={{ paddingVertical: 20 }}
              />
            ) : null}
          </View>
          <Text style={styles.hint}>
            Only active students appear here. Create the student under Students first if they are
            missing.
          </Text>
        </Card>
      )}

      <SectionHeader
        title="Fee items"
        subtitle="Add each charge so the invoice is clear"
        action={
          <Button size="sm" variant="soft" onPress={addItem}>
            Add item
          </Button>
        }
      />

      <Card style={styles.itemsCard}>
        {items.map((item, index) => (
          <View key={index} style={[styles.itemRow, index > 0 && styles.itemBorder]}>
            <View style={styles.itemFields}>
              <Input
                label={index === 0 ? 'Item name' : `Item ${index + 1}`}
                value={item.name}
                onChangeText={updateItem(index, 'name')}
                placeholder="Enter item name"
                style={styles.itemName}
              />
              <Input
                label="Amount (₦)"
                value={item.amount}
                onChangeText={updateItem(index, 'amount')}
                placeholder="0"
                keyboardType="number-pad"
                style={styles.itemAmount}
              />
            </View>
            {items.length > 1 ? (
              <Pressable
                onPress={() => removeItem(index)}
                hitSlop={8}
                style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
              >
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
              </Pressable>
            ) : null}
          </View>
        ))}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Invoice total</Text>
          <Text style={styles.totalValue}>{money(total)}</Text>
        </View>
      </Card>

      <InfoBanner toneName="info" icon="information-circle" style={{ marginTop: 12 }}>
        Invoices are created immediately. Record payments as they come in from the invoice
        detail screen.
      </InfoBanner>

      <Button
        size="lg"
        loading={pending}
        onPress={submit}
        disabled={!canSubmit}
        style={{ marginTop: 16 }}
        icon={<Ionicons name="receipt-outline" size={18} color={colors.white} />}
      >
        Create invoice · {money(total)}
      </Button>
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  loading: {
    marginTop: 12,
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.muted,
    textAlign: 'center',
  },
  sectionLabel: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.brand700,
    marginBottom: 12,
  },
  hint: {
    marginTop: 10,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.subtle,
  },
  studentList: { marginTop: 10, gap: 6 },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 10,
    backgroundColor: colors.card,
  },
  studentRowActive: { borderColor: colors.brand400, backgroundColor: colors.brand50 },
  studentName: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  studentMeta: { marginTop: 1, fontFamily: fonts.regular, fontSize: 9.5, color: colors.muted },
  itemsCard: { padding: 14 },
  itemRow: { paddingVertical: 4 },
  itemBorder: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 10 },
  itemFields: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  itemName: { flex: 1.6, marginBottom: 0 },
  itemAmount: { flex: 1, marginBottom: 0 },
  removeButton: {
    alignSelf: 'flex-end',
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  totalLabel: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },
  totalValue: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 19,
    letterSpacing: -0.4,
    color: colors.text,
  },
}));
