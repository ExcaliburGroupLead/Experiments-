"""Rewrite the v2 case text in plain language: same substance, simple words.
Replaces Steps (H) and Comments (T) on the 11 rows and adds a Standing Rules block."""
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

F = '/home/user/Experiments-/stakeholder-reviews/FG1_Functionality_Additions_v2_ready_to_run.xlsx'

CLASS_A = 'Class A: functionality only. A pass does not clear any blocked FG1 data case.'

TEXT = {
 '1.90': (
  'Preconditions: The tester is logged in with their own account and a role that has dataset load rights, checked '
  'before 9/1. The file FG1_UATFUNC_Primary.csv (50 rows, synthetic data) is in the evidence folder.\n'
  'Steps: Open the dataset load screen. Select FG1_UATFUNC_Primary.csv. Name the dataset "UAT-FUNC Batch1 Dataset '
  'Mgmt". Start the load and wait for it to complete. Open the new dataset entry.\n'
  'Expected Result: The load completes with no error. The dataset appears in the list with a name, a load timestamp, '
  'and the tester\'s own account as the loading user. A service account as the loading user is a fail. The record '
  'count is 50.\n'
  'Evidence: Screenshots of the completed load status and the dataset entry.',
  CLASS_A + ' Creates the dataset used by 1.92-1.98. Overlaps the Manual load user attribution case. Manual loads '
  'skip the pipeline DQ checks (Nick to confirm). 2.00 tests load refusal.'),

 '1.91': (
  'Preconditions: Same access as 1.90. FG1_UATFUNC_Unsupported.txt is in the evidence folder. Note the dataset list '
  'count first (screenshot).\n'
  'Steps: Open the load screen. Try to select and load the .txt file. Go back to the dataset list and check the '
  'count.\n'
  'Expected Result: The load is rejected with a message, or the file cannot be selected at all. Both are a pass; '
  'note which one happened. No dataset is created. The list count is unchanged. If the count moved, check whether a '
  'scheduled pipeline load landed in between before logging a defect.\n'
  'Evidence: Screenshot of the rejection message or the blocked file picker. Before and after counts.',
  CLASS_A + ' Split from 1.90 so a rejection defect does not fail the load case.'),

 '1.92': (
  'Preconditions: The 1.90 dataset exists. Load the same file again under the same dataset name to create a second '
  'version. If the platform rejects the name, or creates a separate dataset instead of a version, stop: screenshot '
  'it, mark the case Blocked, and send the behavior to Grant. That is not a defect.\n'
  'Steps: Open the dataset list. Open the history for the dataset. Open the earlier version.\n'
  'Expected Result: The history shows both versions with a timestamp, the loading user, a status, and a record '
  'count, in time order. The current version is marked current and the earlier one is clearly marked superseded. Two '
  'rows with no status labels is a fail. The earlier version opens and shows 50 records.\n'
  'Evidence: Screenshots of the history and the earlier version\'s count.',
  CLASS_A + ' Depends on 1.90. Open with Grant: cut this case if versions and load events share one screen. Which '
  'version calculations read is not tested here (FG2).'),

 '1.93': (
  'Preconditions: At least three datasets exist with different names. Term A matches part of one name (use '
  '"UAT-FUNC"). Term B matches nothing (use "ZZQX"). Note the full list count (screenshot).\n'
  'Steps: Search term A and note the result. Search term B and note the result. Clear the search.\n'
  'Expected Result: Term A returns only the matching dataset. Term B returns an empty list; with or without a '
  'message, that is a pass (note if there was no message). An error is a fail. Clearing restores the full list and '
  'count.\n'
  'Evidence: Screenshots of both results and the restored list.',
  CLASS_A + ' Search by dataset name only. Finding a facility or a record is not tested here.'),

 '1.94': (
  'Preconditions: At least three datasets exist. Pick two filter attributes the list actually offers, each with at '
  'least two values across the datasets. Avoid any attribute with only one value this week. Record which two you '
  'used. Pick a first filter value that matches five or fewer datasets.\n'
  'Steps: Count the matching datasets in the unfiltered list (screenshot). Apply that filter. Add a second filter on '
  'the other attribute. Clear all filters.\n'
  'Expected Result: The first filter leaves only matching datasets and the count equals your manual count. The '
  'second filter narrows the list further. Clearing restores the full list and count. If the list has fewer than two '
  'usable attributes, run the single-filter part, note the gap, and mark the second step Not Testable. Not a defect.\n'
  'Evidence: Screenshots before and after each filter, plus a note of the attributes used.',
  CLASS_A + ' Grant to confirm the official filter attributes.'),

 '1.95': (
  'Preconditions: The 1.90 dataset is open in a data view. It has 30 Division-North rows and 20 Division-South rows. '
  'Confirm the full count of 50 from the view\'s total. If the view shows no total, note how you counted.\n'
  'Steps: First, screenshot the list of filters the view offers (this shows whether period and program filters '
  'exist). Filter Division = Division-North and note the count. Change to Division-South. Clear the filter.\n'
  'Expected Result: North shows exactly 30 rows, all Division-North. South shows exactly 20. Clearing restores 50.\n'
  'Evidence: Screenshots of the filter list and each filter state.',
  CLASS_A + ' Depends on 1.90. Run 1.95-1.98 in one sitting. Not hierarchy verification: which field the filter '
  'reads is open with Grant.'),

 '1.96': (
  'Preconditions: The 1.90 dataset is open in the view with no filter, same sitting as 1.95. Note the count (50) and '
  'the columns. Row 00007 has the comma value "Smith, Jones & Co Facility".\n'
  'Steps: Export from the view. If asked for a format, pick CSV. Save the file to the evidence folder only. Open it '
  'in a text editor, not Excel. Check the header, the row count, row 00007, and that Record_ID keeps its leading '
  'zeros. Delete any copy outside the evidence folder.\n'
  'Expected Result: The export completes and opens. The header matches the screen. 50 rows. The Record_ID column is '
  'filled on every row; missing IDs is a fail. The comma value stays in one column. Leading zeros are intact in the '
  'raw file; how Excel displays them is not a defect. The file name shows the dataset or the export time.\n'
  'Evidence: Screenshot of the view; the file in the evidence folder; text-editor screenshot of the header and row '
  '00007.',
  CLASS_A + ' Depends on 1.95. Open with Grant: merge with 1.97 if one control does both. Runs on synthetic data; '
  'exporting a real pipeline dataset waits for Caleb\'s clearance. 1.99 tests export refusal.'),

 '1.97': (
  'Preconditions: The 1.90 dataset is in the dataset list showing 50 records.\n'
  'Steps: Open the dataset entry. Download it and save to the evidence folder. Download it again in the same '
  'sitting. Compare the two files: same row count, same columns. Then sort both by Record_ID and spot-check ten '
  'rows.\n'
  'Expected Result: Both downloads complete and open. 50 rows, all columns, Record_ID filled on every row. The two '
  'files hold the same rows and values. A different row order or file name is fine. A byte-for-byte match is not '
  'required.\n'
  'Evidence: Both files in the evidence folder; a note of the ten-row check.',
  CLASS_A + ' Depends on 1.90. Open with Grant: merge with 1.96 if one control does both.'),

 '1.98': (
  'Preconditions: The 1.90 dataset is open with the Division filter set to Division-North (30 rows), same sitting.\n'
  'Steps: Download with the filter on and save to the evidence folder. Open the file in a spreadsheet, filter the '
  'Division column, and confirm it shows one value only (screenshot the filter list). Clear the view filter and '
  'download again; confirm 50 rows. When 1.99 and 2.00 no longer need the dataset, delete it and screenshot the '
  'list.\n'
  'Expected Result: The filtered file has exactly 30 rows, all Division-North. The unfiltered download has 50. If '
  'the download ignores the view filter by design (open question with Grant), screenshot it and mark the step '
  'Blocked. Not a defect.\n'
  'Evidence: Both files; the spreadsheet filter screenshot; the deletion screenshot.',
  CLASS_A + ' Depends on 1.95 and 1.97. Only the Division subset is tested; period and program are not. Cleanup of '
  'the test dataset happens here.'),

 '1.99': (
  'Preconditions: A staged account with no export or download rights, from Caleb\'s restricted-group work. If no '
  'such account exists by 9/4, mark the case Blocked. Use any dataset that account can see.\n'
  'Steps: Log in as that account. Open a data view and try to export. Open the dataset entry and try to download.\n'
  'Expected Result: Both are refused: the control is missing or disabled, or a denial message appears. Either is a '
  'pass; note which. No file is produced. If a file is produced, fail it as P1.\n'
  'Evidence: Screenshots of both refusals.',
  'Class A, negative access. New case from the review. Until it runs, 1.96-1.98 passes do not mean export is '
  'controlled.'),

 '2.00': (
  'Preconditions: A staged account with no dataset load rights. The test file is available. Note the dataset list '
  'count. If no such account exists by 9/4, mark the case Blocked.\n'
  'Steps: Log in as that account. Try to reach the dataset load screen. If it is reachable, try the load.\n'
  'Expected Result: The load path is refused: the screen or control is missing, or the attempt is denied with a '
  'message. Either is a pass; note which. No dataset is created and the count is unchanged.\n'
  'Evidence: Screenshots of the refusal; before and after counts.',
  'Class A, negative access. New case from the review. Pairs with 1.90.'),
}

