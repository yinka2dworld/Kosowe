import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api, { getErrorMessage, getFieldErrors } from '../lib/api.js';
import { formatDateInput } from '../lib/utils.js';
import { Button, Field, Input, Modal, Select, Textarea } from './ui.jsx';

function emptyForm() {
  return {
    firstName: '',
    middleName: '',
    lastName: '',
    gender: 'male',
    dateOfBirth: '',
    classId: '',
    admissionNo: '',
    admissionDate: formatDateInput(),
    status: 'active',
    address: '',
    house: '',
    guardianName: '',
    guardianRelationship: 'mother',
    guardianPhone: '',
    guardianEmail: '',
    guardianOccupation: '',
    guardianAddress: '',
    medicalNotes: '',
  };
}

function fromStudent(student) {
  if (!student) return emptyForm();
  return {
    firstName: student.firstName || '',
    middleName: student.middleName || '',
    lastName: student.lastName || '',
    gender: student.gender || 'male',
    dateOfBirth: student.dateOfBirth ? formatDateInput(student.dateOfBirth) : '',
    classId: student.class?.id || student.class?._id || student.class || '',
    admissionNo: student.admissionNo || '',
    admissionDate: student.admissionDate ? formatDateInput(student.admissionDate) : formatDateInput(),
    status: student.status || 'active',
    address: student.address || '',
    house: student.house || '',
    guardianName: student.guardian?.name || '',
    guardianRelationship: student.guardian?.relationship || 'mother',
    guardianPhone: student.guardian?.phone || '',
    guardianEmail: student.guardian?.email || '',
    guardianOccupation: student.guardian?.occupation || '',
    guardianAddress: student.guardian?.address || '',
    medicalNotes: student.medicalNotes || '',
  };
}

const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'graduated', label: 'Graduated' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'suspended', label: 'Suspended' },
];

const relationshipOptions = [
  { value: 'mother', label: 'Mother' },
  { value: 'father', label: 'Father' },
  { value: 'guardian', label: 'Guardian' },
  { value: 'other', label: 'Other' },
];

