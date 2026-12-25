import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Truck,
  ClipboardCheck,
  History,
  Users,
  Upload,
  ChartNoAxesCombined,
  Settings,
  Search,
  Bell,
  ChevronDown,
  RefreshCw,
  ArrowUpRight,
  AlertTriangle,
  Wallet,
  Boxes,
  Plus,
  X,
  FileSpreadsheet,
  Menu,
  ShieldCheck,
  UserRound,
  Warehouse,
  TrendingUp,
  CheckCircle2,
  Clock3,
} from 'lucide-react';

import { api, setApiRole } from './api';
import type {
  UserRole,
  StockItem,
  AnalyticsSummary,
  Movement,
} from './types';

type Page =
  | 'dashboard'
  | 'stock'
  | 'sales'
  | 'receipts'
  | 'inventory'
  | 'movements'
  | 'suppliers'
  | 'import'
  | 'analytics'
  | 'users';

type Product = {
  id: number;
  sku: string;
  name: string;
  category: string;
  sale_price: number;
  purchase_price?: number;
  suppliers: Supplier[];
};

type Supplier = {
  id: number;
  name: string;
};

type User = {
  id: number;
  username: string;
  role: UserRole;
};

const roleLabels: Record<UserRole, string> = {
  admin: 'Адміністратор',
  seller: 'Продавець',
  storekeeper: 'Комірник',
};

const navigation = [
  {
    title: 'ГОЛОВНЕ',
    items: [
      {
        id: 'dashboard' as Page,
        label: 'Огляд',
        icon: LayoutDashboard,
        roles: ['admin', 'seller', 'storekeeper'],
      },
    ],
  },
  {
    title: 'СКЛАД',
    items: [
      {
        id: 'stock' as Page,
        label: 'Товари та залишки',
        icon: Package,
        roles: ['admin', 'seller', 'storekeeper'],
      },
      {
        id: 'receipts' as Page,
        label: 'Приймання товару',
        icon: Truck,
        roles: ['admin', 'storekeeper'],
      },
      {
        id: 'inventory' as Page,
        label: 'Інвентаризація',
        icon: ClipboardCheck,
        roles: ['admin', 'storekeeper'],
      },
      {
        id: 'movements' as Page,
        label: 'Журнал рухів',
        icon: History,
        roles: ['admin', 'seller', 'storekeeper'],
      },
      {
        id: 'suppliers' as Page,
        label: 'Постачальники',
        icon: Users,
        roles: ['admin', 'storekeeper'],
      },
      {
        id: 'import' as Page,
        label: 'Імпорт прайсів',
        icon: Upload,
        roles: ['admin'],
      },
    ],
  },
  {
    title: 'ПРОДАЖІ ТА ЗВІТИ',
    items: [
      {
        id: 'sales' as Page,
        label: 'Каса / Продажі',
        icon: ShoppingCart,
        roles: ['seller'],
      },
      {
        id: 'analytics' as Page,
        label: 'Аналітика та звіти',
        icon: ChartNoAxesCombined,
        roles: ['admin'],
      },
      {
        id: 'users' as Page,
        label: 'Користувачі та ролі',
        icon: Settings,
        roles: ['admin'],
      },
    ],
  },
];

function formatMoney(value: number | string | undefined) {
  return `${Number(value || 0).toLocaleString('uk-UA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₴`;
}

function getError(error: any) {
  const detail = error?.response?.data?.detail;

  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;

  return error?.message || 'Сталася помилка. Спробуйте ще раз.';
}

