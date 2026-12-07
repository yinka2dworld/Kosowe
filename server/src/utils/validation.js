import { z } from 'zod';

export const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');

export const email = z
  .string()
  .trim()
  .email('Enter a valid email address.')
  .toLowerCase();

export const password = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password is too long.');

export const phone = z
  .string()
  .trim()
  .min(7, 'Enter a valid phone number.')
  .max(30, 'Phone number is too long.');

export const name = z.string().trim().min(1, 'This field is required.').max(80);

export const optionalText = (max = 300) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer.`)
    .optional()
    .or(z.literal(''));

export const nonNegative = z.coerce.number().min(0, 'Cannot be negative.');
