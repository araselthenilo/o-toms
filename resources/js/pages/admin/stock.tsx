import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    Check,
    ChevronDown,
    ChevronUp,
    FolderInput,
    Minus,
    Pencil,
    Plus,
    Sparkles,
    Tag,
    Trash2,
    X,
    ZoomIn,
} from 'lucide-react';
import {
    type FocusEvent,
    type FormEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import {
    QuantityStepper,
    RupiahInput,
} from '@/components/admin/numeric-inputs';
import { LiveSyncToast } from '@/components/live-sync-toast';
import { OlaSelect } from '@/components/ola-select';
import { formatRupiah } from '@/components/storefront/product-card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useLiveSync } from '@/hooks/use-live-sync';
import { AdminLayout } from '@/layouts/admin-layout';

type CategoryItem = {
    id: number;
    name: string;
    menusCount: number;
};

type VariantItem = {
    id: number;
    menuId: number;
    size: string;
    price: number;
    stockQty: number;
    isSoldOut: boolean;
};

type MenuItem = {
    id: number;
    categoryId: number;
    categoryName: string;
    name: string;
    imagePath: string | null;
    imageUrl: string | null;
    isActive: boolean;
    variants: VariantItem[];
};

type ToppingItem = {
    id: number;
    name: string;
    price: number;
    imagePath: string | null;
    imageUrl: string | null;
    isActive: boolean;
};

type Props = {
    categories: CategoryItem[];
    menus: MenuItem[];
    toppings: ToppingItem[];
    summary: {
        totalItems: number;
        menuCount: number;
        toppingCount: number;
        lowStockCount: number;
        outOfStockCount: number;
        outOfStockLabel: string;
    };
    lastUpdated: string;
};

type TabKey = 'menus' | 'toppings' | 'categories';
type StockFilter = 'all' | 'low' | 'out';
type ImagePreview = {
    src: string;
    name: string;
    categoryLabel: string;
};

function variantBadge(variant: VariantItem): {
    label: string;
    className: string;
} {
    if (variant.isSoldOut || variant.stockQty === 0) {
        return { label: 'Habis', className: 'is-out' };
    }
    if (variant.stockQty <= 5) {
        return { label: 'Menipis', className: 'is-low' };
    }
    return { label: 'Aman', className: 'is-ok' };
}

function VariantStockControl({
    variant,
    onEditStateChange,
    onLocalMutation,
}: {
    variant: VariantItem;
    onEditStateChange: (variantId: number, isEditing: boolean) => void;
    onLocalMutation: () => void;
}) {
    const [qty, setQty] = useState(variant.stockQty);
    const [saving, setSaving] = useState(false);
    const [focused, setFocused] = useState(false);
    const dirty = qty !== variant.stockQty;
    const isEditing = focused || dirty || saving;

    useEffect(() => {
        onEditStateChange(variant.id, isEditing);
    }, [variant.id, isEditing, onEditStateChange]);

    useEffect(() => {
        return () => {
            onEditStateChange(variant.id, false);
        };
    }, [variant.id, onEditStateChange]);

    function handleBlur(event: FocusEvent<HTMLDivElement>) {
        if (
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
        ) {
            return;
        }
        setFocused(false);
    }

    function cancel() {
        if (saving) return;
        setQty(variant.stockQty);
    }

    function save(nextQty: number) {
        const clamped = Math.max(0, nextQty);
        onLocalMutation();
        setQty(clamped);
        setSaving(true);
        router.patch(
            `/admin/variants/${variant.id}/stock`,
            { stock_qty: clamped, is_sold_out: clamped === 0 },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    }

    return (
        <div
            className="ola-admin-stock-stepper"
            onFocus={() => setFocused(true)}
            onBlur={handleBlur}
        >
            <button
                type="button"
                className="ola-admin-step-btn"
                aria-label={`Kurangi stok ${variant.size}`}
                disabled={saving || qty <= 0}
                onClick={() => setQty((current) => Math.max(0, current - 1))}
            >
                <Minus size={14} />
            </button>
            <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                className="ola-admin-step-input"
                aria-label={`Jumlah stok ${variant.size}`}
                disabled={saving}
                value={qty}
                onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10);
                    setQty(Number.isNaN(parsed) ? 0 : Math.max(0, parsed));
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        cancel();
                        event.currentTarget.blur();
                    } else if (event.key === 'Enter') {
                        event.preventDefault();
                        if (dirty && !saving) {
                            save(qty);
                        }
                    }
                }}
            />
            <button
                type="button"
                className="ola-admin-step-btn"
                aria-label={`Tambah stok ${variant.size}`}
                disabled={saving}
                onClick={() => setQty((current) => current + 1)}
            >
                <Plus size={14} />
            </button>
            {dirty && (
                <>
                    <button
                        type="button"
                        className="ola-admin-step-btn ola-admin-step-save-btn"
                        aria-label="Simpan stok"
                        title="Simpan perubahan stok"
                        disabled={saving}
                        onClick={() => save(qty)}
                    >
                        <Check size={14} />
                    </button>
                    <button
                        type="button"
                        className="ola-admin-step-btn ola-admin-step-cancel-btn"
                        aria-label="Batalkan perubahan stok"
                        title="Batalkan perubahan"
                        disabled={saving}
                        onClick={cancel}
                    >
                        <X size={14} />
                    </button>
                </>
            )}
        </div>
    );
}

