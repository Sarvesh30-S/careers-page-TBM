"use client";

import React, { useState, useEffect } from "react";
import { Applicant, Role, DashboardRolePermission } from "@/types";

interface ExportsViewProps {
  applicants: Applicant[];
  roles?: Role[];
  permission?: DashboardRolePermission;
  onResetSampleData?: () => void;
  onToast: (msg: string) => void;
}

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
  const [showConfig, setShowConfig] = useState(false);

  // Load existing webhook connection from DB on mount
  useEffect(() => {
    fetch("/api/sync/sheets", {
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
      const res = await fetch("/api/sync/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_webhook", url: inputUrl.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setWebhookUrl(inputUrl.trim());
        setIsConnected(true);
        setShowConfig(false);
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
      await fetch("/api/sync/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_webhook", url: "" }),
      });
      setWebhookUrl("");
      setInputUrl("");
      setIsConnected(false);
      setShowConfig(true);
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
      const res = await fetch("/api/sync/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "push_all" }),
      });
      const data = await res.json();
      if (data.success) {
        setSyncedCount(data.syncedCount);
        onToast(`Successfully synced ${data.syncedCount} applicants to your Google Sheet!`);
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
        One-time connection with your Master Google Sheet. All applicant data continuously syncs in real time across the master sheet and department tabs.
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
                {isConnected ? "Connected & Continuously Syncing" : "Not Connected"}
              </span>
            </div>
            <h2 style={{ fontSize: "20px", fontWeight: 600, margin: "0 0 6px 0", color: "var(--ink)" }}>
              Master Sheet: career page data
            </h2>
            <p style={{ margin: 0, fontSize: "14px", color: "var(--muted)", lineHeight: 1.5 }}>
              {isConnected
                ? "Every new application is instantly appended to the Master Sheet and its respective category tab (Creative Team, Influencer Relations, etc.) as soon as it arrives."
                : "Connect your Master Google Sheet once below to activate real-time continuous sync."}
            </p>
          </div>

          {isConnected && (
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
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
                Master Tab
              </span>
              <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: 500, color: "var(--ink)" }}>
                career page data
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

        {/* Toggle to change or reconfigure connection */}
        {isConnected && (
          <div style={{ marginTop: "18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              type="button"
              className="link small"
              onClick={() => setShowConfig(!showConfig)}
              style={{ fontSize: "13px", color: "var(--muted)", textDecoration: "underline", background: "none", border: "none", cursor: "pointer", padding: 0 }}
            >
              {showConfig ? "Hide connection settings" : "Change or view webhook URL"}
            </button>
            <button
              type="button"
              className="link small"
              onClick={handleDisconnect}
              disabled={isSaving}
              style={{ fontSize: "13px", color: "var(--bad, #b3261e)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
            >
              Disconnect sheet
            </button>
          </div>
        )}

        {/* Connection Setup / Edit Form */}
        {(!isConnected || showConfig) && (
          <form
            onSubmit={handleConnect}
            style={{
              marginTop: isConnected ? "16px" : "24px",
              paddingTop: isConnected ? "16px" : "0",
              borderTop: isConnected ? "1px solid var(--line)" : "none",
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
                {isSaving ? "Connecting..." : isConnected ? "Update Webhook" : "Connect Sheet"}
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
