import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AffectedReasonsPanel } from './components/AffectedReasonsPanel';
import { AvailableOrdersPanel } from './components/AvailableOrdersPanel';
import { BusinessScenarioDistribution } from './components/BusinessScenarioDistribution';
import { BusinessScenarioSummary } from './components/BusinessScenarioSummary';
import { BusinessScenarioTable } from './components/BusinessScenarioTable';
import { BusinessUnitTable } from './components/BusinessUnitTable';
import { CapacitySummaryPanel } from './components/CapacitySummaryPanel';
import { CountsStrip } from './components/CountsStrip';
import { DailyPerformancePanel } from './components/DailyPerformancePanel';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { KpiStrip } from './components/KpiStrip';
import { NotesPopover } from './components/NotesPopover';
import { OrderFlowPanel } from './components/OrderFlowPanel';
import { PendingAgeingPage } from './components/PendingAgeingPage';
import { TooltipPortal } from './components/TooltipPortal';
import { ORIG_DATA, ORIG_STAMP } from './data/initialDataset';
import type {
  AppPage,
  AvailDateFilter,
  AvailGroupBy,
  Dataset,
  FilterState,
  SortKey,
  SortState,
  ThemeMode,
  TooltipData,
  TrendGrain,
} from './types/dispatch';
import { isNotFinalDispatched } from './utils/ageingEngine';
import {
  buildReasonClasses,
  calcAvailableMetrics,
  calcMetrics,
  filterRows,
  fmt,
  getDateBounds,
} from './utils/dispatchEngine';
import { loadSpreadsheetFile } from './utils/workbookParser';

const INITIAL_FILTERS: FilterState = {
  bus: [],
  brand: '',
  doc: '',
  scenario: '',
  search: '',
  from: '',
  to: '',
  pdate: '',
  shift: '',
  basis: 'initial',
};

const INITIAL_SORT: SortState = { k: 'p', dir: -1 };

const INITIAL_AVAIL_DATES: AvailDateFilter = {
  depFrom: '',
  depTo: '',
  createdFrom: '',
  createdTo: '',
};

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('dash-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'auto') {
      return saved;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'dark';
}

const CW = 1536;
const CH = 1024;

