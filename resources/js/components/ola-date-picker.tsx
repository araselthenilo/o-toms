import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';

export const BUSINESS_TIMEZONE = 'Asia/Makassar';

const MONTH_NAMES_ID = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
] as const;

const MONTH_SHORT_ID = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
] as const;

const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const VIEWPORT_MARGIN = 12;
const POPOVER_OFFSET = 6;
const POPOVER_ESTIMATED_HEIGHT = 368;
const POPOVER_DEFAULT_WIDTH = 304;

type ParsedDate = {
    year: number;
    month: number; // 1-12
    day: number; // 1-31
};

type CalendarView = 'days' | 'months' | 'years';

type CalendarCell = {
    iso: string;
    day: number;
    inCurrentMonth: boolean;
    disabled: boolean;
    isToday: boolean;
    isSelected: boolean;
};

type PopoverPosition = {
    top: number;
    left: number;
    width: number;
    placement: 'bottom' | 'top';
};

export function parseIsoDate(value: string): ParsedDate | null {
    const match = ISO_DATE_RE.exec(value);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (
        !Number.isInteger(year) ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31
    ) {
        return null;
    }

    const check = new Date(Date.UTC(year, month - 1, day));
    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() + 1 !== month ||
        check.getUTCDate() !== day
    ) {
        return null;
    }

    return { year, month, day };
}

export function formatIsoDate(year: number, month: number, day: number): string {
    const y = String(year).padStart(4, '0');
    const m = String(month).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function formatDisplayDate(value: string): string {
    const parsed = parseIsoDate(value);
    if (!parsed) return '';
    return `${String(parsed.day).padStart(2, '0')}/${String(parsed.month).padStart(2, '0')}/${String(parsed.year).padStart(4, '0')}`;
}

export function getTodayWita(): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: BUSINESS_TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
        return `${year}-${month}-${day}`;
    }

    const now = new Date();
    return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function shiftIsoDate(iso: string, days: number): string {
    const parsed = parseIsoDate(iso);
    if (!parsed) return iso;
    const shifted = new Date(
        Date.UTC(parsed.year, parsed.month - 1, parsed.day + days),
    );
    return formatIsoDate(
        shifted.getUTCFullYear(),
        shifted.getUTCMonth() + 1,
        shifted.getUTCDate(),
    );
}

function getDaysInMonth(year: number, month: number): number {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isOutOfBounds(iso: string, min?: string, max?: string): boolean {
    if (min && parseIsoDate(min) && iso < min) return true;
    if (max && parseIsoDate(max) && iso > max) return true;
    return false;
}

function isMonthOutOfBounds(
    year: number,
    month: number,
    min?: string,
    max?: string,
): boolean {
    const firstDay = formatIsoDate(year, month, 1);
    const lastDay = formatIsoDate(year, month, getDaysInMonth(year, month));
    if (min && parseIsoDate(min) && lastDay < min) return true;
    if (max && parseIsoDate(max) && firstDay > max) return true;
    return false;
}

function isYearOutOfBounds(year: number, min?: string, max?: string): boolean {
    const firstDay = formatIsoDate(year, 1, 1);
    const lastDay = formatIsoDate(year, 12, 31);
    if (min && parseIsoDate(min) && lastDay < min) return true;
    if (max && parseIsoDate(max) && firstDay > max) return true;
    return false;
}

function buildMonthGrid(
    viewYear: number,
    viewMonth: number,
    selectedValue: string,
    todayIso: string,
    min?: string,
    max?: string,
): CalendarCell[] {
    const firstWeekday = new Date(
        Date.UTC(viewYear, viewMonth - 1, 1),
    ).getUTCDay();
    const daysInCurrent = getDaysInMonth(viewYear, viewMonth);

    const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
    const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
    const daysInPrev = getDaysInMonth(prevYear, prevMonth);

    const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;
    const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear;

    const cells: CalendarCell[] = [];

    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
        const day = daysInPrev - i;
        const iso = formatIsoDate(prevYear, prevMonth, day);
        cells.push({
            iso,
            day,
            inCurrentMonth: false,
            disabled: isOutOfBounds(iso, min, max),
            isToday: iso === todayIso,
            isSelected: iso === selectedValue,
        });
    }

    for (let day = 1; day <= daysInCurrent; day += 1) {
        const iso = formatIsoDate(viewYear, viewMonth, day);
        cells.push({
            iso,
            day,
            inCurrentMonth: true,
            disabled: isOutOfBounds(iso, min, max),
            isToday: iso === todayIso,
            isSelected: iso === selectedValue,
        });
    }

    const remaining = 42 - cells.length;
    for (let day = 1; day <= remaining; day += 1) {
        const iso = formatIsoDate(nextYear, nextMonth, day);
        cells.push({
            iso,
            day,
            inCurrentMonth: false,
            disabled: isOutOfBounds(iso, min, max),
            isToday: iso === todayIso,
            isSelected: iso === selectedValue,
        });
    }

    return cells;
}

