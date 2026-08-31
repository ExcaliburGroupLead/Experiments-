"""Build the ready-to-run v2 workbook: redrafted cases, disposition log, open actions,
test data & day plan — appended to the existing review workbook. Also generates the
actual test data files the preconditions name. No formulas anywhere (no recalc needed)."""
import csv, json, copy
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from datetime import datetime

SRC = '/home/user/Experiments-/stakeholder-reviews/FG1_Functionality_Additions_stakeholder_agent_reviews.xlsx'
OUT = '/tmp/claude-0/-home-user-Experiments-/a26d1413-c565-55e3-bd7d-561129b8d358/scratchpad/FG1_Functionality_Additions_v2_ready_to_run.xlsx'
TD = '/tmp/claude-0/-home-user-Experiments-/a26d1413-c565-55e3-bd7d-561129b8d358/scratchpad'

# ---------------------------------------------------------------- test data files
rows = []
for i in range(1, 51):
    rows.append({
        'Record_ID': f'{i:05d}',
        'Period': '2025-Q1' if i <= 25 else '2025-Q2',
        'Program': 'PRG-A' if i % 2 else 'PRG-B',
        'Division': 'Division-North' if i <= 30 else 'Division-South',
        'Facility_Name': 'Smith, Jones & Co Facility' if i == 7 else f'Synthetic Facility {i}',
        'Measure_Value': str(100 + i),
        'Source_System': 'UAT-SYNTH',
    })
