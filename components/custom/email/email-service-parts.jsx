import React, { useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { AlertTriangle, CheckCircle2, Clock, Info, Search, XCircle } from 'lucide-react';
import { BaseInput } from '@/components/ui';
import { StatusBadge } from '@/components/custom/reports/report-ui';
import { statusFilterLabel } from '@/components/custom/reports/report-filters';
import { dateLocale } from '@/utils/reports';
import { EMAIL_STATUSES, LOGS_PAGE_SIZE, UNFINISHED_STATUSES, parseServerDate, sameStatuses } from '@/utils/emailService';

const CARD =
    'bg-white dark:bg-gray-800 border border-[#E4E9EE] dark:border-gray-700/60 shadow-soft-sm dark:shadow-none rounded-[24px]';
const CHIP_ACTIVE = 'bg-[#122B31] text-white border-[#122B31] dark:bg-white dark:text-[#122B31] dark:border-white';
const CHIP_IDLE =
    'bg-white dark:bg-gray-800 text-[#122B31] dark:text-gray-200 border-[#E4E9EE] dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700';
const PRESET_BTN =
    'px-3 py-1.5 rounded-xl border border-[#E4E9EE] dark:border-gray-600 bg-white dark:bg-gray-800 text-xs font-semibold text-[#122B31] dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700';

export function CardTitle({ children, aside }) {
    return (
        <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-base font-bold text-[#122B31] dark:text-white">{children}</h2>
            {aside}
        </div>
    );
}

// Status chip'lari (ko'p tanlov) + tezkor tanlovlar.
export function StatusPicker({ statuses, onChange }) {
    const intl = useIntl();
    const toggle = (value) =>
        onChange(statuses.includes(value) ? statuses.filter((item) => item !== value) : [...statuses, value]);

    return (
        <div className={`${CARD} p-5 flex flex-col gap-3`}>
            <CardTitle>{intl.formatMessage({ id: 'emailRecipientsFilter' })}</CardTitle>
            <div className="flex flex-wrap gap-2">
                {EMAIL_STATUSES.map((status) => {
                    const active = statuses.includes(status);
                    return (
                        <button
                            key={status}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggle(status)}
                            className={`inline-flex items-center px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${active ? CHIP_ACTIVE : CHIP_IDLE}`}
                        >
                            {statusFilterLabel(status, intl)}
                        </button>
                    );
                })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={() => onChange(UNFINISHED_STATUSES)}
                    disabled={sameStatuses(statuses, UNFINISHED_STATUSES)}
                    className={`${PRESET_BTN} disabled:opacity-40`}
                >
                    {intl.formatMessage({ id: 'emailPresetUnfinished' })}
                </button>
                <button
                    type="button"
                    onClick={() => onChange(EMAIL_STATUSES)}
                    disabled={sameStatuses(statuses, EMAIL_STATUSES)}
                    className={`${PRESET_BTN} disabled:opacity-40`}
                >
                    {intl.formatMessage({ id: 'emailPresetAll' })}
                </button>
                {statuses.length > 0 && (
                    <button
                        type="button"
                        onClick={() => onChange([])}
                        className="ml-auto text-xs font-semibold text-[#122B31] dark:text-white underline underline-offset-2 hover:opacity-70"
                    >
                        {intl.formatMessage({ id: 'filterClearAll' })}
                    </button>
                )}
            </div>
            {statuses.includes('approved') && (
                <p className="inline-flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {intl.formatMessage({ id: 'emailApprovedWarning' })}
                </p>
            )}
        </div>
    );
}

export function RecipientsCard({ statuses, items, total, loading, validating, error }) {
    const intl = useIntl();
    const [search, setSearch] = useState('');

    const duplicates = useMemo(() => {
        const seen = new Set();
        let count = 0;
        items.forEach((item) => {
            const key = String(item.email).toLowerCase();
            if (seen.has(key)) count += 1;
            else seen.add(key);
        });
        return count;
    }, [items]);

    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return items;
        return items.filter(
            (item) =>
                String(item.student_name || '').toLowerCase().includes(term)
                || String(item.email || '').toLowerCase().includes(term),
        );
    }, [items, search]);

    let body;
    if (statuses.length === 0) {
        body = <p className="px-5 py-8 text-center text-sm text-kanri-third dark:text-gray-400">{intl.formatMessage({ id: 'emailPickStatus' })}</p>;
    } else if (loading) {
        body = <p className="px-5 py-8 text-center text-sm text-kanri-third dark:text-gray-400">{intl.formatMessage({ id: '読み込み中...' })}</p>;
    } else if (error) {
        body = <p className="px-5 py-8 text-center text-sm text-red-600">{intl.formatMessage({ id: 'エラーが発生しました' })}</p>;
    } else if (items.length === 0) {
        body = <p className="px-5 py-8 text-center text-sm text-kanri-third dark:text-gray-400">{intl.formatMessage({ id: 'emailNoRecipients' })}</p>;
    } else {
        body = (
            <div className="max-h-80 overflow-auto">
                <table className="min-w-[480px] w-full text-sm">
                    <thead className="sticky top-0 bg-gray-50 dark:bg-gray-900 text-left text-kanri-third dark:text-gray-400 whitespace-nowrap">
                        <tr>
                            <th className="px-4 py-2.5 font-medium">{intl.formatMessage({ id: 'reportStudent' })}</th>
                            <th className="px-3 py-2.5 font-medium">{intl.formatMessage({ id: 'emailAddress' })}</th>
                            <th className="px-3 py-2.5 font-medium">{intl.formatMessage({ id: '状態' })}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visible.length === 0 && (
                            <tr>
                                <td colSpan={3} className="px-4 py-6 text-center text-kanri-third dark:text-gray-400">
                                    {intl.formatMessage({ id: 'filterNoMatch' })}
                                </td>
                            </tr>
                        )}
                        {visible.map((item, index) => (
                            <tr key={`${item.email}-${item.status}-${index}`} className="border-t border-[#E4E9EE] dark:border-gray-700/60">
                                <td className="px-4 py-2.5 font-medium text-[#122B31] dark:text-white">{item.student_name}</td>
                                <td className="px-3 py-2.5 text-kanri-third dark:text-gray-300 break-all">{item.email}</td>
                                <td className="px-3 py-2.5 whitespace-nowrap"><StatusBadge status={item.status} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    return (
        <div className={`${CARD} overflow-hidden transition-opacity ${validating ? 'opacity-60' : ''}`}>
            <div className="p-5 flex flex-col gap-3">
                <CardTitle
                    aside={
                        statuses.length > 0 && !loading && !error ? (
                            <span className="text-sm font-semibold text-[#122B31] dark:text-white">
                                {intl.formatMessage({ id: 'emailRecipientsCount' }, { count: total })}
                            </span>
                        ) : null
                    }
                >
                    {intl.formatMessage({ id: 'emailRecipients' })}
                </CardTitle>
                <p className="inline-flex items-start gap-2 text-xs text-kanri-third dark:text-gray-400">
                    <Info className="w-4 h-4 shrink-0" />
                    {intl.formatMessage({ id: 'emailRecipientsNote' })}
                </p>
                {duplicates > 0 && (
                    <p className="inline-flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        {intl.formatMessage({ id: 'emailDuplicates' }, { count: duplicates })}
                    </p>
                )}
                {items.length > 8 && (
                    <BaseInput
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder={intl.formatMessage({ id: 'filterSearchPlaceholder' })}
                        leftIcon={<Search className="w-4 h-4" />}
                        maxLength={100}
                    />
                )}
            </div>
            <div className="border-t border-[#E4E9EE] dark:border-gray-700/60">{body}</div>
        </div>
    );
}

// Backend jadvali (main.py): har oyning 1- va 2-sanasi, UTC 00:00 (= JST 09:00).
export function AutoSendInfo() {
    const intl = useIntl();
    const labels = (list) => list.map((status) => statusFilterLabel(status, intl)).join(', ');
    return (
        <div className={`${CARD} p-5 flex flex-col gap-3`}>
            <CardTitle>{intl.formatMessage({ id: 'emailAutoTitle' })}</CardTitle>
            <p className="text-sm text-kanri-third dark:text-gray-300">{intl.formatMessage({ id: 'emailAutoIntro' })}</p>
            <ul className="flex flex-col gap-2 text-sm text-[#122B31] dark:text-white">
                <li className="flex items-start gap-2">
                    <Clock className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>
                        {intl.formatMessage(
                            { id: 'emailAutoDay1' },
                            { statuses: labels(['draft', 'submitted', 'rejected', 'not_created']) },
                        )}
                    </span>
                </li>
                <li className="flex items-start gap-2">
                    <Clock className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>
                        {intl.formatMessage({ id: 'emailAutoDay2' }, { statuses: labels(UNFINISHED_STATUSES) })}
                    </span>
                </li>
            </ul>
            <p className="text-xs text-kanri-third dark:text-gray-400">{intl.formatMessage({ id: 'emailAutoNote' })}</p>
        </div>
    );
}

export function SendResult({ result }) {
    const intl = useIntl();
    if (!result) return null;
    if (result.queued) {
        return (
            <div
                role="status"
                className="rounded-2xl border px-4 py-3 text-sm flex items-start gap-2 border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200"
            >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{intl.formatMessage({ id: 'emailQueued' }, { total: result.total })}</span>
            </div>
        );
    }
    const hasFailures = result.failed > 0;
    return (
        <div
            role="status"
            className={`rounded-2xl border px-4 py-3 text-sm flex items-start gap-2 ${
                hasFailures
                    ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
                    : 'border-green-200 bg-green-50 text-green-800 dark:border-green-900/60 dark:bg-green-950/30 dark:text-green-200'
            }`}
        >
            {hasFailures ? <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> : <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>
                {intl.formatMessage(
                    { id: 'emailSendResult' },
                    { sent: result.sent, failed: result.failed, total: result.total },
                )}
            </span>
        </div>
    );
}

export function LogsCard({ items, loading, error, year, month }) {
    const intl = useIntl();
    const [limit, setLimit] = useState(LOGS_PAGE_SIZE);
    // Oy almashganda ro'yxat boshiga qaytadi.
    React.useEffect(() => setLimit(LOGS_PAGE_SIZE), [year, month]);

    const formatter = useMemo(
        () => new Intl.DateTimeFormat(dateLocale(intl.locale), { dateStyle: 'medium', timeStyle: 'short' }),
        [intl.locale],
    );
    const failedCount = items.filter((item) => !item.success).length;

    let body;
    if (loading) {
        body = <p className="px-5 py-8 text-center text-sm text-kanri-third dark:text-gray-400">{intl.formatMessage({ id: '読み込み中...' })}</p>;
    } else if (error) {
        body = <p className="px-5 py-8 text-center text-sm text-red-600">{intl.formatMessage({ id: 'エラーが発生しました' })}</p>;
    } else if (items.length === 0) {
        body = <p className="px-5 py-8 text-center text-sm text-kanri-third dark:text-gray-400">{intl.formatMessage({ id: 'emailLogsEmpty' })}</p>;
    } else {
        body = (
            <>
                <div className="max-h-96 overflow-auto">
                    <table className="min-w-[640px] w-full text-sm">
                        <thead className="sticky top-0 bg-gray-50 dark:bg-gray-900 text-left text-kanri-third dark:text-gray-400 whitespace-nowrap">
                            <tr>
                                <th className="px-4 py-2.5 font-medium">{intl.formatMessage({ id: 'emailAddress' })}</th>
                                <th className="px-3 py-2.5 font-medium">{intl.formatMessage({ id: 'emailSubject' })}</th>
                                <th className="px-3 py-2.5 font-medium">{intl.formatMessage({ id: 'emailLogResult' })}</th>
                                <th className="px-3 py-2.5 font-medium">{intl.formatMessage({ id: 'emailLogSentAt' })}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.slice(0, limit).map((item) => {
                                const date = parseServerDate(item.sent_at);
                                return (
                                    <tr key={item.id} className="border-t border-[#E4E9EE] dark:border-gray-700/60">
                                        <td className="px-4 py-2.5 text-[#122B31] dark:text-white break-all">{item.recipient}</td>
                                        <td className="px-3 py-2.5 text-kanri-third dark:text-gray-300 min-w-[12rem]">{item.subject}</td>
                                        <td className="px-3 py-2.5 whitespace-nowrap">
                                            {item.success ? (
                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 dark:text-green-300">
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                    {intl.formatMessage({ id: 'emailLogSent' })}
                                                </span>
                                            ) : (
                                                <span
                                                    title={item.error || undefined}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                                                >
                                                    <XCircle className="w-3.5 h-3.5" />
                                                    {intl.formatMessage({ id: 'emailLogFailed' })}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap text-kanri-third dark:text-gray-300">
                                            {date ? formatter.format(date) : '—'}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                {items.length > limit && (
                    <div className="px-5 py-3 border-t border-[#E4E9EE] dark:border-gray-700/60 text-center">
                        <button type="button" onClick={() => setLimit((value) => value + LOGS_PAGE_SIZE)} className={PRESET_BTN}>
                            {intl.formatMessage({ id: 'emailLogsMore' }, { count: items.length - limit })}
                        </button>
                    </div>
                )}
            </>
        );
    }

    return (
        <div className={`${CARD} overflow-hidden`}>
            <div className="p-5">
                <CardTitle
                    aside={
                        items.length > 0 ? (
                            <span className="text-xs text-kanri-third dark:text-gray-400">
                                {intl.formatMessage({ id: 'emailLogsSummary' }, { total: items.length, failed: failedCount })}
                            </span>
                        ) : null
                    }
                >
                    {intl.formatMessage({ id: 'emailLogs' })}
                </CardTitle>
            </div>
            <div className="border-t border-[#E4E9EE] dark:border-gray-700/60">{body}</div>
        </div>
    );
}
