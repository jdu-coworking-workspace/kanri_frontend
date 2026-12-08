import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useIntl } from 'react-intl';
import useSWR from 'swr';
import { History, Plus } from 'lucide-react';
import { toast } from 'react-toastify';
import { MenuTabs } from '@/components/custom';
import { BaseInput, BaseSelect } from '@/components/ui';
import { StatusBadge } from '@/components/custom/reports/report-ui';
import Seo from '@/components/Seo/Seo';
import { authAxios } from '@/utils/axios';
import fetcher from '@/utils/fetcher';
import { apiErrorMessage, formatHours, dateLocale, monthName, reportTypeLabel } from '@/utils/reports';
// function monthName(year, month, locale, withYear = false) {
//     return new Intl.DateTimeFormat(dateLocale(locale), withYear ? { month: 'long', year: 'numeric' } : { month: 'long' }).format(
//         new Date(year, month - 1, 1),
//     );
// }

const EMPTY_NEW_REPORT = { project_id: '', report_type: 'hourly' };

function noteClass(status) {
    if (status === 'rejected') return 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-100';
    if (status === 'approved') return 'bg-black text-white dark:bg-white dark:text-black';
    return 'bg-neutral-100 text-black dark:bg-neutral-900 dark:text-white';
}

export default function StudentReportsPage() {
    const intl = useIntl();
    const router = useRouter();
    const { data, error, isLoading, mutate } = useSWR('reports/me', (url) => fetcher(url));
    const summary = data?.data;
    const items = summary?.items || [];
    const [adding, setAdding] = useState(false);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newReport, setNewReport] = useState(EMPTY_NEW_REPORT);
    // Backend: student aktiv a'zo bo'lgan loyihalar. has_report=true — shu oyda report bor.
    const availableProjects = summary?.available_projects || [];
    const existingProjects = availableProjects.filter((project) => project.has_report);
    const hasProjects = availableProjects.length > 0;
    const canAdd = Boolean(summary?.can_add_current) && hasProjects;
    const selectedProject = availableProjects.find(
        (project) => project.id === newReport.project_id && !project.has_report,
    );
    const currentLabel = summary
        ? monthName(summary.current_year, summary.current_month, intl.locale, true)
        : '';
    const projectOptions = availableProjects.map((project) => ({
        value: project.id,
        label: project.name,
        disabled: project.has_report,
        hint: project.has_report ? intl.formatMessage({ id: 'reportExistingShort' }) : undefined,
    }));

    let addButtonLabel = intl.formatMessage({ id: 'reportAddReport' }, { month: currentLabel });
    if (!hasProjects) addButtonLabel = intl.formatMessage({ id: 'reportNoActiveProjects' });
    else if (!canAdd) addButtonLabel = intl.formatMessage({ id: 'reportAllProjectsDone' });

    const closeCreateForm = () => {
        setShowCreateForm(false);
        setNewReport(EMPTY_NEW_REPORT);
    };

    const addReport = async (event) => {
        event.preventDefault();
        if (!selectedProject) return;
        setAdding(true);
        try {
            // title/year/month yuborilmaydi: server loyiha nomi va joriy oyni o'zi oladi.
            const response = await authAxios.post('reports/me', {
                project_id: selectedProject.id,
                report_type: newReport.report_type,
            });
            await mutate();
            const reportId = response.data?.data?.id;
            closeCreateForm();
            if (reportId) router.push(`/dashboard/reports/${reportId}`);
        } catch (addError) {
            toast.error(apiErrorMessage(addError, intl));
            // 403/409: loyihalar ro'yxati eskirgan bo'lishi mumkin — yangilaymiz.
            mutate();
        } finally {
            setAdding(false);
        }
    };

    return (
        <>
            <Seo
                title={intl.formatMessage({ id: 'reportJournalTitle' })}
                description={intl.formatMessage({ id: 'reportJournalHint' })}
                keywords={intl.formatMessage({ id: '成果報告' })}
            />
            <MenuTabs />
            <div className="container mx-auto px-4 py-6 max-w-6xl flex flex-col gap-5">
                <section className="rounded-[28px] border border-neutral-200 dark:border-gray-700 bg-white dark:bg-[url('/images/project-dark-bg.png')] dark:bg-cover dark:bg-center text-black dark:text-white px-6 py-7 sm:px-8">
                    <div className="flex items-start justify-between gap-3">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-black/50 dark:text-white/50">
                            {intl.formatMessage({ id: '成果報告' })}
                        </p>
                        <Link
                            href="/dashboard/reports/history"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 dark:border-gray-600 px-3 py-1.5 text-xs font-bold text-black dark:text-white hover:bg-neutral-50 dark:hover:bg-gray-700"
                        >
                            <History className="w-3.5 h-3.5" />
                            {intl.formatMessage({ id: 'reportHistory' })}
                        </Link>
                    </div>
                    <h1 className="mt-2 text-2xl sm:text-3xl font-bold">
                        {intl.formatMessage({ id: 'reportJournalTitle' })}
                    </h1>
                    <p className="mt-2 max-w-xl text-sm text-black/70 dark:text-white/70">
                        {intl.formatMessage({ id: 'reportJournalHint' })}
                    </p>
                    {summary && (
                        <button
                            type="button"
                            onClick={() => setShowCreateForm(true)}
                            disabled={!canAdd || adding}
                            className="mt-5 inline-flex max-w-full items-center gap-2 rounded-2xl bg-black px-4 py-2.5 text-left text-sm font-bold text-white dark:bg-white dark:text-black disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <Plus className="w-4 h-4 shrink-0" />
                            {addButtonLabel}
                        </button>
                    )}
                </section>

                {showCreateForm && canAdd && (
                    <form
                        onSubmit={addReport}
                        className="rounded-[24px] border border-neutral-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 sm:p-6 shadow-soft-sm"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <h2 className="text-lg font-bold text-black dark:text-white">
                                    {intl.formatMessage({ id: 'reportCreateTitle' })}
                                </h2>
                                <p className="mt-1 text-sm text-kanri-third dark:text-gray-400">
                                    {intl.formatMessage({ id: 'reportCreateHint' })}
                                </p>
                            </div>
                            <button type="button" onClick={closeCreateForm} className="shrink-0 text-sm text-kanri-third">
                                {intl.formatMessage({ id: 'reportCancel' })}
                            </button>
                        </div>
                        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <BaseSelect
                                label="filterProject"
                                name="project_id"
                                value={newReport.project_id}
                                options={projectOptions}
                                placeholder="reportSelectProject"
                                onChange={(event) => setNewReport((current) => ({
                                    ...current,
                                    project_id: event.target.value,
                                }))}
                                variant="modal"
                            />
                            <BaseSelect
                                label="reportType"
                                name="report_type"
                                value={newReport.report_type}
                                options={[
                                    { value: 'hourly', label: intl.formatMessage({ id: 'reportTypeHourly' }) },
                                    { value: 'output', label: intl.formatMessage({ id: 'reportTypeOutput' }) },
                                ]}
                                onChange={(event) => setNewReport((current) => ({
                                    ...current,
                                    report_type: event.target.value,
                                }))}
                                variant="modal"
                            />
                        </div>
                        {selectedProject && (
                            <div className="mt-4">
                                <BaseInput
                                    label={intl.formatMessage({ id: 'reportName' })}
                                    value={selectedProject.name}
                                    readOnly
                                    disabled
                                    variant="modal"
                                />
                                <p className="mt-1.5 text-xs text-kanri-third dark:text-gray-400">
                                    {intl.formatMessage({ id: 'reportNameAuto' })}
                                </p>
                            </div>
                        )}
                        {existingProjects.length > 0 && (
                            <div className="mt-4 rounded-2xl bg-neutral-50 dark:bg-gray-900/40 px-4 py-3">
                                <p className="text-xs font-semibold text-kanri-third dark:text-gray-400">
                                    {intl.formatMessage({ id: 'reportExistingTitle' })}
                                </p>
                                <ul className="mt-2 flex flex-wrap gap-2">
                                    {existingProjects.map((project) => (
                                        <li key={project.id} className="max-w-full">
                                            {project.report_id ? (
                                                <Link
                                                    href={`/dashboard/reports/${project.report_id}`}
                                                    className="inline-flex max-w-full items-center rounded-full border border-neutral-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-1 text-xs font-semibold text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-gray-700"
                                                >
                                                    <span className="truncate">{project.name}</span>
                                                </Link>
                                            ) : (
                                                <span className="inline-flex max-w-full rounded-full border border-neutral-200 dark:border-gray-600 px-3 py-1 text-xs">
                                                    <span className="truncate">{project.name}</span>
                                                </span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        <button
                            type="submit"
                            disabled={adding || !selectedProject}
                            className="mt-5 w-full xs:w-auto rounded-xl bg-black px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black"
                        >
                            {adding
                                ? intl.formatMessage({ id: 'reportCreating' })
                                : intl.formatMessage({ id: 'reportCreate' })}
                        </button>
                    </form>
                )}

                {isLoading && (
                    <p className="text-sm text-kanri-third dark:text-gray-400">
                        {intl.formatMessage({ id: '読み込み中...' })}
                    </p>
                )}
                {error && (
                    <p className="text-sm text-red-600">
                        {error?.data?.detail?.code === 'STUDENT_PROFILE_NOT_FOUND'
                            ? intl.formatMessage({ id: 'reportNoProfile' })
                            : intl.formatMessage({ id: 'エラーが発生しました' })}
                    </p>
                )}

                {!isLoading && !error && items.length === 0 && (
                    <div className="rounded-[24px] border border-dashed border-[#D4D7E3] dark:border-gray-700 px-6 py-10 text-center text-sm text-kanri-third dark:text-gray-400">
                        {intl.formatMessage({ id: 'reportNoReports' })}
                    </div>
                )}

                {items.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                        {items.map((item) => {
                            const isOutputItem = item.report_type === 'output';
                            // 成果制: ishbay — progress faqat kiritilgan kunlar bo'yicha.
                            const progressTotal = isOutputItem ? (item.entry_count || 0) : item.day_count;
                            const progress = progressTotal
                                ? Math.round((item.filled_days / progressTotal) * 100)
                                : 0;
                            return (
                                <Link
                                    key={item.id}
                                    href={`/dashboard/reports/${item.id}`}
                                    className="group flex flex-col min-h-[240px] rounded-[24px] border border-neutral-200 dark:border-gray-700 bg-white dark:bg-[url('/images/project-dark-bg.png')] dark:bg-cover dark:bg-center p-5 shadow-soft-sm dark:shadow-none transition hover:-translate-y-0.5"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-kanri-third dark:text-gray-400">
                                                {item.year}
                                            </p>
                                            <h2 className="mt-1 text-2xl font-bold text-black dark:text-white">
                                                {monthName(item.year, item.month, intl.locale)}
                                            </h2>
                                            <p className="mt-1 text-sm font-medium text-kanri-third dark:text-gray-400">
                                                {item.title || intl.formatMessage({ id: 'reportUntitled' })}
                                            </p>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </div>
                                    <span className="mt-3 w-fit rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
                                        {reportTypeLabel(item.report_type, intl)}
                                    </span>
                                    <p className="mt-5 text-3xl font-semibold tabular-nums text-black dark:text-white">
                                        {formatHours(item.total_minutes)}
                                    </p>
                                    <p className="text-xs text-kanri-third dark:text-gray-400">
                                        {intl.formatMessage({ id: 'reportHours' })}
                                    </p>
                                    <div className="mt-4 h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                                        <div className="h-full rounded-full bg-black dark:bg-white" style={{ width: `${progress}%` }} />
                                    </div>
                                    <p className="mt-2 text-xs text-kanri-third dark:text-gray-400">
                                        {isOutputItem
                                            ? intl.formatMessage({ id: 'reportFilledEntries' }, { count: item.entry_count || 0 })
                                            : `${intl.formatMessage({ id: 'reportFilled' })} ${item.filled_days}/${item.day_count}`}
                                    </p>
                                    {item.review_note && (
                                        <p className={`mt-4 rounded-2xl px-3 py-2 text-sm ${noteClass(item.status)}`}>
                                            <span className="block text-[11px] font-semibold uppercase tracking-wide opacity-70">
                                                {intl.formatMessage({ id: 'reportComment' })}
                                            </span>
                                            {item.review_note}
                                        </p>
                                    )}
                                    <span className="mt-auto pt-4 text-sm font-semibold text-black dark:text-white">
                                        {item.editable
                                            ? intl.formatMessage({ id: 'reportContinue' })
                                            : intl.formatMessage({ id: 'reportView' })}
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </>
    );
}

export async function getServerSideProps() {
    return {
        props: {
            info: {
                title: '成果報告',
                description: '成果報告',
                keywords: '成果報告',
            },
        },
    };
}