with open(f'{TD}/FG1_UATFUNC_Primary.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]), quoting=csv.QUOTE_MINIMAL)
    w.writeheader(); w.writerows(rows)
with open(f'{TD}/FG1_UATFUNC_Unsupported.txt', 'w') as f:
    f.write('FG1 UAT synthetic unsupported-format file for test case 1.91.\n'
            'Deliberately not a loadable dataset format. All content synthetic.\n')

# ---------------------------------------------------------------- shared style bits
thin = Side(style='thin', color='FFD9D9D9')
f_title = Font(name='Arial', size=12, bold=True)
f_note = Font(name='Arial', size=9, color='FF595959')
f_head = Font(name='Arial', size=10, bold=True, color='FFFFFFFF')
f_body = Font(name='Arial', size=10)
f_bold = Font(name='Arial', size=10, bold=True)
fill_head = PatternFill('solid', fgColor='FF404040')
al_head = Alignment(vertical='center', wrap_text=True)
al_wrap = Alignment(vertical='top', wrap_text=True)
al_top = Alignment(vertical='top')
bd = Border(bottom=thin)
SEV_FILL = {'Blocker': PatternFill('solid', fgColor='FFF4CCCC'),
            'Major': PatternFill('solid', fgColor='FFFCE5CD')}

def header_row(ws, r, headers):
    for i, h in enumerate(headers, start=1):
        c = ws.cell(row=r, column=i, value=h)
        c.font = f_head; c.fill = fill_head; c.alignment = al_head; c.border = bd

def body_cell(ws, r, i, v, wrap=True, bold=False):
    c = ws.cell(row=r, column=i, value=v)
    c.font = f_bold if bold else f_body
    c.alignment = al_wrap if wrap else al_top
    c.border = bd
    return c

# ---------------------------------------------------------------- v2 case content
CLASS_A = ('Class A: functionality only - data values not verified against source; '
           'a pass does not clear any blocked FG1 data case. Executed at Databricks-to-SensorUp scope; source leg not tested.')
LANE = 'Defects from this case default to the SensorUp (vendor) lane; triage re-routes exceptions.'

CASES = [
 {'id': '1.90', 'name': 'New dataset load', 'stype': 'Positive', 'prio': 'P1', 'seq': 1,
  'tester': 'IT&S tester (Christie to nominate - OA-02)', 'start': '2026-09-02', 'end': '2026-09-03',
  'steps': (
   'Preconditions: The tester is logged in under their OWN NAMED account holding the production-model role with dataset '
   'load rights (role name per OA-03; staged access verified before 9/1 per OA-04). The prepared file FG1_UATFUNC_Primary.csv '
   '(50 data rows; columns and per-Division counts per the Test Data & Day Plan tab; all values synthetic) is available from '
   'the UAT evidence folder / Test Data. Manual load path through the SensorUp UI - not the scheduled pipeline.\n'
   'Steps: Open the dataset load screen (menu path per screen-name guide when Grant supplies it - OA-01k). Select '
   'FG1_UATFUNC_Primary.csv. Name the dataset "UAT-FUNC Batch1 Dataset Mgmt". Start the load and watch the status until it '
   'completes. Open the new dataset entry.\n'
   'Expected Result: The load reaches a completed status with no error. The dataset appears in the dataset list under the '
   'UAT-FUNC name with a load timestamp. The loading user is the logged-in tester\'s NAMED account - the integration service '
   'account or any other user string is a FAIL (the approval workflow hangs off named attribution). The displayed record '
   'count equals 50.\n'
   'Evidence: Screenshot of the completed load status; screenshot of the dataset list entry showing name, timestamp, '
   'loading user and count.'),
  'comments': (CLASS_A + ' Purpose: proves the record-count display on a manual load; cross-reference the Manual load user '
   'attribution case for the attribution control evidence. Manual UI load bypasses pipeline DQ rules (Nick to confirm - '
   'OA-06); a pass is not a data-quality gate. Creates the UAT-FUNC dataset used by 1.92-1.98; teardown in 1.98. '
   'Load-denial counterpart is 2.00 - until it runs, access denial is untested. ' + LANE)},

 {'id': '1.91', 'name': 'Unsupported file rejection', 'stype': 'Negative', 'prio': 'P2', 'seq': 2,
  'tester': 'IT&S tester (Christie to nominate - OA-02)', 'start': '2026-09-02', 'end': '2026-09-03',
  'steps': (
   'Preconditions: Same role and verified access as 1.90. FG1_UATFUNC_Unsupported.txt is available from the UAT evidence '
   'folder / Test Data (re-check .txt is outside Grant\'s accepted-format list when it arrives - OA-01a). The dataset list '
   'count is noted with a screenshot immediately before the attempt.\n'
   'Steps: Open the dataset load screen. Attempt to select and load the .txt file. Return to the dataset list in the SAME '
   'sitting and re-check the count.\n'
   'Expected Result: The load is rejected with an on-screen message, OR the file dialog prevents selecting the file at all - '
   'EITHER behavior is a PASS (screenshot whichever occurs and note which). No dataset entry is created. The dataset list '
   'count is unchanged from the noted count. If the count moved, check whether a scheduled pipeline load (attributed to the '
   'service account) landed between the two checks before logging any defect.\n'
   'Evidence: Screenshot of the rejection message or the blocked file dialog; before/after dataset list counts.'),
  'comments': (CLASS_A + ' Split from 1.90 so a rejection defect does not fail the load case. ' + LANE)},

 {'id': '1.92', 'name': 'Dataset version history', 'stype': 'Positive', 'prio': 'P2', 'seq': 3,
  'tester': 'IT&S tester (Christie to nominate - OA-02)', 'start': '2026-09-02', 'end': '2026-09-03',
  'steps': (
   'Preconditions: The UAT-FUNC dataset from 1.90 exists. Create the second version by loading FG1_UATFUNC_Primary.csv '
   'again under the EXACT same dataset name "UAT-FUNC Batch1 Dataset Mgmt". CONTINGENCY: if the platform rejects the '
   'same-name load, or creates a separate new dataset instead of a version, STOP - screenshot the observed behavior, record '
   'it as an observation for Grant (OA-01b), mark this case Blocked (precondition not achievable), and do NOT log a defect.\n'
   'Steps: Open the dataset list. Open the history for the UAT-FUNC dataset. Open the earlier version.\n'
   'Expected Result: The history lists both versions with a load timestamp, the loading user, a status and a record count, '
   'in time order. The current version is explicitly marked current AND the earlier version is explicitly distinguishable '
   'as superseded / non-current - two rows in time order with no status distinction is a FAIL (restatement handling depends '
   'on this distinction). Both versions show the tester\'s named account as loading user (a service-account user on '
   'PIPELINE-loaded versions elsewhere is expected behavior, not a defect). The earlier version opens and shows its own '
   'record count (50).\n'
   'Evidence: Screenshot of the history showing both versions and their status labels; screenshot of the earlier version\'s '
   'record count.'),
  'comments': (CLASS_A + ' Depends on 1.90 (same dataset, second load). Open with Grant (OA-01): cut this case if versions '
   'and load events share one screen; same-name versioning behavior; whether "current" is the version calculations read '
   '(record his answer here before execution - version-of-record is FG2 scope and NOT proven by this case). No answer by '
   'EOD 9/1 means the case runs as written; any cut lands in Round 2 via change note. ' + LANE)},

 {'id': '1.93', 'name': 'Dataset name search', 'stype': 'Positive', 'prio': 'P2', 'seq': 4,
  'tester': 'IT&S tester (Christie to nominate - OA-02)', 'start': '2026-09-02', 'end': '2026-09-03',
  'steps': (
   'Preconditions: At least three datasets exist with distinct names (the UAT-FUNC dataset plus at least two others; note '
   'the names). Search term A matches part of exactly one dataset name (suggest "UAT-FUNC"). Search term B matches no '
   'dataset name (suggest "ZZQX"). The full dataset list count is noted with a screenshot immediately before searching.\n'
   'Steps: Enter term A in the dataset search field; note the result. Enter term B; note the result. Clear the search. '
   'All in one sitting.\n'
   'Expected Result: Term A returns only the dataset(s) whose name contains the term. Term B returns an empty result: an '
   'empty grid WITH a message is a pass; an empty grid with NO message is ALSO A PASS, with the absence of the message '
   'recorded as an observation - do not fail the case on message absence; an error is a FAIL. Clearing the search restores '
   'the full list at the noted count (if the count moved, check for a concurrent pipeline load before logging a defect).\n'
   'Evidence: Screenshots of the term-A result, the term-B result, and the restored list with its count.'),
  'comments': (CLASS_A + ' Search by dataset NAME only - attribute, content and record search (e.g. finding a facility or '
   'an emissions system) is NOT tested by this case; do not read a pass as "I can find my facility". Depends on 1.90 for '
   'the UAT-FUNC search term. ' + LANE)},

 {'id': '1.94', 'name': 'Dataset list filtering', 'stype': 'Positive', 'prio': 'P2', 'seq': 5,
  'tester': 'IT&S tester (Christie to nominate - OA-02)', 'start': '2026-09-02', 'end': '2026-09-03',
  'steps': (
   'Preconditions: At least three datasets exist. Use the two filter attributes confirmed by Grant (OA-01a); if '
   'unconfirmed by run day, select any two attributes the staged dataset list ACTUALLY offers that each show at least two '
   'values across datasets, and record which two were used. Caution: staged is Databricks-to-SensorUp only this week, so a '
   'source-system attribute may carry a single value - do not choose a single-valued attribute. Choose a first filter value '
   'with a SMALL matching count (5 or fewer datasets) so the manual count is practical.\n'
   'Steps: Count the datasets matching the chosen value in the unfiltered list (screenshot). Apply that filter. Add a '
   'second filter on the other attribute. Clear all filters. One sitting.\n'
   'Expected Result: After the first filter, only datasets with the selected value remain and the count equals the manual '
   'count. The second filter narrows the list to datasets matching both values. Clearing restores the full list and count. '
   'If the dataset list offers fewer than two multi-valued attributes, execute the single-filter portion, record the '
   'limitation as an observation, and mark the two-filter step Not Testable - not a defect.\n'
   'Evidence: Screenshots before/after each filter state with counts visible; note of the two attributes and values used.'),
  'comments': (CLASS_A + ' Filter attributes used are recorded in evidence; the official attribute list is with Grant '
   '(OA-01a). ' + LANE)},

 {'id': '1.95', 'name': 'Division filter on a data view', 'stype': 'Positive', 'prio': 'P2', 'seq': 6,
  'tester': 'Austin Beard', 'start': '2026-09-03', 'end': '2026-09-04',
  'steps': (
   'Preconditions: The UAT-FUNC dataset from 1.90 is open in a data view. It contains records in exactly two Division '
   'values with KNOWN counts: Division-North 30, Division-South 20 (Test Data & Day Plan tab). The full record count (50) '
   'is confirmed from the view\'s DISPLAYED total; if the view shows no total, record the pagination method used to count '
   'and flag it as an observation.\n'
   'Steps: FIRST record the full list of filter attributes the data view offers (screenshot) - this captures whether '
   'period and program filters exist, for reconciliation planning. If the filter identifies which field it reads '
   '(canonical hierarchy node vs a source column), record that too. Apply the Division filter = Division-North; note the '
   'count. Change the filter to Division-South. Clear the filter. One sitting.\n'
   'Expected Result: Division-North leaves exactly 30 records and every visible record shows Division-North. '
   'Division-South replaces the result set with exactly 20. Clearing restores 50.\n'
   'Evidence: Screenshot of the filter-attribute inventory; screenshots of each filter state with counts visible.'),
  'comments': (CLASS_A + ' Depends on 1.90 (UAT-FUNC dataset); run 1.95-1.98 as ONE sitting. NOT hierarchy verification: '
   'whether the Division filter binds to the canonical hierarchy Division node (2025 ORCM reporter hierarchy) or a source '
   'column is open with Grant (OA-01f) - do not read a pass as hierarchy coverage. The step-1 filter inventory (incl. '
   'period/program availability) feeds the reconciliation approach (Austin). No Grant answer by EOD 9/1: runs as written. '
   + LANE)},

 {'id': '1.96', 'name': 'Data view export', 'stype': 'Positive', 'prio': 'P2', 'seq': 7,
  'tester': 'Austin Beard', 'start': '2026-09-03', 'end': '2026-09-04',
  'steps': (
   'Preconditions: The UAT-FUNC dataset is open in a data view with no filter, in the same sitting as 1.95. The record '
   'count (50) and column set are noted. Row 00007 carries the comma-bearing text value "Smith, Jones & Co Facility".\n'
   'Steps: Trigger the export from the data view; if more than one format is offered, choose CSV and record the formats '
   'offered. Save the file to the UAT evidence folder ONLY - no other copies. Open the file in a TEXT EDITOR (not Excel) '
   'for the structural checks. Compare the header row and row count with the view. Find row 00007 and confirm the comma '
   'value. Confirm Record_ID values retain their leading zeros in the raw file. After evidence capture, delete any copy '
   'outside the evidence folder.\n'
   'Expected Result: The export completes and the file opens. The header row matches the on-screen columns. Row count '
   'equals 50. The Record_ID column is present and populated on EVERY row - a file without populated record identifiers is '
   'a FAIL (exports are unusable for reconciliation without them). The comma value stays in one column. Leading zeros are '
   'intact in the raw file (Excel display-stripping of zeros is NOT a defect - check raw text only). The file name '
   'identifies the dataset or the export time.\n'
   'Evidence: Screenshot of the view count and columns; the exported file stored in the evidence folder; text-editor '
   'screenshot showing the header, row 00007 and a leading-zero Record_ID.'),
  'comments': (CLASS_A + ' Depends on 1.95 (same sitting). Merge with 1.97 if one control serves export and download - '
   'Grant (OA-01d); no answer by EOD 9/1: runs as written. Runs on the SYNTHETIC UAT-FUNC dataset; export of a '
   'pipeline-loaded (source-derived) dataset is gated on Caleb\'s sensitivity clearance (OA-05) and follows as the '
   'column-shape review for reconciliation (Austin). Export-denial counterpart is 1.99 - until it runs, a pass must not '
   'be read as "export is controlled". ' + LANE)},

 {'id': '1.97', 'name': 'Full dataset download', 'stype': 'Positive', 'prio': 'P2', 'seq': 8,
  'tester': 'Austin Beard', 'start': '2026-09-03', 'end': '2026-09-04',
  'steps': (
   'Preconditions: The UAT-FUNC dataset exists in the dataset list with displayed record count 50.\n'
   'Steps: Open the dataset entry. Trigger the download; save to the UAT evidence folder only. Download a second time in '
   'the SAME sitting. Compare the two files: same row count, same column set; then sort both by Record_ID and compare '
   'values on ten rows selected by row number (1, 5, 10, 15, 20, 25, 30, 35, 40, 50).\n'
   'Expected Result: Both downloads complete without error and the files open. Row count equals 50; all dataset columns '
   'are present; Record_ID is populated on every row. The two files contain the SAME rows, columns and values - row ORDER '
   'and file NAME may differ and are not defects; byte-identity is NOT required. A difference in row count, column set, or '
   'any compared value is a FAIL.\n'
   'Evidence: Both files in the evidence folder; note/screenshot of the ten-row comparison.'),
  'comments': (CLASS_A + ' Depends on 1.90. Merge question with 1.96 - Grant (OA-01d); default: runs as written. Both '
   'downloads run in one sitting so no reload can move content between them. Denial counterpart is 1.99. ' + LANE)},

 {'id': '1.98', 'name': 'Filtered subset download', 'stype': 'Positive', 'prio': 'P2', 'seq': 9,
  'tester': 'Austin Beard', 'start': '2026-09-03', 'end': '2026-09-04',
  'steps': (
   'Preconditions: The UAT-FUNC dataset is open in a data view with the Division filter = Division-North applied '
   '(30 records, noted), same sitting as 1.95-1.97.\n'
   'Steps: Trigger the download with the filter active; save to the evidence folder. Open the file in a spreadsheet and '
   'filter or pivot the Division column; confirm exactly one value (Division-North) and screenshot the filter value list. '
   'Clear the view filter and download again; confirm the full count (50). TEARDOWN (after 1.99/2.00 no longer need the '
   'dataset, or immediately if they use another): delete the UAT-FUNC dataset(s) created by 1.90/1.92 and screenshot the '
   'dataset list confirming removal - closes the junk-data quarantine rule agreed with Nick (OA-06).\n'
   'Expected Result: The filtered file contains exactly 30 rows and its Division column shows only Division-North '
   '(spreadsheet filter list = one value). The unfiltered second download returns 50 rows, matching 1.97. If the download '
   'control BY DESIGN ignores the active view filter (open with Grant - OA-01e), screenshot the behavior and mark the '
   'filtered step Blocked pending Grant\'s answer - not a defect; once Grant confirms filter-aware download, a full-file '
   'result is a FAIL.\n'
   'Evidence: Both files in the evidence folder; screenshot of the spreadsheet Division filter list; teardown screenshot.'),
  'comments': (CLASS_A + ' Depends on 1.95 and 1.97 (same sitting). Subset tested by DIVISION only - the period/program '
   'subset (the reconciliation pull) is NOT tested; if the 1.95 filter inventory shows a period filter exists, add a '
   'sibling case via change note. Download-vs-filter design question is with Grant (OA-01e). Teardown of UAT-FUNC data '
   'happens here. Denial counterpart is 1.99. ' + LANE)},

 {'id': '1.99', 'name': 'Export and download refused without export rights', 'stype': 'Negative', 'prio': 'P1', 'seq': 10,
  'tester': 'IT&S tester (Christie to nominate - OA-02)', 'start': '2026-09-04', 'end': '2026-09-09',
  'steps': (
   'Preconditions: A staged account WITHOUT export/download rights exists, per the production role model and the '
   'restricted-group definition from Caleb\'s sensitivity review (OA-05). If no such account exists by 9/4, mark this case '
   'Blocked and keep the untested-denial annotation on 1.96-1.98. Use any dataset visible to that account (the UAT-FUNC '
   'dataset if still present - defer the 1.98 teardown until this case is done).\n'
   'Steps: Log in as the no-rights account. Open a data view on the dataset and attempt the export. Open the dataset entry '
   'and attempt the download.\n'
   'Expected Result: BOTH attempts are refused: the control is absent or disabled for the role, OR an explicit denial '
   'message appears - either is a PASS (record which behavior occurred). No file is produced. If either action produces a '
   'file, FAIL and raise as P1 - export is the function the restricted group exists to control.\n'
   'Evidence: Screenshots of the absent/disabled control or the denial message for both attempts.'),
  'comments': ('Class A (negative access). NEW CASE added per review (CC-02, TH-02, CC-01). Gated on the no-export-rights '
   'account from Caleb\'s restricted-group definition (OA-05). Proves the door LOCKS; 1.96-1.98 prove it opens - neither '
   'reading substitutes for the other. ' + LANE)},

 {'id': '2.00', 'name': 'Manual dataset load refused without load rights', 'stype': 'Negative', 'prio': 'P2', 'seq': 11,
  'tester': 'IT&S tester (Christie to nominate - OA-02)', 'start': '2026-09-04', 'end': '2026-09-09',
  'steps': (
   'Preconditions: A staged account WITHOUT dataset load rights exists per the production role model (OA-03 / OA-05). '
   'FG1_UATFUNC_Primary.csv is available. If no such account exists by 9/4, mark this case Blocked and keep the '
   'untested-denial annotation on 1.90. The dataset list count is noted before the attempt.\n'
   'Steps: Log in as the no-load-rights account. Attempt to reach the dataset load screen; if it is reachable, attempt to '
   'load the file.\n'
   'Expected Result: The load path is refused: the load screen or control is absent/disabled for the role, OR the load '
   'attempt is denied with a message - either is a PASS (record which). No dataset entry is created and the dataset list '
   'count is unchanged.\n'
   'Evidence: Screenshots of the refusal; before/after dataset list counts.'),
  'comments': ('Class A (negative access). NEW CASE added per review (CC-02). Who can manually load into staged is a live '
   'control question for ITGC evidence (Sylvia - OA-08). Complements 1.90; renumber 1.99/2.00 if Krishna\'s ID ruling '
   '(OA-07) reserves 2.x. ' + LANE)},
]

# ---------------------------------------------------------------- open actions
OPEN_ACTIONS = [
 ('OA-01', 'Consolidated Grant packet - ONE dated message, sent 8/31, answers by EOD 9/1: (a) accepted file formats + load '
  'template (CSV is the working assumption; re-check the 1.91 .txt sits outside the list); (b) does a same-name load create '
  'a new version, a new dataset, or a rejection; (c) do versions and load events share one screen (1.92 cut decision); '
  '(d) do export and download share one control (1.96/1.97 merge decision); (e) does download honor the active view filter '
  '(1.98); (f) which field the data-view Division filter binds to - canonical hierarchy node vs source column; (g) do data '
  'views filter by reporting period and program; (h) is "current" the version calculations read; (i) SensorUp '
  'release/regression evidence for dataset management (if produced, 1.90-1.98 run as a light acceptance pass); (j) staged '
  'platform no-change confirmation for 9/2-9/9, or the change calendar; (k) screen names / menu paths for load screen, '
  'dataset list, data view; (l) agreed defect response turnaround for the UAT window; PLUS the two outstanding FG4 answers. '
  'DEFAULT if unanswered: all cases run as written; cuts/merges land in Round 2 via change note.',
  'Parth -> Grant', 'Send 8/31; answers EOD 9/1',
  'TH-05, JA-01, JA-04, JA-06, CB-07, TG-02, TG-04, TG-05, TG-07, TG-08, AB-03, AB-04, CC-04, CC-05, VG-05'),
 ('OA-02', 'Christie nominates the IT&S Responsible Tester(s) for 1.90-1.94, 1.99 and 2.00 (SMEs stay reserved for the '
  'data cases); confirm Austin on the 1.95-1.98 block; hours shown against the plan.',
  'Christie, Parth', 'EOD 8/31', 'TH-04, JA-03, CB-01, TG-01, AB-06, VG-01'),
 ('OA-03', 'Confirm the production-model role name that carries dataset load rights (and whether SMEs hold it in '
  'production); write the role name into the 1.90/1.91/2.00 preconditions.',
  'Christie, Tony', 'EOD 8/31', 'JA-02, CC-02'),
 ('OA-04', 'Access smoke check: each named tester logs into staged before 9/1 and screenshots that the dataset load screen '
  'is reachable under their own account; route any missing grant to Grant the same day.',
  'Named testers, Parth', '9/1 09:00', 'TG-01, JA-02, VG-02'),
 ('OA-05', 'Caleb - sensitivity rulings: (1) confirm the synthetic-file approach clears 1.96-1.98 to run now; (2) where '
  'downloaded staged files may be stored (evidence folder designated); (3) provide/create the no-rights staged account for '
  '1.99 and 2.00 from the restricted-group definition; (4) clearance date for the follow-up export test on a '
  'pipeline-loaded dataset (Austin\'s column-shape review).',
  'Caleb, Parth', '9/3 (1.99/2.00 gate: 9/4)', 'TH-02, JA-05, CC-01, CC-02, AB-02, VG-04'),
 ('OA-06', 'Nick - written environment rule for 9/2-9/9: reload calendar and scheduled pipeline load times; whether '
  'UI-loaded datasets survive a reload; UAT-FUNC-prefixed data excluded from reconciliation and reload counts; freeze '
  'window or sequencing agreement around the chained cases; confirm the manual UI load bypasses pipeline DQ rules.',
  'Nick, Parth', 'EOD 8/31', 'TH-03, JA-04, CB-05, TG-03, AB-02, CC-03, CC-06, CC-08, VG-03'),
 ('OA-07', 'Krishna - tracker, dashboard and defect plumbing before the first 9/1 refresh: (1) Scenario ID ruling (open '
  'since 8/19; provisional FG1-DMF-R1 in use - log for rename, incl. whether 2.00 must renumber); (2) Status vocabulary '
  '(rows aligned to "Not Started"; add "Not Run" to the Lists tab or retire it); (3) issue the scope change note - old '
  'count, new count (+11 incl. two new negative cases), date, reason, Class A caveat, 1.90 overlap note - to Krishna and '
  'Sean; (4) dashboard: Class A functionality rows shown as a separate line and EXCLUDED from the FG1 data-completion '
  'metric; (5) defect intake + Power Automate: vendor-vs-pipeline lane field, 1.90-2.00 defaulting to the vendor lane, '
  'daily defect view split by lane.',
  'Krishna, Parth', 'Before 9/1 dashboard refresh', 'TH-01, TH-07, JA-03, JA-07, CB-03, CB-04, CB-06, CB-08, CC-06'),
 ('OA-08', 'Sylvia - ITGC: written confirmation that the Class A framing is acceptable for the KPMG evidence package, and '
  'that the per-case evidence rules (screenshots + files in the evidence folder) meet the bar.',
  'Sylvia, Parth', '9/2', 'TH-06, VG-04, CC-02, 2.00'),
 ('OA-09', 'Sean - steerco and 9/9 status: one explicit line that functionality passes verify no data values; Batch 1 '
  'reported as a separate functionality-only line beside the unchanged data-case position; "no hierarchy verification in '
  'this batch" caveat carried into the 9/9 report.',
  'Sean, Parth', 'Before next steerco', 'TH-01, TH-08, AB-07'),
 ('OA-10', 'Test data staged: place FG1_UATFUNC_Primary.csv and FG1_UATFUNC_Unsupported.txt (files delivered with this '
  'workbook; spec on the Test Data & Day Plan tab) in the UAT evidence folder / Test Data and verify both open and match '
  'the spec.',
  'Tony (proposed)', 'EOD 8/31', 'CB-02, TG-02, VG-02, VG-03'),
]

# ---------------------------------------------------------------- dispositions
D = 'Incorporated - case text'
DF = 'Incorporated - tracker fields'
DN = 'New case added'
DO = 'Open action'
DP = 'Partially incorporated + gated'
DISPO = {
 'TH-01': (DO, 'OA-07 (dashboard Class A split + defect lane, before 9/1) and OA-09 (explicit steerco line). All row Comments now state a pass verifies no data values and default defects to the vendor lane.'),
 'TH-02': (DP, 'Export chain 1.96-1.98 now runs on the SYNTHETIC UAT-FUNC dataset (no source-derived data); files saved to the evidence folder only and local copies deleted. Caleb\'s written ruling still required (OA-05) and gates any export of a pipeline-loaded dataset.'),
 'TH-03': (D + ' + open action', 'UAT-FUNC naming prefix on all created datasets; teardown step in 1.98; chained cases run in single sittings. Written reload/quarantine rule with Nick is OA-06.'),
 'TH-04': (DF, 'Testers named on every row (IT&S nominee via OA-02; Austin on 1.95-1.98). Priority rule - Class A yields to data cases the day the reload clears - written into the Day Plan.'),
 'TH-05': (D, 'Freeze rule in 1.92/1.96/1.97 Comments: no Grant answer by EOD 9/1 means the cases run as written; any cut/merge lands in Round 2 via change note (OA-01, OA-07).'),
 'TH-06': (DO, 'OA-08: Sylvia walkthrough of the Class A convention and written confirmation for the ITGC package, due 9/2.'),
 'TH-07': (D + ' + open action', '1.90 Comments reworded to its functional purpose (count display check) with a cross-reference to Manual load user attribution; count reconciliation and the single FG1 number go through the OA-07 change note.'),
 'TH-08': (D + ' + open action', '1.95 Comments state a pass is NOT hierarchy verification and name the Division-binding question (OA-01f); the "no hierarchy verification in this batch" caveat is carried into OA-09.'),
 'JA-01': (DO, 'Folded into the consolidated Grant packet as OA-01i (regression evidence); if evidence arrives, the Day Plan notes 1.90-1.98 execute as a light acceptance pass.'),
 'JA-02': (D + ' + open action', 'Preconditions now require the tester\'s own named account under the production-model load role; role name is OA-03, per-tester access verification OA-04 (before 9/1).'),
 'JA-03': (DF + ' + open action', 'Scenario ID set provisionally (FG1-DMF-R1) pending Krishna (OA-07); Sprint 14 filled; Status aligned to "Not Started"; IT&S testers per Christie\'s nomination (OA-02) with Austin\'s volunteered 1.95-1.98 block the one exception.'),
 'JA-04': (D + ' + open action', 'One-sitting scheduling per chain; evidence lines capture dataset name, timestamps and counts at note time. Nick freeze/reload calendar OA-06; staged platform no-change confirmation OA-01j.'),
 'JA-05': (D + ' + open action', 'The non-sensitive-dataset fallback is now the DEFAULT: all export/download cases run on the synthetic UAT-FUNC dataset; controlled evidence location written into the steps; Caleb confirmation OA-05.'),
 'JA-06': (DO, 'OA-01 is exactly the consolidated dated packet (row questions, FG4 answers, regression evidence, defect turnaround, platform freeze), sent 8/31 with answers due EOD 9/1; run-as-written default in the row Comments.'),
 'JA-07': (DO + ' + noted', 'Lane field + Power Automate routing under OA-07 before 9/1; all rows default defects to the vendor lane with triage re-routing exceptions (1.95/1.98 Division-value failures can be Nick\'s).'),
 'JA-08': (D, '1.90 comment reworded to functional purpose + cross-reference; the "kept for the count check" language is gone.'),
 'CB-01': (DF, 'Responsible Tester filled on all rows (OA-02); Austin\'s 1.95-1.98 hours come from his blocked time, not the data-case plan; hours shown in the Day Plan.'),
 'CB-02': (D + ' + open action', 'Test Data & Day Plan tab specifies every file, column, count and storage location - and the two files are DELIVERED alongside this workbook; staging/verification is OA-10 (proposed Tony, EOD 8/31).'),
 'CB-03': (DF, 'Sprint 14 on all rows; dates staggered 9/2-9/4 inside the Sprint 14 window (start moved off 9/1); provisional Scenario ID assigned and logged for rename (OA-07).'),
 'CB-04': (DO, 'Scope change note content specified in OA-07 item 3 (old/new count incl. the two new negatives, date, reason, Class A caveat, 1.90 overlap note) to Krishna and Sean before 9/1.'),
 'CB-05': (D + ' + open action', 'Dependencies written into row Comments and the Day Plan (1.90 before 1.92; 1.95 before 1.96/1.97/1.98, same tester same day); Nick reload scope / UI-dataset survival OA-06.'),
 'CB-06': (DF, 'Status set to "Not Started" (Lists-tab value) on all rows; OA-07 item 2 settles whether "Not Run" is added to the Lists tab instead.'),
 'CB-07': (D, 'Decision-date rule in the three rows\' Comments: answers by EOD 9/1 or the cases run as written; changes only via the change-note mechanism, never silent row edits.'),
 'CB-08': (DO, 'Same lane work as JA-07 under OA-07, including the daily defect view split by lane.'),
 'TG-01': (DF + ' + open action', 'Testers named on all rows; the pre-9/1 staged access smoke check with screenshot is OA-04 and the preconditions reference the verified access.'),
 'TG-02': (D, 'File fully engineered and DELIVERED (50 rows, Divisions 30/20, comma value in row 00007, leading-zero Record_IDs); exact filenames, counts and format in the preconditions; accepted-format list is OA-01a with CSV the flagged working assumption.'),
 'TG-03': (D + ' + open action', 'Every note-and-recheck runs in one sitting with the count screenshotted at note time; 1.95-1.98 one block; Nick\'s reload calendar + pipeline load times OA-06; pipeline-load false-positive guards added to 1.91 and 1.93.'),
 'TG-04': (D, '1.92 pinned to the 1.90 dataset with a written contingency (same-name load rejected or new dataset -> Blocked + observation for Grant, not a defect); service-account-on-pipeline-versions note in the expected result.'),
 'TG-05': (D, '1.94 precondition requires two multi-valued attributes actually offered (recorded in evidence), names the single-valued source-system trap, and defines the fewer-than-two fallback as Not Testable, not a defect; Grant confirmation OA-01a.'),
 'TG-06': (D, '1.96 structural checks moved to a text editor with Excel display changes ruled non-defects; 1.97 identical redefined as same rows/columns/values via a ten-row sample sorted by Record_ID, order and name free to differ.'),
 'TG-07': (D + ' + open action', '1.98 carries the filter-honoring design question (OA-01e) with an explicit Blocked-not-defect rule until Grant answers, and FAIL once filter-aware download is confirmed.'),
 'TG-08': (D, 'EOD 9/1 cutoff and run-as-written default written into the 1.92/1.96/1.97 Comments.'),
 'AB-01': (D, '1.96/1.97/1.98 expected results now require the Record_ID column populated on every row; the delivered test file carries it, so the requirement is exercised.'),
 'AB-02': (DP, 'Chain pinned to the named engineered UAT-FUNC dataset (reload-proof, one sitting, timestamps in evidence). The pipeline-dataset export / column-shape review is gated on Caleb (OA-05) and noted in 1.96 Comments as the Round 1 follow-up serving reconciliation prep.'),
 'AB-03': (DO + ' + noted', '"Is current the version calculations read" added to the Grant packet (OA-01h); 1.92 Comments state version-of-record is FG2 scope, not proven here, with Grant\'s answer recorded before execution.'),
 'AB-04': (D + ' + open action', '1.95 step 1 records the full filter-attribute inventory (screenshot) so period/program availability is captured as evidence; canonical-Division question OA-01f; sibling period-filter case via change note if the filter exists (1.98 Comments).'),
 'AB-05': (D, '1.90 expected result requires the logged-in tester\'s NAMED account - a service account is a FAIL - and cross-references the attribution case.'),
 'AB-06': (DF, 'Austin assigned 1.95-1.98 as one block; 1.90-1.94 and the negatives go to IT&S testers off the data-case bench (OA-02).'),
 'AB-07': (DO, 'OA-09: Batch 1 reported as a separate functionality-only line beside the unchanged data-case position in the 9/9 status and steerco material.'),
 'AB-08': (D, '1.96 records the offered export formats (CSV preferred); 1.97 identical = same rows, columns and values.'),
 'CC-01': (D + ' + open action', 'Closing steps store files in the evidence folder only and delete local copies; the chain runs on synthetic data, with Caleb\'s ruling (OA-05) still required before any source-derived export.'),
 'CC-02': (DN, '1.99 (export/download refused, Negative P1) and 2.00 (manual load refused, Negative P2) added, gated on the no-rights account (OA-05); 1.90 and 1.96-1.98 Comments annotate that denial is untested until they run.'),
 'CC-03': (D + ' + open action', 'UAT-FUNC prefix in the 1.90 dataset name; teardown step with screenshot in 1.98; Nick\'s exclusion of UAT-FUNC data from reconciliation and reload counts OA-06.'),
 'CC-04': (D + ' + open action', 'Binding question OA-01f; 1.95 AND 1.98 Comments carry the not-hierarchy-coverage caveat; any rename follows Grant\'s answer via change note.'),
 'CC-05': (D, '1.92 expected result requires the earlier version be explicitly distinguishable as superseded/non-current - time order alone is a FAIL; the versioning-key question joins the packet (OA-01b).'),
 'CC-06': (D + ' + open action', '1.90/1.91 Comments state the manual UI load bypasses pipeline DQ (Nick confirms, OA-06) and a pass is not a quality gate; Class A dashboard separation OA-07.'),
 'CC-07': (D, 'Case retitled "Dataset name search"; Comments state attribute and content search are out of scope.'),
 'CC-08': (D, 'Identical redefined (rows/columns/values); both downloads one sitting; reload window check OA-06.'),
 'VG-01': (DF, 'Tester named per row; sequencing rule and a budgeted tester-day in the Day Plan; dates 9/2-9/4 with the Class-A-yields rule.'),
 'VG-02': (D + ' + open action', 'Exact filenames, format, row counts and evidence-folder location in the preconditions; the files ship with this workbook and are staged via OA-10; per-tester load-rights verification OA-04.'),
 'VG-03': (D, 'The 1.90 file now carries the Division split (30/20) and the comma value, and the whole 1.95-1.98 chain runs on it in one sitting.'),
 'VG-04': (D + ' + open action', 'Every case carries an explicit Evidence line; Sylvia ITGC confirmation OA-08; Caleb storage ruling OA-05.'),
 'VG-05': (D, '1.92 contingency written in: same-name rejection or a second dataset means Blocked + observation for Grant, never a mid-sequence stall or a defect; the case is IN Round 1 as written by default.'),
 'VG-06': (D, 'Counts taken from the displayed view total with a stated fallback (record the pagination method as an observation); 1.98 verified by spreadsheet filter/pivot with the value-list screenshot.'),
 'VG-07': (D, '1.97 states row order and file name may differ; pass/fail defined purely on rows, columns and values.'),
 'VG-08': (D, '1.91 expected result counts a blocked file-picker selection as a PASS, evidenced by a screenshot of the dialog.'),
}

# ---------------------------------------------------------------- build workbook
wb = openpyxl.load_workbook(SRC)
orig = wb['Batch 1 Additions']
HEADERS = [c.value for c in orig[1]]
orig.title = 'Batch 1 Original'

v2 = wb.create_sheet('Batch 1 Additions v2', 0)
for col, w in {'A': 11, 'B': 26, 'C': 12, 'D': 16, 'E': 28, 'F': 20, 'G': 34, 'H': 95,
               'I': 12, 'J': 12, 'K': 10, 'L': 14, 'M': 30, 'N': 30, 'O': 12, 'P': 12,
               'Q': 8, 'R': 12, 'S': 12, 'T': 80, 'U': 14, 'V': 10, 'W': 12, 'X': 12}.items():
    v2.column_dimensions[col].width = w
header_row(v2, 1, HEADERS)
v2.freeze_panes = 'B2'
col_ix = {h: i + 1 for i, h in enumerate(HEADERS)}
for r, case in enumerate(CASES, start=2):
    vals = {
        'Test Case ID': case['id'], 'Workstream': 'FG1: Ingestion and Hierarchy', 'Testing Phase': 'Round 1',
        'Scenario ID': 'FG1-DMF-R1 (provisional)', 'Scenario Name': 'Dataset Management Functionality',
        'User Group / Role': 'UAT Tester (no-rights account)' if case['id'] in ('1.99', '2.00') else 'UAT Tester',
        'Test Case Name': case['name'], 'Test Case Steps': case['steps'], 'Scenario Type': case['stype'],
        'Status': 'Not Started', 'Business Priority': case['prio'],
        'Assigned to': case['tester'], 'Responsible Tester': case['tester'],
        'Expected Start Date': datetime.strptime(case['start'], '%Y-%m-%d'),
        'Expected End Date': datetime.strptime(case['end'], '%Y-%m-%d'),
        'Sprint': '14', 'Comments': case['comments'], 'Sequence Number': str(case['seq']),
        'Modified Date': datetime(2026, 8, 31), 'Modified By': 'Parth Bhateja',
    }
    for h, v in vals.items():
        c = body_cell(v2, r, col_ix[h], v, wrap=h in ('Test Case Steps', 'Comments', 'Test Case Name',
                                                      'Assigned to', 'Responsible Tester'))
        if h in ('Expected Start Date', 'Expected End Date', 'Modified Date'):
            c.number_format = 'yyyy-mm-dd'
    v2.row_dimensions[r].height = 200

# Disposition sheet
dis = wb.create_sheet('Comment Disposition', 1)
for col, w in {'A': 8, 'B': 15, 'C': 20, 'D': 10, 'E': 10, 'F': 30, 'G': 95}.items():
    dis.column_dimensions[col].width = w
dis['A1'] = 'Comment disposition — how each of the 56 review comments was addressed in v2'
dis['A1'].font = f_title
dis['A2'] = ('Read alongside the reviewer tabs (full comment text lives there under the same Ref). '
             'OA-x references point at the Open Actions tab.')
dis['A2'].font = f_note
header_row(dis, 4, ['Ref', 'Reviewer', 'Case(s)', 'Type', 'Severity', 'Disposition', 'How addressed in v2'])
dis.freeze_panes = 'A5'
results = json.load(open('/home/user/Experiments-/stakeholder-reviews/agent_output.json'))
r = 5
for rev in results:
    for n, cm in enumerate(rev['comments'], start=1):
        ref = f"{rev['key']}-{n:02d}"
        dispo, how = DISPO[ref]
        body_cell(dis, r, 1, ref, wrap=False)
        body_cell(dis, r, 2, rev['name'], wrap=False)
        body_cell(dis, r, 3, cm['test_case_id'])
        body_cell(dis, r, 4, cm['type'], wrap=False)
        c = body_cell(dis, r, 5, cm['severity'], wrap=False)
        if SEV_FILL.get(cm['severity']):
            c.fill = SEV_FILL[cm['severity']]
        body_cell(dis, r, 6, dispo)
        body_cell(dis, r, 7, how)
        r += 1

# Open Actions sheet
oa = wb.create_sheet('Open Actions', 2)
for col, w in {'A': 8, 'B': 100, 'C': 22, 'D': 26, 'E': 42, 'F': 10}.items():
    oa.column_dimensions[col].width = w
oa['A1'] = 'Open actions — everything the redraft could not close by editing case text'
oa['A1'].font = f_title
oa['A2'] = ('Each action carries the review comments it answers. Cases run as written if answers are late '
            '(defaults are stated inline); none of these actions changes case text without a change note.')
oa['A2'].font = f_note
header_row(oa, 4, ['OA #', 'Action', 'Owner', 'Due', 'Answers review comments', 'Status'])
oa.freeze_panes = 'A5'
for r, (num, action, owner, due, refs) in enumerate(OPEN_ACTIONS, start=5):
    body_cell(oa, r, 1, num, wrap=False, bold=True)
    body_cell(oa, r, 2, action)
    body_cell(oa, r, 3, owner)
    body_cell(oa, r, 4, due)
    body_cell(oa, r, 5, refs)
    body_cell(oa, r, 6, 'OPEN', wrap=False)

# Test Data & Day Plan sheet
td = wb.create_sheet('Test Data & Day Plan', 3)
for col, w in {'A': 26, 'B': 30, 'C': 80}.items():
    td.column_dimensions[col].width = w
td['A1'] = 'Test data specification and execution day plan'
td['A1'].font = f_title
td['A2'] = 'The two files below are delivered alongside this workbook; staging them in the UAT evidence folder / Test Data is OA-10.'
td['A2'].font = f_note
r = 4
td.cell(row=r, column=1, value='FILES').font = f_bold; r += 1
header_row(td, r, ['File', 'Purpose', 'Contents']); r += 1
for file, purpose, contents in [
    ('FG1_UATFUNC_Primary.csv', 'Cases 1.90, 1.92, 1.95-1.98, 2.00',
     '50 data rows + header, all values synthetic (Source_System = UAT-SYNTH; no source-derived data). Columns: '
     'Record_ID (00001-00050, leading zeros), Period (2025-Q1 rows 1-25, 2025-Q2 rows 26-50), Program (PRG-A odd rows, '
     'PRG-B even rows), Division (Division-North rows 1-30, Division-South rows 31-50), Facility_Name (row 00007 = '
     '"Smith, Jones & Co Facility" - the comma value), Measure_Value, Source_System. Load under dataset name '
     '"UAT-FUNC Batch1 Dataset Mgmt".'),
    ('FG1_UATFUNC_Unsupported.txt', 'Case 1.91',
     'Plain-text file, deliberately not a loadable format. Re-check .txt is outside Grant\'s accepted-format list when it '
     'arrives (OA-01a).')]:
    body_cell(td, r, 1, file); body_cell(td, r, 2, purpose); body_cell(td, r, 3, contents); r += 1
r += 1
td.cell(row=r, column=1, value='DAY PLAN').font = f_bold; r += 1
header_row(td, r, ['When', 'Cases / task', 'Notes']); r += 1
for when, what, notes in [
    ('8/31 EOD', 'OA-02, OA-03, OA-06, OA-10; send OA-01 packet',
     'Testers named; role confirmed; Nick\'s written environment rule; files staged and verified; Grant packet sent.'),
    ('9/1 09:00', 'OA-04 access smoke check',
     'Each named tester logs into staged, screenshots the load screen reachable. Grant answers due EOD 9/1.'),
    ('9/2', '1.90 -> 1.91 -> 1.92 -> 1.93 (IT&S tester)',
     'Dependency order fixed: 1.90 creates the UAT-FUNC dataset, 1.92 loads it a second time. Note-and-recheck pairs '
     'stay within one sitting. Approx. half a tester-day plus evidence capture.'),
    ('9/3', '1.94 (IT&S tester); 1.95 -> 1.96 -> 1.97 -> 1.98 as ONE block (Austin)',
     'The 1.95-1.98 chain runs in a single sitting so no reload can move counts mid-chain; Austin notes his own counts. '
     '1.98 teardown deferred until 1.99/2.00 are done.'),
    ('9/4 -> 9/9', '1.99, 2.00 when the no-rights account exists (gate: 9/4, OA-05)',
     'If the account is not available by 9/4, both cases are marked Blocked and the untested-denial annotations on '
     '1.90/1.96-1.98 stand.'),
    ('Standing rule', 'Class A yields to data cases',
     'The moment Nick\'s fixes unblock the data cases, SMEs (incl. Austin) return to them and remaining Class A cases '
     'become fill-in work. If Grant\'s regression evidence (OA-01i) arrives, 1.90-1.98 execute as a light acceptance '
     'pass. All evidence captures record dataset name, timestamp and count at note time.')]:
    body_cell(td, r, 1, when); body_cell(td, r, 2, what); body_cell(td, r, 3, notes); r += 1

wb.save(OUT)
sheets = wb.sheetnames
print('written', OUT)
print('sheets:', sheets)
print('v2 rows:', v2.max_row, '| dispositions:', dis.max_row - 4, '| open actions:', oa.max_row - 4)
