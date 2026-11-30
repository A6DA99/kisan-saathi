import { createSupportTicket, listSupportTickets } from "./session-store.js";

export function createTicket(session, language) {
  const stored = createSupportTicket(session);
  const ticket = { ...stored, id: `KS-${1000 + Number(stored.id)}` };
  return {
    ticket,
    reply: language === "en"
      ? `Help ticket ${ticket.id} is created. You can also call Kisan Call Centre 1800-180-1551 for immediate farm guidance.`
      : language === "bho"
        ? `मदद टिकट ${ticket.id} बन गइल बा। तुरंते खेती सलाह खातिर किसान कॉल सेंटर 1800-180-1551 पर फोन करीं।`
        : `मदद टिकट ${ticket.id} बन गया है। तुरंत खेती की सलाह के लिए किसान कॉल सेंटर 1800-180-1551 पर भी कॉल कर सकते हैं।`,
    verified_numbers: [ticket.id, "1800-180-1551"],
    sources: [{ label: "mKisan Kisan Call Centre", url: "https://mkisan.gov.in/Alpha/advs/UserManualSMSPortalVer1.pdf", last_verified: "2026-11-30" }],
  };
}

export function listTickets() {
  return listSupportTickets();
}
