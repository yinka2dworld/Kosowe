import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext';

/**
 * Small helper for writes: shows server errors as toasts, surfaces success
 * messages, invalidates cached queries and tracks a pending flag.
 */
export function useAction() {
  const [pending, setPending] = useState(false);
  const queryClient = useQueryClient();
  const { show } = useToast();

  async function run(action, options = {}) {
    const { success, invalidate = [], onSuccess, silentError = false } = options;
    setPending(true);
    try {
      const result = await action();
      if (success) show(success, 'success');
      for (const key of invalidate) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      onSuccess?.(result);
      return result;
    } catch (error) {
      if (!silentError) show(error?.message || 'Something went wrong. Please try again.', 'error');
      return null;
    } finally {
      setPending(false);
    }
  }

  return { run, pending };
}
