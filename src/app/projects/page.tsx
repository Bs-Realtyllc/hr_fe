'use client';

import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/Button/Button';
import { showToast } from '@/lib/toast';
import PageHeader from '@/components/PageHeader';
import MaskIcon from '@/components/ui/MaskIcon';
import InputField from '@/components/InputField/InputField';

type ProjectStatus = 'active' | 'archived' | 'on_hold';

interface Project {
  id: number;
  name: string;
  description: string;
  repo_url: string[];
  docs_url: string[];
  status: ProjectStatus;
  start_date?: string;
  expected_end_date?: string;
  created_at?: string | Date | null;
  team_members?: ProjectTeamMember[];
}

interface ProjectTeamMember {
  id: number;
  name: string;
  profile_picture?: string | null;
}

interface ProjectAssignment {
  employee_id: number;
  name: string;
  profile_picture?: string | null;
}

interface ProjectEmployee {
  id: number;
  name: string;
  email: string;
  designation?: string;
  department?: string;
  profile_picture?: string | null;
}

type ProjectAssignmentRole = 'lead' | 'backend' | 'frontend' | 'ui_ux' | 'qa' | 'devops';

interface ProjectForm {
  name: string;
  description: string;
  status: ProjectStatus;
  repo_url: string[];
  docs_url: string[];
  start_date: string;
  expected_end_date: string;
}

const initialForm: ProjectForm = {
  name: '',
  description: '',
  status: 'active',
  repo_url: [],
  docs_url: [],
  start_date: '',
  expected_end_date: '',
};

/* -------------------- Helpers -------------------- */

const formatDate = (date?: string) => {
  if (!date) return '—';

  return new Date(date).toLocaleDateString();
};

const formatCardDate = (date?: string | Date | null) => {
  if (!date) return '—';

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return '—';

  return parsedDate.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
};

const getMemberInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const getMemberPhotoUrl = (profilePicture?: string | null) => {
  if (!profilePicture) return null;
  if (profilePicture.startsWith('http')) return profilePicture;

  const backendUrl = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/api\/?$/, '');
  return `${backendUrl}/uploads/profile/photo/${encodeURIComponent(profilePicture)}`;
};

const formatStatus = (status: ProjectStatus) => {
  if (status === 'active') return 'In Progress';
  if (status === 'archived') return 'Completed';

  return status.replace('_', ' ').replace(/\b\w/g, char => char.toUpperCase());
};

const getAssignmentRole = (designation?: string): ProjectAssignmentRole | null => {
  const normalized = designation?.toLowerCase() ?? '';

  if (normalized.includes('lead')) return 'lead';
  if (normalized.includes('backend')) return 'backend';
  if (normalized.includes('frontend')) return 'frontend';
  if (normalized.includes('design') || normalized.includes('ui') || normalized.includes('ux')) return 'ui_ux';
  if (normalized.includes('qa') || normalized.includes('quality') || normalized.includes('test')) return 'qa';
  if (normalized.includes('devops') || normalized.includes('operations')) return 'devops';

  return null;
};

const projectStatusStyles: Record<ProjectStatus, { backgroundColor: string; color: string }> = {
  active: {
    backgroundColor: '#E5F4FB',
    color: '#3498D2',
  },
  on_hold: {
    backgroundColor: '#FFF1D8',
    color: '#F0A128',
  },

  archived: {
    backgroundColor: '#E3F5E9',
    color: '#16A34A',
  },
};

type CreatedDateFilter = 'all' | 'today' | 'yesterday' | 'last7days' | 'last30days' | 'custom';

const getDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const getProjectCreatedDateKey = (project: Project) => {
  if (!project.created_at) return null;

  const date = new Date(project.created_at);

  return Number.isNaN(date.getTime()) ? null : getDateKey(date);
};

const getProjectProgress = (startDate?: string, endDate?: string) => {
  if (!startDate || !endDate) return null;

  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  const today = Date.now();

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return null;
  }

  if (end === start) {
    return today >= end ? 100 : 0;
  }

  const percentage = ((today - start) / (end - start)) * 100;

  return Math.round(Math.min(Math.max(percentage, 0), 100));
};

function ProjectProgressRing({ progress }: { progress: number | null }) {
  if (progress === null) return <span className="text-muted">—</span>;

  const size = 42;
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const isComplete = progress >= 100;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div
      role="progressbar"
      aria-label="Project progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isComplete ? '#16A34A' : '#E2EBF3'}
          strokeWidth={strokeWidth}
        />
        {progress > 0 && !isComplete && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#235E94"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.3s ease' }}
          />
        )}
      </svg>

      {isComplete ? (
        <svg
          aria-hidden="true"
          className="absolute"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M5 12.5 10 17l9-10"
            stroke="#16A34A"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <span className="absolute text-[11px] font-semibold text-(--gray-darker)">
          {progress}%
        </span>
      )}
    </div>
  );
}

