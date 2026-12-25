import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useMyClasses } from '../../lib/hooks';
import { useAction } from '../../lib/useAction';
import { useToast } from '../../context/ToastContext';
import {
  Button,
  Card,
  InfoBanner,
  Input,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  StackHeader,
} from '../../components/UI';
import { isoDate } from '../../lib/format';
import { colors, fonts, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const relationships = [
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'guardian', label: 'Guardian' },
  { value: 'other', label: 'Other' },
];

const statuses = [
  { value: 'active', label: 'Active' },
  { value: 'graduated', label: 'Graduated' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'suspended', label: 'Suspended' },
];

export default function StudentFormScreen() {
  useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const initial = route.params?.student;
  const isEdit = Boolean(initial?.id);
  const { classes } = useMyClasses();
  const { run, pending } = useAction();
  const { show } = useToast();

  const [form, setForm] = useState({
    firstName: initial?.firstName || '',
    middleName: initial?.middleName || '',
    lastName: initial?.lastName || '',
    gender: initial?.gender || 'male',
    dateOfBirth: initial?.dateOfBirth ? isoDate(initial.dateOfBirth) : '',
    classId: initial?.class?.id || initial?.class || '',
    admissionNo: initial?.admissionNo || '',
    admissionDate: initial?.admissionDate ? isoDate(initial.admissionDate) : isoDate(new Date()),
    status: initial?.status || 'active',
    address: initial?.address || '',
    house: initial?.house || '',
    medicalNotes: initial?.medicalNotes || '',
    guardian: {
      name: initial?.guardian?.name || '',
      relationship: initial?.guardian?.relationship || 'guardian',
      phone: initial?.guardian?.phone || '',
      email: initial?.guardian?.email || '',
      occupation: initial?.guardian?.occupation || '',
      address: initial?.guardian?.address || '',
    },
  });

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  function updateGuardian(key) {
    return (value) =>
      setForm((previous) => ({
        ...previous,
        guardian: { ...previous.guardian, [key]: value },
      }));
  }

  async function submit() {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      show('Enter the student’s first and last name.', 'error');
      return;
    }
    if (!form.classId) {
      show('Choose a class for the student.', 'error');
      return;
    }
    if (!form.guardian.name.trim()) {
      show('Enter the parent or guardian’s name.', 'error');
      return;
    }

    const payload = {
      firstName: form.firstName.trim(),
      middleName: form.middleName.trim(),
      lastName: form.lastName.trim(),
      gender: form.gender,
      classId: form.classId,
      address: form.address.trim(),
      house: form.house.trim(),
      medicalNotes: form.medicalNotes.trim(),
      guardian: {
        name: form.guardian.name.trim(),
        relationship: form.guardian.relationship,
        phone: form.guardian.phone.trim(),
        email: form.guardian.email.trim(),
        occupation: form.guardian.occupation.trim(),
        address: form.guardian.address.trim(),
      },
    };

    if (form.dateOfBirth.trim()) payload.dateOfBirth = form.dateOfBirth.trim();
    if (form.admissionDate.trim()) payload.admissionDate = form.admissionDate.trim();
    if (form.admissionNo.trim()) payload.admissionNo = form.admissionNo.trim();
    if (isEdit) payload.status = form.status;

    const result = await run(
      () =>
        isEdit
          ? api.patch(`/students/${initial.id}`, payload)
          : api.post('/students', payload),
      {
        success: isEdit ? 'Student updated.' : 'Student admitted successfully.',
        invalidate: [['students'], ['overview'], ['student', initial?.id]],
      }
    );

    if (result) navigation.goBack();
  }

  function confirmArchive() {
    Alert.alert(
      'Archive this student?',
      'The student will be marked as withdrawn. Historical records are preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            const result = await run(() => api.delete(`/students/${initial.id}`), {
              success: 'Student archived. Records are preserved.',
              invalidate: [['students'], ['overview'], ['student', initial.id]],
            });
            if (result) navigation.goBack();
          },
        },
      ]
    );
  }

  return (
    <Screen>
      <StackHeader
        title={isEdit ? 'Edit student' : 'Admit a student'}
        subtitle={isEdit ? 'Update the student record' : 'Create a complete student record'}
      />

      {!classes.length ? (
        <InfoBanner
          toneName="warning"
          icon="alert-circle"
          title="Create a class first"
          style={{ marginBottom: 14 }}
        >
          Students need a class. Set up your classes under Academics, then come back.
        </InfoBanner>
      ) : null}

      <Card>
        <Text style={styles.sectionLabel}>Student details</Text>
        <Input
          label="First name *"
          value={form.firstName}
          onChangeText={update('firstName')}
          placeholder="Enter first name"
          autoCapitalize="words"
        />
        <Input
          label="Middle name"
          value={form.middleName}
          onChangeText={update('middleName')}
          placeholder="Optional"
          autoCapitalize="words"
        />
        <Input
          label="Last name *"
          value={form.lastName}
          onChangeText={update('lastName')}
          placeholder="Enter last name"
          autoCapitalize="words"
        />
        <Text style={styles.fieldLabel}>Gender</Text>
        <Segmented
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
          value={form.gender}
          onChange={update('gender')}
          style={{ marginBottom: 14 }}
        />
        <Input
          label="Date of birth"
          value={form.dateOfBirth}
          onChangeText={update('dateOfBirth')}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          hint="Optional. Format: 2014-09-23"
        />
        <SelectField
          label="Class *"
          value={form.classId}
          options={classes.map((klass) => ({ value: klass.id, label: klass.name }))}
          onChange={update('classId')}
          placeholder="Choose a class"
        />
        <Input
          label="Admission number"
          value={form.admissionNo}
          onChangeText={update('admissionNo')}
          placeholder="Leave blank to generate automatically"
          autoCapitalize="characters"
        />
        <Input
          label="Admission date"
          value={form.admissionDate}
          onChangeText={update('admissionDate')}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
        />
        {isEdit ? (
          <>
            <Text style={styles.fieldLabel}>Status</Text>
            <Segmented
              options={statuses}
              value={form.status}
              onChange={update('status')}
              style={{ marginBottom: 14 }}
            />
          </>
        ) : null}
        <Input
          label="House"
          value={form.house}
          onChangeText={update('house')}
          placeholder="Enter house name"
          autoCapitalize="words"
        />
        <Input
          label="Home address"
          value={form.address}
          onChangeText={update('address')}
          placeholder="Street, city, state"
          multiline
        />
        <Input
          label="Medical notes"
          value={form.medicalNotes}
          onChangeText={update('medicalNotes')}
          placeholder="Allergies, conditions or medication"
          multiline
          hint="Visible to staff only."
        />
      </Card>

      <SectionHeader title="Parent or guardian" subtitle="Primary contact for this student" />
      <Card>
        <Input
          label="Full name *"
          value={form.guardian.name}
          onChangeText={updateGuardian('name')}
          placeholder="Enter guardian name"
          autoCapitalize="words"
        />
        <SelectField
          label="Relationship"
          value={form.guardian.relationship}
          options={relationships}
          onChange={updateGuardian('relationship')}
        />
        <Input
          label="Phone"
          value={form.guardian.phone}
          onChangeText={updateGuardian('phone')}
          placeholder="Enter phone number"
          keyboardType="phone-pad"
        />
        <Input
          label="Email"
          value={form.guardian.email}
          onChangeText={updateGuardian('email')}
          placeholder="Enter email address"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Input
          label="Occupation"
          value={form.guardian.occupation}
          onChangeText={updateGuardian('occupation')}
          placeholder="Enter occupation"
          autoCapitalize="words"
        />
        <Input
          label="Guardian address"
          value={form.guardian.address}
          onChangeText={updateGuardian('address')}
          placeholder="Street, city, state"
          multiline
        />
      </Card>

      <Button
        size="lg"
        loading={pending}
        onPress={submit}
        style={{ marginTop: 18 }}
        icon={<Ionicons name="checkmark-circle-outline" size={18} color={colors.white} />}
      >
        {isEdit ? 'Save changes' : 'Admit student'}
      </Button>

      {isEdit ? (
        <Button
          variant="ghost"
          onPress={confirmArchive}
          disabled={pending}
          textStyle={{ color: colors.danger }}
          style={{ marginTop: 6 }}
        >
          Archive student
        </Button>
      ) : null}
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  sectionLabel: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.brand700,
    marginBottom: 12,
  },
  fieldLabel: {
    fontFamily: fonts.bold,
    fontSize: 11.5,
    color: colors.text,
    marginBottom: 6,
  },
}));