export default function AdminStock({
    categories,
    menus,
    toppings,
    summary,
    lastUpdated,
}: Props) {
    const [tab, setTab] = useState<TabKey>('menus');
    const [stockFilter, setStockFilter] = useState<StockFilter>('all');

    // Modals
    const [menuModalOpen, setMenuModalOpen] = useState(false);
    const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);

    const [variantModalOpen, setVariantModalOpen] = useState(false);
    const [variantMenuId, setVariantMenuId] = useState<number | null>(null);
    const [editingVariant, setEditingVariant] = useState<VariantItem | null>(
        null,
    );

    const [toppingModalOpen, setToppingModalOpen] = useState(false);
    const [editingTopping, setEditingTopping] = useState<ToppingItem | null>(
        null,
    );

    const [categoryModalOpen, setCategoryModalOpen] = useState(false);
    const [editingCategory, setEditingCategory] =
        useState<CategoryItem | null>(null);

    const pageErrors = usePage<{ errors?: Record<string, string> }>().props
        .errors;

    const [previewImage, setPreviewImage] = useState<ImagePreview | null>(null);
    const [expandedCategories, setExpandedCategories] = useState<
        Record<number, boolean>
    >({});
    const [blockedCategoryId, setBlockedCategoryId] = useState<number | null>(
        null,
    );
    const [movingMenuId, setMovingMenuId] = useState<number | null>(null);
    const [assignTarget, setAssignTarget] = useState<CategoryItem | null>(null);
    const [selectedAssignMenuIds, setSelectedAssignMenuIds] = useState<
        number[]
    >([]);

    const editingVariantsRef = useRef<Set<number>>(new Set());
    const [editingVariantCount, setEditingVariantCount] = useState(0);

    const handleVariantEditStateChange = useCallback(
        (variantId: number, isEditing: boolean) => {
            const set = editingVariantsRef.current;
            const prevSize = set.size;
            if (isEditing) {
                set.add(variantId);
            } else {
                set.delete(variantId);
            }
            if (set.size !== prevSize) {
                setEditingVariantCount(set.size);
            }
        },
        [],
    );

    const anyModalOpen =
        menuModalOpen ||
        variantModalOpen ||
        toppingModalOpen ||
        categoryModalOpen ||
        previewImage !== null ||
        assignTarget !== null;

    const liveSignature = [
        menus
            .map(
                (menu) =>
                    `${menu.id}@${menu.categoryId}:${menu.isActive ? 1 : 0}:${menu.variants
                        .map(
                            (variant) =>
                                `${variant.id}=${variant.stockQty}/${variant.isSoldOut ? 1 : 0}`,
                        )
                        .join(',')}`,
            )
            .join('|'),
        toppings
            .map((topping) => `${topping.id}:${topping.isActive ? 1 : 0}`)
            .join('|'),
    ].join('::');

    const sync = useLiveSync({
        only: ['categories', 'menus', 'toppings', 'summary', 'lastUpdated'],
        signature: liveSignature,
        intervalMs: 15000,
        enabled: !anyModalOpen && editingVariantCount === 0 && movingMenuId === null,
        changeMessage: {
            title: 'Stok Katalog Diperbarui',
            description: 'Ketersediaan menu atau jumlah stok telah berubah.',
            sound: 'status',
        },
    });

    // Forms
    const menuForm = useForm<{
        category_id: string;
        name: string;
        is_active: boolean;
        image: File | null;
        initial_size: string;
        initial_price: string;
        initial_stock_qty: string;
    }>({
        category_id: categories[0] ? String(categories[0].id) : '',
        name: '',
        is_active: true,
        image: null,
        initial_size: '',
        initial_price: '',
        initial_stock_qty: '',
    });

    const variantForm = useForm({
        size: '',
        price: '',
        stock_qty: '0',
        is_sold_out: false,
    });

    const toppingForm = useForm<{
        name: string;
        price: string;
        is_active: boolean;
        image: File | null;
    }>({
        name: '',
        price: '',
        is_active: true,
        image: null,
    });

    const categoryForm = useForm({
        name: '',
    });

    const assignForm = useForm<{ menu_ids: number[] }>({
        menu_ids: [],
    });

    function toggleCategoryExpand(categoryId: number) {
        setExpandedCategories((prev) => ({
            ...prev,
            [categoryId]: !prev[categoryId],
        }));
    }

    function openAssignModal(category: CategoryItem) {
        assignForm.clearErrors();
        setSelectedAssignMenuIds([]);
        setAssignTarget(category);
    }

    function toggleAssignMenu(menuId: number) {
        setSelectedAssignMenuIds((prev) =>
            prev.includes(menuId)
                ? prev.filter((id) => id !== menuId)
                : [...prev, menuId],
        );
    }

    function submitAssignMenus(event: FormEvent) {
        event.preventDefault();
        if (
            !assignTarget ||
            assignForm.processing ||
            selectedAssignMenuIds.length === 0
        ) {
            return;
        }
        sync.markLocalMutation();
        assignForm.transform(() => ({ menu_ids: selectedAssignMenuIds }));
        assignForm.patch(`/admin/categories/${assignTarget.id}/menus`, {
            preserveScroll: true,
            onSuccess: () => {
                setExpandedCategories((prev) => ({
                    ...prev,
                    [assignTarget.id]: true,
                }));
                setBlockedCategoryId(null);
                setAssignTarget(null);
                setSelectedAssignMenuIds([]);
            },
        });
    }

    function moveMenuToCategory(menu: MenuItem, nextCategoryId: number) {
        if (movingMenuId !== null || nextCategoryId === menu.categoryId) {
            return;
        }
        sync.markLocalMutation();
        setMovingMenuId(menu.id);
        router.patch(
            `/admin/menus/${menu.id}/category`,
            { category_id: nextCategoryId },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setBlockedCategoryId(null);
                },
                onFinish: () => setMovingMenuId(null),
            },
        );
    }

    function openCreateMenu(presetCategoryId?: number) {
        setEditingMenu(null);
        menuForm.clearErrors();
        const defaultCategoryId =
            presetCategoryId !== undefined
                ? String(presetCategoryId)
                : categories[0]
                  ? String(categories[0].id)
                  : '';
        menuForm.setData({
            category_id: defaultCategoryId,
            name: '',
            is_active: true,
            image: null,
            initial_size: 'Regular',
            initial_price: '15000',
            initial_stock_qty: '20',
        });
        setMenuModalOpen(true);
    }

    function openEditMenu(menu: MenuItem) {
        setEditingMenu(menu);
        menuForm.clearErrors();
        menuForm.setData({
            category_id: String(menu.categoryId),
            name: menu.name,
            is_active: menu.isActive,
            image: null,
            initial_size: '',
            initial_price: '',
            initial_stock_qty: '',
        });
        setMenuModalOpen(true);
    }

    function submitMenu(event: FormEvent) {
        event.preventDefault();
        sync.markLocalMutation();
        const url = editingMenu
            ? `/admin/menus/${editingMenu.id}`
            : '/admin/menus';
        menuForm.post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setMenuModalOpen(false),
        });
    }

    function openCreateVariant(menuId: number) {
        setEditingVariant(null);
        setVariantMenuId(menuId);
        variantForm.clearErrors();
        variantForm.setData({
            size: '',
            price: '',
            stock_qty: '10',
            is_sold_out: false,
        });
        setVariantModalOpen(true);
    }

    function openEditVariant(variant: VariantItem) {
        setEditingVariant(variant);
        setVariantMenuId(variant.menuId);
        variantForm.clearErrors();
        variantForm.setData({
            size: variant.size,
            price: String(variant.price),
            stock_qty: String(variant.stockQty),
            is_sold_out: variant.isSoldOut,
        });
        setVariantModalOpen(true);
    }

    function submitVariant(event: FormEvent) {
        event.preventDefault();
        sync.markLocalMutation();
        if (editingVariant) {
            variantForm.patch(`/admin/variants/${editingVariant.id}`, {
                preserveScroll: true,
                onSuccess: () => setVariantModalOpen(false),
            });
            return;
        }
        if (variantMenuId === null) return;
        variantForm.post(`/admin/menus/${variantMenuId}/variants`, {
            preserveScroll: true,
            onSuccess: () => setVariantModalOpen(false),
        });
    }

    function openCreateTopping() {
        setEditingTopping(null);
        toppingForm.clearErrors();
        toppingForm.setData({
            name: '',
            price: '3000',
            is_active: true,
            image: null,
        });
        setToppingModalOpen(true);
    }

    function openEditTopping(topping: ToppingItem) {
        setEditingTopping(topping);
        toppingForm.clearErrors();
        toppingForm.setData({
            name: topping.name,
            price: String(topping.price),
            is_active: topping.isActive,
            image: null,
        });
        setToppingModalOpen(true);
    }

    function submitTopping(event: FormEvent) {
        event.preventDefault();
        sync.markLocalMutation();
        const url = editingTopping
            ? `/admin/toppings/${editingTopping.id}`
            : '/admin/toppings';
        toppingForm.post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setToppingModalOpen(false),
        });
    }

    function openCreateCategory() {
        setEditingCategory(null);
        categoryForm.clearErrors();
        categoryForm.setData({ name: '' });
        setCategoryModalOpen(true);
    }

    function openEditCategory(category: CategoryItem) {
        setEditingCategory(category);
        categoryForm.clearErrors();
        categoryForm.setData({ name: category.name });
        setCategoryModalOpen(true);
    }

    function submitCategory(event: FormEvent) {
        event.preventDefault();
        sync.markLocalMutation();
        if (editingCategory) {
            categoryForm.patch(`/admin/categories/${editingCategory.id}`, {
                preserveScroll: true,
                onSuccess: () => setCategoryModalOpen(false),
            });
            return;
        }
        categoryForm.post('/admin/categories', {
            preserveScroll: true,
            onSuccess: () => setCategoryModalOpen(false),
        });
    }

    function confirmArchive(label: string, url: string) {
        if (
            window.confirm(
                `Arsipkan "${label}"? Riwayat pesanan pelanggan tetap aman dan tidak terpengaruh.`,
            )
        ) {
            sync.markLocalMutation();
            router.delete(url, { preserveScroll: true });
        }
    }

    const filteredMenus = menus.filter((menu) => {
        if (stockFilter === 'all') return true;
        if (stockFilter === 'low') {
            return menu.variants.some(
                (v) => !v.isSoldOut && v.stockQty > 0 && v.stockQty <= 5,
            );
        }
        return menu.variants.some((v) => v.isSoldOut || v.stockQty === 0);
    });

    const updatedLabel = new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(lastUpdated));

    return (
        <AdminLayout active="stock" title="Manajemen Stok">
            <Head title="Manajemen Stok — Admin Ola Toast" />

            {/* Hero PageHeader matching Figma 121:1122 */}
            <section className="ola-admin-hero" aria-labelledby="stock-title">
                <div>
                    <p className="ola-admin-eyebrow">Inventori dapur</p>
                    <h1 id="stock-title" className="ola-admin-title">
                        Manajemen Stok
                    </h1>
                    <p className="ola-admin-subtitle">
                        Kontrol ketersediaan menu, varian, dan topping agar
                        setiap pesanan selalu siap dibuat.
                    </p>
                </div>

                <div className="ola-admin-hero-actions">
                    <button
                        type="button"
                        className="ola-admin-btn-outline"
                        onClick={openCreateCategory}
                    >
                        <Tag size={16} />
                        <span>Tambah Kategori</span>
                    </button>
                    <button
                        type="button"
                        className="ola-admin-btn-outline"
                        onClick={openCreateTopping}
                    >
                        <Sparkles size={16} />
                        <span>Tambah Topping</span>
                    </button>
                    <button
                        type="button"
                        className="ola-admin-btn-primary"
                        onClick={() => openCreateMenu()}
                    >
                        <Plus size={18} />
                        <span>Tambah Menu</span>
                    </button>
                </div>
            </section>

            {/* 3 KPI Summary Cards matching Figma 121:1141 */}
            <section className="ola-admin-kpis" aria-label="Ringkasan stok">
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Total Item</p>
                    <p className="ola-admin-kpi-value">{summary.totalItems}</p>
                    <p className="ola-admin-kpi-meta">
                        {summary.menuCount} menu &amp; {summary.toppingCount}{' '}
                        topping aktif
                    </p>
                </article>
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Stok Menipis</p>
                    <p className="ola-admin-kpi-value">
                        {summary.lowStockCount}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        Varian dengan sisa 1–5 porsi
                    </p>
                </article>
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Stok Habis</p>
                    <p className="ola-admin-kpi-value">
                        {summary.outOfStockCount}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        {summary.outOfStockLabel}
                    </p>
                </article>
            </section>

            {/* Main Catalog Panel */}
            <section
                className={`ola-admin-panel${sync.justUpdated ? ' ola-sync-updated' : ''}`}
            >
                <div className="ola-admin-panel-header">
                    <div>
                        <h2 className="ola-admin-panel-title">
                            {tab === 'menus'
                                ? 'Katalog Menu & Varian'
                                : tab === 'toppings'
                                    ? 'Daftar Topping'
                                    : 'Kategori Menu'}
                        </h2>
                        <p className="ola-admin-panel-meta">
                            Pembaruan terakhir {updatedLabel}. Semua penghapusan
                            menggunakan arsip aman (soft delete).
                        </p>
                    </div>

                    <div className="ola-admin-tabs" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'menus'}
                            className={`ola-admin-tab${tab === 'menus' ? ' is-active' : ''}`}
                            onClick={() => setTab('menus')}
                        >
                            Menu ({menus.length})
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'toppings'}
                            className={`ola-admin-tab${tab === 'toppings' ? ' is-active' : ''}`}
                            onClick={() => setTab('toppings')}
                        >
                            Topping ({toppings.length})
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'categories'}
                            className={`ola-admin-tab${tab === 'categories' ? ' is-active' : ''}`}
                            onClick={() => setTab('categories')}
                        >
                            Kategori ({categories.length})
                        </button>
                    </div>
                </div>

                {tab === 'menus' && (
                    <>
                        <div
                            style={{
                                padding: '14px 26px',
                                borderBottom: '1px solid var(--ola-border)',
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: 8,
                                background: 'var(--ola-cream)',
                            }}
                        >
                            {(
                                [
                                    ['all', 'Semua Menu'],
                                    ['low', 'Stok Menipis'],
                                    ['out', 'Stok Habis'],
                                ] as const
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    className={`ola-admin-tab${stockFilter === key ? ' is-active' : ''}`}
                                    onClick={() => setStockFilter(key)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <div className="ola-admin-menu-list">
                            {filteredMenus.length === 0 && (
                                <p
                                    style={{
                                        padding: '40px 26px',
                                        color: 'var(--ola-muted)',
                                        textAlign: 'center',
                                    }}
                                >
                                    Belum ada menu pada filter ini.
                                </p>
                            )}

                            {filteredMenus.map((menu) => (
                                <article
                                    key={menu.id}
                                    className="ola-admin-menu-item"
                                >
                                    <div className="ola-admin-menu-top">
                                        <div className="ola-admin-menu-info">
                                            <button
                                                type="button"
                                                className="ola-admin-thumb ola-admin-thumb-btn"
                                                title="Klik untuk memperbesar gambar"
                                                aria-label={`Lihat gambar besar ${menu.name}`}
                                                onClick={() =>
                                                    setPreviewImage({
                                                        src:
                                                            menu.imageUrl ||
                                                            '/images/placeholder-toast.svg',
                                                        name: menu.name,
                                                        categoryLabel:
                                                            menu.categoryName,
                                                    })
                                                }
                                            >
                                                <img
                                                    src={
                                                        menu.imageUrl ||
                                                        '/images/placeholder-toast.svg'
                                                    }
                                                    alt={menu.name}
                                                    onError={(event) => {
                                                        event.currentTarget.onerror =
                                                            null;
                                                        event.currentTarget.src =
                                                            '/images/placeholder-toast.svg';
                                                    }}
                                                />
                                                <span
                                                    className="ola-admin-thumb-overlay"
                                                    aria-hidden="true"
                                                >
                                                    <ZoomIn size={18} />
                                                </span>
                                            </button>
                                            <div>
                                                <h3 className="ola-admin-menu-name">
                                                    {menu.name}
                                                </h3>
                                                <p className="ola-admin-menu-sub">
                                                    {menu.categoryName} ·{' '}
                                                    {menu.variants.length}{' '}
                                                    varian
                                                </p>
                                            </div>
                                        </div>

                                        <div className="ola-admin-row-actions">
                                            <button
                                                type="button"
                                                className={`ola-admin-toggle${menu.isActive ? ' is-on' : ' is-off'}`}
                                                onClick={() => {
                                                    sync.markLocalMutation();
                                                    router.patch(
                                                        `/admin/menus/${menu.id}/availability`,
                                                        {
                                                            is_active:
                                                                !menu.isActive,
                                                        },
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    );
                                                }}
                                            >
                                                {menu.isActive
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </button>
                                            <button
                                                type="button"
                                                className="ola-admin-btn-outline ola-admin-add-variant-btn"
                                                onClick={() =>
                                                    openCreateVariant(menu.id)
                                                }
                                            >
                                                <Plus size={14} />
                                                <span>Varian</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="ola-admin-step-btn ola-admin-icon-btn"
                                                aria-label={`Edit ${menu.name}`}
                                                onClick={() =>
                                                    openEditMenu(menu)
                                                }
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                className="ola-admin-step-btn ola-admin-icon-btn is-danger"
                                                aria-label={`Arsipkan ${menu.name}`}
                                                onClick={() =>
                                                    confirmArchive(
                                                        menu.name,
                                                        `/admin/menus/${menu.id}`,
                                                    )
                                                }
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    {menu.variants.length > 0 && (
                                        <div className="ola-admin-variants">
                                            {menu.variants.map((variant) => {
                                                const badge =
                                                    variantBadge(variant);
                                                return (
                                                    <div
                                                        key={variant.id}
                                                        className="ola-admin-variant-row"
                                                    >
                                                        <div className="ola-admin-variant-lead">
                                                            <span className="ola-admin-variant-size">
                                                                {variant.size}
                                                            </span>
                                                            <span className="ola-admin-variant-price">
                                                                {formatRupiah(
                                                                    variant.price,
                                                                )}
                                                            </span>
                                                        </div>
                                                        <div className="ola-admin-variant-controls">
                                                            <VariantStockControl
                                                                key={`${variant.id}-${variant.stockQty}`}
                                                                variant={
                                                                    variant
                                                                }
                                                                onEditStateChange={
                                                                    handleVariantEditStateChange
                                                                }
                                                                onLocalMutation={
                                                                    sync.markLocalMutation
                                                                }
                                                            />
                                                            <span
                                                                className={`ola-admin-badge ola-admin-variant-status ${badge.className}`}
                                                            >
                                                                {badge.label}
                                                            </span>
                                                            <div className="ola-admin-row-actions ola-admin-variant-actions">
                                                                <button
                                                                    type="button"
                                                                    className="ola-admin-step-btn ola-admin-icon-btn"
                                                                    aria-label={`Edit varian ${variant.size}`}
                                                                    onClick={() =>
                                                                        openEditVariant(
                                                                            variant,
                                                                        )
                                                                    }
                                                                >
                                                                    <Pencil
                                                                        size={
                                                                            13
                                                                        }
                                                                    />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="ola-admin-step-btn ola-admin-icon-btn is-danger"
                                                                    aria-label={`Arsipkan varian ${variant.size}`}
                                                                    onClick={() =>
                                                                        confirmArchive(
                                                                            `${menu.name} (${variant.size})`,
                                                                            `/admin/variants/${variant.id}`,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2
                                                                        size={
                                                                            13
                                                                        }
                                                                    />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </article>
                            ))}
                        </div>
                    </>
                )}

                {tab === 'toppings' && (
                    <div>
                        {toppings.length === 0 && (
                            <p
                                style={{
                                    padding: '40px 26px',
                                    color: 'var(--ola-muted)',
                                    textAlign: 'center',
                                }}
                            >
                                Belum ada topping terdaftar.
                            </p>
                        )}
                        {toppings.map((topping) => (
                            <div key={topping.id} className="ola-admin-list-row">
                                <button
                                    type="button"
                                    className="ola-admin-thumb ola-admin-thumb-btn"
                                    title="Klik untuk memperbesar gambar"
                                    aria-label={`Lihat gambar besar ${topping.name}`}
                                    onClick={() =>
                                        setPreviewImage({
                                            src:
                                                topping.imageUrl ||
                                                '/images/placeholder-toast.svg',
                                            name: topping.name,
                                            categoryLabel: 'Topping tambahan',
                                        })
                                    }
                                >
                                    <img
                                        src={
                                            topping.imageUrl ||
                                            '/images/placeholder-toast.svg'
                                        }
                                        alt={topping.name}
                                        onError={(event) => {
                                            event.currentTarget.onerror = null;
                                            event.currentTarget.src =
                                                '/images/placeholder-toast.svg';
                                        }}
                                    />
                                    <span
                                        className="ola-admin-thumb-overlay"
                                        aria-hidden="true"
                                    >
                                        <ZoomIn size={18} />
                                    </span>
                                </button>
                                <div>
                                    <p className="ola-admin-menu-name">
                                        {topping.name}
                                    </p>
                                    <p className="ola-admin-menu-sub">
                                        Topping tambahan
                                    </p>
                                </div>
                                <strong>{formatRupiah(topping.price)}</strong>
                                <div>
                                    <button
                                        type="button"
                                        className={`ola-admin-toggle${topping.isActive ? ' is-on' : ' is-off'}`}
                                        onClick={() => {
                                            sync.markLocalMutation();
                                            router.patch(
                                                `/admin/toppings/${topping.id}/availability`,
                                                {
                                                    is_active:
                                                        !topping.isActive,
                                                },
                                                { preserveScroll: true },
                                            );
                                        }}
                                    >
                                        {topping.isActive
                                            ? 'Aktif'
                                            : 'Nonaktif'}
                                    </button>
                                </div>
                                <div className="ola-admin-row-actions">
                                    <button
                                        type="button"
                                        className="ola-admin-step-btn ola-admin-icon-btn"
                                        aria-label={`Edit ${topping.name}`}
                                        onClick={() => openEditTopping(topping)}
                                    >
                                        <Pencil size={14} />
                                    </button>
                                    <button
                                        type="button"
                                        className="ola-admin-step-btn ola-admin-icon-btn is-danger"
                                        aria-label={`Arsipkan ${topping.name}`}
                                        onClick={() =>
                                            confirmArchive(
                                                topping.name,
                                                `/admin/toppings/${topping.id}`,
                                            )
                                        }
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {tab === 'categories' && (
                    <div>
                        {pageErrors?.category && (
                            <div
                                className="ola-admin-category-alert"
                                role="alert"
                            >
                                <AlertCircle size={16} />
                                <span>{pageErrors.category}</span>
                            </div>
                        )}
                        {categories.length === 0 && (
                            <p
                                style={{
                                    padding: '40px 26px',
                                    color: 'var(--ola-muted)',
                                    textAlign: 'center',
                                }}
                            >
                                Belum ada kategori terdaftar.
                            </p>
                        )}
                        {categories.map((category) => {
                            const categoryMenus = menus.filter(
                                (menu) => menu.categoryId === category.id,
                            );
                            const isExpanded = Boolean(
                                expandedCategories[category.id],
                            );
                            const hasMenus = category.menusCount > 0;
                            const hasOtherMenus = menus.some(
                                (menu) => menu.categoryId !== category.id,
                            );
                            const showBlockedNote =
                                blockedCategoryId === category.id && hasMenus;

                            return (
                                <div
                                    key={category.id}
                                    className="ola-admin-category-card"
                                >
                                    <div className="ola-admin-category-row">
                                        <button
                                            type="button"
                                            className="ola-admin-category-toggle"
                                            aria-expanded={isExpanded}
                                            aria-controls={`category-panel-${category.id}`}
                                            onClick={() =>
                                                toggleCategoryExpand(
                                                    category.id,
                                                )
                                            }
                                        >
                                            <div
                                                className="ola-admin-thumb"
                                                style={{
                                                    width: 44,
                                                    height: 44,
                                                }}
                                            >
                                                <Tag size={18} />
                                            </div>
                                            <div className="ola-admin-category-title-wrap">
                                                <strong className="ola-admin-category-name">
                                                    {category.name}
                                                </strong>
                                            </div>
                                            <span
                                                className={`ola-admin-category-count-pill${isExpanded ? ' is-open' : ''}`}
                                            >
                                                <span>
                                                    {category.menusCount} menu
                                                </span>
                                                {isExpanded ? (
                                                    <ChevronUp size={14} />
                                                ) : (
                                                    <ChevronDown size={14} />
                                                )}
                                            </span>
                                        </button>

                                        <div className="ola-admin-row-actions ola-admin-category-actions">
                                            <button
                                                type="button"
                                                className="ola-admin-step-btn ola-admin-icon-btn"
                                                aria-label={`Edit kategori ${category.name}`}
                                                onClick={() =>
                                                    openEditCategory(category)
                                                }
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                className={`ola-admin-step-btn ola-admin-icon-btn is-danger${hasMenus ? ' is-blocked' : ''}`}
                                                aria-label={`Arsipkan kategori ${category.name}`}
                                                aria-disabled={hasMenus}
                                                title={
                                                    hasMenus
                                                        ? `Tidak dapat dihapus: masih ada ${category.menusCount} menu. Pindahkan atau arsipkan terlebih dahulu.`
                                                        : `Arsipkan kategori ${category.name}`
                                                }
                                                onClick={() => {
                                                    if (hasMenus) {
                                                        setBlockedCategoryId(
                                                            category.id,
                                                        );
                                                        setExpandedCategories(
                                                            (prev) => ({
                                                                ...prev,
                                                                [category.id]: true,
                                                            }),
                                                        );
                                                        return;
                                                    }
                                                    setBlockedCategoryId(null);
                                                    confirmArchive(
                                                        category.name,
                                                        `/admin/categories/${category.id}`,
                                                    );
                                                }}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    {showBlockedNote && (
                                        <div
                                            className="ola-admin-category-warning"
                                            role="alert"
                                        >
                                            <AlertCircle size={15} />
                                            <span>
                                                Pindahkan atau arsipkan semua
                                                menu di kategori ini terlebih
                                                dahulu sebelum menghapus
                                                kategori.
                                            </span>
                                            <button
                                                type="button"
                                                className="ola-admin-category-warning-close"
                                                aria-label="Tutup peringatan"
                                                onClick={() =>
                                                    setBlockedCategoryId(null)
                                                }
                                            >
                                                <X size={13} />
                                            </button>
                                        </div>
                                    )}

                                    {isExpanded && (
                                        <div
                                            id={`category-panel-${category.id}`}
                                            className="ola-admin-category-panel"
                                        >
                                            <div className="ola-admin-category-panel-head">
                                                <span className="ola-admin-category-panel-label">
                                                    {categoryMenus.length > 0
                                                        ? `${categoryMenus.length} menu dalam kategori ini`
                                                        : 'Kategori belum memiliki menu'}
                                                </span>
                                                <div className="ola-admin-category-panel-actions">
                                                    <button
                                                        type="button"
                                                        className="ola-admin-btn-outline ola-admin-category-quick-btn"
                                                        disabled={
                                                            !hasOtherMenus
                                                        }
                                                        title={
                                                            hasOtherMenus
                                                                ? 'Pilih menu dari kategori lain untuk dipindahkan ke sini'
                                                                : 'Tidak ada menu di kategori lain'
                                                        }
                                                        onClick={() =>
                                                            openAssignModal(
                                                                category,
                                                            )
                                                        }
                                                    >
                                                        <FolderInput
                                                            size={14}
                                                        />
                                                        <span>
                                                            Pindahkan Menu ke
                                                            Sini
                                                        </span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="ola-admin-btn-primary ola-admin-category-quick-btn is-primary"
                                                        onClick={() =>
                                                            openCreateMenu(
                                                                category.id,
                                                            )
                                                        }
                                                    >
                                                        <Plus size={14} />
                                                        <span>
                                                            Tambah Menu Baru
                                                        </span>
                                                    </button>
                                                </div>
                                            </div>

                                            {categoryMenus.length === 0 ? (
                                                <div className="ola-admin-category-empty">
                                                    <p>
                                                        Belum ada menu di
                                                        kategori{' '}
                                                        <strong>
                                                            {category.name}
                                                        </strong>
                                                        .
                                                    </p>
                                                    <div className="ola-admin-category-panel-actions">
                                                        {hasOtherMenus && (
                                                            <button
                                                                type="button"
                                                                className="ola-admin-btn-outline ola-admin-category-quick-btn"
                                                                onClick={() =>
                                                                    openAssignModal(
                                                                        category,
                                                                    )
                                                                }
                                                            >
                                                                <FolderInput
                                                                    size={14}
                                                                />
                                                                <span>
                                                                    Masukkan
                                                                    Menu yang
                                                                    Ada
                                                                </span>
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="ola-admin-btn-outline ola-admin-category-quick-btn"
                                                            onClick={() =>
                                                                openCreateMenu(
                                                                    category.id,
                                                                )
                                                            }
                                                        >
                                                            <Plus size={14} />
                                                            <span>
                                                                Buat Menu Baru
                                                            </span>
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="ola-admin-category-menu-list">
                                                    {categoryMenus.map(
                                                        (menu) => {
                                                            const isMoving =
                                                                movingMenuId ===
                                                                menu.id;
                                                            return (
                                                                <div
                                                                    key={
                                                                        menu.id
                                                                    }
                                                                    className="ola-admin-category-menu-item"
                                                                >
                                                                    <div className="ola-admin-category-menu-info">
                                                                        <button
                                                                            type="button"
                                                                            className="ola-admin-thumb ola-admin-thumb-btn ola-admin-thumb-sm"
                                                                            title="Klik untuk memperbesar gambar"
                                                                            aria-label={`Lihat gambar besar ${menu.name}`}
                                                                            onClick={() =>
                                                                                setPreviewImage(
                                                                                    {
                                                                                        src:
                                                                                            menu.imageUrl ||
                                                                                            '/images/placeholder-toast.svg',
                                                                                        name: menu.name,
                                                                                        categoryLabel:
                                                                                            menu.categoryName,
                                                                                    },
                                                                                )
                                                                            }
                                                                        >
                                                                            <img
                                                                                src={
                                                                                    menu.imageUrl ||
                                                                                    '/images/placeholder-toast.svg'
                                                                                }
                                                                                alt={
                                                                                    menu.name
                                                                                }
                                                                                onError={(
                                                                                    event,
                                                                                ) => {
                                                                                    event.currentTarget.onerror =
                                                                                        null;
                                                                                    event.currentTarget.src =
                                                                                        '/images/placeholder-toast.svg';
                                                                                }}
                                                                            />
                                                                            <span
                                                                                className="ola-admin-thumb-overlay"
                                                                                aria-hidden="true"
                                                                            >
                                                                                <ZoomIn
                                                                                    size={
                                                                                        14
                                                                                    }
                                                                                />
                                                                            </span>
                                                                        </button>
                                                                        <div className="ola-admin-category-menu-meta">
                                                                            <strong className="ola-admin-category-menu-name">
                                                                                {
                                                                                    menu.name
                                                                                }
                                                                            </strong>
                                                                            <div className="ola-admin-category-menu-sub">
                                                                                <span>
                                                                                    {
                                                                                        menu
                                                                                            .variants
                                                                                            .length
                                                                                    }{' '}
                                                                                    varian
                                                                                </span>
                                                                                <span
                                                                                    className={`ola-admin-badge ola-admin-category-status ${menu.isActive ? 'is-ok' : 'is-muted'}`}
                                                                                >
                                                                                    {menu.isActive
                                                                                        ? 'Aktif'
                                                                                        : 'Nonaktif'}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    <div className="ola-admin-category-move">
                                                                        {isMoving && (
                                                                            <span className="ola-admin-category-moving">
                                                                                Memindahkan...
                                                                            </span>
                                                                        )}
                                                                        <div className="ola-admin-category-select">
                                                                            <OlaSelect
                                                                                ariaLabel={`Pindahkan kategori ${menu.name}`}
                                                                                value={String(
                                                                                    menu.categoryId,
                                                                                )}
                                                                                disabled={
                                                                                    isMoving
                                                                                }
                                                                                onValueChange={(
                                                                                    value,
                                                                                ) => {
                                                                                    const nextId =
                                                                                        Number.parseInt(
                                                                                            value,
                                                                                            10,
                                                                                        );
                                                                                    if (
                                                                                        !Number.isNaN(
                                                                                            nextId,
                                                                                        )
                                                                                    ) {
                                                                                        moveMenuToCategory(
                                                                                            menu,
                                                                                            nextId,
                                                                                        );
                                                                                    }
                                                                                }}
                                                                                options={categories.map(
                                                                                    (
                                                                                        cat,
                                                                                    ) => ({
                                                                                        value: String(
                                                                                            cat.id,
                                                                                        ),
                                                                                        label:
                                                                                            cat.id ===
                                                                                            menu.categoryId
                                                                                                ? `Kategori: ${cat.name}`
                                                                                                : `Pindah ke ${cat.name}`,
                                                                                    }),
                                                                                )}
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        },
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Menu Dialog */}
            <Dialog open={menuModalOpen} onOpenChange={setMenuModalOpen}>
                <DialogContent className="ola-admin-dialog">
                    <DialogHeader>
                        <DialogTitle>
                            {editingMenu ? 'Edit Menu' : 'Tambah Menu Baru'}
                        </DialogTitle>
                        <DialogDescription>
                            Kelola detail menu roti bakar dan foto produk.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitMenu} className="flex flex-col gap-4">
                        <div className="ola-admin-field">
                            <label htmlFor="menu-category">Kategori</label>
                            <OlaSelect
                                id="menu-category"
                                value={menuForm.data.category_id}
                                onValueChange={(value) =>
                                    menuForm.setData('category_id', value)
                                }
                                placeholder="Pilih kategori"
                                options={categories.map((cat) => ({
                                    value: String(cat.id),
                                    label: cat.name,
                                }))}
                            />
                            {menuForm.errors.category_id && (
                                <p className="ola-admin-error">
                                    {menuForm.errors.category_id}
                                </p>
                            )}
                        </div>

                        <div className="ola-admin-field">
                            <label htmlFor="menu-name">Nama Menu</label>
                            <input
                                id="menu-name"
                                type="text"
                                className="ola-admin-input"
                                value={menuForm.data.name}
                                onChange={(e) =>
                                    menuForm.setData('name', e.target.value)
                                }
                                required
                            />
                            {menuForm.errors.name && (
                                <p className="ola-admin-error">
                                    {menuForm.errors.name}
                                </p>
                            )}
                        </div>

                        <div className="ola-admin-field">
                            <label htmlFor="menu-image">
                                Foto Menu (opsional, maks. 2MB)
                            </label>
                            <input
                                id="menu-image"
                                type="file"
                                accept="image/*"
                                className="ola-admin-input"
                                onChange={(e) =>
                                    menuForm.setData(
                                        'image',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                            />
                            {menuForm.errors.image && (
                                <p className="ola-admin-error">
                                    {menuForm.errors.image}
                                </p>
                            )}
                        </div>

                        {!editingMenu && (
                            <div className="ola-admin-form-grid-3">
                                <div className="ola-admin-field">
                                    <label htmlFor="init-size">
                                        Ukuran Awal
                                    </label>
                                    <input
                                        id="init-size"
                                        type="text"
                                        className="ola-admin-input"
                                        value={menuForm.data.initial_size}
                                        onChange={(e) =>
                                            menuForm.setData(
                                                'initial_size',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="ola-admin-field">
                                    <label htmlFor="init-price">
                                        Harga (Rp)
                                    </label>
                                    <RupiahInput
                                        id="init-price"
                                        value={menuForm.data.initial_price}
                                        onChange={(nextValue) =>
                                            menuForm.setData(
                                                'initial_price',
                                                nextValue,
                                            )
                                        }
                                    />
                                </div>
                                <div className="ola-admin-field">
                                    <label htmlFor="init-stock">Stok</label>
                                    <QuantityStepper
                                        id="init-stock"
                                        min={0}
                                        value={
                                            Number.parseInt(
                                                menuForm.data.initial_stock_qty,
                                                10,
                                            ) || 0
                                        }
                                        onChange={(nextValue) =>
                                            menuForm.setData(
                                                'initial_stock_qty',
                                                String(nextValue),
                                            )
                                        }
                                        ariaLabel="Stok awal"
                                        decrementLabel="Kurangi stok awal"
                                        incrementLabel="Tambah stok awal"
                                    />
                                </div>
                            </div>
                        )}

                        <label
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                fontSize: 13.5,
                                fontWeight: 600,
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={menuForm.data.is_active}
                                onChange={(e) =>
                                    menuForm.setData(
                                        'is_active',
                                        e.target.checked,
                                    )
                                }
                            />
                            Tampilkan menu di katalog pelanggan
                        </label>

                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            disabled={menuForm.processing}
                        >
                            {menuForm.processing
                                ? 'Menyimpan...'
                                : editingMenu
                                    ? 'Simpan Perubahan'
                                    : 'Tambah Menu'}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Variant Dialog */}
            <Dialog open={variantModalOpen} onOpenChange={setVariantModalOpen}>
                <DialogContent className="ola-admin-dialog">
                    <DialogHeader>
                        <DialogTitle>
                            {editingVariant ? 'Edit Varian' : 'Tambah Varian'}
                        </DialogTitle>
                        <DialogDescription>
                            Atur ukuran, harga, dan stok porsi varian menu.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={submitVariant}
                        className="flex flex-col gap-4"
                    >
                        <div className="ola-admin-field">
                            <label htmlFor="variant-size">Ukuran</label>
                            <input
                                id="variant-size"
                                type="text"
                                className="ola-admin-input"
                                placeholder="Contoh: Regular, Large, Half"
                                value={variantForm.data.size}
                                onChange={(e) =>
                                    variantForm.setData('size', e.target.value)
                                }
                                required
                            />
                            {variantForm.errors.size && (
                                <p className="ola-admin-error">
                                    {variantForm.errors.size}
                                </p>
                            )}
                        </div>
                        <div className="ola-admin-form-grid-2">
                            <div className="ola-admin-field">
                                <label htmlFor="variant-price">
                                    Harga (Rp)
                                </label>
                                <RupiahInput
                                    id="variant-price"
                                    value={variantForm.data.price}
                                    onChange={(nextValue) =>
                                        variantForm.setData('price', nextValue)
                                    }
                                    required
                                />
                                {variantForm.errors.price && (
                                    <p className="ola-admin-error">
                                        {variantForm.errors.price}
                                    </p>
                                )}
                            </div>
                            <div className="ola-admin-field">
                                <label htmlFor="variant-stock">Stok</label>
                                <QuantityStepper
                                    id="variant-stock"
                                    min={0}
                                    value={
                                        Number.parseInt(
                                            variantForm.data.stock_qty,
                                            10,
                                        ) || 0
                                    }
                                    onChange={(nextValue) =>
                                        variantForm.setData(
                                            'stock_qty',
                                            String(nextValue),
                                        )
                                    }
                                    ariaLabel="Stok varian"
                                    decrementLabel="Kurangi stok varian"
                                    incrementLabel="Tambah stok varian"
                                />
                                {variantForm.errors.stock_qty && (
                                    <p className="ola-admin-error">
                                        {variantForm.errors.stock_qty}
                                    </p>
                                )}
                            </div>
                        </div>
                        <label
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                fontSize: 13.5,
                                fontWeight: 600,
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={variantForm.data.is_sold_out}
                                onChange={(e) =>
                                    variantForm.setData(
                                        'is_sold_out',
                                        e.target.checked,
                                    )
                                }
                            />
                            Tandai habis (sold out)
                        </label>
                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            disabled={variantForm.processing}
                        >
                            {variantForm.processing
                                ? 'Menyimpan...'
                                : 'Simpan Varian'}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Topping Dialog */}
            <Dialog open={toppingModalOpen} onOpenChange={setToppingModalOpen}>
                <DialogContent className="ola-admin-dialog">
                    <DialogHeader>
                        <DialogTitle>
                            {editingTopping ? 'Edit Topping' : 'Tambah Topping'}
                        </DialogTitle>
                        <DialogDescription>
                            Kelola topping tambahan dan harganya.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={submitTopping}
                        className="flex flex-col gap-4"
                    >
                        <div className="ola-admin-field">
                            <label htmlFor="topping-name">Nama Topping</label>
                            <input
                                id="topping-name"
                                type="text"
                                className="ola-admin-input"
                                value={toppingForm.data.name}
                                onChange={(e) =>
                                    toppingForm.setData('name', e.target.value)
                                }
                                required
                            />
                            {toppingForm.errors.name && (
                                <p className="ola-admin-error">
                                    {toppingForm.errors.name}
                                </p>
                            )}
                        </div>
                        <div className="ola-admin-field">
                            <label htmlFor="topping-price">Harga (Rp)</label>
                            <RupiahInput
                                id="topping-price"
                                value={toppingForm.data.price}
                                onChange={(nextValue) =>
                                    toppingForm.setData('price', nextValue)
                                }
                                required
                            />
                            {toppingForm.errors.price && (
                                <p className="ola-admin-error">
                                    {toppingForm.errors.price}
                                </p>
                            )}
                        </div>
                        <div className="ola-admin-field">
                            <label htmlFor="topping-image">
                                Foto Topping (opsional)
                            </label>
                            <input
                                id="topping-image"
                                type="file"
                                accept="image/*"
                                className="ola-admin-input"
                                onChange={(e) =>
                                    toppingForm.setData(
                                        'image',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                            />
                        </div>
                        <label
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                fontSize: 13.5,
                                fontWeight: 600,
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={toppingForm.data.is_active}
                                onChange={(e) =>
                                    toppingForm.setData(
                                        'is_active',
                                        e.target.checked,
                                    )
                                }
                            />
                            Topping aktif untuk dipilih
                        </label>
                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            disabled={toppingForm.processing}
                        >
                            {toppingForm.processing
                                ? 'Menyimpan...'
                                : 'Simpan Topping'}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Category Dialog */}
            <Dialog
                open={categoryModalOpen}
                onOpenChange={setCategoryModalOpen}
            >
                <DialogContent className="ola-admin-dialog">
                    <DialogHeader>
                        <DialogTitle>
                            {editingCategory
                                ? 'Edit Kategori'
                                : 'Tambah Kategori'}
                        </DialogTitle>
                        <DialogDescription>
                            Kelompokkan menu roti bakar berdasarkan kategori.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={submitCategory}
                        className="flex flex-col gap-4"
                    >
                        <div className="ola-admin-field">
                            <label htmlFor="category-name">Nama Kategori</label>
                            <input
                                id="category-name"
                                type="text"
                                className="ola-admin-input"
                                value={categoryForm.data.name}
                                onChange={(e) =>
                                    categoryForm.setData('name', e.target.value)
                                }
                                required
                            />
                            {categoryForm.errors.name && (
                                <p className="ola-admin-error">
                                    {categoryForm.errors.name}
                                </p>
                            )}
                        </div>
                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            disabled={categoryForm.processing}
                        >
                            {categoryForm.processing
                                ? 'Menyimpan...'
                                : 'Simpan Kategori'}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>
            {/* Assign Menus to Category Dialog */}
            <Dialog
                open={assignTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setAssignTarget(null);
                        setSelectedAssignMenuIds([]);
                    }
                }}
            >
                <DialogContent className="ola-admin-dialog ola-admin-assign-dialog">
                    <DialogHeader>
                        <DialogTitle>
                            Pindahkan Menu ke {assignTarget?.name}
                        </DialogTitle>
                        <DialogDescription>
                            Centang menu dari kategori lain yang ingin
                            dipindahkan sekaligus ke kategori ini.
                        </DialogDescription>
                    </DialogHeader>

                    {assignTarget &&
                        (() => {
                            const candidates = menus.filter(
                                (menu) => menu.categoryId !== assignTarget.id,
                            );
                            const grouped = candidates.reduce<
                                { categoryName: string; items: MenuItem[] }[]
                            >((acc, menu) => {
                                const group = acc.find(
                                    (g) => g.categoryName === menu.categoryName,
                                );
                                if (group) {
                                    group.items.push(menu);
                                } else {
                                    acc.push({
                                        categoryName: menu.categoryName,
                                        items: [menu],
                                    });
                                }
                                return acc;
                            }, []);

                            return (
                                <form
                                    onSubmit={submitAssignMenus}
                                    className="flex flex-col gap-3"
                                >
                                    {candidates.length === 0 ? (
                                        <p className="ola-admin-assign-empty">
                                            Semua menu aktif sudah berada di
                                            kategori{' '}
                                            <strong>{assignTarget.name}</strong>
                                            .
                                        </p>
                                    ) : (
                                        <>
                                            <div className="ola-admin-assign-toolbar">
                                                <span className="ola-admin-assign-count">
                                                    {selectedAssignMenuIds.length}{' '}
                                                    dari {candidates.length}{' '}
                                                    menu dipilih
                                                </span>
                                                <div className="ola-admin-assign-toolbar-actions">
                                                    <button
                                                        type="button"
                                                        className="ola-admin-assign-link"
                                                        onClick={() =>
                                                            setSelectedAssignMenuIds(
                                                                candidates.map(
                                                                    (m) => m.id,
                                                                ),
                                                            )
                                                        }
                                                    >
                                                        Pilih Semua
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="ola-admin-assign-link"
                                                        disabled={
                                                            selectedAssignMenuIds.length ===
                                                            0
                                                        }
                                                        onClick={() =>
                                                            setSelectedAssignMenuIds(
                                                                [],
                                                            )
                                                        }
                                                    >
                                                        Bersihkan
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="ola-admin-assign-list">
                                                {grouped.map((group) => (
                                                    <div
                                                        key={group.categoryName}
                                                        className="ola-admin-assign-group"
                                                    >
                                                        <p className="ola-admin-assign-group-title">
                                                            {group.categoryName}
                                                        </p>
                                                        {group.items.map(
                                                            (menu) => {
                                                                const checked =
                                                                    selectedAssignMenuIds.includes(
                                                                        menu.id,
                                                                    );
                                                                return (
                                                                    <label
                                                                        key={
                                                                            menu.id
                                                                        }
                                                                        className={`ola-admin-assign-item${checked ? ' is-selected' : ''}`}
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={
                                                                                checked
                                                                            }
                                                                            onChange={() =>
                                                                                toggleAssignMenu(
                                                                                    menu.id,
                                                                                )
                                                                            }
                                                                        />
                                                                        <span className="ola-admin-thumb ola-admin-thumb-xs">
                                                                            <img
                                                                                src={
                                                                                    menu.imageUrl ||
                                                                                    '/images/placeholder-toast.svg'
                                                                                }
                                                                                alt=""
                                                                                onError={(
                                                                                    event,
                                                                                ) => {
                                                                                    event.currentTarget.onerror =
                                                                                        null;
                                                                                    event.currentTarget.src =
                                                                                        '/images/placeholder-toast.svg';
                                                                                }}
                                                                            />
                                                                        </span>
                                                                        <span className="ola-admin-assign-item-text">
                                                                            <strong>
                                                                                {
                                                                                    menu.name
                                                                                }
                                                                            </strong>
                                                                            <small>
                                                                                {
                                                                                    menu
                                                                                        .variants
                                                                                        .length
                                                                                }{' '}
                                                                                varian
                                                                            </small>
                                                                        </span>
                                                                    </label>
                                                                );
                                                            },
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    )}

                                    {assignForm.errors.menu_ids && (
                                        <p className="ola-admin-error">
                                            {assignForm.errors.menu_ids}
                                        </p>
                                    )}

                                    <div className="ola-admin-assign-footer">
                                        <button
                                            type="button"
                                            className="ola-admin-btn-outline"
                                            disabled={assignForm.processing}
                                            onClick={() => {
                                                setAssignTarget(null);
                                                setSelectedAssignMenuIds([]);
                                            }}
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            className="ola-admin-btn-primary"
                                            disabled={
                                                assignForm.processing ||
                                                selectedAssignMenuIds.length ===
                                                    0
                                            }
                                        >
                                            {assignForm.processing
                                                ? 'Memindahkan...'
                                                : `Pindahkan (${selectedAssignMenuIds.length})`}
                                        </button>
                                    </div>
                                </form>
                            );
                        })()}
                </DialogContent>
            </Dialog>

            {/* Image Preview Lightbox */}
            <Dialog
                open={previewImage !== null}
                onOpenChange={(open) => !open && setPreviewImage(null)}
            >
                <DialogContent className="ola-admin-dialog ola-admin-lightbox-dialog">
                    <DialogHeader>
                        <DialogTitle>{previewImage?.name}</DialogTitle>
                        <DialogDescription>
                            {previewImage?.categoryLabel}
                        </DialogDescription>
                    </DialogHeader>
                    {previewImage && (
                        <div className="ola-admin-lightbox-frame">
                            <img
                                src={previewImage.src}
                                alt={previewImage.name}
                                className="ola-admin-lightbox-img"
                                onError={(event) => {
                                    event.currentTarget.onerror = null;
                                    event.currentTarget.src =
                                        '/images/placeholder-toast.svg';
                                }}
                            />
                        </div>
                    )}
                </DialogContent>
            </Dialog>
            <LiveSyncToast
                notice={sync.notice}
                onDismiss={sync.dismissToast}
            />
        </AdminLayout>
    );
}
