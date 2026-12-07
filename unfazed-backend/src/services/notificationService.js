const nodemailer = require('nodemailer');

/**
 * Isolated event-driven NotificationService.
 * - Email: uses Nodemailer when SMTP credentials are provided; otherwise logs cleanly.
 * - WhatsApp: stubbed queue/event logger (as WhatsApp Business API requires business approval).
 */
const notificationLog = [];

let mailTransporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  mailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function sendEmail({ to, subject, text, html }) {
  if (!to) return { sent: false, channel: 'email', reason: 'Missing recipient email' };

  if (mailTransporter) {
    const info = await mailTransporter.sendMail({
      from: process.env.SMTP_FROM || 'no-reply@unfazed.in',
      to,
      subject,
      text,
      html,
    });
    return { sent: true, channel: 'email', messageId: info.messageId };
  }

  console.log(`[NotificationService][Email-Stub] To: ${to} | Subject: ${subject}`);
  return { sent: true, channel: 'email', stubbed: true };
}

function queueWhatsAppStub({ phone, template, payload }) {
  if (!phone) {
    return { queued: false, channel: 'whatsapp_stub', reason: 'No phone provided' };
  }
  const event = {
    id: `wa_stub_${Date.now()}`,
    channel: 'whatsapp_stub',
    phone,
    template,
    payload,
    queuedAt: new Date().toISOString(),
  };
  notificationLog.unshift(event);
  if (notificationLog.length > 100) notificationLog.pop();
  console.log(`[NotificationService][WhatsApp-Stub] Template: ${template} | Phone: ${phone}`);
  return { queued: true, ...event };
}

async function emitDomainEvent(eventType, data) {
  const timestamp = new Date().toISOString();
  let emailResult = null;
  let whatsappResult = null;

  switch (eventType) {
    case 'booking_confirmed': {
      emailResult = await sendEmail({
        to: data.clientEmail,
        subject: `Session Confirmed with ${data.therapistName}`,
        text: `Hi ${data.clientName}, your ${data.durationMinutes}-minute session with ${data.therapistName} is confirmed for ${data.startTimeFormatted}.`,
      });
      whatsappResult = queueWhatsAppStub({
        phone: data.clientPhone,
        template: 'booking_confirmed_v1',
        payload: {
          clientName: data.clientName,
          therapistName: data.therapistName,
          startTime: data.startTimeFormatted,
        },
      });
      break;
    }

    case 'reminder_24h': {
      emailResult = await sendEmail({
        to: data.clientEmail,
        subject: `Reminder: Therapy session tomorrow with ${data.therapistName}`,
        text: `Hi ${data.clientName}, this is a gentle reminder for your upcoming session tomorrow at ${data.startTimeFormatted}.`,
      });
      whatsappResult = queueWhatsAppStub({
        phone: data.clientPhone,
        template: 'session_reminder_24h_v1',
        payload: { startTime: data.startTimeFormatted },
      });
      break;
    }

    case 'post_session_followup': {
      emailResult = await sendEmail({
        to: data.clientEmail,
        subject: `Post-session resources from ${data.therapistName}`,
        text: `Hi ${data.clientName}, thank you for attending your session. Visit your client portal to view shared notes or book your next session.`,
      });
      whatsappResult = queueWhatsAppStub({
        phone: data.clientPhone,
        template: 'post_session_followup_v1',
        payload: { therapistName: data.therapistName },
      });
      break;
    }

    case 'payment_received': {
      emailResult = await sendEmail({
        to: data.clientEmail,
        subject: `Payment Receipt (${data.invoiceNumber}) — Unfazed`,
        text: `Hi ${data.clientName}, we received your payment of INR ${data.totalAmount}. Invoice ${data.invoiceNumber} is ready in your portal.`,
      });
      whatsappResult = queueWhatsAppStub({
        phone: data.clientPhone,
        template: 'payment_receipt_v1',
        payload: { invoiceNumber: data.invoiceNumber, amount: data.totalAmount },
      });
      break;
    }

    case 'waitlist_slot_opened': {
      emailResult = await sendEmail({
        to: data.clientEmail,
        subject: `A slot just opened with ${data.therapistName}!`,
        text: `Hi ${data.clientName}, a slot on ${data.date} just opened with ${data.therapistName}. Book quickly via ${data.bookingUrl}.`,
      });
      whatsappResult = queueWhatsAppStub({
        phone: data.clientPhone,
        template: 'waitlist_slot_opened_v1',
        payload: { date: data.date },
      });
      break;
    }

    default:
      console.log(`[NotificationService] Unhandled event: ${eventType}`);
  }

  const record = {
    eventType,
    timestamp,
    emailResult,
    whatsappResult,
    summary: data,
  };
  notificationLog.unshift(record);
  if (notificationLog.length > 100) notificationLog.pop();

  return record;
}

function getRecentNotificationEvents() {
  return notificationLog;
}

module.exports = {
  emitDomainEvent,
  getRecentNotificationEvents,
};