export default function App() {
  const [dataset, setDataset] = useState<Dataset>(ORIG_DATA);
  const [stampLabel, setStampLabel] = useState<string>('Last Refreshed');
  const [stampText, setStampText] = useState<string>(ORIG_STAMP);
  const [isCustomData, setIsCustomData] = useState<boolean>(false);

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [availDateFilter, setAvailDateFilter] = useState<AvailDateFilter>(INITIAL_AVAIL_DATES);
  const [sort, setSort] = useState<SortState>(INITIAL_SORT);
  const [availGroupBy, setAvailGroupBy] = useState<AvailGroupBy>('type');
  const [trendGrain, setTrendGrain] = useState<TrendGrain>('week');
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [notesOpen, setNotesOpen] = useState<boolean>(false);
  const [activePage, setActivePage] = useState<AppPage>('overview');

  const [statusMsg, setStatusMsg] = useState<{ text: string; err: boolean } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: CW, h: CH },
  );
  const [canvasHeight, setCanvasHeight] = useState<number>(CH);

  const msgTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef<number>(0);
  const canvasRef = useRef<HTMLDivElement>(null);

  const desktopFit = viewport.w >= 1100;
  const overviewDesktopFit = desktopFit && activePage === 'overview';

  useEffect(() => {
    window.scrollTo(0, 0);
    setTooltip(null);
  }, [activePage]);

  useEffect(() => {
    const updateViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !overviewDesktopFit) return;

    const measure = () => {
      const h = Math.max(CH, el.scrollHeight || el.offsetHeight || CH);
      setCanvasHeight((prev) => (Math.abs(prev - h) > 1 ? h : prev));
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [overviewDesktopFit]);

  const targetHeight = Math.max(CH, canvasHeight);
  const scale = overviewDesktopFit
    ? Math.min(viewport.w / CW, viewport.h / targetHeight, 1.35)
    : 1;

  const showMessage = useCallback((text: string, err = false) => {
    setStatusMsg({ text, err });
    if (msgTimerRef.current) {
      window.clearTimeout(msgTimerRef.current);
    }
    msgTimerRef.current = window.setTimeout(() => {
      setStatusMsg(null);
    }, err ? 9000 : 5000);
  }, []);

  useEffect(() => {
    const apply = () => {
      const root = document.documentElement;
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = theme === 'dark' || (theme === 'auto' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };

    apply();
    try {
      localStorage.setItem('dash-theme', theme);
    } catch {
      // Ignore storage access restrictions
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest('svg')) {
        setTooltip(null);
      }
    };
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    return () => document.removeEventListener('touchstart', onTouchStart);
  }, []);

  const handleFileUpload = useCallback(
    async (file: File) => {
      showMessage(`Reading ${file.name} …`);
      try {
        const res = await loadSpreadsheetFile(file);
        setDataset(res.dataset);
        setStampLabel(`Loaded: ${res.label}`);
        setStampText(res.stampText);
        setIsCustomData(true);
        setFilters(INITIAL_FILTERS);
        setAvailDateFilter(INITIAL_AVAIL_DATES);
        setSort(INITIAL_SORT);
        showMessage(
          `Loaded ${fmt(res.dataset.R.length)} order lines from ${file.name}${
            res.sheet ? ` (sheet "${res.sheet}")` : ''
          }.`,
        );
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Could not read that file.';
        showMessage(msg || 'Could not read that file.', true);
      }
    },
    [showMessage],
  );

  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
        dragDepthRef.current += 1;
        setIsDragging(true);
      }
    };
    const onDragLeave = () => {
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (!dragDepthRef.current) setIsDragging(false);
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        void handleFileUpload(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleFileUpload]);

  const handleRestoreOriginal = useCallback(() => {
    setDataset(ORIG_DATA);
    setStampLabel('Last Refreshed');
    setStampText(ORIG_STAMP);
    setIsCustomData(false);
    setFilters(INITIAL_FILTERS);
    setAvailDateFilter(INITIAL_AVAIL_DATES);
    setSort(INITIAL_SORT);
    showMessage('Showing the original data again.');
  }, [showMessage]);

  const handleCycleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : prev === 'light' ? 'auto' : 'dark'));
  }, []);

  const handleToggleBU = useCallback((buIdx: number) => {
    setFilters((prev) => {
      const exists = prev.bus.includes(buIdx);
      return {
        ...prev,
        bus: exists ? prev.bus.filter((x) => x !== buIdx) : [...prev.bus, buIdx],
      };
    });
  }, []);

  const handleChangeFilter = useCallback(
    <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleResetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setAvailDateFilter(INITIAL_AVAIL_DATES);
  }, []);

  const handleChangeAvailDateFilter = useCallback(
    <K extends keyof AvailDateFilter>(key: K, value: string) => {
      setAvailDateFilter((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleClearAvailDateFilter = useCallback(
    (which: 'dep' | 'created' | 'all' = 'all') => {
      if (which === 'dep') {
        setAvailDateFilter((prev) => ({ ...prev, depFrom: '', depTo: '' }));
      } else if (which === 'created') {
        setAvailDateFilter((prev) => ({ ...prev, createdFrom: '', createdTo: '' }));
      } else {
        setAvailDateFilter(INITIAL_AVAIL_DATES);
      }
    },
    [],
  );

  const handleSort = useCallback((key: SortKey) => {
    setSort((prev) =>
      prev.k === key
        ? { k: key, dir: prev.dir === 1 ? -1 : 1 }
        : { k: key, dir: key === 'n' ? 1 : -1 },
    );
  }, []);

  const dateBounds = useMemo(() => getDateBounds(dataset.R), [dataset.R]);
  const reasonClasses = useMemo(() => buildReasonClasses(dataset), [dataset]);
  const filtered = useMemo(() => filterRows(dataset, filters), [dataset, filters]);
  const metrics = useMemo(
    () => calcMetrics(dataset, filtered, filters.basis),
    [dataset, filtered, filters.basis],
  );
  const availMetrics = useMemo(
    () => calcAvailableMetrics(dataset, filtered, availDateFilter),
    [dataset, filtered, availDateFilter],
  );

  const pendingCount = useMemo(
    () =>
      dataset.R.reduce(
        (acc, r) => acc + (isNotFinalDispatched(dataset, r) ? 1 : 0),
        0,
      ),
    [dataset],
  );

  const isFiltered = Boolean(
    filters.bus.length ||
      filters.brand ||
      filters.doc ||
      filters.scenario ||
      filters.search.trim() ||
      filters.from ||
      filters.to ||
      filters.pdate ||
      filters.shift,
  );

  return (
    <div
      className={`w-full bg-[var(--bg)] text-[var(--ink)] relative ${
        overviewDesktopFit
          ? 'h-screen overflow-hidden flex items-start justify-center'
          : 'min-h-screen flex flex-col overflow-x-hidden'
      }`}
    >
      {statusMsg && (
        <div
          role="status"
          className={`fixed z-50 left-1/2 top-4 -translate-x-1/2 max-w-[92vw] sm:max-w-[760px] px-4 py-2.5 rounded-[10px] font-semibold text-white text-[13px] ${
            statusMsg.err ? 'bg-[#a3260f]' : 'bg-[#0d2146]'
          }`}
          style={{ boxShadow: '0 8px 28px rgba(0, 0, 0, 0.3)' }}
        >
          {statusMsg.text}
        </div>
      )}

      {isDragging && (
        <div className="fixed inset-0 z-50 bg-[#1a73e8]/90 text-white flex items-center justify-center font-display font-bold text-[22px] sm:text-[30px] border-4 border-dashed border-white px-6 text-center">
          Drop the workbook here to load it
        </div>
      )}

      <div
        id="stage"
        className="relative mx-auto w-full"
        style={
          overviewDesktopFit
            ? {
                width: Math.round(CW * scale),
                height: Math.round(targetHeight * scale),
                flexShrink: 0,
              }
            : undefined
        }
      >
        <div
          id="canvas"
          ref={canvasRef}
          className={`flex flex-col w-full ${overviewDesktopFit ? '' : 'min-h-screen'}`}
          style={
            overviewDesktopFit
              ? {
                  width: CW,
                  minHeight: CH,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }
              : undefined
          }
        >
          <Header
            stampLabel={stampLabel}
            stampText={stampText}
            isCustomData={isCustomData}
            theme={theme}
            activePage={activePage}
            pendingCount={pendingCount}
            onChangePage={setActivePage}
            onUploadFile={handleFileUpload}
            onRestoreOriginal={handleRestoreOriginal}
            onCycleTheme={handleCycleTheme}
            desktopFit={overviewDesktopFit}
          />

          {activePage === 'overview' ? (
            <main
              className={`w-full mx-auto flex flex-col flex-1 ${
                desktopFit
                  ? 'px-3 py-1.5 gap-1.5'
                  : 'max-w-[1800px] px-3 py-3 sm:px-4 sm:py-3.5 gap-3'
              }`}
            >
            <FilterBar
              dataset={dataset}
              filters={filters}
              filteredCount={filtered.length}
              dateBounds={dateBounds}
              notesOpen={notesOpen}
              onToggleBU={handleToggleBU}
              onChangeFilter={handleChangeFilter}
              onReset={handleResetFilters}
              onToggleNotes={() => setNotesOpen((prev) => !prev)}
              desktopFit={desktopFit}
            />

            <KpiStrip metrics={metrics} desktopFit={desktopFit} />

            <BusinessScenarioSummary
              metrics={metrics}
              selectedScenario={filters.scenario}
              onSelectScenario={(val) => handleChangeFilter('scenario', val)}
              desktopFit={desktopFit}
            />

            {/* Upper 4-Panel Analytical Grid */}
            <div
              className={
                desktopFit
                  ? 'grid grid-cols-[260px_minmax(0,1.04fr)_minmax(0,1.22fr)_minmax(0,1.12fr)] gap-2 items-stretch'
                  : 'grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch'
              }
            >
              <OrderFlowPanel
                metrics={metrics}
                basis={filters.basis}
                desktopFit={desktopFit}
              />

              <CapacitySummaryPanel
                metrics={metrics}
                onShowTip={setTooltip}
                onHideTip={() => setTooltip(null)}
                desktopFit={desktopFit}
              />

              <BusinessUnitTable
                metrics={metrics}
                buNames={dataset.T.bu}
                selectedBus={filters.bus}
                sort={sort}
                onSort={handleSort}
                onToggleBU={handleToggleBU}
                desktopFit={desktopFit}
              />

              <BusinessScenarioTable
                metrics={metrics}
                selectedScenario={filters.scenario}
                onSelectScenario={(val) => handleChangeFilter('scenario', val)}
                desktopFit={desktopFit}
              />
            </div>

            <CountsStrip metrics={metrics} desktopFit={desktopFit} />

            {/* Lower 4-Panel Analytical Grid */}
            <div
              className={
                desktopFit
                  ? 'grid grid-cols-[minmax(0,1.28fr)_minmax(0,1.08fr)_minmax(0,0.98fr)_minmax(0,0.96fr)] gap-2 items-stretch flex-1 min-h-0'
                  : 'grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch'
              }
            >
              <AvailableOrdersPanel
                availMetrics={availMetrics}
                groupBy={availGroupBy}
                dateFilter={availDateFilter}
                onChangeGroupBy={setAvailGroupBy}
                onChangeDateFilter={handleChangeAvailDateFilter}
                onClearDateFilter={handleClearAvailDateFilter}
                desktopFit={desktopFit}
              />

              <AffectedReasonsPanel
                metrics={metrics}
                reasonClasses={reasonClasses}
                desktopFit={desktopFit}
              />

              <DailyPerformancePanel
                metrics={metrics}
                rows={filtered}
                basis={filters.basis}
                grain={trendGrain}
                onChangeGrain={setTrendGrain}
                onShowTip={setTooltip}
                onHideTip={() => setTooltip(null)}
                desktopFit={desktopFit}
              />

              <BusinessScenarioDistribution
                metrics={metrics}
                selectedScenario={filters.scenario}
                onSelectScenario={(val) => handleChangeFilter('scenario', val)}
                onShowTip={setTooltip}
                onHideTip={() => setTooltip(null)}
                desktopFit={desktopFit}
              />
            </div>
          </main>
          ) : (
            <main className="w-full flex-1">
              <PendingAgeingPage dataset={dataset} />
            </main>
          )}

          <footer
            className={`w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)] border-t border-[var(--line)]/60 ${
              overviewDesktopFit ? 'px-3.5 py-1' : 'max-w-[1640px] px-4 py-2.5'
            }`}
          >
            <span>Confidential | For internal use only</span>
            <span className="num">
              {stampLabel}: {stampText}
            </span>
          </footer>
        </div>
      </div>

      {activePage === 'overview' && (
        <NotesPopover
          open={notesOpen}
          filteredCount={filtered.length}
          totalCount={dataset.R.length}
          isFiltered={isFiltered}
          onClose={() => setNotesOpen(false)}
        />
      )}

      <TooltipPortal tooltip={tooltip} />
    </div>
  );
}