wb = openpyxl.load_workbook(F)
ws = wb['Batch 1 Additions v2']
f_body = Font(name='Arial', size=10)
al_wrap = Alignment(vertical='top', wrap_text=True)
for r in range(2, ws.max_row + 1):
    cid = ws.cell(row=r, column=1).value
    steps, comments = TEXT[cid]
    for col, val in ((8, steps), (20, comments)):
        c = ws.cell(row=r, column=col, value=val)
        c.font = f_body; c.alignment = al_wrap
    ws.row_dimensions[r].height = 140

# standing rules block on the Test Data & Day Plan tab
td = wb['Test Data & Day Plan']
thin = Side(style='thin', color='FFD9D9D9')
f_bold = Font(name='Arial', size=10, bold=True)
r = td.max_row + 2
td.cell(row=r, column=1, value='STANDING RULES (apply to all 11 cases)').font = f_bold
r += 1
for rule in [
    'Class A: functionality only. A pass does not clear any blocked FG1 data case.',
    'This week runs Databricks to SensorUp only. The source leg is not tested.',
    'Defects from these cases go to the SensorUp (vendor) lane.',
    'If Grant has not answered the open questions by end of 9/1, run the cases as written. Changes go through a change note.',
    'Export and download files stay in the UAT evidence folder. Delete other copies.',
    'Data cases come first the moment they unblock; these cases become fill-in work.',
]:
    c = td.cell(row=r, column=1, value='- ' + rule)
    c.font = f_body; c.alignment = al_wrap; c.border = Border(bottom=thin)
    td.merge_cells(start_row=r, start_column=1, end_row=r, end_column=3)
    r += 1

wb.save(F)
ws2 = openpyxl.load_workbook(F)['Batch 1 Additions v2']
lens = {ws2.cell(row=x, column=1).value: len(ws2.cell(row=x, column=8).value) for x in range(2, 13)}
print('rewritten; steps text lengths:', lens)
