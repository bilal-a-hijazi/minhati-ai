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

### Phase 2 — Weekly focus planner
Extend the existing command-center task list rather than creating a second task database. Add a weekly view with research days, writing days, application work, and a prioritized top-three list for the next day. Link items to existing opportunities and application records. Preserve current task records and provide an explicit migration-free fallback if a task has no date.

### Phase 3 — Six-point opportunity preflight
Extend the current manual verification checklist to cover: nationality/residence; age; qualification/graduation year/grades; language test and score; required documents; and deadline date/time/time zone. Keep official-source verification and fee-safety checks. Each item must allow "confirmed", "not met", or "needs checking", with a source/evidence note. This is a user-recorded checklist, not automatic eligibility certification.

### Phase 4 — Teamwork and STAR story bank
Add a structured story builder based on the course's four teamwork roles (contributor, collaborator/coordinator, communicator, constructive challenger). Capture the real team goal, the user's own role and action, the challenge, outcome/evidence, and learning. Link stories to the existing interview lab; never invent numbers or achievements.

### Phase 5 — Funding-route explorer
Extend the current sources area to classify routes across the five course categories: governments, European Union programmes, institutions/foundations, universities, and funded jobs/research roles. Each entry must show the official source, study stage, funding components, timing/eligibility caveats, and last-checked date where known. Do not treat historic course examples or old dates as current calls.

### Phase 6 — CV and interview quality refinements
Audit existing CV, ATS/Europass, and interview features against the course materials before adding anything. Improve only proven gaps, including readability, evidence-based achievement bullets, paste-test guidance, and realistic STAR follow-up questions. Avoid duplicate tools.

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
