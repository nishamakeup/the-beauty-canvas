# THE BEAUTY CANVAS — Google Sheets Structure & Headers

Create a Google Spreadsheet owned by **Nisha Sharma's Google Account** with the following 4 tabs (exact tab names required):

1. `Enquiries`
2. `Appointments`
3. `Services`
4. `Sync Logs`

## Tab 1: `Enquiries` (Row 1 Headers, Columns A–Q)
- **A**: `Enquiry ID` (`enquiry_code`, primary key — DO NOT EDIT)
- **B**: `UUID` (DO NOT EDIT)
- **C**: `Submitted At` (DO NOT EDIT)
- **D**: `Customer Name` (DO NOT EDIT)
- **E**: `Phone` (DO NOT EDIT)
- **F**: `Email` (DO NOT EDIT)
- **G**: `Service` (DO NOT EDIT)
- **H**: `Preferred Date` (DO NOT EDIT)
- **I**: `Preferred Time` (DO NOT EDIT)
- **J**: `Event Date` (DO NOT EDIT)
- **K**: `Location / Venue` (DO NOT EDIT)
- **L**: `Preferred Channel` (DO NOT EDIT)
- **M**: `Additional Requirements` (DO NOT EDIT)
- **N**: `Status` (**Editable operational column**: `NEW`, `CONTACTED`, `QUOTATION_SENT`, `AWAITING_CONFIRMATION`, `CONFIRMED`, `COMPLETED`, `CANCELLED`)
- **O**: `Internal Notes` (**Editable operational column**)
- **P**: `Version` (DO NOT EDIT — optimistic conflict detection)
- **Q**: `Last Updated` (DO NOT EDIT)

Optional columns for confirming appointments directly from the sheet:
- **R**: `Confirmed Date (YYYY-MM-DD)` (**Editable operational column**)
- **S**: `Confirmed Start (HH:MM)` (**Editable operational column**)
- **T**: `Confirmed End (HH:MM)` (**Editable operational column**)

## Tab 2: `Appointments` (Row 1 Headers, Columns A–N)
`Enquiry ID`, `Appointment UUID`, `Customer Name`, `Phone`, `Service`, `Appointment Date`, `Start Time`, `End Time`, `Location`, `Status`, `Notes`, `Conflict Overridden`, `Version`, `Updated At`

## Tab 3: `Services` (Row 1 Headers, Columns A–J)
`Service UUID`, `Slug`, `Category`, `Name (EN)`, `Name (HI)`, `Starting Price`, `Duration (mins)`, `Visibility`, `Display Order`, `Updated At`

## Tab 4: `Sync Logs` (Row 1 Headers, Columns A–F)
`Log Key`, `Timestamp`, `Enquiry ID`, `Direction`, `Status`, `Details`
