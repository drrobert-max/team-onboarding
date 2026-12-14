import * as db from "./db";
import { fetchGoogleDocHtml } from "./googleDrive";
import { isTestOut } from "./buildTestOuts";
import { modules } from "../drizzle/schema";

// Boot-time data fix: put SOP readings on the CA track, week by week, so each
// SOP lands in the week the CA starts doing that work.
// Each entry adds a "Read: <SOP>" module (type "sop", the doc shown inline) to
// the CA training week with that week number, or to "Stretch Goals" for
// "stretch" entries (those are optional). Test-out milestones are never used.
// Skipped when the SOP is already anywhere on the CA track, as a module's
// primary SOP or as a Related SOP, so nothing is duplicated (Core Values,
// Care Plan Objections and Cherry were attached earlier).
// Imports the doc from Drive when the weekly sync hasn't yet. Idempotent: once
// every reading is in place it makes no fetches and no writes.
//
// To add a doc later (e.g. the Day 1 SOP once it's finished): add one line
// below with its Google Doc id and redeploy.

type Folder = { name: string; slug: string };
const SCRIPTS: Folder = { name: "Scripts", slug: "scripts" };
const ADMIN: Folder = { name: "Admin Procedures", slug: "admin-procedures" };
const COMPANY: Folder = { name: "Company Overview", slug: "company-overview" };
const CARE_PLANS: Folder = { name: "Care Plans", slug: "care-plans" };
const SPECIAL: Folder = { name: "Special Apt Processes", slug: "special-apt-processes" };
const EVENTS: Folder = { name: "Events", slug: "events" };
const PREGNANCY: Folder = { name: "Pregnancy SOP's", slug: "pregnancy-sop-s" };
const GENERAL: Folder = { name: "General", slug: "general" }; // docs loose in the SOP root

export type Reading = {
  week: number | "stretch";
  docId: string;
  title: string; // module shows "Read: <title>"
  folder: Folder; // Drive subfolder → SOP category, used only if we import it
  why: string; // module description
};

