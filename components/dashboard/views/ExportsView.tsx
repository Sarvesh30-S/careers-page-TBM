"use client";

import React, { useState, useEffect } from "react";
import { Applicant, Role, DashboardRolePermission } from "@/types";
import { withBasePath } from "@/lib/appConfig";

interface ExportsViewProps {
  applicants: Applicant[];
  roles?: Role[];
  permission?: DashboardRolePermission;
  onResetSampleData?: () => void;
  onToast: (msg: string) => void;
}

export const APPS_SCRIPT_DEDUPE_CODE = `/**
 * The Bored Monkey (TBM) - Continuous Real-Time Google Sheet Sync
 * Master Sheet: career page data (ID: 1ppNaYzFK2U3tWVbHICctnVadpfyui131qyyFJkUDJSs)
 * 
 * FEATURES:
 * - Real-time continuous sync for all new applicants
 * - ZERO DUPLICATES: matches by Reference ID (Column A) and updates in place
 * - Built-in duplicate cleaner for existing duplicate rows
 */

const HEADERS = [
  "Reference ID", "Applied At (IST)", "Full Name", "Email Address", "Phone / WhatsApp",
  "Current City", "Open to Mumbai Office", "Department", "Role Title", "Current Hiring Stage",
  "Notice Period", "Earliest Joining Date", "Buyout Possible", "Total Experience (Years)",
  "Relevant Experience (Years)", "Current Monthly Pay (₹)", "Expected Monthly Pay (₹)",
  "Pay Negotiable", "Last Company", "Last Designation", "Languages", "Resume File Name",
  "Resume File URL", "Portfolio URL", "LinkedIn URL", "Instagram Handle", "Why TBM",
  "Admired Creator / Campaign", "Brand Problem Solution", "Source", "Referred By",
  "Craft Rating (1-4)", "Thinking Rating (1-4)", "Culture Rating (1-4)", "Speed Rating (1-4)",
  "Latest Note", "Last Updated (IST)"
];

const CATEGORIES = [
  "Creative Team",
  "Influencer Relations",
  "Brand Partnerships",
  "Brand Solutions",
  "Production",
  "Post-Production",
  "Talent Management",
  "Human Resources",
  "Finance"
];

var SPREADSHEET_ID_OR_URL = "1ppNaYzFK2U3tWVbHICctnVadpfyui131qyyFJkUDJSs"; 

function getActiveSpreadsheetSafely() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss && SPREADSHEET_ID_OR_URL) {
    if (SPREADSHEET_ID_OR_URL.indexOf("http") === 0) {
      ss = SpreadsheetApp.openByUrl(SPREADSHEET_ID_OR_URL);
    } else {
      ss = SpreadsheetApp.openById(SPREADSHEET_ID_OR_URL);
    }
  }
  return ss;
}

/**
 * 1-CLICK DEDUPLICATION:
 * Select "removeDuplicates" in the dropdown and click "Run" to immediately
 * clean up any duplicate rows in your master sheet and all category tabs!
 */
function removeDuplicates() {
  var ss = getActiveSpreadsheetSafely();
  if (!ss) return;

  var sheets = ss.getSheets();
  var totalCleaned = 0;

  for (var s = 0; s < sheets.length; s++) {
    totalCleaned += dedupeSheet(sheets[s]);
  }

  Logger.log("✅ Successfully removed " + totalCleaned + " duplicate rows across all tabs!");
}

function dedupeSheet(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 2) return 0;

  var numCols = Math.min(sheet.getLastColumn(), 37);
  var data = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var seenRefs = {};
  var seenSignatures = {};
  var rowsToDelete = [];

  var sheetName = sheet.getName();
  var isCategoryTab = sheetName !== "career page data" && sheetName !== "Master All Applicants" && sheetName !== "Sheet1";

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var refId = String(row[0] || "").trim();
    var email = String(row[3] || "").trim().toLowerCase();
    var phone = String(row[4] || "").replace(/[^0-9]/g, "");
    var rowDept = String(row[7] || "").trim();
    var role = String(row[8] || "").trim().toLowerCase();

    if (isCategoryTab && rowDept && rowDept.toLowerCase() !== sheetName.toLowerCase()) {
      rowsToDelete.push(i + 2);
      continue;
    }

    // 100% similarity signature: Name + Email + Phone + Role
    var sig = [String(row[2] || "").trim().toLowerCase(), email, phone, role].join("::");

    var isDupe = false;
    if (refId && seenRefs[refId]) {
      isDupe = true;
    } else if (email && phone && seenSignatures[sig]) {
      isDupe = true;
    }

    if (isDupe) {
      rowsToDelete.push(i + 2); // 1-based index (header is row 1)
    } else {
      if (refId) seenRefs[refId] = true;
      if (email && phone) seenSignatures[sig] = true;
    }
  }

  // Delete from bottom to top so row indices don't shift
  for (var j = rowsToDelete.length - 1; j >= 0; j--) {
    sheet.deleteRow(rowsToDelete[j]);
  }

  // Sort rows by Applied At (IST) descending so latest registration is always at the top
  var remainingRows = sheet.getLastRow();
  if (remainingRows > 2) {
    try {
      sheet.getRange(2, 1, remainingRows - 1, sheet.getLastColumn()).sort({ column: 2, ascending: false });
    } catch (e) {}
  }

  return rowsToDelete.length;
}

/**
 * Upserts a row:
 * 1. If 100% identical data already exists in the sheet, FILTERS IT OUT (no-op).
 * 2. If applicant exists with updated fields (e.g. stage changed), updates in place.
 * 3. If genuinely new applicant, appends row.
 */
function upsertRow(sheet, rowValues) {
  var refId = String(rowValues[0] || "").trim();
  var email = String(rowValues[3] || "").trim().toLowerCase();
  var phone = String(rowValues[4] || "").replace(/[^0-9]/g, "");

  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    sheet.appendRow(rowValues);
    return;
  }

  var numCols = Math.min(sheet.getLastColumn(), rowValues.length);
  var existingData = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var foundRowIndex = -1;
  var isExact100PctMatch = false;

  for (var i = 0; i < existingData.length; i++) {
    var ex = existingData[i];
    var exRef = String(ex[0] || "").trim();
    var exEmail = String(ex[3] || "").trim().toLowerCase();
    var exPhone = String(ex[4] || "").replace(/[^0-9]/g, "");

    var matchesRef = refId && exRef && refId === exRef;
    var matchesCandidate = email && phone && exEmail && exPhone && email === exEmail && phone === exPhone;

    if (matchesRef || matchesCandidate) {
      foundRowIndex = i + 2;

      // Check if 100% similar to existing data on the sheet
      var allMatch = true;
      for (var c = 0; c < numCols; c++) {
        // Skip last updated timestamp at col index 36
        if (c === 36) continue;
        var v1 = String(ex[c] || "").trim();
        var v2 = String(rowValues[c] || "").trim();
        if (v1 !== v2) {
          allMatch = false;
          break;
        }
      }

      if (allMatch) {
        isExact100PctMatch = true;
      }
      break;
    }
  }

  if (isExact100PctMatch) {
    // 100% duplicate of data already present in sheet -> FILTERED OUT!
    return;
  }

  if (foundRowIndex > -1) {
    // Preserve existing Google Drive resume link if incoming sync has none
    var existingRow = existing[foundRowIndex - 2];
    if (existingRow) {
      if (!rowValues[22] && existingRow[22]) rowValues[22] = existingRow[22];
      if ((!rowValues[21] || String(rowValues[21]).indexOf("HYPERLINK") === -1) && existingRow[21]) {
        rowValues[21] = existingRow[21];
      }
    }
    // Data has updates (e.g. stage or note changed) -> Update existing row in place
    sheet.getRange(foundRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    // Brand new applicant -> Insert right below header so latest is on top
    sheet.insertRowBefore(2);
    sheet.getRange(2, 1, 1, rowValues.length).setValues([rowValues]);
  }
}

function getOrCreateSheet(a, b) {
  var ss = (a && typeof a.getSheetByName === "function") ? a : 
           (b && typeof b.getSheetByName === "function") ? b : 
           getActiveSpreadsheetSafely();

  var sheetName = (typeof a === "string") ? a : 
                  (typeof b === "string") ? b : 
                  "career page data";

  if (!ss) return null;

  var sheet = ss.getSheetByName(sheetName);
  if (!sheet && (sheetName === "career page data" || sheetName === "Master All Applicants")) {
    sheet = ss.getSheetByName("Sheet1") || 
            ss.getSheetByName("career page data") || 
            ss.getSheetByName("Career Page Data") || 
            ss.getSheets()[0];
    if (sheet && sheet.getName() === "Sheet1") {
      try { sheet.setName("career page data"); } catch(e) {}
    }
  }

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold").setBackground("#F4F4F6");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Target Google Drive folder ID for uploaded candidate resumes
var DRIVE_FOLDER_ID = "158FbLOge17HJc5BL2n9AmDMxgAQ_v2au";

function uploadResumeToDrive(refId, applicantName, fileName, base64String, mimeType) {
  try {
    if (!base64String) return "";
    var folder = null;
    if (DRIVE_FOLDER_ID) {
      try { folder = DriveApp.getFolderById(DRIVE_FOLDER_ID); } catch (e) {}
    }
    if (!folder) {
      var folderName = "TBM Careers - Resumes";
      var folders = DriveApp.getFoldersByName(folderName);
      folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
    }
    try { folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}

    var parts = base64String.split(",");
    var rawBase64 = parts.length > 1 ? parts[1] : parts[0];
    var safeName = (refId || "Resume") + "_" + (applicantName || "Candidate") + "_" + (fileName || "resume.pdf");
    safeName = safeName.replace(/[^a-zA-Z0-9._-]/g, "_");

    var decoded = Utilities.base64Decode(rawBase64);
    var blob = Utilities.newBlob(decoded, mimeType || "application/pdf", safeName);
    var file = folder.createFile(blob);
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}

    return file.getUrl();
  } catch (err) {
    Logger.log("Drive upload error: " + err.toString());
    return "";
  }
}

function applicantToRow(app) {
  var resumeUrl = app.resume_url || "";
  if (!resumeUrl && app.resume_base64) {
    resumeUrl = uploadResumeToDrive(app.ref, app.name, app.resume_name, app.resume_base64, app.resume_type);
  }

  var resumeNameCell = app.resume_name || "";
  if (resumeUrl && resumeNameCell) {
    resumeNameCell = '=HYPERLINK("' + resumeUrl + '", "' + resumeNameCell.replace(/"/g, '""') + '")';
  }

  return [
    app.ref || "",
    app.applied_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss"),
    app.name || "",
    app.email || "",
    app.phone || "",
    app.city || "",
    app.mumbai || "Yes",
    app.dept || "Creative Team",
    app.role_title || "",
    app.stage || "New",
    app.notice || "30 days",
    app.joining || "",
    app.buyout || "No",
    app.total_exp || 0,
    app.rel_exp || 0,
    app.ctc || 0,
    app.ectc || 0,
    app.negotiable || "",
    app.lastco || "",
    app.lastdes || "",
    app.langs || "",
    resumeNameCell,
    resumeUrl,
    app.portfolio || "",
    app.linkedin || "",
    app.instagram || "",
    app.why || "",
    app.admire || "",
    app.problem || "",
    app.source || "Website",
    app.referral || "",
    app.craft || 3,
    app.thinking || 3,
    app.culture || 3,
    app.speed || 3,
    app.notes || "",
    Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")
  ];
}

function doPost(e) {
  try {
    var contents = JSON.parse(e.postData.contents);
    var ss = getActiveSpreadsheetSafely();

    if (contents.action === "dedupe") {
      removeDuplicates();
      return ContentService.createTextOutput(JSON.stringify({ status: "success", action: "deduped" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (contents.action === "new_applicant" && contents.applicant) {
      var row = applicantToRow(contents.applicant);
      var resumeUrl = row[22] || "";

      var categoryName = contents.applicant.dept || "Creative Team";
      var catSheet = getOrCreateSheet(ss, categoryName);
      upsertRow(catSheet, row);

      if (catSheet) dedupeSheet(catSheet);

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        appended: 1,
        resumeUrl: resumeUrl
      })).setMimeType(ContentService.MimeType.JSON);
    }

    if (contents.action === "bulk_sync" && Array.isArray(contents.rows)) {
      removeDuplicates();
      var deptList = Array.isArray(contents.departments) && contents.departments.length ? contents.departments : CATEGORIES;
      deptList.forEach(function(d) {
        getOrCreateSheet(ss, d);
      });
      contents.rows.forEach(function(r) {
        var rowValues = HEADERS.map(function(h) {
          var val = r[h];
          return val === null || val === undefined ? "" : val;
        });

        var resumeUrl = r["Resume File URL"] || "";
        var resumeName = r["Resume File Name"] || "";
        if (resumeUrl && resumeName && resumeName !== "No file") {
          rowValues[21] = '=HYPERLINK("' + resumeUrl + '", "' + resumeName.replace(/"/g, '""') + '")';
        }

        var dept = r["Department"] || "Creative Team";
        if (dept) {
          var catSheet = getOrCreateSheet(ss, dept);
          upsertRow(catSheet, rowValues);
        }
      });

      // Automatically clean up all existing duplicate or mismatched-department rows across all tabs
      var allSheets = ss.getSheets();
      for (var s = 0; s < allSheets.length; s++) {
        dedupeSheet(allSheets[s]);
      }

      return ContentService.createTextOutput(JSON.stringify({ status: "success", count: contents.rows.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ status: "ignored" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    status: "online",
    mode: "department-tabs-only",
    time: new Date().toISOString()
  })).setMimeType(ContentService.MimeType.JSON);
}

function setupSheet() {
  var ss = getActiveSpreadsheetSafely();
  if (!ss) return;
  CATEGORIES.forEach(function(cat) {
    getOrCreateSheet(ss, cat);
  });
  removeDuplicates();
  Logger.log("✅ Initialized department tabs and cleaned up rows!");
}
`;

