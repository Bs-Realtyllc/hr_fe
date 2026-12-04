'use client';
import { useCallback } from 'react';
import { errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { useStarredReports, useToggleStar } from '../api';

/** The user's starred report ids, plus a toggle shared by the hub cards and each report's header. */
export function useStarred() {
  const { data: starredIds = [] } = useStarredReports();
  const toggleStar = useToggleStar();

  const isStarred = useCallback((id: string) => starredIds.includes(id), [starredIds]);
  const toggle = useCallback((id: string) => toggleStar.mutate(
    starredIds.includes(id) ? starredIds.filter(x => x !== id) : [...starredIds, id],
    { onError: err => showToast('error', errorMessage(err, 'Could not update your starred reports.')) },
  ), [starredIds, toggleStar]);

  return { starredIds, isStarred, toggle };
}
