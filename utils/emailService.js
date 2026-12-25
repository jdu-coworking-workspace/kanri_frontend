// Admin "Email service" sahifasi yordamchilari.
// Backend: GET /email/recipients, POST /email/send, GET /email/logs (faqat admin).
import { authAxios } from '@/utils/axios';

export const EMAIL_STATUSES = ['draft', 'submitted', 'approved', 'rejected', 'not_created'];
// Hali ish talab qiladigan holatlar: avtomatik 2-kun xabari ham shularga ketadi.
export const UNFINISHED_STATUSES = ['draft', 'rejected', 'not_created'];
export const MAX_SUBJECT_LENGTH = 200;
export const MAX_MESSAGE_LENGTH = 5000;
// POST /email/send endi xatlarni orqa fonda yuboradi va darhol {total, queued} qaytaradi.
export const SEND_TIMEOUT_MS = 60000;
// Orqa fondagi yuborish tugaganini tarixdan (EmailLog) bilib olamiz.
export const LOGS_POLL_MS = 3000;
export const LOGS_POLL_MAX_MS = 5 * 60 * 1000;
export const LOGS_PAGE_SIZE = 50;

// URL: ?year=2026&month=11&status=draft,rejected
export function readStatuses(query = {}) {
    const raw = Array.isArray(query.status) ? query.status[0] : query.status;
    const list = String(raw ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter((item) => EMAIL_STATUSES.includes(item));
    return list.filter((item, index) => list.indexOf(item) === index);
}

export function statusesToQuery(statuses, period) {
    const query = { year: String(period.year), month: String(period.month) };
    if (statuses.length) query.status = statuses.join(',');
    return query;
}

export function sameStatuses(a, b) {
    return a.length === b.length && a.every((item) => b.includes(item));
}

// created_at backendda UTC, lekin soat mintaqasiz ("2026-12-01T00:00:03") keladi.
export function parseServerDate(value) {
    if (!value) return null;
    const text = String(value);
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(text);
    const date = new Date(hasZone ? text : `${text}Z`);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function validateCompose({ subject, message }) {
    const errors = {};
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();
    if (!cleanSubject) errors.subject = 'emailSubjectRequired';
    else if (cleanSubject.length > MAX_SUBJECT_LENGTH) errors.subject = 'emailSubjectTooLong';
    if (!cleanMessage) errors.message = 'emailMessageRequired';
    else if (cleanMessage.length > MAX_MESSAGE_LENGTH) errors.message = 'emailMessageTooLong';
    return errors;
}

// Backend avto-xabar bilan bir xil matn (yapon tilida: studentlar shu tilda o'qiydi).
export function reminderTemplate(year, month) {
    return {
        subject: `【作業報告書】${year}年${month}月分の提出のお願い`,
        message:
            `${year}年${month}月分の作業報告書がまだ提出されていません。\n`
            + '提出期限までに、速やかに提出してください。\n\n'
            + 'Kanri System',
    };
}

// FastAPI xatolari: detail = {code,message} | "matn" | [{msg,...}] (pydantic 422).
export function emailErrorMessage(error, intl) {
    const detail = error?.response?.data?.detail ?? error?.data?.detail;
    if (error?.code === 'ECONNABORTED') return intl.formatMessage({ id: 'emailSendTimeout' });
    if (Array.isArray(detail) && detail.length) {
        const first = detail[0];
        const field = Array.isArray(first?.loc) ? first.loc[first.loc.length - 1] : '';
        return field ? `${field}: ${first.msg}` : String(first?.msg ?? '');
    }
    if (typeof detail === 'string' && detail) return detail;
    if (detail?.message) return detail.message;
    return intl.formatMessage({ id: 'エラーが発生しました' });
}

export async function sendEmailBlast({ year, month, statuses, subject, message }) {
    const response = await authAxios.post(
        'email/send',
        { year, month, statuses, subject: subject.trim(), message: message.trim() },
        { timeout: SEND_TIMEOUT_MS },
    );
    return response.data?.data ?? { total: 0, queued: false };
}

// Backend barcha loglarni yuborish tugagach bitta tranzaksiyada yozadi, shuning uchun
// yuborishdan oldingi log soni (baseline) bilan solishtirib, yangi yozuvlarni sanaymiz.
// Loglar eng yangisi birinchi bo'lib keladi.
export function blastProgress(logs, baseline, total) {
    const delta = Math.max(0, logs.length - baseline);
    const fresh = logs.slice(0, Math.min(delta, total));
    const failed = fresh.filter((item) => !item.success).length;
    return { done: fresh.length, failed, sent: fresh.length - failed, finished: total > 0 && fresh.length >= total };
}
