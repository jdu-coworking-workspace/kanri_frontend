import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import useSWR from 'swr';
import { toast } from 'react-toastify';
import { FileText, Loader2, Send } from 'lucide-react';
import { MenuTabs } from '@/components/custom';
import { MonthSwitcher } from '@/components/custom/reports/report-ui';
import {
    AutoSendInfo,
    CardTitle,
    LogsCard,
    RecipientsCard,
    SendResult,
    StatusPicker,
} from '@/components/custom/email/email-service-parts';
import { BaseInput, ConfirmModal } from '@/components/ui';
import Seo from '@/components/Seo/Seo';
import fetcher from '@/utils/fetcher';
import {
    LOGS_POLL_MAX_MS,
    LOGS_POLL_MS,
    MAX_MESSAGE_LENGTH,
    MAX_SUBJECT_LENGTH,
    blastProgress,
    emailErrorMessage,
    readStatuses,
    reminderTemplate,
    sendEmailBlast,
    statusesToQuery,
    validateCompose,
} from '@/utils/emailService';
import { readPeriod, shiftPeriod } from '@/utils/reports';
import { isAdminRole } from '@/utils/roles';

const PATH = '/dashboard/email-service';
const EMPTY_ITEMS = [];
const EMPTY_PERIODS = [];

export default function EmailServicePage() {
    const intl = useIntl();
    const router = useRouter();
    const currentUser = useSelector((state) => state.auth.user);
    const isAdmin = isAdminRole(currentUser?.role);

    // Oy va status URL'da: yangilash, havolani ulashish, back/forward ishlaydi.
    const period = useMemo(
        () => (router.isReady ? readPeriod(router.query) : readPeriod({})),
        [router.isReady, router.query.year, router.query.month],
    );
    const { year, month } = period;
    const statusKey = router.isReady ? String(router.query.status ?? '') : '';
    const statuses = useMemo(() => readStatuses(router.isReady ? router.query : {}), [router.isReady, statusKey]);

    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [touched, setTouched] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [sending, setSending] = useState(false);
    // Yuborish orqa fonda ketadi: { total, baseline, startedAt } — baseline: yuborishdan oldingi log soni.
    const [queued, setQueued] = useState(null);
    const [expired, setExpired] = useState(false);
    const notifiedRef = useRef(false);

    const recipientsKey =
        router.isReady && isAdmin && statuses.length > 0
            ? ['email-recipients', year, month, statuses.join(',')]
            : null;
    const {
        data: recipientsData,
        error: recipientsError,
        isLoading: recipientsLoading,
        isValidating: recipientsValidating,
    } = useSWR(recipientsKey, () => fetcher('email/recipients', {}, { year, month, status: statuses }), {
        keepPreviousData: true,
    });
    const recipients = statuses.length > 0 ? recipientsData?.data : undefined;
    const items = recipients?.items ?? EMPTY_ITEMS;
    const total = recipients?.total ?? items.length;
    const periods = recipients?.periods ?? EMPTY_PERIODS;

    const logsKey = router.isReady && isAdmin ? ['email-logs', year, month] : null;
    const {
        data: logsData,
        error: logsError,
        isLoading: logsLoading,
        mutate: mutateLogs,
    } = useSWR(logsKey, () => fetcher('email/logs', {}, { year, month }));
    const logs = logsData?.data?.items ?? EMPTY_ITEMS;

    const progress = useMemo(
        () => (queued ? blastProgress(logs, queued.baseline, queued.total) : { done: 0, failed: 0, sent: 0, finished: false }),
        [logs, queued],
    );
    const running = Boolean(queued) && !progress.finished && !expired;

    // Backend yuborishni tugatgach loglarni yozadi: shu paytgacha tarixni vaqti-vaqti bilan yangilaymiz.
    useEffect(() => {
        if (!running) return undefined;
        const timer = setInterval(() => {
            if (Date.now() - queued.startedAt > LOGS_POLL_MAX_MS) {
                setExpired(true);
                return;
            }
            mutateLogs();
        }, LOGS_POLL_MS);
        return () => clearInterval(timer);
    }, [running, queued]);

    // Yakun: bir marta xabar beramiz; xatosiz tugasa forma tozalanadi (xato bo'lsa qayta urinish uchun saqlanadi).
    useEffect(() => {
        if (!queued || !progress.finished || notifiedRef.current) return;
        notifiedRef.current = true;
        const text = intl.formatMessage(
            { id: 'emailSendResult' },
            { sent: progress.sent, failed: progress.failed, total: queued.total },
        );
        if (progress.failed > 0) {
            toast.warning(text);
        } else {
            toast.success(text);
            setSubject('');
            setMessage('');
            setTouched(false);
        }
    }, [progress.finished]);

    const replaceQuery = useCallback(
        (nextPeriod, nextStatuses) => {
            router.replace(
                { pathname: PATH, query: statusesToQuery(nextStatuses, nextPeriod) },
                undefined,
                { shallow: true },
            );
        },
        [router],
    );

    // Eski/yaroqsiz URL (masalan kelajak oyi) tozalanadi: query har doim haqiqiy oy bilan bir xil.
    useEffect(() => {
        if (!router.isReady || !isAdmin) return;
        if (String(router.query.year) !== String(year) || String(router.query.month) !== String(month)) {
            replaceQuery(period, statuses);
        }
    }, [router.isReady, isAdmin, router.query.year, router.query.month, year, month]);

    // Boshqa oyga o'tilsa, yuborish jarayoni ko'rsatilmaydi (log sanash boshqa oyga tegishli bo'lib qoladi).
    useEffect(() => {
        setQueued(null);
        setExpired(false);
    }, [year, month]);

    const changeMonth = (delta) => replaceQuery(shiftPeriod(year, month, delta), statuses);
    const periodIndex = periods.findIndex((item) => item.year === year && item.month === month);
    // Backend ro'yxat bergan bo'lsa undan tashqariga chiqmaymiz, bo'lmasa (status tanlanmagan) cheklamaymiz.
    const canGoBack = periods.length === 0 || periodIndex < 0 || periodIndex < periods.length - 1;

    const errors = validateCompose({ subject, message });
    const hasErrors = Object.keys(errors).length > 0;
    const canSend = isAdmin && statuses.length > 0 && total > 0 && !recipientsLoading && !sending && !running;

    const requestSend = () => {
        setTouched(true);
        if (hasErrors || !canSend) return;
        setConfirmOpen(true);
    };

    const confirmSend = async () => {
        setSending(true);
        try {
            const accepted = await sendEmailBlast({ year, month, statuses, subject, message });
            setConfirmOpen(false);
            if (!accepted.queued || !accepted.total) {
                toast.info(intl.formatMessage({ id: 'emailNothingToSend' }));
                return;
            }
            notifiedRef.current = false;
            setExpired(false);
            setQueued({ total: accepted.total, baseline: logs.length, startedAt: Date.now() });
            toast.success(intl.formatMessage({ id: 'emailQueued' }, { total: accepted.total }));
        } catch (sendError) {
            setConfirmOpen(false);
            toast.error(emailErrorMessage(sendError, intl));
        } finally {
            setSending(false);
        }
    };

    const applyTemplate = () => {
        const template = reminderTemplate(year, month);
        setSubject(template.subject);
        setMessage(template.message);
    };

    const periodLabel = new Intl.DateTimeFormat(intl.locale === 'jp' ? 'ja' : intl.locale, {
        year: 'numeric',
        month: 'long',
    }).format(new Date(year, month - 1, 1));

    if (router.isReady && currentUser && !isAdmin) {
        return (
            <>
                <MenuTabs />
                <div className="container mx-auto px-4 py-10 max-w-3xl text-center text-sm text-kanri-third dark:text-gray-400">
                    {intl.formatMessage({ id: 'emailAdminOnly' })}
                </div>
            </>
        );
    }

    return (
        <>
            <Seo
                title={intl.formatMessage({ id: 'emailService' })}
                description={intl.formatMessage({ id: 'emailServiceSubtitle' })}
                keywords={intl.formatMessage({ id: 'emailService' })}
            />
            <MenuTabs />
            <div className="container mx-auto px-4 py-6 max-w-6xl flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-gray-800 border border-[#E4E9EE] dark:border-gray-700/60 shadow-soft-sm dark:shadow-none rounded-[24px]">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-lg font-bold text-[#122B31] dark:text-white">
                            {intl.formatMessage({ id: 'emailService' })}
                        </h1>
                        <p className="text-sm text-kanri-third dark:text-gray-400">
                            {intl.formatMessage({ id: 'emailServiceSubtitle' })}
                        </p>
                    </div>
                    <MonthSwitcher year={year} month={month} onChange={changeMonth} canGoBack={canGoBack} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                    <div className="flex flex-col gap-4 min-w-0">
                        <StatusPicker statuses={statuses} onChange={(next) => replaceQuery(period, next)} />
                        <RecipientsCard
                            statuses={statuses}
                            items={items}
                            total={total}
                            loading={recipientsLoading && !recipientsData}
                            validating={recipientsValidating}
                            error={recipientsError}
                        />
                    </div>

                    <div className="flex flex-col gap-4 min-w-0">
                        <div className="p-5 flex flex-col gap-4 bg-white dark:bg-gray-800 border border-[#E4E9EE] dark:border-gray-700/60 shadow-soft-sm dark:shadow-none rounded-[24px]">
                            <CardTitle
                                aside={
                                    <button
                                        type="button"
                                        onClick={applyTemplate}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4E9EE] dark:border-gray-600 bg-white dark:bg-gray-800 text-xs font-semibold text-[#122B31] dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700"
                                    >
                                        <FileText className="w-3.5 h-3.5" />
                                        {intl.formatMessage({ id: 'emailUseTemplate' })}
                                    </button>
                                }
                            >
                                {intl.formatMessage({ id: 'emailCompose' })}
                            </CardTitle>

                            <BaseInput
                                label={intl.formatMessage({ id: 'emailSubject' })}
                                value={subject}
                                onChange={(event) => setSubject(event.target.value)}
                                maxLength={MAX_SUBJECT_LENGTH}
                                placeholder={intl.formatMessage({ id: 'emailSubjectPlaceholder' })}
                                error={touched && errors.subject ? intl.formatMessage({ id: errors.subject }) : undefined}
                            />

                            <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label htmlFor="email-message" className="text-sm font-medium text-[#122B31] dark:text-gray-200">
                                        {intl.formatMessage({ id: 'emailMessage' })}
                                    </label>
                                    <span
                                        className={`text-xs tabular-nums ${
                                            message.length > MAX_MESSAGE_LENGTH ? 'text-red-600' : 'text-kanri-third dark:text-gray-400'
                                        }`}
                                    >
                                        {message.length}/{MAX_MESSAGE_LENGTH}
                                    </span>
                                </div>
                                <textarea
                                    id="email-message"
                                    rows={9}
                                    value={message}
                                    onChange={(event) => setMessage(event.target.value)}
                                    maxLength={MAX_MESSAGE_LENGTH}
                                    placeholder={intl.formatMessage({ id: 'emailMessagePlaceholder' })}
                                    className={`w-full rounded-xl border bg-kanri-surface px-3.5 py-2.5 text-sm text-brand-primary dark:bg-slate-800 dark:text-slate-100 placeholder:text-[#8897AD] focus:outline-none focus:ring-2 focus:ring-brand-accent/30 ${
                                        touched && errors.message ? 'border-status-recording ring-1 ring-status-recording' : 'border-kanri-border dark:border-slate-700'
                                    }`}
                                />
                                {touched && errors.message && (
                                    <span className="text-xs text-status-recording">{intl.formatMessage({ id: errors.message })}</span>
                                )}
                                <span className="text-xs text-kanri-third dark:text-gray-400">
                                    {intl.formatMessage({ id: 'emailPlainTextNote' })}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <span className="text-xs text-kanri-third dark:text-gray-400">
                                    {statuses.length === 0
                                        ? intl.formatMessage({ id: 'emailPickStatus' })
                                        : intl.formatMessage({ id: 'emailWillSend' }, { count: total, period: periodLabel })}
                                </span>
                                <button
                                    type="button"
                                    onClick={requestSend}
                                    disabled={!canSend}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#122B31] hover:bg-[#1B2A32] disabled:opacity-40 text-white font-bold text-sm"
                                >
                                    {sending || running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                    {intl.formatMessage({ id: 'emailSend' })}
                                    {total > 0 && statuses.length > 0 && <span className="opacity-70">({total})</span>}
                                </button>
                            </div>
                            <SendResult queued={queued} progress={progress} expired={expired} />
                        </div>

                        <AutoSendInfo />
                    </div>
                </div>

                <LogsCard items={logs} loading={logsLoading} error={logsError} year={year} month={month} />
            </div>

            <ConfirmModal
                isOpen={confirmOpen}
                onClose={() => !sending && setConfirmOpen(false)}
                onConfirm={confirmSend}
                isLoading={sending}
                variant="info"
                title={intl.formatMessage({ id: 'emailConfirmTitle' })}
                message={intl.formatMessage(
                    { id: 'emailConfirmMessage' },
                    { count: total, period: periodLabel, subject: subject.trim() },
                )}
                confirmText={intl.formatMessage({ id: 'emailSend' })}
            />
        </>
    );
}
