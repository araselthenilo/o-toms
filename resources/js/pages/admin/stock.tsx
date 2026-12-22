import { Head, router, useForm } from '@inertiajs/react';
import {
    Check,
    Minus,
    Package,
    Pencil,
    Plus,
    Sparkles,
    Tag,
    Trash2,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { OlaSelect } from '@/components/ola-select';
import { formatRupiah } from '@/components/storefront/product-card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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

function VariantStockControl({ variant }: { variant: VariantItem }) {
    const [qty, setQty] = useState(variant.stockQty);
    const [saving, setSaving] = useState(false);
    const dirty = qty !== variant.stockQty;

    function save(nextQty: number) {
        const clamped = Math.max(0, nextQty);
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
        <div className="ola-admin-stock-stepper">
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
                min={0}
                className="ola-admin-step-input"
                aria-label={`Jumlah stok ${variant.size}`}
                value={qty}
                onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10);
                    setQty(Number.isNaN(parsed) ? 0 : Math.max(0, parsed));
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
                <button
                    type="button"
                    className="ola-admin-step-btn"
                    aria-label="Simpan stok"
                    title="Simpan perubahan stok"
                    disabled={saving}
                    onClick={() => save(qty)}
                    style={{
                        background: 'var(--ola-brown)',
                        color: 'var(--ola-cream)',
                        borderColor: 'var(--ola-brown)',
                    }}
                >
                    <Check size={14} />
                </button>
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

    function openCreateMenu() {
        setEditingMenu(null);
        menuForm.clearErrors();
        menuForm.setData({
            category_id: categories[0] ? String(categories[0].id) : '',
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
                        <span>Kategori</span>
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
                        onClick={openCreateMenu}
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
            <section className="ola-admin-panel">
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
                                            <div className="ola-admin-thumb">
                                                {menu.imageUrl ? (
                                                    <img
                                                        src={menu.imageUrl}
                                                        alt={menu.name}
                                                        onError={(event) => {
                                                            event.currentTarget.onerror =
                                                                null;
                                                            event.currentTarget.src =
                                                                '/images/placeholder-toast.svg';
                                                        }}
                                                    />
                                                ) : (
                                                    <img
                                                        src="/images/placeholder-toast.svg"
                                                        alt={menu.name}
                                                    />
                                                )}
                                            </div>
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
                                                onClick={() =>
                                                    router.patch(
                                                        `/admin/menus/${menu.id}/availability`,
                                                        {
                                                            is_active:
                                                                !menu.isActive,
                                                        },
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                {menu.isActive
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </button>
                                            <button
                                                type="button"
                                                className="ola-admin-btn-outline"
                                                style={{
                                                    minHeight: 34,
                                                    padding: '0 12px',
                                                    fontSize: 12.5,
                                                }}
                                                onClick={() =>
                                                    openCreateVariant(menu.id)
                                                }
                                            >
                                                <Plus size={14} />
                                                <span>Varian</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="ola-admin-step-btn"
                                                aria-label={`Edit ${menu.name}`}
                                                onClick={() =>
                                                    openEditMenu(menu)
                                                }
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                className="ola-admin-btn-ghost-danger"
                                                aria-label={`Arsipkan ${menu.name}`}
                                                onClick={() =>
                                                    confirmArchive(
                                                        menu.name,
                                                        `/admin/menus/${menu.id}`,
                                                    )
                                                }
                                            >
                                                <Trash2 size={15} />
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
                                                        <strong>
                                                            {variant.size}
                                                        </strong>
                                                        <span>
                                                            {formatRupiah(
                                                                variant.price,
                                                            )}
                                                        </span>
                                                        <VariantStockControl
                                                            key={`${variant.id}-${variant.stockQty}`}
                                                            variant={variant}
                                                        />
                                                        <div>
                                                            <span
                                                                className={`ola-admin-badge ${badge.className}`}
                                                            >
                                                                {badge.label}
                                                            </span>
                                                        </div>
                                                        <div className="ola-admin-row-actions">
                                                            <button
                                                                type="button"
                                                                className="ola-admin-step-btn"
                                                                aria-label={`Edit varian ${variant.size}`}
                                                                onClick={() =>
                                                                    openEditVariant(
                                                                        variant,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil
                                                                    size={13}
                                                                />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="ola-admin-btn-ghost-danger"
                                                                aria-label={`Arsipkan varian ${variant.size}`}
                                                                onClick={() =>
                                                                    confirmArchive(
                                                                        `${menu.name} (${variant.size})`,
                                                                        `/admin/variants/${variant.id}`,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2
                                                                    size={14}
                                                                />
                                                            </button>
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
                                <div
                                    className="ola-admin-thumb"
                                    style={{ width: 48, height: 48 }}
                                >
                                    {topping.imageUrl ? (
                                        <img
                                            src={topping.imageUrl}
                                            alt={topping.name}
                                            onError={(event) => {
                                                event.currentTarget.onerror =
                                                    null;
                                                event.currentTarget.src =
                                                    '/images/placeholder-toast.svg';
                                            }}
                                        />
                                    ) : (
                                        <img
                                            src="/images/placeholder-toast.svg"
                                            alt={topping.name}
                                        />
                                    )}
                                </div>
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
                                        onClick={() =>
                                            router.patch(
                                                `/admin/toppings/${topping.id}/availability`,
                                                {
                                                    is_active:
                                                        !topping.isActive,
                                                },
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        {topping.isActive
                                            ? 'Aktif'
                                            : 'Nonaktif'}
                                    </button>
                                </div>
                                <div className="ola-admin-row-actions">
                                    <button
                                        type="button"
                                        className="ola-admin-step-btn"
                                        aria-label={`Edit ${topping.name}`}
                                        onClick={() => openEditTopping(topping)}
                                    >
                                        <Pencil size={14} />
                                    </button>
                                    <button
                                        type="button"
                                        className="ola-admin-btn-ghost-danger"
                                        aria-label={`Arsipkan ${topping.name}`}
                                        onClick={() =>
                                            confirmArchive(
                                                topping.name,
                                                `/admin/toppings/${topping.id}`,
                                            )
                                        }
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {tab === 'categories' && (
                    <div>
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
                        {categories.map((category) => (
                            <div
                                key={category.id}
                                className="ola-admin-list-row"
                                style={{
                                    gridTemplateColumns:
                                        '48px minmax(180px, 1fr) 120px auto',
                                }}
                            >
                                <div
                                    className="ola-admin-thumb"
                                    style={{ width: 44, height: 44 }}
                                >
                                    <Tag size={18} />
                                </div>
                                <strong>{category.name}</strong>
                                <span className="ola-admin-badge is-muted">
                                    {category.menusCount} menu
                                </span>
                                <div className="ola-admin-row-actions">
                                    <button
                                        type="button"
                                        className="ola-admin-step-btn"
                                        aria-label={`Edit kategori ${category.name}`}
                                        onClick={() =>
                                            openEditCategory(category)
                                        }
                                    >
                                        <Pencil size={14} />
                                    </button>
                                    <button
                                        type="button"
                                        className="ola-admin-btn-ghost-danger"
                                        aria-label={`Arsipkan kategori ${category.name}`}
                                        onClick={() =>
                                            confirmArchive(
                                                category.name,
                                                `/admin/categories/${category.id}`,
                                            )
                                        }
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            </div>
                        ))}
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
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: '1fr 1fr 1fr',
                                    gap: 10,
                                }}
                            >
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
                                    <input
                                        id="init-price"
                                        type="number"
                                        min={0}
                                        className="ola-admin-input"
                                        value={menuForm.data.initial_price}
                                        onChange={(e) =>
                                            menuForm.setData(
                                                'initial_price',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="ola-admin-field">
                                    <label htmlFor="init-stock">Stok</label>
                                    <input
                                        id="init-stock"
                                        type="number"
                                        min={0}
                                        className="ola-admin-input"
                                        value={menuForm.data.initial_stock_qty}
                                        onChange={(e) =>
                                            menuForm.setData(
                                                'initial_stock_qty',
                                                e.target.value,
                                            )
                                        }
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
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: 12,
                            }}
                        >
                            <div className="ola-admin-field">
                                <label htmlFor="variant-price">
                                    Harga (Rp)
                                </label>
                                <input
                                    id="variant-price"
                                    type="number"
                                    min={0}
                                    className="ola-admin-input"
                                    value={variantForm.data.price}
                                    onChange={(e) =>
                                        variantForm.setData(
                                            'price',
                                            e.target.value,
                                        )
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
                                <input
                                    id="variant-stock"
                                    type="number"
                                    min={0}
                                    className="ola-admin-input"
                                    value={variantForm.data.stock_qty}
                                    onChange={(e) =>
                                        variantForm.setData(
                                            'stock_qty',
                                            e.target.value,
                                        )
                                    }
                                    required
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
                            <input
                                id="topping-price"
                                type="number"
                                min={0}
                                className="ola-admin-input"
                                value={toppingForm.data.price}
                                onChange={(e) =>
                                    toppingForm.setData('price', e.target.value)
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
        </AdminLayout>
    );
}
