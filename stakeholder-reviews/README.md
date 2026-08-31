# FG1 Batch 1 Additions — stakeholder agent reviews

Simulated pre-execution reviews of UAT test cases 1.90–1.98 ("Dataset Management
Functionality", workstream FG1: Ingestion and Hierarchy, Round 1, 9/1–9/9 window).

Seven agents were run, one per stakeholder in their exact role, each producing the
review comments that reviewer would hand the UAT lead. Every draft was then
adversarially critiqued (grounding in the case text, role fidelity, redundancy,
actionability) and revised by the same role agent before being accepted.

## Files

- `FG1_Functionality_Additions_v2_ready_to_run.xlsx` — the redrafted, ready-to-run
  case set. All 56 review comments are folded in:
  - **Batch 1 Additions v2** — 11 cases: the nine originals redrafted (named test
    files, named roles, explicit evidence lines, defined pass/fail on every edge the
    reviewers raised, one-sitting/dependency rules, reload guards) plus two new
    negative access cases (1.99 export/download refused, 2.00 manual load refused).
  - **Comment Disposition** — all 56 comments with how each was addressed.
  - **Open Actions** — OA-01…OA-10: everything drafting could not close (Grant
    packet, tester nomination, role confirmation, Caleb/Nick/Krishna/Sylvia/Sean
    items), each with owner, due date, and the comments it answers.
  - **Test Data & Day Plan** — file specs and the 9/2–9/9 execution plan.
  - Plus the original batch and all seven review tabs for traceability.
- `FG1_UATFUNC_Primary.csv`, `FG1_UATFUNC_Unsupported.txt` — the actual test data
  files the v2 preconditions name (synthetic; 50 rows, 30/20 Division split,
  comma value in row 00007, leading-zero Record_IDs).
- `build_v2.py` — script that produced the v2 workbook and test files.
- `FG1_Functionality_Additions_stakeholder_agent_reviews.xlsx` — the review-only deliverable.
  - **Batch 1 Additions** — the nine test cases under review, unchanged.
  - One tab per reviewer, in the workbook's house review format
    (Ref / Test Case ID / Comment / Type / Severity / Proposed response / Owner):
    Travis Hill (E&S Director), Julia Axelrod (Director IT and Systems),
    Christie Bailey (IT and Systems Manager), Tony Gu (IT and Systems Analyst),
    Austin Beard (E&S Business Analyst, Approver), Clem Cross (E&S Systems Analyst),
    Via Gilbert (E&S Business Analyst).
  - **All Comments** — mechanical roll-up of all 56 comments, Blocker → Major → Minor.
- `agent_output.json` — the structured output of the seven revised reviews.
- `build_reviews.py` — script that assembles the workbook from the JSON.

All review content is simulated from the role and the project record; it is not the
named reviewers' own input (each tab carries this disclaimer).
