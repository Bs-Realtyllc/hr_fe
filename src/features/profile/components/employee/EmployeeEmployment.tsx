'use client'

import Button from "@/components/ui/Button/Button"
import InputField from "@/components/ui/InputField/InputField"
import { useEffect, useRef, useState } from "react"
import { profileService } from "@/features/profile/api/profileService"
import type { Profile } from "@/types"
import { BSRealtyDropdown } from "@bsrealtyllc/design-system"
import { api } from "@/lib/api"
import MaskIcon from "@/components/ui/MaskIcon"
import { showToast } from "@/lib/toast"

interface DDType {
  id: number;
  name: string;
}
interface Option {
  value: string;
  label: string;
}
interface EmployeesType {
  id: number;
  name: string;
}

const dropdownFormat = (arr: DDType[]) => {
  return arr.map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));

};



const EmployeeEmployment = () => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 1. Employment Details State & Toggle
  const [employmentDetails, setEmploymentDetails] = useState({
    employmentId: '',
    jobTitle: '',
    department: '',
    startDate: '',
    workHours: '',
  })
  const [isEditingEmployment, setIsEditingEmployment] = useState(false)

  // 2. Organization & Reporting State & Toggle
  const [orgInfo, setOrgInfo] = useState({
    reportingManager: '',
    workLocation: '',
  })
  const [isEditingOrg, setIsEditingOrg] = useState(false)
  const [designationOption, setDesignationOption] = useState<Option[]>([]);
  const [departmentOption, setDepartmentOption] = useState<Option[]>([]);
  const [employeesOption, setEmployeesOption] = useState<Option[]>([])

  // auto focus first input field when click edit btn
  const employmentIdRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingEmployment) {
      employmentIdRef.current?.focus();
    }
  }, [isEditingEmployment]);

  const getLabelFromValue = (
    arr: Option[],
    id: string
  ) => {
    return arr.find((d) => d.value === String(id))?.label ?? '';
  };

  // Fetch profile data on mount
  async function loadProfileData() {
    try {
      setLoading(true);
      const [data, designations, departments, employees] =
        await Promise.all([
          profileService.getProfile(),
          api.get<DDType[]>("/designations"),
          api.get<DDType[]>("/departments"),
          api.get<EmployeesType[]>('/employees/names/staff')
        ]);
      setDepartmentOption(dropdownFormat(departments))
      setDesignationOption(dropdownFormat(designations))
      setEmployeesOption(dropdownFormat(employees))

      setEmploymentDetails({
        employmentId: (data as any).employee_id || (data as any).emp_id || '',
        jobTitle: (data as any).designation_id || '',
        department: (data as any).department_id || '',
        startDate: (data as any).start_date || (data as any).joining_date || '',
        workHours: (data as any).work_hours,
      });

      setOrgInfo({
        reportingManager: (data as any).manager_id || '',
        workLocation: (data as any).work_location || (data as any).location || '',
      });
    } catch (err: any) {
      setError(err.message || "Failed to load employment data");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    loadProfileData();
  }, []);

  // Handlers for saving each section
  const handleSaveEmployment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await profileService.updateProfile({
        employee_id: employmentDetails.employmentId,
        designation_id: Number(employmentDetails.jobTitle),
        department_id: Number(employmentDetails.department),
        work_hours: employmentDetails.workHours,
      } as any);
      showToast("success","Updated Employment details");
      setIsEditingEmployment(false);
      showToast("success", "Saved Successfully", { description: "Employment details updated successfully" });
    } catch (err: any) {
      showToast("error", err.message || "Failed to update employment details");
    }

  };

  const handleSaveOrg = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await profileService.updateProfile({
        manager_id: Number(orgInfo.reportingManager),
        work_location: orgInfo.workLocation,
      } as any);

      setIsEditingOrg(false);
      showToast("success", "Saved Successfully", { description: "Organization details updated successfully" });
    } catch (err: any) {
      showToast("error", err.message || "Failed to update organization details");
    }
  };

  // Reusable Icon Renderer
  const renderMaskIcon = (iconPath: string, size = '14px') => (
    <span style={{
      display: 'inline-block',
      width: size,
      height: size,
      backgroundColor: 'currentColor',
      maskImage: `url(${iconPath})`,
      maskSize: 'contain',
      maskRepeat: 'no-repeat',
      WebkitMaskImage: `url(${iconPath})`,
      WebkitMaskSize: 'contain',
      WebkitMaskRepeat: 'no-repeat'
    }} />
  );

  const dropdownClass = '[&_.bsr-dropdown\_input-wrapper]:border-none! [&_.bsr-dropdown\_input-wrapper]:h-9! [&_.bsr-dropdown\_input-wrapper]:p-0!  [&_.bsr-dropdown\_input]:h-full! [&_.bsr-dropdown\_input]:text-(--white-darker)! [&_.bsr-dropdown\_input]:text-end!'


  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Employment Details */}
      <div className="flex flex-col gap-4 p-3">
        <div className="flex justify-between items-center">
          <div className="flex gap-2">
            <div className="flex justify-center items-center bg-(--blue-sky-light) rounded-full h-7 w-7 text-(--blue-salt)">
              {renderMaskIcon("/icons/user.svg", "20px")}
            </div>
            <h1 className="text-[16px] font-semibold text-(--gray-darker)">
              Employment Details
            </h1>
          </div>

          {isEditingEmployment ? (
            <div className="flex gap-2">
              {/* <Button
                type="button"
                className="text-(--blue-dark-normal)!"
                variant="text"
                size="xs"
                onClick={() => {loadProfileData();setIsEditingEmployment(false)}}
              >
                Cancel
              </Button> */}
              <Button
                type="submit"
                size="xs"
                form="employment-info-form"
              >
                Save Changes
              </Button>
            </div>
          ) : (
            <button
              className="text-[14px] text-(--blue-dark-normal) font-medium flex items-center gap-1 hover:text-(--blue-dark-hover)"
              onClick={() => setIsEditingEmployment(true)}
            >
              <MaskIcon src="/icons/edit-pencil.svg" size="14px" />
              Edit
            </button>
          )}
        </div>

        <form id="employment-info-form" onSubmit={handleSaveEmployment}>
          {/* Employment ID */}
          <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
            <label
              htmlFor="emp-id"
              className="text-[14px] font-medium text-(--gray-darker)"
            >
              Employment ID
            </label>
            <div>
              <input ref={employmentIdRef} className="outline-none w-90 max-sm:w-full ring-0 focus:border-0 focus:outline-none focus:ring-0 active:border-0 hover:border-0 text-end text-[14px] font-medium text-(--white-darker) mr-0"
                id="emp-id"
                type="text"
                value={(employmentDetails?.employmentId ?? "") || "-"}
                onFocus={(e) => {
                  if (e.target.value === "-") e.target.value = "";
                }}
                onChange={(e) =>
                  setEmploymentDetails({
                    ...employmentDetails,
                    employmentId: e.target.value,
                  })
                }
                disabled={!isEditingEmployment} />
            </div>

          </div>

          {/* Job Title */}
          <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
            <label
              htmlFor="job-title"
              className="text-[14px] font-medium text-(--gray-darker)"
            >
              Job Title
            </label>
            {isEditingEmployment ? (
              <div >
                <BSRealtyDropdown
                  className="w-50! max-sm:w-full! [&_.bsr-dropdown\_input-wrapper]:border-none! [&_.bsr-dropdown\_input-wrapper]:h-9! [&_.bsr-dropdown\_input-wrapper]:p-0!  [&_.bsr-dropdown\_input]:h-full! [&_.bsr-dropdown\_input]:text-(--white-darker)! [&_.bsr-dropdown\_input]:text-end! "
                  options={designationOption}
                  placeholder="Select Job title"
                  value={String(employmentDetails.jobTitle)}
                  onChange={(selected) =>
                    setEmploymentDetails({
                      ...employmentDetails,
                      jobTitle: selected,
                    })
                  }
                />
              </div>
            ) : (
              <p className="text-[14px] font-medium text-(--white-darker)">
                {getLabelFromValue(
                  designationOption,
                  employmentDetails.jobTitle,
                ) || "-"}
              </p>
            )}
          </div>

          {/* Department */}
          <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
            <label
              htmlFor="department"
              className="text-[14px] font-medium text-(--gray-darker)"
            >
              Department
            </label>
            {isEditingEmployment ? (
              <div >
                <BSRealtyDropdown
                  className="w-50! max-sm:w-full! [&_.bsr-dropdown\_input-wrapper]:border-none! [&_.bsr-dropdown\_input-wrapper]:h-9! [&_.bsr-dropdown\_input-wrapper]:p-0!  [&_.bsr-dropdown\_input]:h-full! [&_.bsr-dropdown\_input]:text-(--white-darker)! [&_.bsr-dropdown\_input]:text-end!"
                  options={departmentOption}
                  placeholder="Select Job title"
                  value={String(employmentDetails.department)}
                  onChange={(selected) =>
                    setEmploymentDetails({
                      ...employmentDetails,
                      department: selected,
                    })
                  }
                />
              </div>
            ) : (
              <p className="text-[14px] font-medium text-(--white-darker)">
                {getLabelFromValue(
                  departmentOption,
                  employmentDetails.department,
                ) || "-"}
              </p>
            )}
          </div>

          {/* Start Date */}
          <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
            <label
              htmlFor="start-date"
              className="text-[14px] font-medium text-(--gray-darker)"
            >
              Start Date
            </label>
            {isEditingEmployment ? (
              <div className=" max-sm:w-full">
                <input
                  className="outline-none max-sm:w-full ring-0 focus:border-0 focus:outline-none focus:ring-0 active:border-0 hover:border-0 text-end text-[14px] font-medium text-(--white-darker) mr-0 w-31"
                  id="start-date"
                  type="date"

                  value={employmentDetails.startDate}
                  onChange={(e) =>
                    setEmploymentDetails({
                      ...employmentDetails,
                      startDate: e.target.value,
                    })
                  }
                />
              </div>
            ) : (
              <p className="text-[14px] font-medium text-(--white-darker)">
                {employmentDetails.startDate || '-'}
              </p>
            )}
          </div>

          {/* Employee Type */}
          <div className="flex justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
            <label
              htmlFor="emp-type"
              className="text-[14px] font-medium text-(--gray-darker)"
            >
              Work hours
            </label>
            <div>
              <input className="outline-none w-90 max-sm:w-full ring-0 focus:border-0 focus:outline-none focus:ring-0 active:border-0 hover:border-0 text-end text-[14px] font-medium text-(--white-darker) mr-0"
                id="emp-id"
                type="text"
                value={employmentDetails.workHours}
                onChange={(e) =>
                  setEmploymentDetails({
                    ...employmentDetails,
                    workHours: e.target.value,
                  })
                }
                disabled={!isEditingEmployment} />
            </div>

          </div>
        </form>
      </div>

      {/* Organization & Reporting */}
      <div className="flex flex-col gap-4 p-3">
        <div className="flex justify-between items-center">
          <div className="flex gap-2">
            <div className="flex justify-center items-center bg-(--blue-sky-light) rounded-full h-7 w-7 text-(--blue-salt)">
              {renderMaskIcon("/icons/building-office-2.svg", "20px")}
            </div>
            <h1 className="text-[16px] font-semibold text-(--gray-darker)">
              Organization & Reporting
            </h1>
          </div>

          {isEditingOrg ? (
            <Button
              type="submit"
              size="xs"
              form="organization-info-form"
            >
              Save Changes
            </Button>
          ) : (
            <button
              className="text-[14px] text-(--blue-dark-normal) font-medium flex items-center gap-1 hover:text-(--blue-dark-hover)"
              onClick={() => setIsEditingOrg(true)}
            >
              <MaskIcon src="/icons/edit-pencil.svg" size="14px" />
              Edit
            </button>

          )}
        </div>

        <form id="organization-info-form" onSubmit={handleSaveOrg}>
          {/* Reporting Manager */}
          <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
            <label
              htmlFor="reporting-manager"
              className="text-[14px] font-medium text-(--gray-darker)"
            >
              Reporting Manager
            </label>
            {isEditingOrg ? (
              <div >
                <BSRealtyDropdown
                  className="w-50! max-sm:w-full! [&_.bsr-dropdown\_input-wrapper]:border-none! [&_.bsr-dropdown\_input-wrapper]:h-9! [&_.bsr-dropdown\_input-wrapper]:p-0!  [&_.bsr-dropdown\_input]:h-full! [&_.bsr-dropdown\_input]:text-(--white-darker)! [&_.bsr-dropdown\_input]:text-end!"
                  options={employeesOption}
                  placeholder="Select a manager"
                  value={String(orgInfo.reportingManager)}
                  onChange={(selected) =>
                    setOrgInfo({ ...orgInfo, reportingManager: selected })
                  }
                />
              </div>
            ) : (
              <p className="text-[14px] font-medium text-(--white-darker)">
                {getLabelFromValue(
                  employeesOption,
                  orgInfo.reportingManager,
                ) || "-"}{" "}
              </p>
            )}
          </div>

          {/* Work Location */}
          <div className="flex justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
            <label
              htmlFor="work-location"
              className="text-[14px] font-medium text-(--gray-darker)"
            >
              Work Location{" "}
              <span className="text-(--gray-normal)">(optional)</span>
            </label>
            {isEditingOrg ? (
              <div>
                <BSRealtyDropdown
                  className="w-50! max-sm:w-full! [&_.bsr-dropdown\_input-wrapper]:border-none! [&_.bsr-dropdown\_input-wrapper]:h-9! [&_.bsr-dropdown\_input-wrapper]:p-0!  [&_.bsr-dropdown\_input]:h-full! [&_.bsr-dropdown\_input]:text-(--white-darker)! [&_.bsr-dropdown\_input]:text-end!"
                  options={[{ value: "onsite", label: "Onsite" }, { value: "remote", label: "Remote" }, { value: "hybrid", label: "Hybrid" }]}
                  placeholder="Select a work location"
                  value={orgInfo.workLocation}
                  onChange={(selected) =>
                    setOrgInfo({ ...orgInfo, workLocation: selected })
                  }
                />
              </div>
            ) : (
              <p className="text-[14px] capitalize font-medium text-(--white-darker)">
                {orgInfo.workLocation || "-"}
              </p>
            )}
          </div>


        </form>
      </div>
    </div>
  );
}

export default EmployeeEmployment