import React from 'react';
import { X } from 'lucide-react';
import { fmt } from '../utils/dispatchEngine';

interface NotesPopoverProps {
  open: boolean;
  filteredCount: number;
  totalCount: number;
  isFiltered: boolean;
  onClose: () => void;
}

export const NotesPopover: React.FC<NotesPopoverProps> = ({
  open,
  filteredCount,
  totalCount,
  isFiltered,
  onClose,
}) => {
  if (!open) return null;

  return (
    <section
      aria-label="Calculation methodology notes"
      className="fixed inset-x-3 bottom-3 md:inset-auto md:right-4 md:top-[128px] z-50 md:w-[520px] max-h-[75vh] overflow-auto bg-[var(--card)] border border-[var(--line)] rounded-[12px] p-4 text-[12.5px] text-[var(--ink2)]"
      style={{ boxShadow: '0 12px 40px rgba(0, 0, 0, 0.28)' }}
    >
      <div className="flex items-start justify-between gap-3 mb-1.5">
        <h3 className="m-0 font-display font-bold text-[14px] text-[var(--ink)]">
          How these numbers are calculated
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notes"
          className="p-1 rounded-md text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[12px] text-[var(--muted)] m-0 mb-2 num">
        Showing {fmt(filteredCount)} of {fmt(totalCount)} order lines
        {isFiltered ? ' (filtered)' : ''}.
      </p>

      <ul className="m-0 pl-4 grid gap-1.5 list-disc">
        <li>
          <b className="text-[var(--ink)]">Plan basis.</b> &ldquo;Initial plan&rdquo; counts only
          Initial Planned rows (Col AK Remarks). &ldquo;+ Next schedules&rdquo; also counts
          available orders for next schedules.
        </li>
        <li>
          &ldquo;Orders&rdquo; are units (Col K EWM OBDO Item Total QTY). OBDs are counted as
          unique delivery documents (Col A Document OBDO).
        </li>
        <li>
          Dispatched = Col AL Dispatch Status contains &ldquo;Dispatched&rdquo;; units use Col L
          Packed QTY, or Col K planned QTY when unpacked. Affected = planned rows not dispatched.
        </li>
        <li>
          Store capacity = Col AH (CAP), counted once per Ship-To (highest value among Initial
          Planned rows). Utilization = dispatched units / store capacity.
        </li>
        <li>
          Available Orders Summary tracks &ldquo;Next schedules&rdquo; and &ldquo;Over-cap&rdquo;
          orders with dedicated date search by Col C (Planned Route Departure Date) and Col H
          (Created On).
        </li>
        <li>
          <b className="text-[var(--ink)]">Upload data.</b> Use Upload data or drop an .xlsx, .xlsm,
          or .csv file anywhere on the page. It reads the Data sheet (or matching columns A–AN)
          locally in your browser.
        </li>
      </ul>
    </section>
  );
};
