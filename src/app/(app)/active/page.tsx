'use client';
import { useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import Tabs from "@/components/ui/Tabs";
import { WorkHoursChart } from "./_components/WorkHoursChart";
import { AttendanceLogs } from "./_components/AttendanceLogs";
import { WorkHours } from "./_components/WorkHours";

type Tab = "last7days" | "thismonth" | "last30days" | "custom";

export default function DefaultPage() {
  const [tab, setTab] = useState<Tab>("last7days");

  return (
    <div>
      <PageHeader title="Attendance" discription="View your attendance records, working hours, and daily activity." />

      {/* Tab bar */}
      <Tabs
        activeTab={tab}
        onChange={(newTab) => setTab(newTab as Tab)}
        tabs={[
          { label: "Last 7 Days", value: "last7days", },
          { label: "This Month", value: "thismonth", },
          { label: "Last 30 Days", value: "last30days" },
          { label: "Custom Range", value: "custom", },

        ]}
      />

      <div className="mt-6 space-y-5">
        <WorkHours />
        <WorkHoursChart />
        <AttendanceLogs />
      </div>

    </div>
  );
}