export function StudentFormModal({ open, onClose, student, classes = [] }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const editing = Boolean(student?.id);

  useEffect(() => {
    if (open) {
      setForm(fromStudent(student));
      setError('');
      setFieldErrors({});
    }
  }, [open, student]);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});

    const payload = {
      firstName: form.firstName,
      middleName: form.middleName,
      lastName: form.lastName,
      gender: form.gender,
      dateOfBirth: form.dateOfBirth || undefined,
      classId: form.classId,
      status: form.status,
      admissionDate: form.admissionDate || undefined,
      address: form.address,
      house: form.house,
      medicalNotes: form.medicalNotes,
      guardian: {
        name: form.guardianName,
        relationship: form.guardianRelationship,
        phone: form.guardianPhone,
        email: form.guardianEmail,
        occupation: form.guardianOccupation,
        address: form.guardianAddress,
      },
    };
    if (form.admissionNo.trim()) payload.admissionNo = form.admissionNo.trim();

    try {
      if (editing) {
        await api.patch(`/students/${student.id}`, payload);
        toast.success('Student details updated.');
      } else {
        await api.post('/students', payload);
        toast.success('Student admitted successfully.');
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['students'] }),
        queryClient.invalidateQueries({ queryKey: ['student'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['academics'] }),
      ]);
      onClose();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit student' : 'Admit a new student'}
      description={
        editing
          ? 'Update the student record. Historical fees and results are preserved.'
          : 'Create the student record and primary guardian contact.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="student-form" loading={submitting}>
            {editing ? 'Save changes' : 'Admit student'}
          </Button>
        </>
      }
    >
      <form id="student-form" onSubmit={handleSubmit} className="space-y-6">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}

        <section>
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Student details
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="firstName" required error={fieldErrors.firstName}>
              <Input
                id="firstName"
                required
                value={form.firstName}
                onChange={update('firstName')}
                placeholder="Enter first name"
              />
            </Field>
            <Field label="Last name" htmlFor="lastName" required error={fieldErrors.lastName}>
              <Input
                id="lastName"
                required
                value={form.lastName}
                onChange={update('lastName')}
                placeholder="Enter last name"
              />
            </Field>
            <Field label="Middle name" htmlFor="middleName" error={fieldErrors.middleName}>
              <Input
                id="middleName"
                value={form.middleName}
                onChange={update('middleName')}
                placeholder="Optional"
              />
            </Field>
            <Field label="Gender" htmlFor="gender" required>
              <Select id="gender" value={form.gender} onChange={update('gender')}>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </Select>
            </Field>
            <Field label="Date of birth" htmlFor="dateOfBirth" error={fieldErrors.dateOfBirth}>
              <Input
                id="dateOfBirth"
                type="date"
                value={form.dateOfBirth}
                onChange={update('dateOfBirth')}
              />
            </Field>
            <Field label="Class" htmlFor="classId" required error={fieldErrors.classId}>
              <Select id="classId" required value={form.classId} onChange={update('classId')}>
                <option value="">Select a class</option>
                {classes.map((klass) => (
                  <option key={klass.id} value={klass.id}>
                    {klass.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Admission number"
              htmlFor="admissionNo"
              hint="Leave blank to generate automatically."
              error={fieldErrors.admissionNo}
            >
              <Input
                id="admissionNo"
                value={form.admissionNo}
                onChange={update('admissionNo')}
                placeholder="Auto-generated"
              />
            </Field>
            <Field label="Admission date" htmlFor="admissionDate" error={fieldErrors.admissionDate}>
              <Input
                id="admissionDate"
                type="date"
                value={form.admissionDate}
                onChange={update('admissionDate')}
              />
            </Field>
            {editing ? (
              <Field label="Enrollment status" htmlFor="status">
                <Select id="status" value={form.status} onChange={update('status')}>
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
            <Field label="House (optional)" htmlFor="house" error={fieldErrors.house}>
              <Input
                id="house"
                value={form.house}
                onChange={update('house')}
                placeholder="Enter house name"
              />
            </Field>
            <Field label="Home address" htmlFor="address" className="sm:col-span-2" error={fieldErrors.address}>
              <Input
                id="address"
                value={form.address}
                onChange={update('address')}
                placeholder="Street, city, state"
              />
            </Field>
          </div>
        </section>

        <section className="border-t border-slate-100 pt-5">
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Parent / guardian
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Guardian name"
              htmlFor="guardianName"
              required
              error={fieldErrors['guardian.name']}
            >
              <Input
                id="guardianName"
                required
                value={form.guardianName}
                onChange={update('guardianName')}
                placeholder="Enter guardian name"
              />
            </Field>
            <Field label="Relationship" htmlFor="guardianRelationship">
              <Select
                id="guardianRelationship"
                value={form.guardianRelationship}
                onChange={update('guardianRelationship')}
              >
                {relationshipOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Phone number" htmlFor="guardianPhone" error={fieldErrors['guardian.phone']}>
              <Input
                id="guardianPhone"
                value={form.guardianPhone}
                onChange={update('guardianPhone')}
                placeholder="Enter phone number"
              />
            </Field>
            <Field
              label="Email address"
              htmlFor="guardianEmail"
              hint="Optional contact email for the guardian."
              error={fieldErrors['guardian.email']}
            >
              <Input
                id="guardianEmail"
                type="email"
                value={form.guardianEmail}
                onChange={update('guardianEmail')}
                placeholder="Enter email address"
              />
            </Field>
            <Field label="Occupation" htmlFor="guardianOccupation">
              <Input
                id="guardianOccupation"
                value={form.guardianOccupation}
                onChange={update('guardianOccupation')}
                placeholder="Enter occupation"
              />
            </Field>
            <Field label="Address" htmlFor="guardianAddress">
              <Input
                id="guardianAddress"
                value={form.guardianAddress}
                onChange={update('guardianAddress')}
                placeholder="Guardian address"
              />
            </Field>
          </div>
          <Field label="Medical notes" htmlFor="medicalNotes" className="mt-4" hint="Optional and confidential.">
            <Textarea
              id="medicalNotes"
              rows={2}
              placeholder="Allergies, medication or other notes"
              value={form.medicalNotes}
              onChange={update('medicalNotes')}
            />
          </Field>
        </section>
      </form>
    </Modal>
  );
}
