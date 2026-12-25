'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Plus,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { createProgram } from '@/lib/programStorage';

export default function CreateProgramPage() {
  const router = useRouter();
  const pathname = usePathname();
  const rootPath = pathname.startsWith('/studentadmin')
    ? '/studentadmin'
    : pathname.startsWith('/studentadmin')
    ? '/studentadmin'
    : pathname.startsWith('/employee')
    ? '/employee'
    : '';

  // Form Fields
  const [name, setName] = useState('');
  const [year, setYear] = useState<string>(new Date().getFullYear().toString());

  // Form submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'Program Name is required.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const result = await createProgram({
        name: name.trim(),
        year: year.trim() || undefined,
        status: 'active',
      });

      if (result) {
        setFeedback({ type: 'success', message: 'Program created successfully! Redirecting...' });
        window.dispatchEvent(new CustomEvent('superadmin_programs_updated'));
        setTimeout(() => {
          router.push(`${rootPath}/programs`);
        }, 700);
      } else {
        setFeedback({ type: 'error', message: 'Failed to create program. Please try again.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'An unexpected error occurred.' });
    } finally {
      setIsSubmitting(false);
    }
  };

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
              <BookOpen size={14} />
              <span>Program Setup</span>
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Create New Program
            </h1>
            <p className="text-slate-500 text-xs mt-0.5">
              Enter the program name and target implementation year for this recruitment scheme.
            </p>
          </div>

          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
            <Sparkles size={20} />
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

        {/* Form - Name & Year */}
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
                autoFocus
              />
              <p className="text-[11px] text-slate-400 mt-1.5">
                Official name of the recruitment scheme, project, or workforce program.
              </p>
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
                    id="createProgramYearPicker"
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
                      const picker = document.getElementById('createProgramYearPicker') as HTMLInputElement | null;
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
              {/* Quick Year Selection Pills */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[11px] text-slate-400 mr-1">Quick Select:</span>
                {[
                  new Date().getFullYear().toString(),
                  (new Date().getFullYear() + 1).toString(),
                  (new Date().getFullYear() + 2).toString(),
                  (new Date().getFullYear() - 1).toString(),
                ].map((yrVal) => (
                  <button
                    key={yrVal}
                    type="button"
                    onClick={() => setYear(yrVal)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer border ${
                      year === yrVal
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                    }`}
                  >
                    {yrVal}
                  </button>
                ))}
              </div>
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
                  <span>Creating Program...</span>
                </>
              ) : (
                <>
                  <Plus size={15} />
                  <span>Create Program</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