const MASTER_SHEET_URL = "https://docs.google.com/spreadsheets/d/1ppNaYzFK2U3tWVbHICctnVadpfyui131qyyFJkUDJSs/edit?gid=0#gid=0";

export const ExportsView: React.FC<ExportsViewProps> = ({
  applicants,
  onToast,
}) => {
  const [webhookUrl, setWebhookUrl] = useState("");
  const [inputUrl, setInputUrl] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncedCount, setSyncedCount] = useState<number | null>(null);

  // Load existing webhook connection from DB on mount
  useEffect(() => {
    fetch(withBasePath("/api/sync/sheets"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_webhook" }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.webhookUrl) {
          setWebhookUrl(d.webhookUrl);
          setInputUrl(d.webhookUrl);
          setIsConnected(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim()) {
      onToast("Please enter a Google Apps Script Webhook URL.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch(withBasePath("/api/sync/sheets"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_webhook", url: inputUrl.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setWebhookUrl(inputUrl.trim());
        setIsConnected(true);
        onToast("Google Sheet connected! Continuous sync is active.");
      } else {
        onToast("Connection failed: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      onToast("Error saving connection: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("Are you sure you want to disconnect Google Sheets? Continuous auto-sync will stop.")) return;
    setIsSaving(true);
    try {
      await fetch(withBasePath("/api/sync/sheets"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_webhook", url: "" }),
      });
      setWebhookUrl("");
      setInputUrl("");
      setIsConnected(false);
      onToast("Google Sheet disconnected.");
    } catch (err: any) {
      onToast("Error disconnecting: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncAll = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch(withBasePath("/api/sync/sheets"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "push_all" }),
      });
      const data = await res.json();
      if (data.success) {
        setSyncedCount(data.syncedCount);
        onToast(`Synced ${data.syncedCount} applicants to Google Sheet with zero duplicates!`);
      } else {
        onToast("Sync failed: " + (data.error || "Please check your sheet permissions"));
      }
    } catch (err: any) {
      onToast("Error syncing: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div style={{ maxWidth: "800px" }}>
      <h1>Google Sheet Integration</h1>
      <p className="dsub">
        One-time connection with your Master Google Sheet (<strong>career page data</strong>). Automatically prevents duplicate entries by updating existing records by Reference ID.
      </p>

      {/* Main Connection Status Card */}
      <div
        className="blk"
        style={{
          marginTop: "24px",
          padding: "28px",
          border: isConnected ? "1px solid rgba(31, 122, 77, 0.3)" : "1px solid var(--line)",
          background: "var(--panel)",
          borderRadius: "16px",
          boxShadow: "0 2px 12px rgba(0, 0, 0, 0.03)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
              <span
                style={{
                  display: "inline-block",
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: isConnected ? "var(--good, #1F7A4D)" : "#999",
                  boxShadow: isConnected ? "0 0 0 4px rgba(31, 122, 77, 0.15)" : "none",
                }}
              />
              <span style={{ fontSize: "14px", fontWeight: 600, color: isConnected ? "var(--good, #1F7A4D)" : "var(--muted)" }}>
                {isConnected ? "Connected & Auto-Syncing (Zero Duplicates)" : "Not Connected"}
              </span>
            </div>
            <h2 style={{ fontSize: "20px", fontWeight: 600, margin: "0 0 6px 0", color: "var(--ink)" }}>
              Master Sheet: career page data
            </h2>
            <p style={{ margin: 0, fontSize: "14px", color: "var(--muted)", lineHeight: 1.5 }}>
              <a
                href="https://docs.google.com/spreadsheets/d/1ppNaYzFK2U3tWVbHICctnVadpfyui131qyyFJkUDJSs/edit"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--accent)", textDecoration: "underline", fontWeight: 500 }}
              >
                Open Google Sheet ↗
              </a>{" "}
              — Continuous sync appends new candidates and updates existing candidates in place.
            </p>
          </div>

          {isConnected && (
            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              <a
                href={MASTER_SHEET_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn ghost sm"
                style={{ minHeight: "38px", display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <path d="M3 9h18" />
                  <path d="M9 21V9" />
                </svg>
                <span>Open Google Sheet</span>
                <span aria-hidden="true">↗</span>
              </a>
              <button
                type="button"
                className="btn primary sm"
                onClick={handleSyncAll}
                disabled={isSyncing}
                style={{ minHeight: "38px" }}
              >
                {isSyncing ? "Syncing..." : "Sync All Applicants Now"}
              </button>
            </div>
          )}
        </div>

        {/* Master Sheet Link Highlight Box */}
        <div
          style={{
            marginTop: "20px",
            padding: "14px 18px",
            borderRadius: "10px",
            background: "var(--soft)",
            border: "1px solid var(--line)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: "1 1 300px" }}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#1F7A4D"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ flexShrink: 0 }}
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            <div style={{ minWidth: 0 }}>
              <span style={{ fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted)", fontWeight: 600, display: "block" }}>
                Master Google Sheet Link
              </span>
              <a
                href={MASTER_SHEET_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  fontSize: "13.5px",
                  color: "var(--ink)",
                  fontWeight: 500,
                  textDecoration: "underline",
                  wordBreak: "break-all",
                }}
              >
                {MASTER_SHEET_URL}
              </a>
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button
              type="button"
              className="btn ghost sm"
              style={{ minHeight: "32px", fontSize: "12px", padding: "0 12px" }}
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  navigator.clipboard.writeText(MASTER_SHEET_URL);
                  onToast("Google Sheet link copied to clipboard!");
                }
              }}
            >
              Copy Link
            </button>
            <a
              href={MASTER_SHEET_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn primary sm"
              style={{ minHeight: "32px", fontSize: "12px", padding: "0 14px", textDecoration: "none" }}
            >
              Open Sheet ↗
            </a>
          </div>
        </div>

        {/* Sync Summary details */}
        {isConnected && (
          <div
            style={{
              marginTop: "24px",
              paddingTop: "20px",
              borderTop: "1px solid var(--line)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "16px",
            }}
          >
            <div>
              <span style={{ fontSize: "12px", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>
                Continuous Sync
              </span>
              <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: 500, color: "var(--ink)" }}>
                ● Real-time webhook
              </p>
            </div>
            <div>
              <span style={{ fontSize: "12px", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>
                Deduplication Mode
              </span>
              <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: 500, color: "var(--good, #1F7A4D)" }}>
                ✓ Upsert by Ref ID
              </p>
            </div>
            <div>
              <span style={{ fontSize: "12px", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>
                Category Tabs
              </span>
              <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: 500, color: "var(--ink)" }}>
                9 Department tabs
              </p>
            </div>
            <div>
              <span style={{ fontSize: "12px", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>
                Applicants In Database
              </span>
              <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: 500, color: "var(--ink)" }}>
                {applicants.length} total {syncedCount !== null ? `(${syncedCount} synced)` : ""}
              </p>
            </div>
          </div>
        )}

        {/* Connection Setup Form - only displayed when not yet connected */}
        {!isConnected && (
          <form
            onSubmit={handleConnect}
            style={{
              marginTop: "24px",
              paddingTop: "20px",
              borderTop: "1px solid var(--line)",
            }}
          >
            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "var(--ink)", marginBottom: "8px" }}>
              Google Apps Script Webhook URL
            </label>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <input
                type="url"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                style={{
                  flex: "1 1 300px",
                  padding: "10px 14px",
                  fontSize: "14px",
                  borderRadius: "8px",
                  border: "1px solid var(--line)",
                  background: "var(--bg)",
                  color: "var(--ink)",
                  outline: "none",
                }}
                required
              />
              <button
                type="submit"
                className="btn primary sm"
                disabled={isSaving}
                style={{ minHeight: "38px" }}
              >
                {isSaving ? "Connecting..." : "Connect Sheet"}
              </button>
            </div>
            <p style={{ margin: "8px 0 0", fontSize: "12.5px", color: "var(--muted)" }}>
              Paste the Web App URL from Google Sheets (<strong>Extensions &gt; Apps Script &gt; Deploy as Web App</strong>). Done once and it stays connected forever.
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default ExportsView;
