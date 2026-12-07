import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useAuth } from '../context/AuthContext';

export function useBootstrap(enabled = true) {
  return useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap'),
    enabled,
    staleTime: 30_000,
  });
}

/**
 * Classes the signed-in staff member can work with. Admins see every class;
 * teachers see assigned classes plus classes where they are form teacher.
 */
export function useMyClasses() {
  const { user, staff } = useAuth();
  const query = useBootstrap(user?.role === 'admin' || user?.role === 'teacher');
  const allClasses = query.data?.classes || [];

  const classes = useMemo(() => {
    if (user?.role !== 'teacher') return allClasses;
    const assigned = new Set((staff?.classes || []).map(String));
    return allClasses.filter((klass) => {
      const formUserId = String(
        klass.formTeacher?.user?.id || klass.formTeacher?.user?._id || ''
      );
      return assigned.has(String(klass.id)) || (formUserId && formUserId === String(user.id));
    });
  }, [allClasses, staff, user]);

  return { ...query, classes };
}
