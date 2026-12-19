'use client';
import { useState, type FormEvent } from 'react';
import Button from '@/components/ui/Button/Button';
import { errorMessage } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { useCreateReportRequest } from '../api';

/** "Ask for a report" form — creates a request for admins to review. */
export default function AskForReportModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const create = useCreateReportRequest();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { title: title.trim(), description: description.trim() },
      {
        onSuccess: () => {
          showToast('success', 'Request sent — an admin will review it.');
          onClose();
        },
        onError: err => showToast('error', errorMessage(err, 'Could not send the request.')),
      },
    );
  };

  const valid = title.trim().length >= 3 && description.trim().length >= 10;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()} role="dialog" aria-labelledby="ask-report-title">
        <div className="modal-header">
          <h2 id="ask-report-title">Ask for a report</h2>
          <Button onClick={onClose} variant="text" size="small" aria-label="Close">X</Button>
        </div>
        <form onSubmit={submit}>
          <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>
            Can&apos;t find the report you need? Describe it and an admin will review the request.
          </p>
          <div className="form-group">
            <label className="form-label" htmlFor="ask-report-name">Report name *</label>
            <input
              id="ask-report-name"
              className="form-input"
              value={title}
              onChange={e => setTitle(e.target.value)}
              maxLength={150}
              placeholder="e.g. Probation ending next month"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ask-report-desc">What should it show? *</label>
            <textarea
              id="ask-report-desc"
              className="form-textarea"
              value={description}
              onChange={e => setDescription(e.target.value)}
              maxLength={2000}
              rows={5}
              placeholder="Which people, which numbers, which filters — and what you'll use it for."
            />
          </div>
          <div className="flex gap-3 justify-end mt-4">
            <Button type="button" onClick={onClose} variant="secondary" size="small">Cancel</Button>
            <Button type="submit" variant="primary" size="small" disabled={!valid || create.isPending}>
              {create.isPending ? 'Sending…' : 'Send request'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
