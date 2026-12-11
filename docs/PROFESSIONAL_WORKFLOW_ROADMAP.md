# Minhati AI — Professional Workflow Expansion Roadmap

## Safety and compatibility rules
- Work on feature branches; do not push experiments directly to `main`.
- Preserve the current visual system, RTL/LTR behavior, mobile layout, authentication, cloud sync, and existing local-storage keys.
- Do not duplicate existing tools. Extend the existing opportunity tracker, application workspace, command center, CV studio, interview lab, and source manager.
- Do not store message drafts or personal details in a new persistent store without checking the account/cloud-sync contract.
- Never claim an opportunity is verified, eligible, open, or funded unless its official source supports that claim.
- Each phase must receive a static review and a real browser smoke test before merge. No automated test suite was found during the repository review.

## Repository baseline reviewed
- Default branch: `main`.
- Main files: `index.html`, `app.js`, `styles.css`; application is currently a large single-page frontend.
- Existing functionality includes opportunity tracking and stages, per-opportunity application workspaces and checklists, a manual four-part source-verification checklist, task tracking, deadline export to ICS, a journey dashboard, CV/ATS/Europass tools, motivation and recommendation studios, interview preparation and voice practice, and an interactive quality playbook.
- The existing source-verification checklist is explicitly manual; it must not be presented as automatic verification.
- The current task manager and deadline calendar are not a full weekly time-blocking planner.

## Phases

### Phase 1 — Professional email composer (implemented on this branch)
Add an optional drafting tool inside the existing professional communication playbook. It supports eligibility questions, recommendation requests, application follow-ups, admissions clarification, interview thanks, and other professional messages. The output follows the five-part email structure (subject, greeting, body, closing, signature), uses only user-entered facts, and is not sent automatically. Draft content is not automatically persisted.

### Phase 2 — Weekly focus planner (implemented on this branch; runtime test pending)
Extended the existing command-center task list rather than creating a second task database. Added optional due date, work category (research/writing/application), priority, a Monday–Sunday weekly view, and a top-three open-priority list. Reuses `minhati_cmd_tasks_v1`; older tasks without the new fields remain readable and display as undated general tasks. Opportunity association remains optional for general tasks.

### Phase 3 — Six-point opportunity preflight (implemented on this branch; runtime test pending)
Extended the current manual verification record with six explicit states: nationality/residence; age; qualification/graduation year/grades; language test and score; required documents; and deadline/time zone. Each allows confirmed, not met, or needs checking, with an evidence note. The previous four source/deadline/eligibility/fee checkboxes are preserved. Records continue using the existing `minhati_cmd_verify_v1` cloud-synced field. This is a user-recorded checklist, not automatic eligibility certification.

### Phase 4 — Teamwork and STAR story bank (implemented on this branch; runtime test pending)
Added a structured builder inside the existing interview studio based on the four teamwork roles (contributor, collaborator/coordinator, communicator, constructive challenger). Captures situation, task, individual action, outcome/evidence, and learning; AI drafts a STAR response from supplied facts only. The user can append it to the existing interview-story input; no new personal-data storage key or automatic save was added.

### Phase 5 — Funding-route explorer (implemented as a guide on this branch; runtime test pending)
Added a five-route explorer covering governments, EU programmes, institutions/foundations, universities, and funded jobs/research roles. Includes a practical verification checklist for nationality versus residence, study stage, funding components, language year, deadline, and official source. It intentionally does not claim to list current open calls or fabricate live funding records.

### Phase 6 — CV and interview quality refinements (implemented on this branch; runtime test pending)
Audited the existing CV/ATS/Europass and interview studios. The repository already had a paste-test instruction and ATS/Europass review, so these were not duplicated. Added a concise evidence-based CV bullet guide with an action + task + purpose + evidence formula, a cautious example based on a study-group activity, and reminders to distinguish individual contribution from team results and never invent metrics.

## Course source mapping
- Week 9: six-point opportunity check, weekly planning (research vs writing days), interpreting application pipeline bottlenecks, top-three next-day tasks, professional email structure.
- Week 10: teamwork roles, team agreements, constructive conflict handling, STAR interview evidence, and recommendation-request preparation.
- Week 11: five funding routes, nationality versus residence distinctions, and timing of scholarship applications relative to admission.
- Week 13: CV structure/readability, evidence-based bullets, ATS-friendly layout and paste test, and truthful claims.

## Phase 1 verification checklist
- [ ] Verify the new composer appears inside the existing communication playbook.
- [ ] Generate Arabic and English drafts for each message type.
- [ ] Confirm missing required inputs block generation.
- [ ] Confirm output does not invent names, addresses, dates, application IDs, or attachments.
- [ ] Confirm copy works on Android and desktop; confirm the tool does not send or automatically save messages.
- [ ] Check mobile layout, RTL/LTR, and dark mode.


## Phase 2–3 static checks
- [x] New task add/render functions parse independently.
- [x] Existing task storage key retained; older tasks without due date/category/priority remain readable.
- [x] New planner controls have unique HTML IDs.
- [x] Existing four verification checkboxes retained.
- [x] Six preflight fields are stored in the existing cloud-synced verification record, without creating a new storage key.
- [ ] Real browser test for login-required save, mobile layout, and cloud round-trip remains pending.


## Phase 4–6 static checks
- [x] STAR builder uses existing interview studio and AI call path; no automatic save or new personal-data storage key.
- [x] Funding explorer labels itself as route guidance, not a live open-scholarship feed.
- [x] CV evidence guide added without duplicating the existing ATS/Europass analyzer or paste-test guidance.
- [ ] Real browser test for AI generation, mobile RTL layout, account behavior, and existing workflows remains pending.
