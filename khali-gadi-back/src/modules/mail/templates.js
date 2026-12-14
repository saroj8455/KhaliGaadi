import { env } from '../../config/env.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout(lang, bodyHtml) {
  const footer = lang === 'hi' ? 'खाली गाड़ी — वापसी का सफ़र, कमाई के साथ।' : 'KhaliGaadi — the return trip, with earnings.';
  return `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:Inter,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0">
<tr><td style="background:#14306b;padding:18px 24px;font-size:20px;font-weight:700;color:#ffffff">Khali<span style="color:#ff8a1f">Gaadi</span>
<span style="font-size:13px;font-weight:500;color:#c7d2fe;margin-left:8px">खाली गाड़ी</span></td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.6">${bodyHtml}</td></tr>
<tr><td style="padding:16px 24px;background:#f8fafc;font-size:12px;color:#64748b">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<p style="margin:20px 0"><a href="${esc(href)}" style="background:#ff7a00;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;display:inline-block">${esc(label)}</a></p>`;

export const templates = {
  // No links in OTP mails: better deliverability, no phishing look-alikes.
  otp: (lang, code) =>
    lang === 'hi'
      ? {
          subject: `${code} आपका KhaliGaadi लॉगिन कोड है`,
          text: `आपका लॉगिन कोड: ${code}\nयह 10 मिनट तक मान्य है। यह कोड किसी के साथ साझा न करें।\nअगर आपने यह नहीं माँगा, तो इस ईमेल को अनदेखा करें।`,
          html: layout('hi', `<p>आपका लॉगिन कोड:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:8px 0 16px">${code}</p><p>यह 10 मिनट तक मान्य है। यह कोड किसी के साथ साझा न करें।</p><p style="color:#64748b;font-size:13px">अगर आपने यह नहीं माँगा, तो इस ईमेल को अनदेखा करें।</p>`),
        }
      : {
          subject: `${code} is your KhaliGaadi login code`,
          text: `Your login code: ${code}\nIt is valid for 10 minutes. Never share this code with anyone.\nIf you did not request it, ignore this email.`,
          html: layout('en', `<p>Your login code:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:8px 0 16px">${code}</p><p>It is valid for 10 minutes. Never share this code with anyone.</p><p style="color:#64748b;font-size:13px">If you did not request it, you can ignore this email.</p>`),
        },

  enquiryReceived: (lang, { customerName, customerPhone, route, date, tripId }) => {
    const link = `${env.appUrl}/my/enquiries?tab=received`;
    return lang === 'hi'
      ? {
          subject: `${customerName} ने आपकी ${route} ट्रिप के लिए संपर्क किया`,
          text: `${customerName} (${customerPhone}) ने ${date} की ${route} ट्रिप के बारे में आपका नंबर देखा है। वे आपको कॉल/WhatsApp कर सकते हैं।\n${link}`,
          html: layout('hi', `<p><b>${esc(customerName)}</b> ने <b>${esc(date)}</b> की <b>${esc(route)}</b> ट्रिप के लिए आपका नंबर देखा है।</p><p>फ़ोन: <b>${esc(customerPhone)}</b></p>${button(link, 'पूछताछ देखें')}`),
        }
      : {
          subject: `${customerName} is interested in your ${route} trip`,
          text: `${customerName} (${customerPhone}) viewed your number for the ${route} trip on ${date}. Expect a call or WhatsApp.\n${link}`,
          html: layout('en', `<p><b>${esc(customerName)}</b> viewed your number for your <b>${esc(route)}</b> trip on <b>${esc(date)}</b>.</p><p>Phone: <b>${esc(customerPhone)}</b></p>${button(link, 'View enquiries')}`),
        };
  },

  followup: (lang, { route }) => {
    const link = `${env.appUrl}/my/enquiries`;
    return lang === 'hi'
      ? {
          subject: `काम बना? ${route}`,
          text: `आपने ${route} ट्रिप के लिए ड्राइवर से संपर्क किया था। क्या काम बना? बताइए और रेटिंग दीजिए: ${link}`,
          html: layout('hi', `<p>आपने <b>${esc(route)}</b> ट्रिप के लिए ड्राइवर से संपर्क किया था।</p><p>क्या काम बना? आपकी रेटिंग दूसरों को भरोसेमंद ड्राइवर चुनने में मदद करती है।</p>${button(link, 'बताइए')}`),
        }
      : {
          subject: `Did it work out? ${route}`,
          text: `You contacted a driver for the ${route} trip. Did it work out? Tell us and rate them: ${link}`,
          html: layout('en', `<p>You contacted a driver for the <b>${esc(route)}</b> trip.</p><p>Did it work out? Your rating helps others pick trusted drivers.</p>${button(link, 'Tell us')}`),
        };
  },

  loadMatch: (lang, { route, date, tripId }) => {
    const link = `${env.appUrl}/trips/${tripId}`;
    return lang === 'hi'
      ? {
          subject: `आपके रूट पर खाली गाड़ी: ${route}`,
          text: `${date} को ${route} रूट पर एक गाड़ी खाली जा रही है: ${link}`,
          html: layout('hi', `<p>आपके अलर्ट से मेल खाती गाड़ी मिली!</p><p><b>${esc(route)}</b> — ${esc(date)}</p>${button(link, 'ट्रिप देखें')}`),
        }
      : {
          subject: `Empty vehicle on your route: ${route}`,
          text: `A vehicle is going empty on ${route} on ${date}: ${link}`,
          html: layout('en', `<p>Good news: a vehicle matches your alert.</p><p><b>${esc(route)}</b> on ${esc(date)}</p>${button(link, 'View trip')}`),
        };
  },

  reportAlert: ({ reason, targetType, targetId, details, reporterEmail }) => ({
    subject: `[KhaliGaadi] New report: ${reason} (${targetType})`,
    text: `Reason: ${reason}\nTarget: ${targetType} ${targetId}\nReporter: ${reporterEmail}\nDetails: ${details || '-'}\nReview: ${env.appUrl}/admin?tab=reports`,
    html: layout('en', `<p><b>New report</b></p><p>Reason: ${esc(reason)}<br>Target: ${esc(targetType)} ${esc(targetId)}<br>Reporter: ${esc(reporterEmail)}</p><p>${esc(details || '-')}</p>${button(`${env.appUrl}/admin?tab=reports`, 'Open admin')}`),
  }),

  test: () => ({
    subject: 'KhaliGaadi test email',
    text: 'If you can read this, SMTP is working.',
    html: layout('en', '<p>If you can read this, <b>SMTP is working</b>. ✅</p>'),
  }),
};
