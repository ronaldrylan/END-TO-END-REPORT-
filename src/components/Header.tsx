import React, { useRef } from 'react';
import { ArrowLeft, CalendarDays, Clock3, RotateCcw, SunMoon, Upload } from 'lucide-react';
import type { AppPage, ThemeMode } from '../types/dispatch';
import { fmt } from '../utils/dispatchEngine';
import { LogoIcon } from './Icons';

interface HeaderProps {
  stampLabel: string;
  stampText: string;
  isCustomData: boolean;
  theme: ThemeMode;
  activePage: AppPage;
  pendingCount: number;
  onChangePage: (page: AppPage) => void;
  onUploadFile: (file: File) => void;
  onRestoreOriginal: () => void;
  onCycleTheme: () => void;
  desktopFit?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  stampLabel,
  stampText,
  isCustomData,
  theme,
  activePage,
  pendingCount,
  onChangePage,
  onUploadFile,
  onRestoreOriginal,
  onCycleTheme,
  desktopFit = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  const themeLabel = `Theme: ${theme[0].toUpperCase()}${theme.slice(1)}`;
  const isPendingPage = activePage === 'pending';

  return (
    <header
      className={`text-white ${
        desktopFit ? 'px-3.5 py-1.5' : 'px-3.5 py-3 sm:px-5 sm:py-3.5'
      } border-b border-white/15`}
      style={{
        background:
          'linear-gradient(100deg, #051438 0%, #09245e 45%, #123f9c 78%, #071947 100%)',
      }}
    >
      <div
        className={`${
          desktopFit
            ? 'flex flex-row items-center justify-between gap-2.5'
            : 'max-w-[1680px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <LogoIcon className={`${desktopFit ? 'w-9 h-9' : 'w-9 h-9 sm:w-11 sm:h-11'} shrink-0`} />
          <div className="min-w-0">
            <h1
              className={`font-display font-bold ${
                desktopFit
                  ? 'text-[21px]'
                  : 'text-[18px] sm:text-[22px] xl:text-[25px]'
              } leading-tight tracking-[-0.01em] text-white`}
            >
              {isPendingPage
                ? 'Pending & Non-Dispatched Ageing Report'
                : 'End to End Dispatched Report'}
            </h1>
            <p
              className={`italic text-[#cfe0f7] ${
                desktopFit
                  ? 'text-[12px]'
                  : 'mt-0.5 text-[12px] sm:text-[13.5px] xl:text-[14px] truncate sm:whitespace-normal'
              }`}
            >
              {isPendingPage
                ? 'Orders Not Yet Final Dispatched – BU, Scenario, Process Type & Ageing Summary'
                : 'From Plan to Dispatch – Filtered by Initial Planned & Over-Cap Rules'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-2 border border-white/25 rounded-[10px] ${
              desktopFit ? 'px-2.5 py-1' : 'px-3 py-1.5'
            } bg-[#0a1d4a]/75`}
          >
            <CalendarDays
              className={`${desktopFit ? 'w-4 h-4' : 'w-5 h-5'} text-[#67a5ff] shrink-0`}
              aria-hidden="true"
            />
            <div className="leading-tight">
              <small className="block text-[#9db8e8] text-[10.5px] truncate max-w-[180px]">
                {stampLabel}
              </small>
              <b
                className={`${
                  desktopFit ? 'text-[12.5px]' : 'text-[13px] sm:text-[14px]'
                } font-bold tracking-[0.01em] num whitespace-nowrap text-white`}
              >
                {stampText}
              </b>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangePage(isPendingPage ? 'overview' : 'pending')}
            className={`inline-flex items-center gap-1.5 border rounded-[9px] px-2.5 ${
              desktopFit ? 'py-1 min-h-[30px] text-[12px]' : 'py-2 sm:py-1.5 min-h-[40px] sm:min-h-[34px] text-[12.5px]'
            } font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              isPendingPage
                ? 'bg-white text-[#0a3f9c] hover:bg-[#e8f0ff] border-white'
                : 'bg-[#f59e0b] text-[#0d2146] hover:bg-[#fbbf24] border-[#fbbf24]'
            }`}
          >
            {isPendingPage ? (
              <>
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Dispatch Report
              </>
            ) : (
              <>
                <Clock3 className="w-3.5 h-3.5" aria-hidden="true" />
                Pending Ageing ({fmt(pendingCount)})
              </>
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xlsm,.csv"
            className="hidden"
            onChange={handleFileChange}
            aria-label="Upload spreadsheet file"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-1.5 bg-white text-[#0a3f9c] hover:bg-[#e8f0ff] border border-white rounded-[9px] px-2.5 ${
              desktopFit ? 'py-1 min-h-[30px] text-[12px]' : 'py-2 sm:py-1.5 min-h-[40px] sm:min-h-[34px] text-[12.5px]'
            } font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0`}
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Upload data
          </button>

          {isCustomData && (
            <button
              type="button"
              onClick={onRestoreOriginal}
              className={`inline-flex items-center gap-1.5 border border-white/30 bg-white/10 hover:bg-white/20 text-white rounded-[9px] px-2.5 ${
                desktopFit ? 'py-1 min-h-[30px] text-[12px]' : 'py-2 sm:py-1.5 min-h-[40px] sm:min-h-[34px] text-[12.5px]'
              } font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0`}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Original data
            </button>
          )}

          <button
            type="button"
            onClick={onCycleTheme}
            className={`inline-flex items-center gap-1.5 border border-white/30 bg-white/10 hover:bg-white/20 text-white rounded-[9px] px-2.5 ${
              desktopFit ? 'py-1 min-h-[30px] text-[12px]' : 'py-2 sm:py-1.5 min-h-[40px] sm:min-h-[34px] text-[12.5px]'
            } font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0`}
          >
            <SunMoon className="w-3.5 h-3.5" aria-hidden="true" />
            {themeLabel}
          </button>
        </div>
      </div>
    </header>
  );
};
