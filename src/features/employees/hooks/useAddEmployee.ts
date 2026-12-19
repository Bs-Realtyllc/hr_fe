'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { showToast } from '@/lib/toast';
import { DEFAULT_INTERNSHIP_DAYS } from '../components/InternshipCard';

/** The single "Add Employee" modal. Its form keeps its values when the modal is closed and reopened. */
export function useAddEmployee(reloadEmployees: () => void) {
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    designation: "",
    department: "",
    manager_id: "",
    start_date: "",
    role: "employee",
    status: "active",
    internship_days: String(DEFAULT_INTERNSHIP_DAYS),
  });

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const { internship_days, ...fields } = form;
    try {
      await api.post("/employees", {
        ...fields,
        manager_id: form.manager_id ? parseInt(form.manager_id) : null,
        // Only interns have an internship; empty falls back to the default on the server.
        ...(form.role === "intern" && { internship_days: internship_days ? parseInt(internship_days) : null }),
      });
      setShowModal(false);
      showToast("success", "Successfully added employee");
    } catch (err) {
      showToast("error", "Failed to add employee");
    } finally {
      reloadEmployees();
    }
  };

  return {
    showModal,
    setShowModal,
    form,
    setForm,
    submit,
  };
}

export type AddEmployeeState = ReturnType<typeof useAddEmployee>;