function ProjectMemberAvatars({ members }: { members: ProjectTeamMember[] }) {
  if (members.length === 0) return null;

  const visibleMembers = members.slice(0, 3);
  const remainingCount = members.length - visibleMembers.length;

  return (
    <div
      className="flex shrink-0 items-center -space-x-3"
      role="img"
      aria-label={`${members.length} project team member${members.length === 1 ? '' : 's'}`}
    >
      {visibleMembers.map((member, index) => {
        const photoUrl = getMemberPhotoUrl(member.profile_picture);

        return (
          <span
            key={member.id}
            title={member.name}
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#339CD4] text-[16px] font-semibold text-white"
            style={{ zIndex: index + 1 }}
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt=""
                className="h-full w-full rounded-full object-cover"
              />

            ) : (
              getMemberInitials(member.name)
            )}
          </span>

        );
      })}
      {remainingCount > 0 && (
        <span
          title={`${remainingCount} more team member${remainingCount === 1 ? '' : 's'}`}
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#339CD4] text-[14px] font-semibold text-white"
          style={{ zIndex: visibleMembers.length + 1 }}
        >
          +{remainingCount}
        </span>
      )}
    </div>
  );
}

/* -------------------- Multi URL Field -------------------- */

interface MultiUrlFieldProps {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}

