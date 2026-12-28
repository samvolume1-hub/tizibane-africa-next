"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PendingIconButton } from "@/components/pending-icon-button";
import { PortalDisclosureMenu } from "@/components/portal-disclosure-menu";
import { reportMember, reportPost } from "./safety-actions";

const reasons = [
  { value: "spam", label: "Spam or unwanted content" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "unsafe", label: "Unsafe or inappropriate content" },
  { value: "impersonation", label: "Impersonation" },
  { value: "other", label: "Something else" },
] as const;

type Props =
  | { kind: "post"; targetId: string; displayName?: string }
  | { kind: "member"; targetId: string; displayName: string };

export function ReportControl(props: Props) {
  const reportControlRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const selectedReason = reasons.find((item) => item.value === reason);
  const parentPanel = reportControlRef.current?.closest<HTMLElement>("[data-portal-menu-panel]");
  const dialogPortalAncestors = [parentPanel?.id, parentPanel?.dataset.portalMenuAncestors].filter(Boolean).join(" ");

  function openReport() {
    const ownerPanel = reportControlRef.current?.closest<HTMLElement>("[data-portal-menu-panel]");
    const ownerTrigger = ownerPanel?.id
      ? Array.from(document.querySelectorAll<HTMLElement>("[aria-controls]"))
          .find((element) => element.getAttribute("aria-controls") === ownerPanel.id) ?? null
      : null;
    returnFocusRef.current = ownerTrigger
      ?? reportControlRef.current?.querySelector<HTMLElement>(".report-menu-trigger")
      ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setReason("");
    setStep(1);
    setDialogOpen(true);
  }

  function closeReport() {
    const returnTarget = returnFocusRef.current;
    returnFocusRef.current = null;
    setDialogOpen(false);
    setReason("");
    setStep(1);
    document.dispatchEvent(new Event("tizibane:close-portal-menus"));
    if (returnTarget) {
      window.requestAnimationFrame(() => {
        if (returnTarget.isConnected) returnTarget.focus();
      });
    }
  }

  useEffect(() => {
    if (!dialogOpen) return;
    const closeForOverlay = () => {
      setDialogOpen(false);
      setReason("");
      setStep(1);
    };
    const focusableSelector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
    const focusDialog = () => {
      const initialTarget = step === 1
        ? dialogRef.current?.querySelector<HTMLElement>('input[type="radio"]')
        : dialogRef.current?.querySelector<HTMLElement>(".report-dialog-actions button:not([disabled])");
      (initialTarget ?? dialogRef.current?.querySelector<HTMLElement>(focusableSelector) ?? dialogRef.current)?.focus();
    };
    const focusFrame = window.requestAnimationFrame(focusDialog);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeReport();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("tizibane:close-portal-menus", closeForOverlay);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("tizibane:close-portal-menus", closeForOverlay);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dialogOpen, step]);

  return (
    <div ref={reportControlRef} className="report-control">
      <PortalDisclosureMenu
        className="report-menu-wrap"
        triggerClassName="report-menu-trigger"
        triggerLabel="More options"
        trigger={<span aria-hidden="true">•••</span>}
        panelClassName="report-menu-popover"
        closeOnPanelClick
      >
        <button type="button" onClick={openReport}>Report</button>
      </PortalDisclosureMenu>

      {dialogOpen && typeof document !== "undefined" && createPortal(
        <div className="report-dialog-backdrop" data-portal-menu-ancestors={dialogPortalAncestors} onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeReport();
        }}>
          <section ref={dialogRef} className="report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title" tabIndex={-1}>
            <button className="report-dialog-close" type="button" onClick={closeReport} aria-label="Close report">×</button>
            {step === 1 ? (
              <>
                <span className="eyebrow">TIZIBANE safety</span>
                <h2 id="report-dialog-title">Report a concern</h2>
                <p>What would you like us to review?</p>
                <form onSubmit={(event) => { event.preventDefault(); if (reason) setStep(2); }}>
                  <fieldset className="report-reasons">
                    <legend className="sr-only">Choose a report reason</legend>
                    {reasons.map((item) => (
                      <label className={reason === item.value ? "report-reason is-selected" : "report-reason"} key={item.value}>
                        <input
                          type="radio"
                          name="report-reason"
                          value={item.value}
                          checked={reason === item.value}
                          onChange={() => setReason(item.value)}
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </fieldset>
                  <div className="report-dialog-actions">
                    <button className="btn" type="button" onClick={closeReport}>Cancel</button>
                    <button className="btn btn-primary" type="submit" disabled={!reason}>Continue</button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <span className="eyebrow">Final confirmation</span>
                <h2 id="report-dialog-title">Review your report</h2>
                <p>Reason selected: <strong>{selectedReason?.label}</strong></p>
                <p>Are you sure you want to submit this report? It will be sent to the TIZIBANE moderation team for review.</p>
                <form action={props.kind === "post" ? reportPost : reportMember}>
                  {props.kind === "post" ? (
                    <input type="hidden" name="post_id" value={props.targetId} />
                  ) : (
                    <input type="hidden" name="member_id" value={props.targetId} />
                  )}
                  <input type="hidden" name="reason" value={reason} />
                  <div className="report-dialog-actions">
                    <button className="btn" type="button" onClick={() => setStep(1)}>Go back</button>
                    <PendingIconButton className="btn btn-primary" label="Submit report" pendingLabel="Submitting…">Submit report</PendingIconButton>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}
