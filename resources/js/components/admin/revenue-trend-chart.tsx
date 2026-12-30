import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRupiah } from '@/components/storefront/product-card';

export type TrendPoint = {
    key: string;
    label: string;
    fullLabel: string;
    revenue: number;
    count: number;
};

type TooltipAnchor = {
    point: TrendPoint;
    align: 'left' | 'center' | 'right';
    x: number;
    arrowOffset: number;
};

type RevenueTrendChartProps = {
    data: TrendPoint[];
    ariaLabel: string;
};

const TOOLTIP_HALF_ESTIMATE = 104;

export function RevenueTrendChart({ data, ariaLabel }: RevenueTrendChartProps) {
    const shellRef = useRef<HTMLDivElement | null>(null);
    const trackRef = useRef<HTMLDivElement | null>(null);
    const colRefs = useRef<Record<string, HTMLButtonElement | null>>({});

    const [activeKey, setActiveKey] = useState<string | null>(null);
    const [tooltip, setTooltip] = useState<TooltipAnchor | null>(null);

    const maxRevenue = Math.max(1, ...data.map((point) => point.revenue));
    const isDense = data.length > 14;

    const updateTooltipPosition = useCallback(
        (key: string) => {
            const shell = shellRef.current;
            const col = colRefs.current[key];
            const index = data.findIndex((item) => item.key === key);
            if (!shell || !col || index === -1) {
                setTooltip(null);
                return;
            }

            const shellRect = shell.getBoundingClientRect();
            const colRect = col.getBoundingClientRect();
            const centerX = colRect.left + colRect.width / 2 - shellRect.left;
            const shellWidth = shellRect.width;

            if (index === 0 || centerX < TOOLTIP_HALF_ESTIMATE) {
                setTooltip({
                    point: data[index],
                    align: 'left',
                    x: 0,
                    arrowOffset: Math.max(16, Math.min(centerX, 160)),
                });
                return;
            }

            if (
                index === data.length - 1 ||
                shellWidth - centerX < TOOLTIP_HALF_ESTIMATE
            ) {
                const distFromRight = Math.max(0, shellWidth - centerX);
                setTooltip({
                    point: data[index],
                    align: 'right',
                    x: 0,
                    arrowOffset: Math.max(16, Math.min(distFromRight, 160)),
                });
                return;
            }

            setTooltip({
                point: data[index],
                align: 'center',
                x: centerX,
                arrowOffset: 0,
            });
        },
        [data],
    );

    const showPoint = useCallback(
        (key: string) => {
            setActiveKey(key);
            updateTooltipPosition(key);
        },
        [updateTooltipPosition],
    );

    const hideTooltip = useCallback(() => {
        setActiveKey(null);
        setTooltip(null);
    }, []);

    useEffect(() => {
        if (!activeKey) return;
        const handleOutside = (event: PointerEvent) => {
            if (!shellRef.current?.contains(event.target as Node)) {
                hideTooltip();
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                hideTooltip();
            }
        };
        const handleResize = () => {
            updateTooltipPosition(activeKey);
        };

        document.addEventListener('pointerdown', handleOutside);
        document.addEventListener('keydown', handleKeyDown);
        window.addEventListener('resize', handleResize);
        return () => {
            document.removeEventListener('pointerdown', handleOutside);
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('resize', handleResize);
        };
    }, [activeKey, hideTooltip, updateTooltipPosition]);

    useEffect(() => {
        if (activeKey && !data.some((item) => item.key === activeKey)) {
            hideTooltip();
        } else if (activeKey) {
            updateTooltipPosition(activeKey);
        }
    }, [activeKey, data, hideTooltip, updateTooltipPosition]);

    return (
        <div
            ref={shellRef}
            className="ola-admin-chart-shell"
            onMouseLeave={hideTooltip}
        >
            {tooltip && (
                <div
                    role="tooltip"
                    className={`ola-admin-chart-tooltip is-${tooltip.align}`}
                    style={
                        tooltip.align === 'center'
                            ? { left: `${tooltip.x}px` }
                            : undefined
                    }
                >
                    <p className="ola-admin-chart-tooltip-date">
                        {tooltip.point.fullLabel}
                    </p>
                    <p className="ola-admin-chart-tooltip-value">
                        {formatRupiah(tooltip.point.revenue)}
                    </p>
                    <p className="ola-admin-chart-tooltip-meta">
                        {tooltip.point.count > 0
                            ? `${tooltip.point.count} pesanan lunas`
                            : 'Belum ada transaksi lunas'}
                    </p>
                    <span
                        aria-hidden="true"
                        className={`ola-admin-chart-tooltip-arrow is-${tooltip.align}`}
                        style={
                            tooltip.align === 'left'
                                ? { left: `${tooltip.arrowOffset}px` }
                                : tooltip.align === 'right'
                                  ? { right: `${tooltip.arrowOffset}px` }
                                  : undefined
                        }
                    />
                </div>
            )}

            <div
                ref={trackRef}
                className={`ola-admin-chart${isDense ? ' is-dense' : ''}`}
                aria-label={ariaLabel}
                onScroll={() => {
                    if (activeKey) {
                        updateTooltipPosition(activeKey);
                    }
                }}
            >
                {data.map((point) => {
                    const isEmpty = point.revenue <= 0;
                    const isPeak = !isEmpty && point.revenue === maxRevenue;
                    const isActive = activeKey === point.key;
                    const heightPct = isEmpty
                        ? 0
                        : Math.max(
                              12,
                              Math.round((point.revenue / maxRevenue) * 100),
                          );

                    const accessibleLabel = `${point.fullLabel}: ${formatRupiah(point.revenue)}, ${
                        point.count > 0
                            ? `${point.count} pesanan lunas`
                            : 'belum ada transaksi lunas'
                    }`;

                    return (
                        <button
                            key={point.key}
                            ref={(el) => {
                                colRefs.current[point.key] = el;
                            }}
                            type="button"
                            className={`ola-admin-chart-col${isActive ? ' is-active' : ''}`}
                            aria-label={accessibleLabel}
                            onMouseEnter={() => showPoint(point.key)}
                            onFocus={(event) => {
                                try {
                                    if (event.currentTarget.matches(':focus-visible')) {
                                        showPoint(point.key);
                                    }
                                } catch {
                                    showPoint(point.key);
                                }
                            }}
                            onBlur={() => {
                                if (activeKey === point.key) {
                                    hideTooltip();
                                }
                            }}
                            onClick={() => {
                                if (activeKey === point.key) {
                                    hideTooltip();
                                } else {
                                    showPoint(point.key);
                                }
                            }}
                        >
                            <span className="ola-admin-chart-bar-track">
                                <span
                                    className={`ola-admin-chart-bar${
                                        isEmpty
                                            ? ' is-empty'
                                            : isPeak
                                              ? ' is-peak'
                                              : ''
                                    }`}
                                    style={
                                        isEmpty
                                            ? undefined
                                            : { height: `${heightPct}%` }
                                    }
                                />
                            </span>
                            <span className="ola-admin-chart-label">
                                {point.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
