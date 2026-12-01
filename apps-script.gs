/**
 * RESearch (Rawana) Google Sheets Control Panel - Apps Script
 * 
 * Instructions:
 * 1. Open Google Sheets (https://sheets.new)
 * 2. Create 4 tabs named: Market, Gov, News, Notice
 * 3. Fill in daily data:
 *    - Tab "Market":
 *      A1: updated    | B1: 29 Nov 2026
 *      A2: gold22     | B2: Rs 195,000 / poun
 *      A3: gold24     | B3: Rs 210,000 / poun
 *      A4: petrol92   | B4: Rs 365 / L
 *      A5: petrol95   | B5: Rs 420 / L
 *      A6: diesel     | B6: Rs 335 / L
 *    - Tab "Notice":
 *      A1: Welcome to RESearch! (or leave empty to hide banner)
 *    - Tab "Gov":
 *      Country | Name | URL | Keywords
 *    - Tab "News":
 *      Name | Feed URL | Site
 * 4. Share Sheet: "Anyone with the link can view".
 * 5. Copy the Sheet ID from URL and paste into GOOGLE_SHEET_ID in index.html.
 */

function updateMarketTimestamp() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Market");
  if (sheet) {
    const now = new Date();
    const formatted = Utilities.formatDate(now, "Asia/Colombo", "dd MMM yyyy, hh:mm a");
    sheet.getRange("A1").setValue("updated");
    sheet.getRange("B1").setValue(formatted);
  }
}
