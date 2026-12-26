import { businessIds, type BusinessId } from "./business.ts";

export interface LegalRule {
  id: string;
  rule: string;
  appliesTo: readonly BusinessId[];
  /** Plain English. Says what is still in doubt. */
  condition: string;
  source: { url: string; label: string } | null;
  /** ISO date the source was last read. */
  checked: string | null;
}

const everyone = businessIds;
const food: BusinessId[] = ["cafe", "restaurant", "tiffin", "bakery", "juice", "grocery", "supermarket"];
const READ = "2026-12-26";

/**
 * Registrations to ask about. A starting list, not legal advice. Nothing here is
 * marked as settled: the person ticks each one after asking the office.
 */
export const legalRules: LegalRule[] = [
  {
    id: "shops-act",
    rule: "Telangana Shops and Establishments Act, 1988 registration",
    appliesTo: everyone,
    condition:
      "Secondary sources say within 30 days of starting. They differ on units with no employees. Confirm the deadline and thresholds with the Labour Department.",
    source: { url: "https://labour.telangana.gov.in", label: "Telangana Labour Department" },
    checked: READ,
  },
  {
    id: "trade",
    rule: "Trade licence from the civic body",
    appliesTo: everyone,
    condition:
      "GHMC was split in February 2026. News reports put Ghatkesar under Malkajgiri Municipal Corporation. Narapally is probably there too, but we could not confirm it. Ask the circle office which ward your exact address is in.",
    source: {
      url: "https://deccanchronicle.com/southern-states/telangana/ghmc-cyberabad-malkajgiri-municipal-corporations-zones-and-circles-1936494",
      label: "Deccan Chronicle, 11 February 2026",
    },
    checked: READ,
  },
  {
    id: "fssai",
    rule: "FSSAI food registration or licence",
    appliesTo: food,
    condition:
      "Since 1 April 2026, food businesses with yearly sales up to ₹1.5 crore need a registration, and larger ones a State licence. If you will also cater for events, ask which one applies.",
    source: {
      url: "https://www.fssai.gov.in/upload/advisories/2026/03/69b4054bb6cd6Order%20dated%2013thMarch2026_Revised%20Turnover%20threshold.pdf",
      label: "FSSAI order, 13 March 2026",
    },
    checked: READ,
  },
  {
    id: "gst",
    rule: "GST registration",
    appliesTo: everyone,
    condition:
      "Generally needed once yearly turnover passes ₹20 lakh. The higher ₹40 lakh limit for goods leaves out Telangana. Some sellers must register at any turnover, and health services may differ. Confirm the current limit.",
    source: {
      url: "https://gstcouncil.gov.in/sites/default/files/2024-05/notfctn-10-central-tax-english-2019.pdf",
      label: "GST notification 10/2019",
    },
    checked: READ,
  },
  {
    id: "drug-licence",
    rule: "Retail drug licence",
    appliesTo: ["pharmacy"],
    condition:
      "Apply on Form 19 for licences in Forms 20 and 21. The shop must be at least 10 sq m, and prescription medicines must be supplied under a registered pharmacist. Telangana's drug control moved to TG SAFE in August 2026.",
    source: { url: "https://tgsafe.telangana.gov.in/files/sales_license/Grant%20Retail.pdf", label: "TG SAFE retail licence checklist" },
    checked: READ,
  },
  {
    id: "clinic-registration",
    rule: "Clinical establishment registration",
    appliesTo: ["clinic"],
    condition: "Clinics, including those with one doctor, register with the District Registering Authority. Confirm the current steps for Telangana.",
    source: { url: "https://clinicalestablishments.mohfw.gov.in/faq", label: "Ministry of Health FAQ" },
    checked: READ,
  },
  {
    id: "medical-waste",
    rule: "Bio-medical waste authorisation",
    appliesTo: ["clinic"],
    condition:
      "Any clinic that produces medical waste needs authorisation from the State Pollution Control Board. For clinics without beds it is given once. We did not find Telangana's own steps or fees.",
    source: {
      url: "https://dpcc.delhi.gov.in/sites/default/files/DPCC/generic_multiple_files/finalised-bmw-bookpagenumberpdf-386700f3867e507cfae009196f9a8629.pdf",
      label: "National 2016 rules, copy on the Delhi board's site",
    },
    checked: READ,
  },
  {
    id: "weights",
    rule: "Verified scales and packet labels",
    appliesTo: ["grocery", "supermarket", "bakery", "juice"],
    condition: "Scales and measures used for selling must be officially verified first. Pre-packed goods must carry the required label details.",
    source: { url: "https://tglm.cgg.gov.in/onlineServices.do", label: "Telangana Legal Metrology" },
    checked: READ,
  },
  {
    id: "fire",
    rule: "Fire safety certificate",
    appliesTo: everyone,
    condition:
      "Needed for commercial buildings taller than 15 metres, and for some smaller buildings where the public gathers. We could not confirm the position for small shops in low buildings, so ask before you sign.",
    source: { url: "https://fire.telangana.gov.in/WebSite/faqs.aspx", label: "Telangana Fire Services FAQ" },
    checked: READ,
  },
  {
    id: "signboard",
    rule: "Signboard permission",
    appliesTo: everyone,
    condition: "The corporation charges for lit signboards. Ask whether an ordinary name board needs permission before you put one up.",
    source: { url: "https://ghmc.gov.in/Advt_Info.aspx", label: "GHMC advertisement page" },
    checked: READ,
  },
  {
    id: "music",
    rule: "Music licence",
    appliesTo: ["cafe", "restaurant", "gym"],
    condition:
      "If you play recorded music for customers, you may need a public performance licence from the rights holders, such as PPL or IPRS. Disputes about this were still in court in June 2026.",
    source: {
      url: "https://www.cyrilshroff.com/wp-content/uploads/2026/06/Client-Alert-PPL-re-registered-as-copyright-society-2.pdf",
      label: "Law firm note, 19 June 2026",
    },
    checked: READ,
  },
  {
    id: "parental-support",
    rule: "Employees Accountability and Monitoring of Parental Support Act, 2026 (Act 20 of 2026)",
    appliesTo: everyone,
    condition:
      "Only if you employ staff. Employers must pay a directed share of salary (up to 15% or ₹10,000, whichever is less) to dependent parents; failure can be penalised. Starts on a notified date, which was not checked.",
    source: { url: "https://prsindia.org/files/bills_acts/acts_states/telangana/2026/Act20of2026TG.pdf", label: "Text of the Act, PRS India" },
    checked: READ,
  },
  {
    id: "gig-workers",
    rule: "Platform Based Gig Workers Act, 2026 (Act 21 of 2026)",
    appliesTo: everyone,
    condition:
      "Only if you work as or through a delivery platform. Rules were reported launched on 14 November 2026; confirm what is in force.",
    source: { url: "https://prsindia.org/files/bills_acts/acts_states/telangana/2026/Act21of2026TG.pdf", label: "Text of the Act, PRS India" },
    checked: READ,
  },
];

export const rulesFor = (business: BusinessId | null) => legalRules.filter((r) => business === null || r.appliesTo.includes(business));