function App() {
  const [role, setRole] = useState<UserRole>('seller');
  const [page, setPage] = useState<Page>('dashboard');

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const [stock, setStock] = useState<StockItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setGlobalError('');

    try {
      const [stockResponse, analyticsResponse] = await Promise.allSettled([
        api.get<StockItem[]>('/stock', {
          params: { page: 1, size: 100 },
        }),
        api.get<AnalyticsSummary>('/analytics'),
      ]);

      if (stockResponse.status === 'fulfilled') {
        setStock(
          Array.isArray(stockResponse.value.data)
            ? stockResponse.value.data
            : [],
        );
      } else {
        setGlobalError(getError(stockResponse.reason));
      }

      if (analyticsResponse.status === 'fulfilled') {
        setAnalytics(analyticsResponse.value.data);
      } else if (role !== 'admin') {
        setAnalytics(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setApiRole(role);
  }, [role]);

  useEffect(() => {
    setApiRole('seller');
    void loadDashboard();
  }, []);

  const visibleNavigation = useMemo(
    () =>
      navigation
        .map(group => ({
          ...group,
          items: group.items.filter(item => item.roles.includes(role)),
        }))
        .filter(group => group.items.length > 0),
    [role],
  );

  const activePage = navigation
    .flatMap(group => group.items)
    .find(item => item.id === page);

  const totalProducts = stock.length;

  const criticalItems = stock.filter(
    item => item.quantity <= item.min_stock,
  ).length;

  const totalStock = stock.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0,
  );

  const changeRole = (newRole: UserRole) => {
    setApiRole(newRole);
    setRole(newRole);
    setRoleMenuOpen(false);

    const firstAllowed = navigation
      .flatMap(group => group.items)
      .find(item => item.roles.includes(newRole));

    if (firstAllowed) setPage(firstAllowed.id);

    window.setTimeout(() => {
      void loadDashboard();
    }, 0);
  };

  const navigate = (newPage: Page) => {
    const allowed = navigation
      .flatMap(group => group.items)
      .find(item => item.id === newPage);

    if (!allowed || !allowed.roles.includes(role)) return;

    setPage(newPage);
    setSidebarOpen(false);
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">
            <Warehouse size={23} />
          </div>

          <div>
            <div className="brand-name">StoreInventory</div>
            <div className="brand-caption">
              Облік роздрібного магазину
            </div>
          </div>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-scroll">
          {visibleNavigation.map(group => (
            <div className="nav-group" key={group.title}>
              <div className="nav-heading">{group.title}</div>

              {group.items.map(item => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    className={`nav-link ${page === item.id ? 'active' : ''}`}
                    onClick={() => navigate(item.id)}
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className="system-status">
            <span className="status-dot" />
            Система активна
          </div>

          <div className="sidebar-version">StoreInventory · v1.0</div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={21} />
            </button>

            <div className="topbar-tag">
              <span className="tag-dot" />
              PostgreSQL + FastAPI
            </div>

            <span className="topbar-divider" />

            <span className="topbar-description">
              Автоматизоване робоче місце
            </span>
          </div>

          <div className="topbar-right">
            <button className="icon-button" title="Сповіщення">
              <Bell size={19} />
              {criticalItems > 0 && (
                <span className="notification-dot" />
              )}
            </button>

            <div className="role-wrapper">
              <button
                className="profile-button"
                onClick={() => setRoleMenuOpen(!roleMenuOpen)}
              >
                <div className="avatar">
                  {role === 'admin' ? (
                    <ShieldCheck size={19} />
                  ) : role === 'seller' ? (
                    <UserRound size={19} />
                  ) : (
                    <Warehouse size={19} />
                  )}
                </div>

                <div className="profile-info">
                  <strong>{roleLabels[role]}</strong>
                  <span>
                    {role === 'admin'
                      ? 'Повний доступ до системи'
                      : role === 'seller'
                        ? 'Продажі та залишки'
                        : 'Складські операції'}
                  </span>
                </div>

                <ChevronDown size={16} />
              </button>

              {roleMenuOpen && (
                <div className="role-dropdown">
                  <div className="dropdown-heading">
                    ПЕРЕМИКНУТИ РОЛЬ
                  </div>

                  {(['admin', 'seller', 'storekeeper'] as UserRole[]).map(
                    item => (
                      <button
                        key={item}
                        className={`role-option ${
                          role === item ? 'selected' : ''
                        }`}
                        onClick={() => changeRole(item)}
                      >
                        <span className="role-option-icon">
                          <UserRound size={17} />
                        </span>

                        <span>
                          <strong>{roleLabels[item]}</strong>
                          <small>
                            {item === 'admin'
                              ? 'Довідники та звіти'
                              : item === 'seller'
                                ? 'Каса та залишки'
                                : 'Приймання та інвентаризація'}
                          </small>
                        </span>

                        {role === item && <CheckCircle2 size={17} />}
                      </button>
                    ),
                  )}

                  <div className="dropdown-note">
                    Перемикання ролі в демонстраційному інтерфейсі.
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading-row">
            <div>
              <div className="breadcrumb">
                МАГАЗИН / {activePage?.label.toUpperCase() || 'ОГЛЯД'}
              </div>

              <h1>{activePage?.label || 'Огляд магазину'}</h1>

              <p>
                Керуйте товарами, складськими операціями та продажами
                в одному місці.
              </p>
            </div>

            {/* Верхнюю кнопку обновления убрали: обновление есть внутри страницы остатков. */}
          </div>

          {globalError && (
            <div className="alert alert-error">{globalError}</div>
          )}

          {page === 'dashboard' && (
            <Dashboard
              stock={stock}
              analytics={analytics}
              criticalItems={criticalItems}
              totalProducts={totalProducts}
              totalStock={totalStock}
              onNavigate={navigate}
              role={role}
            />
          )}

          {page === 'stock' && (
            <StockPage
              stock={stock}
              role={role}
              onRefresh={loadDashboard}
            />
          )}

          {page === 'sales' && role === 'seller' && (
            <SalesPage stock={stock} onRefresh={loadDashboard} />
          )}

          {page === 'receipts' && (
            <ReceiptPage stock={stock} onRefresh={loadDashboard} />
          )}

          {page === 'inventory' && (
            <InventoryPage stock={stock} onRefresh={loadDashboard} />
          )}

          {page === 'movements' && <MovementsPage stock={stock} />}

          {page === 'import' && (
            <ImportPage onRefresh={loadDashboard} />
          )}

          {page === 'analytics' && role === 'admin' && (
            <AnalyticsPage analytics={analytics} />
          )}

          {page === 'suppliers' && <SuppliersPage />}

          {page === 'users' && <UsersPage />}
        </div>
      </main>
    </div>
  );
}

function Dashboard({
  stock,
  analytics,
  criticalItems,
  totalProducts,
  totalStock,
  onNavigate,
  role,
}: {
  stock: StockItem[];
  analytics: AnalyticsSummary | null;
  criticalItems: number;
  totalProducts: number;
  totalStock: number;
  onNavigate: (page: Page) => void;
  role: UserRole;
}) {
  const categories = analytics?.turnover_by_category || [];

  const maxStock = Math.max(
    ...categories.map(item => item.current_stock),
    1,
  );

  return (
    <>
      <section className="welcome-banner">
        <div className="welcome-content">
          <span className="eyebrow">ПАНЕЛЬ КЕРУВАННЯ</span>
          <h2>Вітаємо у StoreInventory!</h2>
          <p>
            Оперативні показники складу та швидкий перехід
            до робочих екранів.
          </p>
        </div>

        <div className="welcome-decoration">
          <Boxes size={112} />
        </div>
      </section>

      <section className="stats-grid">
        <StatCard
          label="Усього товарів"
          value={`${totalProducts}`}
          suffix="SKU"
          description="Позиції на завантаженій сторінці залишків"
          icon={<Package size={21} />}
          color="blue"
        />

        <StatCard
          label="Загальний оборот"
          value={formatMoney(analytics?.revenue)}
          description="Сума проведених чеків"
          icon={<ShoppingCart size={21} />}
          color="purple"
        />

        <StatCard
          label="Чистий прибуток"
          value={formatMoney(analytics?.profit)}
          description="Маржа за продажами"
          icon={<Wallet size={21} />}
          color="green"
        />

        <StatCard
          label="Критичні залишки"
          value={`${criticalItems} поз.`}
          description="Залишок менше або дорівнює мінімуму"
          icon={<AlertTriangle size={21} />}
          color="orange"
        />
      </section>

      <section className="dashboard-grid">
        <div className="panel category-panel">
          <div className="panel-header">
            <div>
              <h3>Запаси та оборотність за категоріями</h3>
              <p>Розподіл товарних залишків та продажів</p>
            </div>

            <div className="panel-icon purple-icon">
              <ChartNoAxesCombined size={19} />
            </div>
          </div>

          {categories.length > 0 ? (
            <div className="category-list">
              {categories.map(item => (
                <div className="category-row" key={item.category}>
                  <div className="category-meta">
                    <strong>{item.category || 'Без категорії'}</strong>

                    <span>
                      Продано: <b>{item.sold_qty}</b> од.
                      <span className="meta-separator">·</span>
                      Залишок: <b>{item.current_stock}</b> од.
                    </span>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.max(
                          3,
                          (item.current_stock / maxStock) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<ChartNoAxesCombined size={25} />}
              title="Поки немає даних за категоріями"
              text="Інформація доступна адміністратору після отримання аналітики."
            />
          )}
        </div>

        <div className="panel quick-panel">
          <div className="panel-header">
            <div>
              <h3>Швидкі дії</h3>
              <p>Основні операції магазину</p>
            </div>

            <ArrowUpRight size={19} className="muted-icon" />
          </div>

          <div className="quick-actions">
            {role === 'seller' && (
              <QuickAction
                icon={<ShoppingCart size={20} />}
                color="blue"
                title="Новий продаж"
                subtitle="Оформити чек покупця"
                onClick={() => onNavigate('sales')}
              />
            )}

            {(role === 'admin' || role === 'storekeeper') && (
              <>
                <QuickAction
                  icon={<Truck size={20} />}
                  color="green"
                  title="Приймання товару"
                  subtitle="Додати партію на склад"
                  onClick={() => onNavigate('receipts')}
                />

                <QuickAction
                  icon={<ClipboardCheck size={20} />}
                  color="purple"
                  title="Інвентаризація"
                  subtitle="Перевірити фактичні залишки"
                  onClick={() => onNavigate('inventory')}
                />
              </>
            )}

            <QuickAction
              icon={<Package size={20} />}
              color="orange"
              title="Переглянути товари"
              subtitle="Пошук та контроль запасів"
              onClick={() => onNavigate('stock')}
            />
          </div>
        </div>
      </section>

      <section className="panel recent-panel">
        <div className="panel-header">
          <div>
            <h3>Контроль залишків</h3>
            <p>Товари, які потребують уваги</p>
          </div>

          <button className="text-button" onClick={() => onNavigate('stock')}>
            Усі товари <ArrowUpRight size={15} />
          </button>
        </div>

        <StockTable
          items={stock
            .filter(item => item.quantity <= item.min_stock)
            .slice(0, 5)}
          compact
        />
      </section>
    </>
  );
}

function StatCard({
  label,
  value,
  suffix,
  description,
  icon,
  color,
}: {
  label: string;
  value: string;
  suffix?: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className={`stat-icon ${color}`}>{icon}</div>
      </div>

      <div className="stat-value">
        {value}
        {suffix && <small>{suffix}</small>}
      </div>

      <div className="stat-description">{description}</div>
    </div>
  );
}

function QuickAction({
  icon,
  color,
  title,
  subtitle,
  onClick,
}: {
  icon: React.ReactNode;
  color: string;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-action" onClick={onClick}>
      <span className={`quick-icon ${color}`}>{icon}</span>

      <span className="quick-text">
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>

      <ArrowUpRight size={17} className="muted-icon" />
    </button>
  );
}

function EmptyState({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

function StockTable({
  items,
}: {
  items: StockItem[];
  compact?: boolean;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<CheckCircle2 size={25} />}
        title="Усе гаразд"
        text="Немає товарів із критичним залишком."
      />
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Артикул</th>
            <th>Назва товару</th>
            <th>Категорія</th>
            <th>Залишок</th>
            <th>Мінімум</th>
            <th>Статус</th>
          </tr>
        </thead>

        <tbody>
          {items.map(item => (
            <tr key={item.product_id}>
              <td><span className="sku">{item.sku}</span></td>
              <td><strong>{item.name}</strong></td>
              <td>{item.category || '—'}</td>
              <td><strong>{item.quantity}</strong></td>
              <td>{item.min_stock}</td>
              <td>
                <span
                  className={`status-badge ${
                    item.quantity <= item.min_stock ? 'danger' : 'success'
                  }`}
                >
                  {item.quantity <= item.min_stock ? 'Критичний' : 'У нормі'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Универсальный поиск товара с подсказками по SKU и названию.
 * Выбор элемента возвращает product.id родительскому компоненту.
 */
function ProductAutocomplete({
  products,
  stock,
  value,
  onChange,
  placeholder = 'Почніть вводити назву або артикул...',
}: {
  products: Product[];
  stock: StockItem[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [opened, setOpened] = useState(false);

  const selected = products.find(item => item.id === Number(value));

  useEffect(() => {
    if (selected) {
      setQuery(`${selected.sku} — ${selected.name}`);
    } else if (!value) {
      setQuery('');
    }
  }, [value, selected?.id, selected?.name, selected?.sku]);

  const matches = products
    .filter(product => {
      const text = `${product.sku} ${product.name} ${product.category}`
        .toLocaleLowerCase();

      return text.includes(query.trim().toLocaleLowerCase());
    })
    .slice(0, 12);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div className="search-box">
        <Search size={18} />

        <input
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpened(true)}
          onChange={event => {
            setQuery(event.target.value);
            setOpened(true);
            if (value) onChange('');
          }}
          onKeyDown={event => {
            if (event.key === 'Escape') setOpened(false);

            if (event.key === 'Enter' && matches.length > 0) {
              event.preventDefault();
              onChange(String(matches[0].id));
              setQuery(`${matches[0].sku} — ${matches[0].name}`);
              setOpened(false);
            }
          }}
          onBlur={() => {
            window.setTimeout(() => setOpened(false), 150);
          }}
        />
      </div>

      {opened && query.trim() && (
        <div
          style={{
            position: 'absolute',
            zIndex: 30,
            top: 'calc(100% + 5px)',
            left: 0,
            right: 0,
            maxHeight: 260,
            overflowY: 'auto',
            background: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.12)',
          }}
        >
          {matches.length === 0 ? (
            <div style={{ padding: 13, color: '#64748b', fontSize: 13 }}>
              Товарів не знайдено
            </div>
          ) : (
            matches.map(product => {
              const stockItem = stock.find(
                item => item.product_id === product.id,
              );

              return (
                <button
                  type="button"
                  key={product.id}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => {
                    onChange(String(product.id));
                    setQuery(`${product.sku} — ${product.name}`);
                    setOpened(false);
                  }}
                  style={{
                    display: 'flex',
                    width: '100%',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 4,
                    padding: '11px 13px',
                    border: 0,
                    borderBottom: '1px solid #f1f5f9',
                    background: '#fff',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <strong style={{ color: '#1e293b', fontSize: 13 }}>
                    {product.sku} — {product.name}
                  </strong>

                  <span style={{ color: '#64748b', fontSize: 12 }}>
                    {product.category || 'Без категорії'} · Залишок:{' '}
                    {stockItem?.quantity ?? 0} · {formatMoney(product.sale_price)}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function StockPage({
  stock,
  role,
  onRefresh,
}: {
  stock: StockItem[];
  role: UserRole;
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [selected, setSelected] = useState<StockItem | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [error, setError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [catalogError, setCatalogError] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createMessage, setCreateMessage] = useState('');

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [salePrice, setSalePrice] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [initialStock, setInitialStock] = useState('0');
  const [supplierId, setSupplierId] = useState('');

  const loadCatalog = async () => {
    try {
      setCatalogError('');

      const [productResponse, supplierResponse] = await Promise.all([
        api.get<Product[]>('/products'),
        role === 'admin'
          ? api.get<Supplier[]>('/suppliers')
          : Promise.resolve({ data: [] as Supplier[] }),
      ]);

      setProducts(
        Array.isArray(productResponse.data) ? productResponse.data : [],
      );

      setSuppliers(
        Array.isArray(supplierResponse.data) ? supplierResponse.data : [],
      );
    } catch (err: any) {
      setCatalogError(getError(err));
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, [role]);

  const filtered = stock.filter(item => {
    const matchesSearch = `${item.sku} ${item.name} ${item.category}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase());

    return matchesSearch && (!lowOnly || item.quantity <= item.min_stock);
  });

  const refreshAll = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
      await loadCatalog();
    } finally {
      setRefreshing(false);
    }
  };

  const openHistory = async (item: StockItem) => {
    setSelected(item);
    setError('');
    setMovements([]);

    try {
      setHistoryLoading(true);

      const response = await api.get<Movement[]>(
        `/products/${item.product_id}/movements`,
      );

      setMovements(
        Array.isArray(response.data) ? response.data : [],
      );
    } catch (err: any) {
      setError(getError(err));
    } finally {
      setHistoryLoading(false);
    }
  };

  const createProduct = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!sku.trim() || !name.trim() || !salePrice.trim()) {
      setCreateError('Заповніть артикул, назву та ціну продажу.');
      return;
    }

    const parsedPurchase = Number(purchasePrice);
    const parsedSale = Number(salePrice);
    const parsedMin = Number(minStock);
    const parsedInitial = Number(initialStock);

    if (
      !Number.isFinite(parsedPurchase) ||
      parsedPurchase < 0 ||
      !Number.isFinite(parsedSale) ||
      parsedSale <= 0 ||
      !Number.isInteger(parsedMin) ||
      parsedMin < 0 ||
      !Number.isInteger(parsedInitial) ||
      parsedInitial < 0
    ) {
      setCreateError('Перевірте ціни та кількість. Значення мають бути коректними.');
      return;
    }

    try {
      setCreating(true);
      setCreateError('');
      setCreateMessage('');

      const response = await api.post('/products', {
        sku: sku.trim(),
        name: name.trim(),
        category: category.trim() || 'Загальна',
        purchase_price: parsedPurchase,
        sale_price: parsedSale,
        min_stock: parsedMin,
        initial_stock: parsedInitial,
      });

      const newProductId = Number(response.data.id);

      if (supplierId && newProductId) {
        try {
          await api.post('/products/link-supplier', {
            product_id: newProductId,
            supplier_id: Number(supplierId),
            purchase_price: Math.max(parsedPurchase, 0.01),
          });
        } catch (linkError: any) {
          setCreateMessage(
            `Товар створено, але постачальника не вдалося прив'язати: ${getError(linkError)}`,
          );
        }
      }

      if (!createMessage) {
        setCreateMessage('Товар успішно додано до каталогу.');
      }

      setSku('');
      setName('');
      setCategory('');
      setPurchasePrice('0');
      setSalePrice('');
      setMinStock('5');
      setInitialStock('0');
      setSupplierId('');

      await refreshAll();
    } catch (err: any) {
      setCreateError(getError(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="content-stack">
      {role === 'admin' && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3>Каталог товарів</h3>
              <p>Створення нової товарної позиції.</p>
            </div>

            <button
              className="button button-primary"
              onClick={() => {
                setShowCreateForm(current => !current);
                setCreateError('');
                setCreateMessage('');
              }}
            >
              {showCreateForm ? <X size={17} /> : <Plus size={17} />}
              {showCreateForm ? 'Закрити форму' : 'Додати товар'}
            </button>
          </div>

          {showCreateForm && (
            <form onSubmit={createProduct}>
              <div className="form-grid">
                <label className="field">
                  <span>Артикул (SKU) *</span>
                  <input
                    value={sku}
                    onChange={event => setSku(event.target.value)}
                    placeholder="Наприклад, ART-301"
                    required
                  />
                </label>

                <label className="field">
                  <span>Назва товару *</span>
                  <input
                    value={name}
                    onChange={event => setName(event.target.value)}
                    placeholder="Назва товару"
                    required
                  />
                </label>

                <label className="field">
                  <span>Категорія</span>
                  <input
                    value={category}
                    onChange={event => setCategory(event.target.value)}
                    placeholder="Наприклад, Напої"
                  />
                </label>

                <label className="field">
                  <span>Постачальник</span>
                  <select
                    value={supplierId}
                    onChange={event => setSupplierId(event.target.value)}
                  >
                    <option value="">Не прив'язувати зараз</option>
                    {suppliers.map(supplier => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Ціна закупівлі *</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={purchasePrice}
                    onChange={event => setPurchasePrice(event.target.value)}
                    required
                  />
                </label>

                <label className="field">
                  <span>Ціна продажу *</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={salePrice}
                    onChange={event => setSalePrice(event.target.value)}
                    required
                  />
                </label>

                <label className="field">
                  <span>Мінімальний залишок</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={minStock}
                    onChange={event => setMinStock(event.target.value)}
                  />
                </label>

                <label className="field">
                  <span>Початкова кількість</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={initialStock}
                    onChange={event => setInitialStock(event.target.value)}
                  />
                </label>
              </div>

              {suppliers.length === 0 && !catalogError && (
                <p className="field-hint">
                  Постачальників ще немає. Спочатку додайте їх у розділі
                  «Постачальники» або створіть товар без прив'язки.
                </p>
              )}

              {catalogError && (
                <div className="alert alert-error">{catalogError}</div>
              )}

              {createError && (
                <div className="alert alert-error">{createError}</div>
              )}

              {createMessage && (
                <div className="alert alert-success">{createMessage}</div>
              )}

              <div className="form-actions">
                <button
                  className="button button-primary"
                  type="submit"
                  disabled={creating}
                >
                  <Plus size={17} />
                  {creating ? 'Збереження...' : 'Зберегти товар'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="toolbar">
        <div className="search-box">
          <Search size={18} />

          <input
            placeholder="Пошук за артикулом або назвою..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        <label className="filter-check">
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={event => setLowOnly(event.target.checked)}
          />
          Лише критичні залишки
        </label>

        <button
          className="button button-secondary"
          onClick={() => void refreshAll()}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? 'spin' : ''}
          />
          {refreshing ? 'Оновлення...' : 'Оновити'}
        </button>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Товари та залишки</h3>
            <p>Знайдено позицій: {filtered.length}</p>
          </div>

          <span className="subtle-count">{filtered.length} позицій</span>
        </div>

        <StockTable items={filtered} />

        <div className="table-footer">
          Відображено {filtered.length} із {stock.length} товарів
        </div>

        <div className="form-actions">
          <button
            className="button button-secondary"
            onClick={() => {
              if (filtered.length > 0) void openHistory(filtered[0]);
            }}
            disabled={filtered.length === 0}
          >
            <History size={16} /> Історія першого товару
          </button>
        </div>
      </div>

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Історія рухів</h3>
                <p>{selected.name} · {selected.sku}</p>
              </div>

              <button
                className="icon-button"
                onClick={() => setSelected(null)}
              >
                <X size={19} />
              </button>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            {historyLoading ? (
              <p>Завантаження історії...</p>
            ) : movements.length === 0 ? (
              <EmptyState
                icon={<History size={24} />}
                title="Рухів поки немає"
                text="Для цього товару ще не зареєстровано операцій."
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Операція</th>
                      <th>Зміна</th>
                      <th>Причина</th>
                    </tr>
                  </thead>

                  <tbody>
                    {movements.map(item => (
                      <tr key={item.id}>
                        <td>{new Date(item.created_at).toLocaleString('uk-UA')}</td>
                        <td>{movementLabel(item.type)}</td>
                        <td className={item.quantity_delta > 0 ? 'positive' : 'negative'}>
                          {item.quantity_delta > 0 ? '+' : ''}
                          {item.quantity_delta}
                        </td>
                        <td>{item.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function movementLabel(type: string) {
  if (type === 'receipt') return 'Приймання';
  if (type === 'sale') return 'Продаж';
  if (type === 'writeoff') return 'Списання';
  return type;
}

function useProductsCatalog() {
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const loadProducts = async () => {
    try {
      setCatalogLoading(true);
      setCatalogError('');

      const response = await api.get<Product[]>('/products');

      setProducts(
        Array.isArray(response.data) ? response.data : [],
      );
    } catch (err: any) {
      setCatalogError(getError(err));
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  return {
    products,
    catalogLoading,
    catalogError,
    reloadProducts: loadProducts,
  };
}

function SalesPage({
  stock,
  onRefresh,
}: {
  stock: StockItem[];
  onRefresh: () => Promise<void>;
}) {
  const {
    products,
    catalogLoading,
    catalogError,
    reloadProducts,
  } = useProductsCatalog();

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [cart, setCart] = useState<
    { product_id: number; quantity: number }[]
  >([]);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [idemKey, setIdemKey] = useState(() => crypto.randomUUID());

  const selectedProduct = products.find(
    item => item.id === Number(productId),
  );

  const selectedStock = stock.find(
    item => item.product_id === Number(productId),
  );

  const cartTotal = cart.reduce((sum, item) => {
    const product = products.find(p => p.id === item.product_id);
    return sum + (product?.sale_price || 0) * item.quantity;
  }, 0);

  const addToCart = () => {
    const id = Number(productId);
    const product = products.find(item => item.id === id);
    const stockItem = stock.find(item => item.product_id === id);

    if (!product || !stockItem) {
      setError('Оберіть товар зі списку підказок.');
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError('Кількість повинна бути цілим числом більше нуля.');
      return;
    }

    const alreadyInCart =
      cart.find(item => item.product_id === id)?.quantity || 0;

    const available = stockItem.quantity - alreadyInCart;

    if (quantity > available) {
      setError(
        `Недостатньо товару. Доступно для додавання: ${Math.max(0, available)} шт.`,
      );
      return;
    }

    setError('');
    setMessage('');

    setCart(current => {
      const existing = current.find(item => item.product_id === id);

      if (existing) {
        return current.map(item =>
          item.product_id === id
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }

      return [...current, { product_id: id, quantity }];
    });

    setProductId('');
    setQuantity(1);
  };

  const removeFromCart = (id: number) => {
    setCart(current => current.filter(item => item.product_id !== id));
  };

  const submitSale = async () => {
    if (cart.length === 0) {
      setError('Додайте хоча б один товар до чека.');
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await api.post('/sales', {
        items: cart,
        idempotency_key: idemKey,
      });

      setMessage(
        `Продаж успішно проведено. Чек №${response.data.sale_id}. Сума: ${formatMoney(response.data.total)}.`,
      );

      setCart([]);
      setIdemKey(crypto.randomUUID());
      setProductId('');
      setQuantity(1);

      await onRefresh();
      await reloadProducts();
    } catch (err: any) {
      const detail = err?.response?.data?.detail;

      if (err?.response?.status === 403) {
        setError(
          'Недостатньо прав. Перемкніть роль на «Продавець» у верхньому меню.',
        );
      } else if (err?.response?.status === 409) {
        setError(
          typeof detail === 'object'
            ? `${detail.message || 'Недостатньо товару'}. Доступно: ${detail.available ?? 'невідомо'} шт.`
            : String(detail || 'Недостатньо товару на складі.'),
        );
      } else {
        setError(getError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Новий продаж</h3>
            <p>Оберіть товар, перевірте ціну та додайте його до чека.</p>
          </div>

          <div className="panel-icon blue-icon">
            <ShoppingCart size={20} />
          </div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Пошук товару</span>
            <ProductAutocomplete
              products={products}
              stock={stock}
              value={productId}
              onChange={setProductId}
            />
          </label>

          <label className="field">
            <span>Кількість</span>
            <input
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={event => setQuantity(Number(event.target.value))}
            />
          </label>

          <div className="field field-action">
            <span>&nbsp;</span>
            <button
              className="button button-primary"
              onClick={addToCart}
              disabled={catalogLoading || !productId}
            >
              <Plus size={17} /> Додати до чека
            </button>
          </div>
        </div>

        {catalogLoading && <p className="field-hint">Завантаження каталогу...</p>}
        {catalogError && <div className="alert alert-error">{catalogError}</div>}

        {selectedProduct && (
          <div className="inventory-preview">
            <span>Артикул: <strong>{selectedProduct.sku}</strong></span>
            <span>Ціна: <strong>{formatMoney(selectedProduct.sale_price)}</strong></span>
            <span>Залишок: <strong>{selectedStock?.quantity ?? 0} шт.</strong></span>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Поточний чек</h3>
            <p>Позицій у чеку: {cart.length}</p>
          </div>

          <ShoppingCart size={21} className="muted-icon" />
        </div>

        {cart.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart size={25} />}
            title="Чек порожній"
            text="Оберіть товар вище, щоб додати його до продажу."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Артикул</th>
                    <th>Товар</th>
                    <th>Ціна</th>
                    <th>Кількість</th>
                    <th>Сума</th>
                    <th>Дія</th>
                  </tr>
                </thead>

                <tbody>
                  {cart.map(item => {
                    const product = products.find(p => p.id === item.product_id);

                    return (
                      <tr key={item.product_id}>
                        <td><span className="sku">{product?.sku || '—'}</span></td>
                        <td><strong>{product?.name || `Товар #${item.product_id}`}</strong></td>
                        <td>{formatMoney(product?.sale_price)}</td>
                        <td>{item.quantity}</td>
                        <td>
                          <strong>
                            {formatMoney((product?.sale_price || 0) * item.quantity)}
                          </strong>
                        </td>
                        <td>
                          <button
                            className="icon-button danger-text"
                            onClick={() => removeFromCart(item.product_id)}
                            title="Видалити товар"
                          >
                            <X size={17} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="checkout-row">
              <div>
                <span>Разом до сплати</span>
                <h2>{formatMoney(cartTotal)}</h2>
              </div>

              <button
                className="button button-primary"
                onClick={submitSale}
                disabled={loading}
              >
                {loading ? 'Обробка...' : 'Провести продаж'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ReceiptPage({
  stock,
  onRefresh,
}: {
  stock: StockItem[];
  onRefresh: () => Promise<void>;
}) {
  const {
    products,
    catalogLoading,
    catalogError,
  } = useProductsCatalog();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [productId, setProductId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadSuppliers = async () => {
      try {
        const response = await api.get<Supplier[]>('/suppliers');
        const data = Array.isArray(response.data) ? response.data : [];

        setSuppliers(data);

        if (data.length > 0) setSupplierId(String(data[0].id));
      } catch (err: any) {
        setError(getError(err));
      }
    };

    void loadSuppliers();
  }, []);

  const selectedProduct = products.find(
    item => item.id === Number(productId),
  );

  const selectedStock = stock.find(
    item => item.product_id === Number(productId),
  );

  const selectedSupplier = suppliers.find(
    item => item.id === Number(supplierId),
  );

  const submit = async () => {
    if (!productId || !supplierId) {
      setError('Оберіть товар і постачальника.');
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError('Кількість повинна бути цілим числом більше нуля.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setMessage('');

      const response = await api.post('/receipts', {
        supplier_id: Number(supplierId),
        items: [{ product_id: Number(productId), quantity }],
      });

      setMessage(
        `Надходження успішно зареєстровано. Постачальник: ${response.data.supplier_name}. Додано: ${quantity} шт.`,
      );

      setProductId('');
      setQuantity(1);
      await onRefresh();
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setError('Недостатньо прав. Для приймання потрібна роль «Комірник».');
      } else {
        setError(getError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel form-panel">
      <div className="panel-header">
        <div>
          <h3>Приймання товару</h3>
          <p>Оформлення надходження товарів від постачальника.</p>
        </div>

        <div className="panel-icon green-icon">
          <Truck size={21} />
        </div>
      </div>

      <div className="form-grid">
        <label className="field">
          <span>Постачальник</span>
          <select
            value={supplierId}
            onChange={event => setSupplierId(event.target.value)}
          >
            <option value="">Оберіть постачальника</option>
            {suppliers.map(supplier => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Пошук товару</span>
          <ProductAutocomplete
            products={products}
            stock={stock}
            value={productId}
            onChange={setProductId}
          />
        </label>

        <label className="field">
          <span>Кількість</span>
          <input
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={event => setQuantity(Number(event.target.value))}
          />
        </label>
      </div>

      {catalogLoading && <p className="field-hint">Завантаження товарів...</p>}
      {catalogError && <div className="alert alert-error">{catalogError}</div>}

      {selectedProduct && (
        <div className="inventory-preview">
          <span>Артикул: <strong>{selectedProduct.sku}</strong></span>
          <span>Поточний залишок: <strong>{selectedStock?.quantity ?? 0} шт.</strong></span>
          <span>
            Після приймання:{' '}
            <strong>{(selectedStock?.quantity ?? 0) + quantity} шт.</strong>
          </span>
        </div>
      )}

      {selectedSupplier && (
        <p className="field-hint">
          Обраний постачальник: <strong>{selectedSupplier.name}</strong>
        </p>
      )}

      {suppliers.length === 0 && (
        <div className="alert alert-error">
          Список постачальників порожній або не вдалося його завантажити.
          Перемкніть роль на адміністратора або додайте постачальника.
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="form-actions">
        <button
          className="button button-primary"
          onClick={submit}
          disabled={loading || suppliers.length === 0 || catalogLoading}
        >
          <Plus size={17} />
          {loading ? 'Збереження...' : 'Зареєструвати надходження'}
        </button>
      </div>
    </div>
  );
}

function InventoryPage({
  stock,
  onRefresh,
}: {
  stock: StockItem[];
  onRefresh: () => Promise<void>;
}) {
  const { products, catalogLoading, catalogError } = useProductsCatalog();

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const selected = stock.find(
    item => item.product_id === Number(productId),
  );

  const submit = async () => {
    if (!productId || !Number.isInteger(quantity) || quantity < 0) {
      setError('Оберіть товар і вкажіть фактичну кількість.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setMessage('');

      const response = await api.post('/inventory', {
        items: [{ product_id: Number(productId), actual_quantity: quantity }],
      });

      const adjustment = response.data.adjusted_items?.[0];

      setMessage(
        adjustment
          ? `Інвентаризацію завершено. Зміна: ${adjustment.delta > 0 ? '+' : ''}${adjustment.delta}. Новий залишок: ${adjustment.new_quantity}.`
          : 'Інвентаризацію завершено.',
      );

      await onRefresh();
    } catch (err: any) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel form-panel">
      <div className="panel-header">
        <div>
          <h3>Інвентаризація</h3>
          <p>Порівняння облікових та фактичних залишків.</p>
        </div>

        <div className="panel-icon purple-icon">
          <ClipboardCheck size={21} />
        </div>
      </div>

      <div className="form-grid">
        <label className="field">
          <span>Пошук товару</span>
          <ProductAutocomplete
            products={products}
            stock={stock}
            value={productId}
            onChange={setProductId}
          />
        </label>

        <label className="field">
          <span>Фактична кількість</span>
          <input
            type="number"
            min="0"
            step="1"
            value={quantity}
            onChange={event => setQuantity(Number(event.target.value))}
          />
        </label>
      </div>

      {catalogLoading && <p className="field-hint">Завантаження товарів...</p>}
      {catalogError && <div className="alert alert-error">{catalogError}</div>}

      {selected && (
        <div className="inventory-preview">
          <span>Обліковий залишок: <strong>{selected.quantity}</strong></span>
          <span>Фактичний залишок: <strong>{quantity}</strong></span>
          <span>
            Різниця:{' '}
            <strong className={quantity - selected.quantity >= 0 ? 'positive' : 'negative'}>
              {quantity - selected.quantity > 0 ? '+' : ''}
              {quantity - selected.quantity}
            </strong>
          </span>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="form-actions">
        <button
          className="button button-primary"
          onClick={submit}
          disabled={loading || catalogLoading}
        >
          <ClipboardCheck size={17} />
          {loading ? 'Обробка...' : 'Провести інвентаризацію'}
        </button>
      </div>
    </div>
  );
}

function MovementsPage({ stock }: { stock: StockItem[] }) {
  const { products, catalogLoading, catalogError } = useProductsCatalog();

  const [productId, setProductId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [movements, setMovements] = useState<Movement[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!productId) {
      setError('Спочатку оберіть товар.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const params: Record<string, string> = {};

      if (fromDate) {
        params.from = new Date(`${fromDate}T00:00:00`).toISOString();
      }

      if (toDate) {
        params.to = new Date(`${toDate}T23:59:59`).toISOString();
      }

      const response = await api.get<Movement[]>(
        `/products/${productId}/movements`,
        { params },
      );

      setMovements(Array.isArray(response.data) ? response.data : []);
    } catch (err: any) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Журнал рухів товару</h3>
            <p>Перегляд історії надходжень, продажів та списань.</p>
          </div>

          <div className="panel-icon purple-icon">
            <History size={21} />
          </div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Пошук товару</span>
            <ProductAutocomplete
              products={products}
              stock={stock}
              value={productId}
              onChange={setProductId}
            />
          </label>

          <label className="field">
            <span>Дата від</span>
            <input
              type="date"
              value={fromDate}
              onChange={event => setFromDate(event.target.value)}
            />
          </label>

          <label className="field">
            <span>Дата до</span>
            <input
              type="date"
              value={toDate}
              onChange={event => setToDate(event.target.value)}
            />
          </label>

          <div className="field field-action">
            <span>&nbsp;</span>
            <button
              className="button button-primary"
              onClick={load}
              disabled={loading || catalogLoading}
            >
              {loading ? 'Завантаження...' : 'Показати історію'}
            </button>
          </div>
        </div>

        {catalogError && <div className="alert alert-error">{catalogError}</div>}
        {error && <div className="alert alert-error">{error}</div>}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Історія операцій</h3>
            <p>Записи для обраного товару</p>
          </div>
        </div>

        {movements.length === 0 ? (
          <EmptyState
            icon={<Clock3 size={25} />}
            title="Немає записів"
            text="Оберіть товар і завантажте його історію рухів."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Тип операції</th>
                  <th>Зміна</th>
                  <th>Причина / документ</th>
                </tr>
              </thead>

              <tbody>
                {movements.map(item => (
                  <tr key={item.id}>
                    <td>{new Date(item.created_at).toLocaleString('uk-UA')}</td>
                    <td>{movementLabel(item.type)}</td>
                    <td className={item.quantity_delta >= 0 ? 'positive' : 'negative'}>
                      {item.quantity_delta > 0 ? '+' : ''}
                      {item.quantity_delta}
                    </td>
                    <td>{item.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function ImportPage({
  onRefresh,
}: {
  onRefresh: () => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!file) {
      setError('Оберіть файл CSV або XLSX.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      setLoading(true);
      setError('');
      setResult(null);

      const response = await api.post('/imports/pricelist', formData);

      setResult(response.data);
      await onRefresh();
    } catch (err: any) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content-stack">
      <div className="panel import-panel">
        <div className="panel-header">
          <div>
            <h3>Імпорт прайс-листа</h3>
            <p>Завантаження прайсів постачальників у форматах CSV та XLSX.</p>
          </div>

          <div className="panel-icon blue-icon">
            <FileSpreadsheet size={21} />
          </div>
        </div>

        <form onSubmit={submit}>
          <label className="upload-zone">
            <div className="upload-icon"><Upload size={27} /></div>

            <strong>
              {file
                ? file.name
                : 'Перетягніть файл сюди або натисніть для вибору'}
            </strong>

            <span>Підтримуються формати CSV та XLSX</span>

            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={event => setFile(event.target.files?.[0] || null)}
            />
          </label>

          {error && <div className="alert alert-error">{error}</div>}

          <div className="form-actions">
            <button
              className="button button-primary"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Імпорт...' : 'Завантажити прайс'}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3>Результат імпорту</h3>
              <p>Відповідь сервера</p>
            </div>

            <CheckCircle2 className="positive" />
          </div>

          <pre className="result-json">{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

function AnalyticsPage({
  analytics,
}: {
  analytics: AnalyticsSummary | null;
}) {
  if (!analytics) {
    return (
      <div className="panel">
        <EmptyState
          icon={<ChartNoAxesCombined size={25} />}
          title="Аналітика недоступна"
          text="Не вдалося отримати дані аналітики з сервера."
        />
      </div>
    );
  }

  return (
    <div className="content-stack">
      <section className="stats-grid stats-grid-two">
        <StatCard
          label="Оборот за період"
          value={formatMoney(analytics.revenue)}
          description="Загальна сума продажів"
          icon={<TrendingUp size={21} />}
          color="blue"
        />

        <StatCard
          label="Чистий прибуток"
          value={formatMoney(analytics.profit)}
          description="Результат продажів"
          icon={<Wallet size={21} />}
          color="green"
        />
      </section>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Оборотність за категоріями</h3>
            <p>Продажі та поточні складські залишки</p>
          </div>

          <ChartNoAxesCombined size={21} className="muted-icon" />
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Категорія</th>
                <th>Продано, од.</th>
                <th>Поточний залишок</th>
                <th>Коефіцієнт оборотності</th>
              </tr>
            </thead>

            <tbody>
              {analytics.turnover_by_category.map(item => (
                <tr key={item.category}>
                  <td><strong>{item.category}</strong></td>
                  <td>{item.sold_qty}</td>
                  <td>{item.current_stock}</td>
                  <td>{Number(item.turnover_ratio).toLocaleString('uk-UA')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      setError('');

      const response = await api.get<Supplier[]>('/suppliers');

      setSuppliers(Array.isArray(response.data) ? response.data : []);
    } catch (err: any) {
      setError(getError(err));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createSupplier = async () => {
    if (name.trim().length < 1) {
      setError('Введіть назву постачальника.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setMessage('');

      await api.post('/suppliers', { name: name.trim() });

      setName('');
      setMessage('Постачальника успішно додано.');

      await load();
    } catch (err: any) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content-stack">
      <div className="panel form-panel">
        <div className="panel-header">
          <div>
            <h3>Додати постачальника</h3>
            <p>Створення нового запису в довіднику.</p>
          </div>

          <div className="panel-icon green-icon"><Users size={21} /></div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Назва постачальника</span>
            <input
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="Наприклад, ТОВ Постачальник"
            />
          </label>

          <div className="field field-action">
            <span>&nbsp;</span>
            <button
              className="button button-primary"
              onClick={createSupplier}
              disabled={loading}
            >
              <Plus size={17} />
              {loading ? 'Збереження...' : 'Додати постачальника'}
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Список постачальників</h3>
            <p>Усього: {suppliers.length}</p>
          </div>

          <button className="button button-secondary" onClick={() => void load()}>
            <RefreshCw size={16} /> Оновити
          </button>
        </div>

        {suppliers.length === 0 ? (
          <EmptyState
            icon={<Users size={25} />}
            title="Постачальників поки немає"
            text="Додайте першого постачальника."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>ID</th><th>Назва постачальника</th></tr>
              </thead>

              <tbody>
                {suppliers.map(supplier => (
                  <tr key={supplier.id}>
                    <td>{supplier.id}</td>
                    <td><strong>{supplier.name}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('seller');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      setError('');

      const response = await api.get<User[]>('/users');

      setUsers(Array.isArray(response.data) ? response.data : []);
    } catch (err: any) {
      setError(getError(err));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createUser = async () => {
    if (username.trim().length < 2) {
      setError('Ім’я користувача повинно містити не менше 2 символів.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setMessage('');

      await api.post('/users', {
        username: username.trim(),
        role,
      });

      setUsername('');
      setMessage('Користувача успішно створено.');

      await load();
    } catch (err: any) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="content-stack">
      <div className="panel form-panel">
        <div className="panel-header">
          <div>
            <h3>Створити користувача</h3>
            <p>Додавання працівника та призначення ролі.</p>
          </div>

          <div className="panel-icon purple-icon"><UserRound size={21} /></div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Ім’я користувача</span>
            <input
              value={username}
              onChange={event => setUsername(event.target.value)}
              placeholder="Наприклад, seller_olena"
            />
          </label>

          <label className="field">
            <span>Роль</span>
            <select
              value={role}
              onChange={event => setRole(event.target.value as UserRole)}
            >
              <option value="seller">Продавець</option>
              <option value="storekeeper">Комірник</option>
              <option value="admin">Адміністратор</option>
            </select>
          </label>

          <div className="field field-action">
            <span>&nbsp;</span>
            <button
              className="button button-primary"
              onClick={createUser}
              disabled={loading}
            >
              <Plus size={17} />
              {loading ? 'Збереження...' : 'Створити користувача'}
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Користувачі системи</h3>
            <p>Усього: {users.length}</p>
          </div>

          <button className="button button-secondary" onClick={() => void load()}>
            <RefreshCw size={16} /> Оновити
          </button>
        </div>

        {users.length === 0 ? (
          <EmptyState
            icon={<Users size={25} />}
            title="Користувачів не знайдено"
            text="Створіть першого користувача."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>ID</th><th>Користувач</th><th>Роль</th></tr>
              </thead>

              <tbody>
                {users.map(user => (
                  <tr key={user.id}>
                    <td>{user.id}</td>
                    <td><strong>{user.username}</strong></td>
                    <td>
                      <span className="status-badge success">
                        {roleLabels[user.role]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;