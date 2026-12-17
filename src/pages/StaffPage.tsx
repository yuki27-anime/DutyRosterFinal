import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, UserCheck, UserX, X } from 'lucide-react';
import { StaffMember } from '../types/roster';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface StaffPageProps {
  staff: StaffMember[];
  onSaveStaff: (member: StaffMember) => Promise<void>;
}

type StaffFilter = 'all' | 'active' | 'inactive';

export const StaffPage: React.FC<StaffPageProps> = ({ staff, onSaveStaff }) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StaffFilter>('all');
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);

  const [employeeId, setEmployeeId] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmTarget, setConfirmTarget] = useState<StaffMember | null>(null);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((member) => {
      if (filter === 'active' && !member.active) return false;
      if (filter === 'inactive' && member.active) return false;
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        member.employeeId.toLowerCase().includes(q) ||
        member.role.toLowerCase().includes(q) ||
        member.department.toLowerCase().includes(q)
      );
    });
  }, [staff, filter, search]);

  const openAddModal = () => {
    setEditingMember(null);
    setEmployeeId('');
    setName('');
    setRole('');
    setDepartment('');
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (member: StaffMember) => {
    setEditingMember(member);
    setEmployeeId(member.employeeId);
    setName(member.name);
    setRole(member.role);
    setDepartment(member.department);
    setFormError('');
    setShowFormModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = employeeId.trim();
    const trimmedName = name.trim();
    const trimmedRole = role.trim();
    const trimmedDept = department.trim();

    if (!trimmedId || !trimmedName) {
      setFormError('Employee ID and Full Name are required.');
      return;
    }

    const duplicate = staff.find(
      (s) =>
        s.employeeId.trim().toLowerCase() === trimmedId.toLowerCase() &&
        s.id !== editingMember?.id
    );
    if (duplicate) {
      setFormError(
        `Employee ID "${trimmedId}" is already assigned to ${duplicate.name}. Duplicate Employee IDs are not permitted.`
      );
      return;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const updated: StaffMember = editingMember
        ? {
            ...editingMember,
            employeeId: trimmedId,
            name: trimmedName,
            role: trimmedRole || 'Duty Staff',
            department: trimmedDept || 'Operations',
            updatedAt: nowIso,
          }
        : {
            id: `stf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            employeeId: trimmedId,
            name: trimmedName,
            role: trimmedRole || 'Duty Staff',
            department: trimmedDept || 'Operations',
            active: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

      await onSaveStaff(updated);
      setShowFormModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (member: StaffMember) => {
    const nowIso = new Date().toISOString();
    await onSaveStaff({
      ...member,
      active: !member.active,
      updatedAt: nowIso,
      deactivatedAt: member.active ? nowIso : undefined,
    });
    setConfirmTarget(null);
  };

  const activeCount = staff.filter((s) => s.active).length;
  const inactiveCount = staff.length - activeCount;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Directory · {activeCount} active · {inactiveCount} inactive · Historical snapshots preserved
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Staff Management
          </h1>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111] transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add Staff Member
        </button>
      </div>

      {/* Search & Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, Employee ID, role, or department..."
            className="w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-1 self-start">
          {(['all', 'active', 'inactive'] as StaffFilter[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                filter === item
                  ? 'bg-black text-white'
                  : 'text-neutral-600 hover:text-black'
              }`}
            >
              {item === 'all'
                ? `All (${staff.length})`
                : item === 'active'
                ? `Active (${activeCount})`
                : `Inactive (${inactiveCount})`}
            </button>
          ))}
        </div>
      </div>

      {/* Staff Table / Mobile Cards */}
      {filteredStaff.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-10 text-center">
          <p className="text-sm font-semibold text-black">No matching staff records</p>
          <p className="mt-1 text-xs text-neutral-500">
            Adjust your search filter or add a new staff member.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#F7F7F7] text-xs font-semibold text-neutral-700">
                  <th className="px-4 py-3 whitespace-nowrap">Employee ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Full Name</th>
                  <th className="px-4 py-3 whitespace-nowrap hidden sm:table-cell">Role</th>
                  <th className="px-4 py-3 whitespace-nowrap hidden md:table-cell">Department</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {filteredStaff.map((member) => (
                  <tr key={member.id} className="hover:bg-[#F7F7F7]/60 transition-colors">
                    <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-black whitespace-nowrap">
                      {member.employeeId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-black">{member.name}</div>
                      <div className="text-xs text-neutral-500 sm:hidden">
                        {member.role} · {member.department}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-neutral-700 hidden sm:table-cell">
                      {member.role}
                    </td>
                    <td className="px-4 py-3 text-neutral-600 hidden md:table-cell">
                      {member.department}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          member.active ? 'text-black' : 'text-neutral-400'
                        }`}
                      >
                        {member.active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-black hover:bg-[#F7F7F7]"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(member)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-black hover:bg-[#F7F7F7]"
                        >
                          {member.active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Reactivate
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-form-title"
        >
          <div className="w-full max-w-md rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="staff-form-title" className="text-lg font-semibold text-black">
                {editingMember ? 'Edit Staff Member' : 'Add Staff Member'}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F7] hover:text-black"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="staff-emp-id"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  Employee ID (Unique)
                </label>
                <input
                  id="staff-emp-id"
                  type="text"
                  value={employeeId}
                  onChange={(e) => {
                    setEmployeeId(e.target.value);
                    setFormError('');
                  }}
                  placeholder="e.g. EMP-107"
                  required
                  className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-mono-tabular text-sm text-black focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-name"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  Full Name
                </label>
                <input
                  id="staff-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setFormError('');
                  }}
                  placeholder="e.g. Jordan Rivera"
                  required
                  className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="staff-role"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    Role / Designation
                  </label>
                  <input
                    id="staff-role"
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Shift Operator"
                    className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="staff-dept"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    Department
                  </label>
                  <input
                    id="staff-dept"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Control Room"
                    className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                  {formError}
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#F7F7F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingMember ? 'Save Changes' : 'Add Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate / Reactivate Confirm */}
      <ConfirmDialog
        open={!!confirmTarget}
        title={
          confirmTarget?.active
            ? `Deactivate ${confirmTarget.name}?`
            : `Reactivate ${confirmTarget?.name ?? ''}?`
        }
        message={
          confirmTarget?.active
            ? 'Deactivating removes this employee from future new rosters while preserving all historical rosters, shift counts, and name snapshots.'
            : 'Reactivating makes this employee eligible for upcoming monthly rosters again.'
        }
        confirmLabel={confirmTarget?.active ? 'Deactivate Staff' : 'Reactivate Staff'}
        destructive={!!confirmTarget?.active}
        onConfirm={() => confirmTarget && handleToggleActive(confirmTarget)}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
};