export const CA_SOP_READINGS: Reading[] = [
  // Week 1 — orientation and shadowing
  { week: 1, docId: "1I1cF-MLjzNdTZvvzB1tiQ8650xX9LJw7VW0S1Etf6ZY", title: "Employee Onboarding SOP", folder: COMPANY,
    why: "How your first 90 days work and what's expected of you." },
  { week: 1, docId: "185M8VF6Q4IiY7clfFbg_9vKvwM53WCUgEhqDLwt-pT4", title: "Appointment Types", folder: ADMIN,
    why: "Learn every appointment type and the lifecycle of a practice member before you shadow." },

  // Week 2 — tours and communication
  { week: 2, docId: "1wGO5f58_HgJ-f9czLfKA_Wg2tepkuJH9-jgdEDlKW3Y", title: "Office Tour", folder: SCRIPTS,
    why: "The tour script. You give tours on your own by the end of this week." },
  { week: 2, docId: "1fC0J5nV2Ne2r9BliqYSxtXXid2vbaNi1dpr6GzO8_kc", title: "IntakeQ (Re-Eval Paperwork)", folder: ADMIN,
    why: "How to send re-eval forms through IntakeQ." },

  // Week 3 — outgoing phones and the schedule
  { week: 3, docId: "1p1yeb3bf4qXNdoN5APhQ8p8rBYj-NcJVcx6IE_Rc7ss", title: "Phone Script", folder: SCRIPTS,
    why: "Read before you start outgoing calls this week." },
  { week: 3, docId: "1g84ATxX7kXl-USZR1_fYoBjYlacMa3GmYyNu3X-3h7g", title: "Alert Guide", folder: ADMIN,
    why: "The daily alert report that keeps re-evals, health reviews and financial visits flagged correctly." },

  // Week 4 — incoming phones, new patients, CLA intro
  // (Day 1 SOP goes here once it's finished.)
  { week: 4, docId: "1mXh6_M7xLXHX0Au0cTAcGZH_5WiO1WGXAYZPdEKm-YM", title: "Phone Consult & NPM Appointment Prep", folder: SPECIAL,
    why: "From the first phone consult to a prepared Day 1 exam." },
  { week: 4, docId: "1NeycjXo197-LPkWZjc2O46JB7KNX8s3rcXDwJzD9UqY", title: "Day 1 CLA Script", folder: SCRIPTS,
    why: "What to say during Day 1 scans while you learn thermal and HRV." },

  // Week 5 — re-assessments
  { week: 5, docId: "1IklapXcfnEeMuonhdZRARudnKmYACTyS_MqznO6IiHc", title: "ND Re-Evaluation", folder: SPECIAL,
    why: "The 12-Week Behavior Reset re-evaluation, start to finish." },
  { week: 5, docId: "12gD7lY4_pzrGXKQLxGCtn8nitHFuCjSTW1-eiqNdApo", title: "Intermediate Application of Care", folder: SPECIAL,
    why: "Returning practice members after a 6+ month gap need a new evaluation. Here's how." },

  // Week 6 — care plans and Day 2
  { week: 6, docId: "1-4xs21x4KUbFZXQcV-mKtK5W36l5m3XJIe4ub7AErgM", title: "Care Plan Cheat Sheet", folder: CARE_PLANS,
    why: "Every care plan on one page. Pair it with this week's Care Plans video." },
  { week: 6, docId: "1OYFTpTZgTjZ5Drt2w6-7GTTvApzj7ebL_hDUrQ6jiLQ", title: "Day 2 SOP", folder: GENERAL,
    why: "The first-adjustment visit: ROF video, Cherry pre-approvals, checkout." },
  { week: 6, docId: "1pZb3atFcaqW1DSKMEetPHX2iKN7UGAbBObhAehFN-S4", title: "Day 2 Script", folder: SCRIPTS,
    why: "The words that go with the Day 2 SOP." },

  // Week 7 — Behavior Reset programs and objections
  { week: 7, docId: "15sQRjXkwogc1A_QWny6z9NculbllHDPSHyXW088M9g8", title: "12-Week Behavior Reset SOP", folder: CARE_PLANS,
    why: "Our core program for neurodivergent kids. Know it before you handle objections." },
  { week: 7, docId: "1lwiToxCDeLQkbsLVW_s36vZRmuC_9NylCjJdUkZj5Ys", title: "6 Month Behavior Reset", folder: CARE_PLANS,
    why: "The longer Behavior Reset format and who it's for." },
  { week: 7, docId: "1LCvnri6TT7LgLYe7PNSytt1NZR_-Um6WP2x-q7I4shw", title: "Objections Scripts", folder: SCRIPTS,
    why: "Scripts for the objections you start practicing this week." },

  // Week 8 — closing and financing
  { week: 8, docId: "13R_dOeUtMk8xmr6sChSsuDfooW9fCOXjtJ14e9Ohjy0", title: "Cherry Financing (Care Plan Option 2)", folder: ADMIN,
    why: "How Option 2 financing works and how to talk about it." },
  { week: 8, docId: "1p2dsYkOk1jDTVR9Aill5c-Z6KHaoxzkHvCPGLV5D9T8", title: "Reformation Closing Playbook", folder: SCRIPTS,
    why: "How we help families say yes to care." },
  { week: 8, docId: "1IVDWxlNsIq-e1R27C82n2lsIoAmOPXp_fRxUHfUI4ZU", title: "Care Plan Refusal SOP", folder: CARE_PLANS,
    why: "What to do when a family declines a care plan." },

  // Week 9 — billing
  { week: 9, docId: "13IExfoOlxXlUtzcTY_PTSvX4hL1co28Lk1-I_8m7_9A", title: "Wellness Billing Guidelines", folder: CARE_PLANS,
    why: "How wellness plans bill and what a correct ledger looks like." },
  { week: 9, docId: "18qgcL729INDLOqEAuyWQS0qKT3pTc_jzGrZ0WzdQigI", title: "Converting Monthly Plan to PIF", folder: CARE_PLANS,
    why: "Switching a monthly plan to paid-in-full." },

  // Week 10 — screenings and events
  { week: 10, docId: "17LLafbqujsGwrOp2BxHVHjeXVgCzb_WfKp_1PFGVlnI", title: "Workshop SOP", folder: EVENTS,
    why: "How we run workshops. Read alongside this week's screening training." },
  { week: 10, docId: "1lX4vKLl-mVXKWcUWdMMoKqjwBrMW3IRxIN2Ye1jxo58", title: "Dinner With the Doc SOP", folder: EVENTS,
    why: "How Dinner With the Doc events run." },

  // Week 11 — insurance and payments
  { week: 11, docId: "1xVxfJoPqI4lw-r3yS1BhMeqR1naBFRJVR_CHszIxaxc", title: "PI Process", folder: SPECIAL,
    why: "Personal injury cases. Pair it with this week's Insurance video." },
  { week: 11, docId: "1o-5OcvuLYxbgPxk6aRRCZH9yQtdH0qEkPk8Jnebnywc", title: "Declined Payment", folder: ADMIN,
    why: "Find, flag and resolve declined payments." },

  // Week 12 — retention
  { week: 12, docId: "1xDkfa5qD6BRIzdZRV0sXMSlRczNuqJJNaSKJO7GMXFY", title: "Care Plan Pauses & Deferrals SOP", folder: CARE_PLANS,
    why: "When a family needs to pause or defer care." },
  { week: 12, docId: "1zt2uX8QHh5KTYn5lGCOwNp9BJLcKHboQhY4c-2t5GEo", title: "Care Plan Discontinuations SOP", folder: SCRIPTS,
    why: "When a family wants to stop care, and how we try to keep them." },

  // Stretch Goals — optional reference reading
  { week: "stretch", docId: "153XpNnf-76EFwHQq6OUFdLH3F6hbgPXwz8eIrkWDAM4", title: "Office Closures", folder: ADMIN,
    why: "Reference: closing the office and rescheduling." },
  { week: "stretch", docId: "17Wfz1Qf9hIwuT1rX2y8ZFVl2xGGpgGJ4QklqVCUHabQ", title: "No Internet/Power", folder: ADMIN,
    why: "Reference: running the front desk when systems are down." },
  { week: "stretch", docId: "1XE-p5vy7x47z_FzzDVfyAaiXwWJpWqytpqgJEboLg5c", title: "Records Requests/Subpoena", folder: ADMIN,
    why: "Reference: handling records requests and subpoenas." },
  { week: "stretch", docId: "1KyMZWop3r2GPpgZdOMoFIVJkNOeIJKxivIXX5xLqe6E", title: "2 Month of Care Discontinuation", folder: ADMIN,
    why: "Reference: discontinuations in the first two months of care." },
  { week: "stretch", docId: "1QZmAhDUMlEgX2To39Ru1nXgbOv5ypLQBA5b1tEoRQyw", title: "Medicare Guidelines (Age 65+)", folder: ADMIN,
    why: "Reference: Medicare rules for practice members 65 and older." },
  { week: "stretch", docId: "1OMU7nExQ7jIIpP2VVPWYsEpT9QFhECUCRKcBOMz0AnI", title: "Level 1 Intensive (2 Weeks)", folder: CARE_PLANS,
    why: "Reference: the 2-week Level 1 Intensive." },
  { week: "stretch", docId: "1SQX6xOt7bPLzVpsiBjlIbd9b1DU4D5fHX8BfptyEaQw", title: "Level 2 Intensive", folder: CARE_PLANS,
    why: "Reference: the Level 2 Intensive." },
  { week: "stretch", docId: "1zFbEkxCTJsPaxx_G_TGIAjM-ogQBMvsV7fr0GbE0W68", title: "12WBR Extended Plan (24 Weeks)", folder: CARE_PLANS,
    why: "Reference: the 24-week extended Behavior Reset." },
  { week: "stretch", docId: "1v-zzAR0WGkCNxa1zlgYHOdZt7D53V3MLgZQxtTsisqw", title: "FWP 3.0 – 6% Annual Price Increase", folder: CARE_PLANS,
    why: "Reference: the annual Family Wellness price increase." },
  { week: "stretch", docId: "1nrBPAq4NBovEQTfYB1bHHhOxlb9HeQ0M7b4VrQKpR-0", title: "New PM Pregnancy Care Plan SOP", folder: PREGNANCY,
    why: "Reference: pregnancy care plans for new practice members." },
  { week: "stretch", docId: "1RF2CrIxaCRzGjbWf_SMg71yYJhhvR0PuACBjUywSJ-w", title: "Current PM: Pregnancy Care Plan", folder: PREGNANCY,
    why: "Reference: moving a current practice member onto a pregnancy plan." },
  { week: "stretch", docId: "183DBxT8kCciZOpoTWfllmljrQOLIA2ct8UtdOCyxnhU", title: "Postpartum", folder: PREGNANCY,
    why: "Reference: postpartum care." },
  { week: "stretch", docId: "1T4KT8ScGh8_dkjIsDXBtG_6S-jjzuBAV46kkRZecEJs", title: "Infant Day 1 (Current PM)", folder: SPECIAL,
    why: "Reference: a current practice member's newborn's first visit." },
];