export type OlaDatePickerProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    onOpenChange?: (open: boolean) => void;
    min?: string;
    max?: string;
    disabled?: boolean;
    disabledTitle?: string;
    placeholder?: string;
    ariaLabel?: string;
    className?: string;
};

export function OlaDatePicker({
    id,
    value,
    onChange,
    onOpenChange,
    min,
    max,
    disabled = false,
    disabledTitle,
    placeholder = 'HH/BB/TTTT',
    ariaLabel,
    className,
}: OlaDatePickerProps) {
    const popoverId = useId();
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const popoverRef = useRef<HTMLDivElement | null>(null);
    const wasOpenRef = useRef(false);
    const onOpenChangeRef = useRef(onOpenChange);

    const [open, setOpen] = useState(false);
    const [view, setView] = useState<CalendarView>('days');
    const [position, setPosition] = useState<PopoverPosition | null>(null);

    const todayIso = useMemo(() => getTodayWita(), []);
    const initialDate = parseIsoDate(value) ?? parseIsoDate(todayIso)!;

    const [viewYear, setViewYear] = useState(initialDate.year);
    const [viewMonth, setViewMonth] = useState(initialDate.month);
    const [yearPageStart, setYearPageStart] = useState(
        Math.floor(initialDate.year / 12) * 12,
    );

    useEffect(() => {
        onOpenChangeRef.current = onOpenChange;
    }, [onOpenChange]);

    // Notify parent strictly on open state transitions and clean up if unmounted while open.
    useEffect(() => {
        if (wasOpenRef.current !== open) {
            wasOpenRef.current = open;
            onOpenChangeRef.current?.(open);
        }
    }, [open]);

    useEffect(() => {
        return () => {
            if (wasOpenRef.current) {
                wasOpenRef.current = false;
                onOpenChangeRef.current?.(false);
            }
        };
    }, []);

    const closePopover = useCallback((returnFocus = false) => {
        setOpen(false);
        setView('days');
        if (returnFocus) {
            triggerRef.current?.focus();
        }
    }, []);

    // Automatically close if disabled becomes true while popup is open.
    useEffect(() => {
        if (disabled && open) {
            setOpen(false);
            setView('days');
        }
    }, [disabled, open]);

    const updatePosition = useCallback(() => {
        const trigger = triggerRef.current;
        if (!trigger) return;

        const rect = trigger.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const width = Math.min(
            POPOVER_DEFAULT_WIDTH,
            Math.max(240, viewportWidth - VIEWPORT_MARGIN * 2),
        );

        const measuredHeight =
            popoverRef.current?.offsetHeight || POPOVER_ESTIMATED_HEIGHT;
        const spaceBelow = viewportHeight - rect.bottom - VIEWPORT_MARGIN;
        const spaceAbove = rect.top - VIEWPORT_MARGIN;

        const openAbove =
            spaceBelow < measuredHeight && spaceAbove > spaceBelow;
        const top = openAbove
            ? Math.max(
                  VIEWPORT_MARGIN,
                  rect.top - measuredHeight - POPOVER_OFFSET,
              )
            : Math.min(
                  viewportHeight - measuredHeight - VIEWPORT_MARGIN,
                  rect.bottom + POPOVER_OFFSET,
              );

        const clampedTop = Math.max(VIEWPORT_MARGIN, top);
        const left = Math.max(
            VIEWPORT_MARGIN,
            Math.min(
                rect.left,
                viewportWidth - width - VIEWPORT_MARGIN,
            ),
        );

        setPosition({
            top: Math.round(clampedTop),
            left: Math.round(left),
            width: Math.round(width),
            placement: openAbove ? 'top' : 'bottom',
        });
    }, []);

    useLayoutEffect(() => {
        if (!open) return;
        updatePosition();
    }, [open, view, viewYear, viewMonth, yearPageStart, updatePosition]);

    useEffect(() => {
        if (!open) return;

        const handleOutsidePointerDown = (event: MouseEvent | TouchEvent) => {
            const target = event.target as Node | null;
            if (!target) return;
            if (
                triggerRef.current?.contains(target) ||
                popoverRef.current?.contains(target)
            ) {
                return;
            }
            closePopover(false);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                closePopover(true);
            }
        };

        const handleViewportChange = () => {
            updatePosition();
        };

        document.addEventListener('mousedown', handleOutsidePointerDown);
        document.addEventListener('touchstart', handleOutsidePointerDown, {
            passive: true,
        });
        document.addEventListener('keydown', handleKeyDown, true);
        window.addEventListener('resize', handleViewportChange);
        window.addEventListener('scroll', handleViewportChange, true);

        return () => {
            document.removeEventListener('mousedown', handleOutsidePointerDown);
            document.removeEventListener('touchstart', handleOutsidePointerDown);
            document.removeEventListener('keydown', handleKeyDown, true);
            window.removeEventListener('resize', handleViewportChange);
            window.removeEventListener('scroll', handleViewportChange, true);
        };
    }, [open, closePopover, updatePosition]);

    function toggleOpen() {
        if (disabled) return;
        if (open) {
            closePopover(false);
            return;
        }
        const focusDate = parseIsoDate(value) ?? parseIsoDate(todayIso)!;
        setViewYear(focusDate.year);
        setViewMonth(focusDate.month);
        setYearPageStart(Math.floor(focusDate.year / 12) * 12);
        setView('days');
        setOpen(true);
    }

    function handlePrev() {
        if (view === 'days') {
            if (viewMonth === 1) {
                setViewMonth(12);
                setViewYear((y) => y - 1);
            } else {
                setViewMonth((m) => m - 1);
            }
        } else if (view === 'months') {
            setViewYear((y) => y - 1);
        } else {
            setYearPageStart((start) => start - 12);
        }
    }

    function handleNext() {
        if (view === 'days') {
            if (viewMonth === 12) {
                setViewMonth(1);
                setViewYear((y) => y + 1);
            } else {
                setViewMonth((m) => m + 1);
            }
        } else if (view === 'months') {
            setViewYear((y) => y + 1);
        } else {
            setYearPageStart((start) => start + 12);
        }
    }

    function handleHeaderClick() {
        if (view === 'days') {
            setView('months');
        } else if (view === 'months') {
            setYearPageStart(Math.floor(viewYear / 12) * 12);
            setView('years');
        } else {
            setView('days');
        }
    }

    function handleSelectDay(cell: CalendarCell) {
        if (cell.disabled) return;
        const parsed = parseIsoDate(cell.iso);
        if (parsed) {
            setViewYear(parsed.year);
            setViewMonth(parsed.month);
        }
        onChange(cell.iso);
        closePopover(true);
    }

    function handleSelectMonth(monthIndex: number) {
        const month = monthIndex + 1;
        if (isMonthOutOfBounds(viewYear, month, min, max)) return;
        setViewMonth(month);
        setView('days');
    }

    function handleSelectYear(year: number) {
        if (isYearOutOfBounds(year, min, max)) return;
        setViewYear(year);
        setView('months');
    }

    function handleSelectToday() {
        const today = getTodayWita();
        if (isOutOfBounds(today, min, max)) return;
        const parsed = parseIsoDate(today);
        if (parsed) {
            setViewYear(parsed.year);
            setViewMonth(parsed.month);
        }
        onChange(today);
        closePopover(true);
    }

    const calendarCells = useMemo(
        () => buildMonthGrid(viewYear, viewMonth, value, todayIso, min, max),
        [viewYear, viewMonth, value, todayIso, min, max],
    );

    const displayValue = formatDisplayDate(value);
    const isTodayDisabled = isOutOfBounds(todayIso, min, max);

    const headerLabel =
        view === 'days'
            ? `${MONTH_NAMES_ID[viewMonth - 1]} ${viewYear}`
            : view === 'months'
              ? String(viewYear)
              : `${yearPageStart} – ${yearPageStart + 11}`;

    const prevAriaLabel =
        view === 'days'
            ? 'Bulan sebelumnya'
            : view === 'months'
              ? 'Tahun sebelumnya'
              : '12 tahun sebelumnya';

    const nextAriaLabel =
        view === 'days'
            ? 'Bulan berikutnya'
            : view === 'months'
              ? 'Tahun berikutnya'
              : '12 tahun berikutnya';

    const headerAriaLabel =
        view === 'days'
            ? `Pilih bulan atau tahun (${headerLabel})`
            : view === 'months'
              ? `Pilih tahun (${headerLabel})`
              : `Kembali ke tampilan tanggal (${headerLabel})`;

    const triggerClasses = [
        'ola-date-trigger',
        open ? 'is-open' : '',
        !displayValue ? 'is-placeholder' : '',
        disabled ? 'is-disabled' : '',
        className ?? '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <>
            <button
                ref={triggerRef}
                id={id}
                type="button"
                disabled={disabled}
                title={disabled ? disabledTitle : undefined}
                aria-label={ariaLabel}
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-controls={open ? popoverId : undefined}
                className={triggerClasses}
                onClick={toggleOpen}
            >
                <span className="ola-date-trigger-text">
                    {displayValue || placeholder}
                </span>
                <Calendar
                    size={16}
                    strokeWidth={2.2}
                    className="ola-date-trigger-icon"
                    aria-hidden="true"
                />
            </button>

            {open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={popoverRef}
                        id={popoverId}
                        role="dialog"
                        aria-modal="false"
                        aria-label="Pilih tanggal"
                        className={`ola-date-popover${position?.placement === 'top' ? ' is-top' : ''}`}
                        style={{
                            top: position ? `${position.top}px` : '-9999px',
                            left: position ? `${position.left}px` : '-9999px',
                            width: position
                                ? `${position.width}px`
                                : `${POPOVER_DEFAULT_WIDTH}px`,
                            visibility: position ? 'visible' : 'hidden',
                        }}
                    >
                        <div className="ola-date-header">
                            <button
                                type="button"
                                className="ola-date-nav-btn"
                                onClick={handlePrev}
                                aria-label={prevAriaLabel}
                            >
                                <ChevronLeft size={16} strokeWidth={2.5} />
                            </button>
                            <button
                                type="button"
                                className="ola-date-title-btn"
                                onClick={handleHeaderClick}
                                aria-label={headerAriaLabel}
                            >
                                <span>{headerLabel}</span>
                                <ChevronDown
                                    size={14}
                                    strokeWidth={2.5}
                                    className={
                                        view !== 'days' ? 'is-flipped' : ''
                                    }
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                className="ola-date-nav-btn"
                                onClick={handleNext}
                                aria-label={nextAriaLabel}
                            >
                                <ChevronRight size={16} strokeWidth={2.5} />
                            </button>
                        </div>

                        {view === 'days' && (
                            <>
                                <div
                                    className="ola-date-weekdays"
                                    aria-hidden="true"
                                >
                                    {WEEKDAYS_ID.map((dayName) => (
                                        <span key={dayName}>{dayName}</span>
                                    ))}
                                </div>
                                <div
                                    className="ola-date-grid"
                                    role="grid"
                                    aria-label={`${MONTH_NAMES_ID[viewMonth - 1]} ${viewYear}`}
                                >
                                    {calendarCells.map((cell) => {
                                        const classes = [
                                            'ola-date-day',
                                            !cell.inCurrentMonth
                                                ? 'is-outside'
                                                : '',
                                            cell.isToday ? 'is-today' : '',
                                            cell.isSelected
                                                ? 'is-selected'
                                                : '',
                                        ]
                                            .filter(Boolean)
                                            .join(' ');
                                        return (
                                            <button
                                                key={cell.iso}
                                                type="button"
                                                disabled={cell.disabled}
                                                aria-pressed={cell.isSelected}
                                                aria-current={
                                                    cell.isToday
                                                        ? 'date'
                                                        : undefined
                                                }
                                                aria-label={formatDisplayDate(
                                                    cell.iso,
                                                )}
                                                className={classes}
                                                onClick={() =>
                                                    handleSelectDay(cell)
                                                }
                                            >
                                                {cell.day}
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {view === 'months' && (
                            <div
                                className="ola-date-picker-grid"
                                role="group"
                                aria-label={`Pilih bulan di tahun ${viewYear}`}
                            >
                                {MONTH_SHORT_ID.map((label, index) => {
                                    const month = index + 1;
                                    const isCurrent =
                                        todayIso.startsWith(
                                            `${String(viewYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-`,
                                        );
                                    const isSelectedMonth =
                                        value.startsWith(
                                            `${String(viewYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-`,
                                        );
                                    const monthDisabled = isMonthOutOfBounds(
                                        viewYear,
                                        month,
                                        min,
                                        max,
                                    );
                                    return (
                                        <button
                                            key={label}
                                            type="button"
                                            disabled={monthDisabled}
                                            className={[
                                                'ola-date-picker-item',
                                                isCurrent ? 'is-today' : '',
                                                isSelectedMonth
                                                    ? 'is-selected'
                                                    : '',
                                            ]
                                                .filter(Boolean)
                                                .join(' ')}
                                            onClick={() =>
                                                handleSelectMonth(index)
                                            }
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {view === 'years' && (
                            <div
                                className="ola-date-picker-grid"
                                role="group"
                                aria-label={`Pilih tahun ${yearPageStart} sampai ${yearPageStart + 11}`}
                            >
                                {Array.from(
                                    { length: 12 },
                                    (_, i) => yearPageStart + i,
                                ).map((year) => {
                                    const isCurrentYear =
                                        todayIso.startsWith(
                                            `${String(year).padStart(4, '0')}-`,
                                        );
                                    const isSelectedYear = value.startsWith(
                                        `${String(year).padStart(4, '0')}-`,
                                    );
                                    const yearDisabled = isYearOutOfBounds(
                                        year,
                                        min,
                                        max,
                                    );
                                    return (
                                        <button
                                            key={year}
                                            type="button"
                                            disabled={yearDisabled}
                                            className={[
                                                'ola-date-picker-item',
                                                isCurrentYear ? 'is-today' : '',
                                                isSelectedYear
                                                    ? 'is-selected'
                                                    : '',
                                            ]
                                                .filter(Boolean)
                                                .join(' ')}
                                            onClick={() =>
                                                handleSelectYear(year)
                                            }
                                        >
                                            {year}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className="ola-date-footer">
                            <button
                                type="button"
                                className="ola-date-footer-btn is-today-btn"
                                disabled={isTodayDisabled}
                                onClick={handleSelectToday}
                            >
                                Hari Ini
                            </button>
                            <button
                                type="button"
                                className="ola-date-footer-btn is-close-btn"
                                onClick={() => closePopover(true)}
                            >
                                Tutup
                            </button>
                        </div>
                    </div>,
                    document.body,
                )}
        </>
    );
}
