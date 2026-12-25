import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useBootstrap } from '../../lib/hooks';
import { useAction } from '../../lib/useAction';
import {
  Button,
  Card,
  InfoBanner,
  Input,
  MultiSelectField,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  StackHeader,
} from '../../components/UI';
import { formatDateInput, isoDate } from '../../lib/format';
import { colors, fonts, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const genders = [
  { value: '', label: 'Not specified' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
];

function staffToForm(member) {
  if (!member) {
    return {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      staffNo: '',
      role: 'teacher',
      designation: 'Teacher',
      department: '',
      qualification: '',
      gender: '',
      dateJoined: formatDateInput(),
      address: '',
      status: 'active',
      classIds: [],
      subjectIds: [],
    };
  }
  return {
    firstName: member.user?.firstName || '',
    lastName: member.user?.lastName || '',
    email: member.user?.email || '',
    phone: member.user?.phone || '',
    password: '',
    staffNo: member.staffNo || '',
    role: member.user?.role === 'adminStaff' ? 'adminStaff' : 'teacher',
    designation: member.designation || 'Teacher',
    department: member.department || '',
    qualification: member.qualification || '',
    gender: member.gender || '',
    dateJoined: member.dateJoined ? isoDate(member.dateJoined) : '',
    address: member.address || '',
    status: member.status || 'active',
    classIds: (member.classes || []).map((klass) => String(klass.id || klass)),
    subjectIds: (member.subjects || []).map((subject) => String(subject.id || subject)),
  };
}

export default function StaffFormScreen() {
  useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const initial = route.params?.staff;
  const isEdit = Boolean(initial?.id);
  const bootstrap = useBootstrap();
  const { run, pending } = useAction();
  const [form, setForm] = useState(() => staffToForm(initial));

  useEffect(() => {
    if (initial) setForm(staffToForm(initial));
  }, [initial]);

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  const classes = bootstrap.data?.classes || [];
  const subjects = bootstrap.data?.subjects || [];

  async function submit() {
    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim()) {
      return;
    }
    if (!isEdit && !form.password) return;

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      staffNo: form.staffNo.trim() || undefined,
      role: form.role,
      designation: form.designation.trim() || 'Teacher',
      department: form.department.trim(),
      qualification: form.qualification.trim(),
      dateJoined: form.dateJoined || undefined,
      address: form.address.trim(),
      classIds: form.role === 'teacher' ? form.classIds : [],
      subjectIds: form.role === 'teacher' ? form.subjectIds : [],
    };
    if (form.gender) payload.gender = form.gender;
    if (form.password) payload.password = form.password;
    if (isEdit) payload.status = form.status;

    const result = await run(
      () =>
        isEdit
          ? api.patch(`/staff/${initial.id}`, payload)
          : api.post('/staff', payload),
      {
        success: isEdit ? 'Staff record updated.' : 'Staff account created. Share the login details securely.',
        invalidate: [['staff'], ['overview'], ['academics']],
      }
    );
    if (result) navigation.goBack();
  }

  function archive() {
    Alert.alert(
      'Archive this staff member?',
      'They will lose access immediately. Their records are preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            const result = await run(() => api.delete(`/staff/${initial.id}`), {
              success: 'Staff member archived.',
              invalidate: [['staff'], ['overview'], ['academics']],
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
        title={isEdit ? 'Edit staff member' : 'Add a staff member'}
        subtitle={
          isEdit ? 'Update staff details and access' : 'Create a teacher or office staff account'
        }
      />

      <InfoBanner toneName="brand" icon="key-outline" style={{ marginBottom: 14 }}>
        {isEdit
          ? 'To reset this staff member’s password, enter a new one below and save. Leave it blank to keep the current password.'
          : 'The staff member can sign in immediately with the email and password you set here.'}
      </InfoBanner>

      <Card>
        <Text style={styles.sectionLabel}>Personal details</Text>
        <Input
          label="First name *"
          value={form.firstName}
          onChangeText={update('firstName')}
          placeholder="Enter first name"
          autoCapitalize="words"
        />
        <Input
          label="Last name *"
          value={form.lastName}
          onChangeText={update('lastName')}
          placeholder="Enter last name"
          autoCapitalize="words"
        />
        <Input
          label="Email address *"
          value={form.email}
          onChangeText={update('email')}
          placeholder="Enter email address"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Input
          label="Phone number"
          value={form.phone}
          onChangeText={update('phone')}
          placeholder="Enter phone number"
          keyboardType="phone-pad"
        />
        <SelectField
          label="Gender"
          value={form.gender}
          options={genders}
          onChange={update('gender')}
        />
        <Input
          label="Date joined"
          value={form.dateJoined}
          onChangeText={update('dateJoined')}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
        />
        <Input
          label={isEdit ? 'Reset password' : 'Temporary password *'}
          value={form.password}
          onChangeText={update('password')}
          placeholder={isEdit ? 'Leave blank to keep current password' : 'At least 8 characters'}
          secureTextEntry
          hint={isEdit ? 'Only fill this in if you want to reset the password.' : undefined}
        />
      </Card>

      <SectionHeader title="Role & account" />
      <Card>
        <SelectField
          label="Account role"
          value={form.role}
          options={[
            { value: 'teacher', label: 'Teacher' },
            { value: 'adminStaff', label: 'Administrative staff' },
          ]}
          onChange={(role) =>
            setForm((previous) => ({
              ...previous,
              role,
              designation: role === 'teacher' ? 'Teacher' : 'Administrative staff',
            }))
          }
        />
        <Input
          label="Designation"
          value={form.designation}
          onChangeText={update('designation')}
          placeholder="Enter designation"
        />
        <Input
          label="Department"
          value={form.department}
          onChangeText={update('department')}
          placeholder="Enter department"
          autoCapitalize="words"
        />
        <Input
          label="Staff number"
          value={form.staffNo}
          onChangeText={update('staffNo')}
          placeholder="Leave blank to generate automatically"
          autoCapitalize="characters"
        />
        <Input
          label="Highest qualification"
          value={form.qualification}
          onChangeText={update('qualification')}
          placeholder="Enter highest qualification"
        />
        <Input
          label="Address"
          value={form.address}
          onChangeText={update('address')}
          placeholder="Street, city, state"
          multiline
        />
        {isEdit ? (
          <>
            <Text style={styles.fieldLabel}>Status</Text>
            <Segmented
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Archived' },
              ]}
              value={form.status}
              onChange={update('status')}
            />
          </>
        ) : null}
      </Card>

      {form.role === 'teacher' ? (
        <>
          <SectionHeader
            title="Teaching assignments"
            subtitle="Assigned teachers can mark attendance and enter results for these classes and subjects."
          />
          <Card>
            <MultiSelectField
              label="Classes"
              values={form.classIds}
              options={classes.map((klass) => ({
                value: klass.id,
                label: klass.name,
                description: `${klass.studentCount || 0} students`,
              }))}
              onChange={update('classIds')}
              placeholder="Select classes"
            />
            <MultiSelectField
              label="Subjects"
              values={form.subjectIds}
              options={subjects.map((subject) => ({
                value: subject.id,
                label: subject.name,
                description: subject.code,
              }))}
              onChange={update('subjectIds')}
              placeholder="Select subjects"
              style={{ marginBottom: 0 }}
            />
          </Card>
        </>
      ) : null}

      <Button
        size="lg"
        loading={pending}
        onPress={submit}
        style={{ marginTop: 18 }}
        icon={<Ionicons name="checkmark-circle-outline" size={18} color={colors.white} />}
      >
        {isEdit ? 'Save changes' : 'Create staff account'}
      </Button>

      {isEdit && initial.status === 'active' ? (
        <Button
          variant="ghost"
          onPress={archive}
          disabled={pending}
          textStyle={{ color: colors.danger }}
          style={{ marginTop: 6 }}
        >
          Archive staff member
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
