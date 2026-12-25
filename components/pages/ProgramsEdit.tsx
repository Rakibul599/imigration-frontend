'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Edit2,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import { fetchProgramById, updateProgram } from '@/lib/programStorage';

function EditProgramForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const rootPath = pathname.startsWith('/studentadmin')
    ? '/studentadmin'
    : pathname.startsWith('/studentadmin')
    ? '/studentadmin'
    : pathname.startsWith('/employee')
    ? '/employee'
    : '';
  const programId = searchParams.get('id');

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [year, setYear] = useState<string>('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'upcoming' | 'closed'>('active');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!programId) {
      setLoading(false);
      setFeedback({ type: 'error', message: 'No program ID specified.' });
      return;
    }

    let mounted = true;
    async function loadProgram() {
      try {
        const prog = await fetchProgramById(Number(programId));
        if (mounted && prog) {
          setName(prog.name || '');
          setYear(prog.year != null ? String(prog.year) : '');
          setStatus((prog.status as any) || 'active');
        } else if (mounted) {
          setFeedback({ type: 'error', message: 'Program not found.' });
        }
      } catch (err) {
        if (mounted) {
          setFeedback({ type: 'error', message: 'Failed to load program details.' });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadProgram();
    return () => {
      mounted = false;
    };
  }, [programId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!programId) {
      setFeedback({ type: 'error', message: 'Invalid program ID.' });
      return;
    }

    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'Program Name is required.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const result = await updateProgram(Number(programId), {
        name: name.trim(),
        year: year.trim() || undefined,
        status,
      });

      if (result) {
        setFeedback({ type: 'success', message: 'Program updated successfully! Redirecting...' });
        window.dispatchEvent(new CustomEvent('superadmin_programs_updated'));
        setTimeout(() => {
          router.push(`${rootPath}/programs`);
        }, 700);
      } else {
        setFeedback({ type: 'error', message: 'Failed to update program. Please try again.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'An unexpected error occurred.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <RefreshCw size={28} className="animate-spin text-indigo-600 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700">Loading program details...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex items-center justify-between gap-4">
        <Link
          href={`${rootPath}/programs`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to Programs List</span>
        </Link>
        <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-2.5 py-1 rounded-full">
          Program Management
        </span>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Card Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-1">
              <Edit2 size={14} />
              <span>Program Editor</span>
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Edit Program
            </h1>
            <p className="text-slate-500 text-xs mt-0.5">
              Modify program details, implementation year, and operational status.
            </p>
          </div>

          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
            <BookOpen size={20} />
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`mx-6 mt-6 p-4 rounded-xl border flex items-center gap-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
            )}
            <span className="flex-1">{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer bg-transparent border-0"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="space-y-5">
            {/* Field 1: Program Name */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Program Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. General Construction Workforce Program 2026"
                className="w-full px-4 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium placeholder:text-slate-400"
              />
            </div>

            {/* Field 2: Program Year */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-800">
                  Program Year
                </label>
                <span className="text-[11px] text-indigo-600 font-semibold">Select from calendar</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-600 pointer-events-none" />
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="e.g. 2026"
                    className="w-full pl-10 pr-4 py-2.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
                  />
                </div>
                {/* Native Calendar Picker Button */}
                <div className="relative">
                  <input
                    type="date"
                    id="editProgramYearPicker"
                    className="sr-only"
                    onChange={(e) => {
                      if (e.target.value) {
                        const yr = e.target.value.split('-')[0];
                        if (yr) setYear(yr);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const picker = document.getElementById('editProgramYearPicker') as HTMLInputElement | null;
                      if (picker) {
                        if (typeof picker.showPicker === 'function') {
                          picker.showPicker();
                        } else {
                          picker.focus();
                          picker.click();
                        }
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-xs"
                    title="Open calendar to pick year"
                  >
                    <Calendar size={14} />
                    <span>Pick from Calendar</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Field 3: Status */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-4 py-2.5 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value="active">Active (Ongoing scheme)</option>
                <option value="upcoming">Upcoming (Planned scheme)</option>
                <option value="inactive">Inactive (Paused scheme)</option>
                <option value="closed">Closed (Completed scheme)</option>
              </select>
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <Link
              href={`${rootPath}/programs`}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl transition-all shadow-sm hover:shadow disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Updating Program...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Update Program</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditProgramPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center max-w-3xl mx-auto">
          <RefreshCw size={24} className="animate-spin text-indigo-600 mx-auto mb-2" />
          <p className="text-xs text-slate-500">Loading form...</p>
        </div>
      }
    >
      <EditProgramForm />
    </Suspense>
  );
}