function MultiUrlField({
  label,
  values,
  onChange,
}: MultiUrlFieldProps) {
  const add = () => onChange([...values, '']);

  const remove = (index: number) => {
    onChange(values.filter((_, i) => i !== index));
  };

  const update = (index: number, value: string) => {
    onChange(
      values.map((item, i) => (i === index ? value : item))
    );
  };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>

      <div className="flex flex-col gap-2">
        {values.map((value, index) => (
          <div key={index} className="flex items-center gap-2">
            <input
              className="form-input"
              type="url"
              value={value}
              placeholder="https://..."
              onChange={e => update(index, e.target.value)}
              style={{ flex: 1, marginBottom: 0 }}
            />

            <button
              type="button"
              className="btn btn-text btn-xs btn-danger"
              style={{ flexShrink: 0, padding: 8 }}
              onClick={() => remove(index)}
              title="Remove URL"
              aria-label={`Remove ${label} URL ${index + 1}`}
            >
              <span
                className="icon-mask"
                style={{
                  WebkitMaskImage: 'url(/icons/x.svg)',
                  maskImage: 'url(/icons/x.svg)',
                }}
              />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={add}
          className="flex items-center justify-center gap-2 rounded-md border border-dashed p-2 text-sm"
          style={{
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-muted)',
            background: 'transparent',
          }}
        >
          <span
            className="icon-mask"
            style={{
              width: 14,
              height: 14,
              WebkitMaskImage: 'url(/icons/plus.svg)',
              maskImage: 'url(/icons/plus.svg)',
            }}
          />
          Add URL
        </button>
      </div>
    </div>
  );
}

/* -------------------- Project Page -------------------- */

function ProjectPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  /* ---------- States ---------- */

  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [projectView, setProjectView] = useState<'list' | 'grid'>('list');
  const [nameSortDirection, setNameSortDirection] = useState<'asc' | 'desc'>('asc');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [createdDateFilter, setCreatedDateFilter] = useState<CreatedDateFilter>('all');
  const [customDateFrom, setCustomDateFrom] = useState('');
  const [customDateTo, setCustomDateTo] = useState('');
  const sortMenuRef = useRef<HTMLDivElement>(null);

  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [employees, setEmployees] = useState<ProjectEmployee[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState('');
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [showEmployees, setShowEmployees] = useState(false);
  const [projectLeadId, setProjectLeadId] = useState('');
  const [teamMemberIds, setTeamMemberIds] = useState<number[]>([]);
  const [teamMemberRoles, setTeamMemberRoles] = useState<Record<number, ProjectAssignmentRole | ''>>({});
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const employeePickerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<ProjectForm>(initialForm);

  /* ---------- Fetch Projects ---------- */

  const fetchProjects = async () => {
    try {
      setLoading(true);

      const response = await api.get<Project[]>('/projects');
      const projectList = Array.isArray(response) ? response : [];
      let teamRequestsFailed = false;

      const projectsWithTeams = await Promise.all(
        projectList.map(async project => {
          try {
            const assignments = await api.get<ProjectAssignment[]>(
              `/projects/${project.id}/assignments`
            );

            return {
              ...project,
              team_members: assignments.map(assignment => ({
                id: assignment.employee_id,
                name: assignment.name,
                profile_picture: assignment.profile_picture,
              })),
            };
          } catch (error) {
            teamRequestsFailed = true;
            console.error(`Failed to load team members for project ${project.id}:`, error);
            return project;
          }
        })
      );

      if (teamRequestsFailed) {
        showToast('error', 'Some project team members could not be loaded');
      }

      setProjects(projectsWithTeams);
    } catch (error) {
      console.error('Failed to fetch projects:', error);
      showToast('error', 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    if (!showModal || !isAdmin) return;

    setEmployeesLoading(true);
    setEmployeesError('');
    api.get<ProjectEmployee[]>('/employees')
      .then(response => setEmployees(Array.isArray(response) ? response : []))
      .catch(error => {
        console.error('Failed to load employees for project assignment:', error);
        setEmployeesError('Unable to load employees.');
        showToast('error', 'Failed to load employees');
      })
      .finally(() => setEmployeesLoading(false));
  }, [showModal, isAdmin]);

  useEffect(() => {
    const closeEmployeeMenu = (event: MouseEvent) => {
      if (
        employeePickerRef.current &&
        !employeePickerRef.current.contains(event.target as Node)
      ) {
        setShowEmployees(false);
      }
    };

    document.addEventListener('mousedown', closeEmployeeMenu);
    return () => document.removeEventListener('mousedown', closeEmployeeMenu);
  }, []);

  useEffect(() => {
    if (!showSortMenu) return;

    function closeSortMenuOnOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !sortMenuRef.current?.contains(event.target)
      ) {
        setShowSortMenu(false);
      }
    }

    document.addEventListener('pointerdown', closeSortMenuOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeSortMenuOnOutsideClick);
  }, [showSortMenu]);

  /* ---------- Search Projects ---------- */

  const filteredProjects = projects.filter(project => {
    const query = search.trim().toLowerCase();

    const matchesSearch = !query || (
      project.name?.toLowerCase().includes(query) ||
      project.description?.toLowerCase().includes(query) ||
      project.status?.toLowerCase().includes(query)
    );

    if (!matchesSearch) return false;
    if (statusFilter !== 'all' && project.status !== statusFilter) return false;
    if (createdDateFilter === 'all') return true;

    const createdDate = getProjectCreatedDateKey(project);
    if (!createdDate) return false;

    const today = new Date();
    const todayKey = getDateKey(today);

    if (createdDateFilter === 'today') return createdDate === todayKey;
    if (createdDateFilter === 'yesterday') {
      today.setDate(today.getDate() - 1);
      return createdDate === getDateKey(today);
    }

    if (createdDateFilter === 'last7days' || createdDateFilter === 'last30days') {
      today.setDate(today.getDate() - (createdDateFilter === 'last7days' ? 6 : 29));
      return createdDate >= getDateKey(today) && createdDate <= todayKey;
    }

    return (
      (!customDateFrom || createdDate >= customDateFrom) &&
      (!customDateTo || createdDate <= customDateTo)
    );
  }).sort((a, b) => {
    const nameOrder = a.name.localeCompare(b.name, undefined, {
      sensitivity: 'base',
      numeric: true,
    });

    return nameSortDirection === 'asc' ? nameOrder : -nameOrder;
  });

  /* ---------- Form Handlers ---------- */

  const updateForm = <K extends keyof ProjectForm>(
    field: K,
    value: ProjectForm[K]
  ) => {
    setForm(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const filteredEmployees = employees
    .filter(employee => employee.id !== Number(projectLeadId))
    .filter(employee => !teamMemberIds.includes(employee.id))
    .filter(employee => {
      const query = employeeSearch.trim().toLowerCase();
      return (
        employee.name.toLowerCase().includes(query) ||
        employee.email.toLowerCase().includes(query) ||
        employee.designation?.toLowerCase().includes(query) ||
        employee.department?.toLowerCase().includes(query)
      );
    });

  const selectTeamMember = (employee: ProjectEmployee) => {
    setTeamMemberIds(current => [...current, employee.id]);
    setTeamMemberRoles(current => ({
      ...current,
      [employee.id]: getAssignmentRole(employee.designation) ?? '',
    }));
    setEmployeeSearch('');
    setShowEmployees(true);
  };

  const removeTeamMember = (employeeId: number) => {
    setTeamMemberIds(current => current.filter(id => id !== employeeId));
    setTeamMemberRoles(current => {
      const next = { ...current };
      delete next[employeeId];
      return next;
    });
  };

  const addSelectedFiles = (files: FileList | null) => {
    if (!files) return;
    const droppedFiles = Array.from(files);
    const allowedFiles = droppedFiles.filter(file => /\.(pdf|doc|pptx)$/i.test(file.name));

    if (allowedFiles.length !== droppedFiles.length) {
      showToast('error', 'Only PDF, DOC, and PPTX files are supported');
    }

    setSelectedFiles(current => [...current, ...allowedFiles]);
  };

  const closeModal = () => {
    setShowModal(false);
    setForm({ ...initialForm, repo_url: [], docs_url: [] });
    setProjectLeadId('');
    setTeamMemberIds([]);
    setTeamMemberRoles({});
    setEmployeeSearch('');
    setShowEmployees(false);
    setSelectedFiles([]);
    setIsDraggingFiles(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /* ---------- Create Project ---------- */

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!form.name.trim()) {
      showToast('error', 'Project name is required');
      return;
    }

    if (
      form.start_date &&
      form.expected_end_date &&
      form.expected_end_date < form.start_date
    ) {
      showToast('error', 'Expected end date cannot be before start date');
      return;
    }

    if (!projectLeadId) {
      showToast('error', 'Project lead is required');
      return;
    }

    if (teamMemberIds.length === 0) {
      showToast('error', 'Select at least one team member');
      return;
    }

    if (teamMemberIds.some(employeeId => !teamMemberRoles[employeeId])) {
      showToast('error', 'Select a project role for each team member');
      return;
    }

    const assignments = [
      { employee_id: Number(projectLeadId), role: 'lead' },
      ...teamMemberIds.flatMap(employeeId => {
        const role = teamMemberRoles[employeeId];
        return role ? [{ employee_id: employeeId, role }] : [];
      }),
    ];

    const payload = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      repo_url: form.repo_url.filter(url => url.trim()),
      docs_url: form.docs_url.filter(url => url.trim()),
      start_date: form.start_date || null,
      expected_end_date: form.expected_end_date || null,
    };

    try {
      setSubmitting(true);

      const createdProject = await api.post<{ id: number }>('/projects', payload);
      const assignmentResults = await Promise.allSettled(
        assignments.map(assignment =>
          api.post(`/projects/${createdProject.id}/assignments`, assignment)
        )
      );
      const assignmentFailures = assignmentResults.filter(
        result => result.status === 'rejected'
      );
      assignmentFailures.forEach(result => {
        if (result.status === 'rejected') {
          console.error('Failed to assign project team member:', result.reason);
        }
      });
      const hadSelectedFiles = selectedFiles.length > 0;
      closeModal();
      await fetchProjects();

      if (assignmentFailures.length > 0) {
        showToast('error', 'Project created, but some team assignments could not be saved');
      } else if (hadSelectedFiles) {
        showToast('error', 'Project created, but file attachments are not supported by the current API');
      } else {
        showToast('success', 'Project created successfully');
      }
    } catch (error) {
      console.error('Failed to create project:', error);
      showToast('error', 'Failed to create project');
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- Project Status ---------- */

  const renderStatus = (status: ProjectStatus) => (
    <span
      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[14px] font-medium"
      style={projectStatusStyles[status]}
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {formatStatus(status)}
    </span>
  );

  /* -------------------- UI -------------------- */

  return (
    <div>
      <PageHeader
        title="Projects"
        discription="View the projects assigned to you and stay updated on your work and progress."
      />

      {/* ---------- Toolbar ---------- */}

      <div className="flex w-full items-center gap-3 mb-4">

        {/* Search */}

        <div className="search-bar flex-1">
          <span
            className="icon-mask search-bar-icon"
            style={{
              WebkitMaskImage: 'url(/icons/search.svg)',
              maskImage: 'url(/icons/search.svg)',
            }}
          />

          <input
            className="form-input"
            type="search"
            placeholder="Search projects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* View Toggle */}

        <div className="flex p-2 rounded-lg bg-(--soft-white-light) gap-1">
          <button
            type="button"
            onClick={() => setProjectView('list')}
            className={`flex justify-center items-center px-2 py-1 rounded-sm transition-colors ${projectView === 'list'
              ? 'bg-(--color-primary-light)'
              : 'hover:bg-(--color-primary-light)'
              }`}
            aria-label="List view"
            title="List view"
          >
            <img src="/icons/menu.svg" alt="" width={20} height={20} />
          </button>

          <button
            type="button"
            onClick={() => setProjectView('grid')}
            className={`flex justify-center items-center px-2 py-1 rounded-sm transition-colors ${projectView === 'grid'
              ? 'bg-(--color-primary-light)'
              : 'hover:bg-(--color-primary-light)'
              }`}
            aria-label="Grid view"
            title="Grid view"
          >
            <img src="/icons/grid.svg" alt="" width={20} height={20} />
          </button>
        </div>

        <div ref={sortMenuRef} className="relative flex p-2 rounded-lg bg-(--soft-white-light) gap-1">
          <button
            type="button"
            onClick={() => setShowSortMenu(prev => !prev)}
            aria-label="Open project filters"
            aria-expanded={showSortMenu}
            className="flex items-center justify-center rounded-md p-1 hover:bg-(--color-primary-light)"
          >
            <img className="rotate-90" src="/icons/bar-chart-2.svg" alt="" width={20} height={20} />
          </button>

          {showSortMenu && (
            <div
              role="dialog"
              aria-label="Filter projects"
              className="absolute right-0 top-full z-50 mt-1 w-[264px] border border-[#E6E6E6] bg-(--soft-white-light-active) p-3 rounded-lg space-y-7"
            >
              <div className="space-y-2">
                <p className="text-[12px] text-(--soft-white-dark-active) font-semibold">Status</p>
                <div>
                  {([
                    { value: 'all', label: 'All' },
                    { value: 'active', label: 'In Progress' },
                    { value: 'on_hold', label: 'On Hold' },
                    { value: 'archived', label: 'Completed' },
                  ] as const).map(option => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setStatusFilter(option.value)}
                      aria-pressed={statusFilter === option.value}
                      className={`rounded-lg flex w-full items-center gap-1 p-2 ${statusFilter === option.value
                        ? 'bg-[#E9EFF4]'
                        : 'hover:bg-[#E9EFF4]'
                        }`}
                    >
                      <span className="w-3 shrink-0 text-[#339CD4]">
                        {statusFilter === option.value ? '✓' : ''}
                      </span>
                      <span className='text-[14px] font-medium text-(--gray-dark-hover)'>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[12px] text-(--soft-white-dark-active) font-semibold">Created Date</p>
                <div>
                  {([
                    { value: 'all', label: 'All' },
                    { value: 'today', label: 'Today' },
                    { value: 'yesterday', label: 'Yesterday' },
                    { value: 'last7days', label: 'Last 7 days' },
                    { value: 'last30days', label: 'Last 30 days' },
                    { value: 'custom', label: 'Custom' },
                  ] as const).map(option => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setCreatedDateFilter(option.value)}
                      aria-pressed={createdDateFilter === option.value}
                      className={`rounded-lg flex w-full items-center gap-1 p-2 ${createdDateFilter === option.value
                        ? 'bg-[#E9EFF4]'
                        : 'hover:bg-[#E9EFF4]'
                        }`}
                    >
                      <span className="w-3 shrink-0 text-[#339CD4]">
                        {createdDateFilter === option.value ? '✓' : ''}
                      </span>
                      <span className='text-[14px] font-medium text-(--gray-dark-hover)'>{option.label}</span>
                    </button>
                  ))}

                  {createdDateFilter === 'custom' && (
                    <div className="flex flex-col gap-1 px-2 pt-2">
                      <label className="flex flex-col gap-1 text-[11px] text-muted">
                        From
                        <input
                          className="form-input"
                          type="date"
                          value={customDateFrom}
                          max={customDateTo || undefined}
                          onChange={event => setCustomDateFrom(event.target.value)}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] text-muted">
                        To
                        <input
                          className="form-input"
                          type="date"
                          value={customDateTo}
                          min={customDateFrom || undefined}
                          onChange={event => setCustomDateTo(event.target.value)}
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Create Project */}

        {isAdmin && (
          <Button
            variant="primary"
            size="small"
            onClick={() => setShowModal(true)}
            leftIcon={
              <span
                className="icon-mask"
                style={{
                  height: 16,
                  width: 16,
                  WebkitMaskImage: 'url(/icons/plus.svg)',
                  maskImage: 'url(/icons/plus.svg)',
                }}
              />
            }
          >
            New Project
          </Button>
        )}
      </div>

      {/* ---------- Project Content ---------- */}

      {
        loading ? (
          <div className="card flex min-h-[240px] items-center justify-center">
            <p className="text-muted">Loading projects...</p>
          </div>
        ) : projects.length === 0 ? (

          /* Empty State */

          <div className="bg-(--soft-white-light) flex justify-center items-center w-full rounded-lg min-h-[400px]">
            <div className="w-full max-w-[574px] flex flex-col items-center">
              <img
                src="/images/empty-project.png"
                alt="No projects"
                className="h-[186px] w-[160px]"
              />

              <div className="flex flex-col px-2 py-4 gap-1 text-center">
                <h3 className="text-[20px] font-semibold text-[#111920]">
                  No projects assigned yet
                </h3>

                <p className="text-[16px] font-medium text-(--gray-normal-active)">
                  Projects assigned to you will appear here. You'll be able
                  to view project details, add your tasks, and track your
                  progress.
                </p>
              </div>
            </div>
          </div>

        ) : filteredProjects.length === 0 ? (

          /* No Search Results */

          <div className="card flex min-h-[240px] items-center justify-center">
            <p className="text-muted">
              No projects match "{search}"
            </p>
          </div>

        ) : projectView === 'list' ? (

          /* ---------- List View ---------- */

          <div className="p-4 w-full overflow-x-auto rounded-lg bg-(--soft-white-light)">
            <div
              role="table"
              aria-label="Projects"
              className="w-full space-y-2"
            >
              <div
                role="row"
                className="grid grid-cols-5 px-4 py-1 bg-(--soft-white-normal) rounded-lg"
              >
                <div role="columnheader" className="flex gap-2 text-left text-(--gray-dark-active) text-[14px] font-semibold py-2">
                  Project Name
                  <button
                    type="button"
                    onClick={() =>
                      setNameSortDirection(current => current === 'asc' ? 'desc' : 'asc')
                    }
                    aria-label={`Sort by project name ${nameSortDirection === 'asc' ? 'ascending' : 'descending'}`}
                    title={`Sort by project name ${nameSortDirection === 'asc' ? 'ascending' : 'descending'}`}
                    className="bg-(--gray-normal) p-1 rounded-full h-[22px] w-[22px] flex items-center justify-center cursor-pointer "
                  >
                    <MaskIcon
                      src="/icons/arrow-up.svg"
                      size={18}
                      color="white"
                      className={`transition-transform duration-200 ${nameSortDirection === 'desc' ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>

                <div role="columnheader" className="text-center text-(--gray-dark-active) text-[14px] font-semibold py-2">
                  Team Members
                </div>

                <div role="columnheader" className="text-center text-(--gray-dark-active) text-[14px] font-semibold py-2">
                  Due Date
                </div>

                <div role="columnheader" className="text-center text-(--gray-dark-active) text-[14px] font-semibold py-2">
                  Status
                </div>

                <div role="columnheader" className=" text-center text-(--gray-dark-active) text-[14px] font-semibold py-2">
                  Progress
                </div>
              </div>

              <div role="rowgroup" className="flex flex-col">
                {filteredProjects.map(project => (
                  <div
                    key={project.id}
                    role="row"
                    className="grid grid-cols-5 px-4 py-1 border-b border-(--gray-light-hover) items-center rounded-lg hover:bg-[#EBF5FB]"
                  >
                    <div role="cell">
                      <div className="text-[14px] text-(--gray-darker) font-semibold">
                        {project.name}
                      </div>
                    </div>

                    <div role="cell" className="flex justify-center">
                      {project.team_members?.length ? (
                        <ProjectMemberAvatars members={project.team_members} />
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </div>

                    <div role="cell" className='text-[14px] text-(--gray-dark) text-center'>
                      {formatDate(project.expected_end_date)}
                    </div>

                    <div role="cell" className='text-center'>
                      {renderStatus(project.status)}
                    </div>

                    <div role="cell" className='text-center'>
                      {(() => {
                        const pct = getProjectProgress(
                          project.start_date,
                          project.expected_end_date
                        );

                        return <ProjectProgressRing progress={pct} />;
                      })()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>


        ) : (

          /* ---------- Grid View ---------- */

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map(project => {
              const progress = getProjectProgress(
                project.start_date,
                project.expected_end_date
              );
              const teamMembers = project.team_members ?? [];

              return (
                <div key={project.id} className="bg-(--soft-white-light) p-6 rounded-xl flex min-h-[217px] flex-col gap-3">
                  <div className=''>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <MaskIcon
                          src="/icons/briefcase.svg"
                          size={18}
                          color="var(--gray-dark-active)"
                        />
                        <h3 className="text-[#17212B] text-[18px] font-semibold">
                          {project.name}
                        </h3>
                      </div>
                      {renderStatus(project.status)}
                    </div>

                    <p className="pl-[26px] text-[14px] font-medium text-(--gray-dark)">
                      Created on {formatCardDate(project.created_at)}
                    </p>
                  </div>



                  <div className='border-t border-(--gray-light-hover) py-3 space-y-2'>
                    <div className=" flex items-center justify-between text-(--gray-dark-active) font-semibold">
                      <span>Progress</span>
                      <span>{progress === null ? '—' : `${progress}%`}</span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: '#E9EFF4' }}
                      role="progressbar"
                      aria-label={`${project.name} progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progress ?? 0}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${progress ?? 0}%`,
                          backgroundColor: '#235E94',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-1.5 text-(--gray-dark)">
                      <MaskIcon
                        src="/icons/clock.svg"
                        size={18}
                        color="var(--gray-dark)"
                      />
                      <span className="truncate text-[16px] font-semibold">
                        {formatCardDate(project.expected_end_date)}
                      </span>
                    </div>

                    <ProjectMemberAvatars members={teamMembers} />
                  </div>
                </div>
              );
            })}
          </div>
        )
      }

      {/* ---------- New Project Modal ---------- */}

      {
        showModal && (
          <div
            className="modal-overlay"
            onClick={() => {
              if (!submitting) closeModal();
            }}
          >
            <div
              className="modal project-create-modal"
              style={{ maxWidth: 590, padding: 24 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="modal-header project-create-header">
                <h2 className="flex items-center gap-2">
                  <MaskIcon src="/icons/briefcase.svg" size={16} color="var(--color-text-body)" />
                  Add Project
                </h2>

                <button
                  type="button"
                  className="modal-close"
                  onClick={closeModal}
                  disabled={submitting}
                  aria-label="Close add project form"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleSubmit} className="project-create-form">
                <div className="form-group">
                  <label className="form-label" htmlFor="project-name">Project Name *</label>

                  <InputField id="project-name"
                    value={form.name}
                    onChange={e => updateForm('name', e.target.value)}
                    placeholder="Enter Projectname"
                    required />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="project-description">Project Description *</label>
                  <textarea
                    id="project-description"
                    className="form-textarea"
                    value={form.description}
                    onChange={e => updateForm('description', e.target.value)}
                    placeholder="Describe the project, its objective, and key outcomes..."
                    required
                    style={{ minHeight: 88 }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="form-group">
                    <label className="form-label" htmlFor="project-start-date">Start Date *</label>

                    <InputField id="project-start-date"
                      type="date"
                      value={form.start_date}
                      onChange={e => updateForm('start_date', e.target.value)}
                      required />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="project-deadline">Deadline *</label>

                    <InputField id="project-deadline"
                      type="date"
                      min={form.start_date || undefined}
                      value={form.expected_end_date}
                      onChange={e => updateForm('expected_end_date', e.target.value)}
                      required />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="form-group">
                    <label className="form-label" htmlFor="project-lead">Project Lead *</label>
                    <select
                      id="project-lead"
                      className="form-select"
                      value={projectLeadId}
                      onChange={event => {
                        const nextLeadId = event.target.value;
                        setProjectLeadId(nextLeadId);
                        const nextTeamMemberId = Number(nextLeadId);
                        if (nextTeamMemberId) removeTeamMember(nextTeamMemberId);
                      }}
                      required
                    >
                      <option value="">Select Project Lead</option>
                      {employees.map(employee => (
                        <option key={employee.id} value={employee.id}>{employee.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="project-status">Status *</label>
                    <select
                      id="project-status"
                      className="form-select"
                      value={form.status}
                      onChange={event => updateForm('status', event.target.value as ProjectStatus)}
                      required
                    >
                      <option value="active">In Progress</option>
                      <option value="on_hold">On Hold</option>
                      <option value="archived">Completed</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="project-team-search">Team Member *</label>
                  <div ref={employeePickerRef} className="relative">
                    <div className="relative">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />

                      <InputField id="project-team-search"
                        type="text"
                        value={employeeSearch}
                        onFocus={() => setShowEmployees(true)}
                        onChange={event => {
                          setEmployeeSearch(event.target.value);
                          setShowEmployees(true);
                        }}
                        placeholder="Search by name or email to add attendees"
                        aria-expanded={showEmployees}
                        aria-controls="project-team-options" />
                    </div>
                    {showEmployees && (
                      <div id="project-team-options" className="project-team-dropdown">
                        {employeesLoading ? (
                          <p className="p-3 text-xs text-gray-500">Loading employees...</p>
                        ) : employeesError ? (
                          <p className="p-3 text-xs text-red-500">{employeesError}</p>
                        ) : filteredEmployees.length > 0 ? (
                          filteredEmployees.map(employee => (
                            <button
                              key={employee.id}
                              type="button"
                              onClick={() => selectTeamMember(employee)}
                              className="project-team-option"
                            >
                              <span className="project-team-avatar">
                                {getMemberPhotoUrl(employee.profile_picture) ? (
                                  <img
                                    src={getMemberPhotoUrl(employee.profile_picture) ?? undefined}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : getMemberInitials(employee.name)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-medium text-[#17212B]">{employee.name}</span>
                                <span className="block truncate text-[10px] text-gray-500">{employee.email}</span>
                              </span>
                              {employee.designation && (
                                <span className="max-w-[35%] truncate text-[10px] text-gray-500">{employee.designation}</span>
                              )}
                            </button>
                          ))
                        ) : (
                          <p className="p-3 text-xs text-gray-500">
                            {employeeSearch ? 'No employees found.' : 'No more employees to add.'}
                          </p>
                        )}
                      </div>
                    )}
                    {teamMemberIds.length > 0 && (
                      <div className="mt-2">
                        <p className="mb-1 text-[9px] font-medium uppercase text-[#64748B]">
                          Selected attendees ({teamMemberIds.length})
                        </p>
                        <div className="space-y-1">
                          {teamMemberIds.map(employeeId => {
                            const employee = employees.find(member => member.id === employeeId);
                            if (!employee) return null;
                            return (
                              <div key={employee.id} className="project-selected-member">
                                <span className="project-team-avatar">
                                  {getMemberPhotoUrl(employee.profile_picture) ? (
                                    <img
                                      src={getMemberPhotoUrl(employee.profile_picture) ?? undefined}
                                      alt=""
                                      className="h-full w-full object-cover"
                                    />
                                  ) : getMemberInitials(employee.name)}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[11px] font-medium text-[#17212B]">{employee.name}</span>
                                  <span className="block truncate text-[9px] text-gray-500">{employee.email}</span>
                                </span>
                                {employee.designation && (
                                  <span className="text-[10px] text-gray-500">{employee.designation}</span>
                                )}
                                {!teamMemberRoles[employee.id] && (
                                  <select
                                    className="project-member-role"
                                    value={teamMemberRoles[employee.id] ?? ''}
                                    onChange={event => setTeamMemberRoles(current => ({
                                      ...current,
                                      [employee.id]: event.target.value as ProjectAssignmentRole | '',
                                    }))}
                                    aria-label={`Project role for ${employee.name}`}
                                  >
                                    <option value="">Select role</option>
                                    <option value="lead">Lead</option>
                                    <option value="backend">Backend</option>
                                    <option value="frontend">Frontend</option>
                                    <option value="ui_ux">UI/UX</option>
                                    <option value="qa">QA</option>
                                    <option value="devops">DevOps</option>
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeTeamMember(employee.id)}
                                  className="px-1 text-gray-500 hover:text-red-500"
                                  aria-label={`Remove ${employee.name}`}
                                >
                                  ×
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Related Documents</label>
                  <div
                    className={`project-document-dropzone ${isDraggingFiles ? 'is-dragging' : ''}`}
                    onDragOver={event => {
                      event.preventDefault();
                      setIsDraggingFiles(true);
                    }}
                    onDragLeave={() => setIsDraggingFiles(false)}
                    onDrop={event => {
                      event.preventDefault();
                      setIsDraggingFiles(false);
                      addSelectedFiles(event.dataTransfer.files);
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.pptx"
                      multiple
                      className="sr-only"
                      onChange={event => {
                        addSelectedFiles(event.target.files);
                        event.target.value = '';
                      }}
                    />
                    <span className="text-xs font-medium text-[#17212B]">Drag and drop files here</span>
                    <span className="text-[10px] text-gray-500">or</span>
                    <Button
                      type="button"
                      variant="primary"
                      size="xs"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Browse files
                    </Button>
                    <span className="text-[9px] text-gray-500">Supported format: PDF, DOC, PPTX</span>
                    {selectedFiles.length > 0 && (
                      <div className="project-selected-files">
                        {selectedFiles.map((file, index) => (
                          <div key={`${file.name}-${index}`} className="flex items-center justify-between gap-2">
                            <span className="truncate">{file.name}</span>
                            <button
                              type="button"
                              onClick={() => setSelectedFiles(current => current.filter((_, fileIndex) => fileIndex !== index))}
                              aria-label={`Remove ${file.name}`}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-muted">Add project links instead</summary>
                    <div className="mt-2">
                      <MultiUrlField
                        label="Repository URLs"
                        values={form.repo_url}
                        onChange={values => updateForm('repo_url', values)}
                      />
                      <MultiUrlField
                        label="Documentation URLs"
                        values={form.docs_url}
                        onChange={values => updateForm('docs_url', values)}
                      />
                    </div>
                  </details> */}
                </div>

                <div className="flex justify-end gap-2 mt-4">
                  <Button
                    variant="text"
                    size="small"
                    onClick={closeModal}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>

                  <Button
                    variant="primary"
                    type="submit"
                    size="small"
                    disabled={submitting}
                  >
                    {submitting ? 'Scheduling...' : 'Schedule'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )
      }
    </div >
  );
}

export default ProjectPage;