export const readingModuleTitle = (r: Pick<Reading, "title">) => `Read: ${r.title}`;

/** The CA milestone a reading belongs in: a training week (never a test-out) or Stretch Goals. */
export function pickMilestone<M extends { title: string; weekNumber: number }>(milestones: M[], week: Reading["week"]): M | undefined {
  const training = milestones.filter((m) => !isTestOut(m.title ?? ""));
  if (week === "stretch") return training.find((m) => /stretch/i.test(m.title ?? ""));
  return training.find((m) => m.weekNumber === week && !/stretch|amped/i.test(m.title ?? ""));
}

export async function ensureCaSopReadings() {
  const track = await db.getTrackByRole("ca");
  if (!track) return;
  const dbc = await db.getDb();
  if (!dbc) return;
  const milestones = await db.getMilestonesByTrack(track.id);

  // Every module on the CA track, and every SOP already attached to one.
  const modsByMs = new Map<number, Awaited<ReturnType<typeof db.getModulesByMilestone>>>();
  const onTrack = new Set<number>();
  const titlesOnTrack = new Set<string>();
  for (const ms of milestones) {
    const mods = await db.getModulesByMilestone(ms.id);
    modsByMs.set(ms.id, mods);
    for (const m of mods) {
      titlesOnTrack.add((m.title ?? "").trim().toLowerCase());
      if (m.sopId) onTrack.add(m.sopId);
      for (const l of await db.getModuleSops(m.id)) onTrack.add(l.id);
    }
  }

  let added = 0;
  for (const r of CA_SOP_READINGS) {
    const title = readingModuleTitle(r);
    if (titlesOnTrack.has(title.toLowerCase())) continue;
    let sop = await db.getSopByGoogleDocId(r.docId);
    if (sop && onTrack.has(sop.id)) continue;

    const ms = pickMilestone(milestones, r.week);
    if (!ms) {
      console.log(`[CaSopReadings] no CA milestone for week ${r.week}; skipped "${r.title}"`);
      continue;
    }
    if (!sop) {
      try {
        const content = await fetchGoogleDocHtml(r.docId);
        const catId = await db.getOrCreateSopCategory(r.folder.name, r.folder.slug);
        await db.upsertSop({ googleDocId: r.docId, title: r.title, content, categoryId: catId, lastUpdated: new Date() });
        sop = await db.getSopByGoogleDocId(r.docId);
      } catch (e: any) {
        console.error(`[CaSopReadings] could not import "${r.title}" (${r.docId}): ${e.message}`);
        continue;
      }
      if (!sop) continue;
      console.log(`[CaSopReadings] imported "${r.title}" as SOP #${sop.id}`);
    }

    const mods = modsByMs.get(ms.id) ?? [];
    const sortOrder = mods.reduce((mx, m) => Math.max(mx, m.sortOrder ?? 0), 0) + 1;
    await dbc.insert(modules).values({
      milestoneId: ms.id,
      title,
      description: r.why,
      type: "sop",
      sopId: sop.id,
      sortOrder,
      isRequired: r.week !== "stretch",
      quizEnabled: false,
    });
    // Keep the in-memory view current so the next reading in this week sorts after it.
    mods.push({ sortOrder, title } as any);
    onTrack.add(sop.id);
    titlesOnTrack.add(title.toLowerCase());
    added++;
    console.log(`[CaSopReadings] "${ms.title}": added "${title}" (SOP #${sop.id})`);
  }
  if (added) console.log(`[CaSopReadings] added ${added} SOP reading(s) to the CA track`);
}
