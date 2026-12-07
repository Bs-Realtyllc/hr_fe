'use client';
import { useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import AttendanceDashboard from "./_components/AttendanceDashboard";

type Tab = "last7days" | "thismonth" | "last30days" | "custom";

export default function DefaultPage() {
  const [tab, setTab] = useState<Tab>("last7days");

  return (
    <div>
      <PageHeader title="Attendance" discription="View your attendance records, working hours, and daily activity." />

      <AttendanceDashboard />

    </div>
  );
}

