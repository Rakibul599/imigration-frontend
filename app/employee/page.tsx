'use client';

/**
 * The employee panel has no dashboard. The layout sends /employee to the
 * first page in the employee's sidebar; this only shows while that happens.
 */
export default function EmployeePanelHome() {
  return (
    <div className="flex items-center justify-center py-24 text-slate-500">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-[3px] border-[#0b4da2] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold">Opening your panel...</span>
      </div>
    </div>
  );
}
