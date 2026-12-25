
import React, { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
} from 'react-router-dom';

import {
  Package,
  ShoppingCart,
  ClipboardCheck,
  UploadCloud,
  BarChart3,
  History,
} from 'lucide-react';

import { api, setApiRole } from './api';
import { UserRole, StockItem, AnalyticsSummary, Movement } from './types';

function StockPage() {
  const [items, setItems] = useState<StockItem[]>([]);
  const [lowOnly, setLowOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<StockItem | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [error, setError] = useState('');

  const loadStock = async () => {
    try {
      setError('');

      const res = await api.get<StockItem[]>('/stock', {
        params: {
          low: lowOnly,
          search: search || undefined,
        },
      });

      setItems(res.data);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        'Не удалось загрузить остатки'
      );
    }
  };

  useEffect(() => {
    loadStock();
  }, [lowOnly, search]);

  const openHistory = async (item: StockItem) => {
    setSelectedProduct(item);
    setMovements([]);

    try {
      const res = await api.get<Movement[]>(
        `/products/${item.product_id}/movements`
      );

      setMovements(res.data);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        'Не удалось загрузить историю движений'
      );
    }
  };

  return (
    <div>
      <h2>Остатки на складе</h2>

      <div
        style={{
          display: 'flex',
          gap: '12px',
          marginBottom: '16px',
          flexWrap: 'wrap',
        }}
      >
        <input
          placeholder="Поиск по артикулу или названию..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            padding: '8px',
            width: '280px',
          }}
        />

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={(e) => setLowOnly(e.target.checked)}
          />

          Только критический остаток
        </label>
      </div>

      {error && (
        <p style={{ color: '#dc2626', marginBottom: '12px' }}>
          {error}
        </p>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table
          border={1}
          cellPadding={8}
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            background: '#fff',
          }}
        >
          <thead>
            <tr style={{ background: '#e2e8f0' }}>
              <th>ID</th>
              <th>Артикул</th>
              <th>Название</th>
              <th>Категория</th>
              <th>Остаток</th>
              <th>Мин. порог</th>
              <th>История</th>
            </tr>
          </thead>

          <tbody>
            {items.map((item) => (
              <tr
                key={item.product_id}
                style={{
                  background:
                    item.quantity <= item.min_stock
                      ? '#fee2e2'
                      : 'transparent',
                }}
              >
                <td>{item.product_id}</td>
                <td>{item.sku}</td>
                <td>{item.name}</td>
                <td>{item.category}</td>
                <td>
                  <b>{item.quantity}</b>
                </td>
                <td>{item.min_stock}</td>
                <td>
                  <button
                    onClick={() => openHistory(item)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <History size={14} />
                    Движения
                  </button>
                </td>
              </tr>
            ))}

            {items.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center' }}>
                  Товары не найдены
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedProduct && (
        <div
          style={{
            marginTop: '24px',
            padding: '16px',
            background: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <h3 style={{ margin: 0 }}>
              История движений: {selectedProduct.name} (
              {selectedProduct.sku})
            </h3>

            <button onClick={() => setSelectedProduct(null)}>
              Закрыть
            </button>
          </div>

          {movements.length === 0 ? (
            <p>Движений по этому товару пока не зафиксировано.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table
                border={1}
                cellPadding={6}
                style={{
                  width: '100%',
                  marginTop: '12px',
                  borderCollapse: 'collapse',
                }}
              >
                <thead>
                  <tr style={{ background: '#f1f5f9' }}>
                    <th>Дата</th>
                    <th>Тип операции</th>
                    <th>Изменение</th>
                    <th>Причина / Документ</th>
                  </tr>
                </thead>

                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td>
                        {new Date(m.created_at).toLocaleString()}
                      </td>
                      <td>{m.type}</td>
                      <td
                        style={{
                          color:
                            m.quantity_delta > 0 ? 'green' : 'red',
                          fontWeight: 'bold',
                        }}
                      >
                        {m.quantity_delta > 0
                          ? `+${m.quantity_delta}`
                          : m.quantity_delta}
                      </td>
                      <td>{m.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SalesPage() {
  const [productId, setProductId] = useState(1);
  const [quantity, setQuantity] = useState(1);

  // Явно указываем string, чтобы TypeScript
  // разрешал вводить обычные строки.
  const [idemKey, setIdemKey] = useState<string>(
    () => crypto.randomUUID()
  );

  const [message, setMessage] = useState('');

  const handleSale = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      const res = await api.post('/sales', {
        items: [
          {
            product_id: Number(productId),
            quantity: Number(quantity),
          },
        ],
        idempotency_key: idemKey,
      });

      setMessage(
        `Успех (${res.data.status}): Чек #${res.data.sale_id}, сумма: ${res.data.total} грн.`
      );
    } catch (err: any) {
      if (err.response?.status === 409) {
        const d = err.response.data.detail;

        setMessage(
          `Ошибка 409: ${d.message}. Доступно на складе: ${d.available} шт.`
        );
      } else {
        setMessage(
          `Ошибка: ${
            err.response?.data?.detail || err.message
          }`
        );
      }
    }
  };

  return (
    <div>
      <h2>Оформление продажи (Касса)</h2>

      <form
        onSubmit={handleSale}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          maxWidth: '400px',
        }}
      >
        <label>
          ID товара:{' '}
          <input
            type="number"
            min={1}
            value={productId}
            onChange={(e) =>
              setProductId(Number(e.target.value))
            }
          />
        </label>

        <label>
          Количество:{' '}
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) =>
              setQuantity(Number(e.target.value))
            }
          />
        </label>

        <label>
          Ключ идемпотентности:

          <input
            value={idemKey}
            onChange={(e) => setIdemKey(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              marginTop: '4px',
              padding: '6px',
            }}
          />
        </label>

        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <button type="submit">
            Пробить чек
          </button>

          <button
            type="button"
            onClick={() => setIdemKey(crypto.randomUUID())}
          >
            Новый ключ
          </button>
        </div>
      </form>

      {message && (
        <p
          style={{
            marginTop: '16px',
            padding: '10px',
            background: '#e0f2fe',
          }}
        >
          {message}
        </p>
      )}
    </div>
  );
}

function WarehouseOpsPage() {
  const [productId, setProductId] = useState(1);
  const [qty, setQty] = useState(10);
  const [status, setStatus] = useState('');

  const handleReceipt = async () => {
    try {
      await api.post('/receipts', {
        supplier_id: 1,
        items: [
          {
            product_id: Number(productId),
            quantity: Number(qty),
          },
        ],
      });

      setStatus(
        `Приемка выполнена: +${qty} шт. к товару #${productId}`
      );
    } catch (err: any) {
      setStatus(
        `Ошибка: ${
          err.response?.data?.detail || err.message
        }`
      );
    }
  };

  const handleInventory = async () => {
    try {
      const res = await api.post('/inventory', {
        items: [
          {
            product_id: Number(productId),
            actual_quantity: Number(qty),
          },
        ],
      });

      setStatus(
        `Инвентаризация завершена: ${JSON.stringify(
          res.data.adjusted_items
        )}`
      );
    } catch (err: any) {
      setStatus(
        `Ошибка: ${
          err.response?.data?.detail || err.message
        }`
      );
    }
  };

  return (
    <div>
      <h2>Складские операции (Кладовщик)</h2>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          maxWidth: '400px',
        }}
      >
        <label>
          ID товара:{' '}
          <input
            type="number"
            min={1}
            value={productId}
            onChange={(e) =>
              setProductId(Number(e.target.value))
            }
          />
        </label>

        <label>
          Количество (приход или факт):{' '}
          <input
            type="number"
            min={0}
            value={qty}
            onChange={(e) =>
              setQty(Number(e.target.value))
            }
          />
        </label>

        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <button onClick={handleReceipt}>
            Оформить приемку (+)
          </button>

          <button onClick={handleInventory}>
            Провести инвентаризацию (=)
          </button>
        </div>
      </div>

      {status && (
        <p
          style={{
            marginTop: '16px',
            padding: '10px',
            background: '#dcfce7',
          }}
        >
          {status}
        </p>
      )}
    </div>
  );
}

function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleUpload = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (!file) {
      setError('Выберите файл для загрузки');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      setLoading(true);
      setError('');
      setResult(null);

      const res = await api.post(
        '/imports/pricelist',
        formData
      );

      setResult(res.data);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        'Ошибка импорта файла'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2>Импорт прайс-листа (CSV / XLSX)</h2>

      <form
        onSubmit={handleUpload}
        style={{
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(e) =>
            setFile(e.target.files?.[0] || null)
          }
        />

        <button type="submit" disabled={loading}>
          {loading ? 'Загрузка...' : 'Загрузить'}
        </button>
      </form>

      {error && (
        <p style={{ color: '#dc2626' }}>
          {error}
        </p>
      )}

      {result && (
        <pre
          style={{
            marginTop: '16px',
            padding: '12px',
            background: '#fff',
            border: '1px solid #cbd5e1',
            overflowX: 'auto',
          }}
        >
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const res = await api.get<AnalyticsSummary>(
          '/analytics'
        );

        setData(res.data);
        setError('');
      } catch (err: any) {
        setError(
          err.response?.data?.detail ||
          err.message ||
          'Не удалось загрузить аналитику'
        );
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  if (loading) {
    return <p>Загрузка аналитики...</p>;
  }

  if (error) {
    return (
      <div>
        <h2>Аналитика и отчеты</h2>
        <p style={{ color: '#dc2626' }}>
          Ошибка загрузки: {error}
        </p>
      </div>
    );
  }

  if (!data) {
    return <p>Нет данных аналитики.</p>;
  }

  return (
    <div>
      <h2>Аналитика и отчеты</h2>

      <div
        style={{
          display: 'flex',
          gap: '20px',
          marginBottom: '20px',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            padding: '16px',
            background: '#fff',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            minWidth: '180px',
          }}
        >
          <div>Оборот за период</div>
          <h3>{data.revenue} грн.</h3>
        </div>

        <div
          style={{
            padding: '16px',
            background: '#fff',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            minWidth: '180px',
          }}
        >
          <div>Чистая прибыль</div>
          <h3>{data.profit} грн.</h3>
        </div>
      </div>

      <h3>Оборачиваемость по категориям</h3>

      <div style={{ overflowX: 'auto' }}>
        <table
          border={1}
          cellPadding={8}
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            background: '#fff',
          }}
        >
          <thead>
            <tr style={{ background: '#e2e8f0' }}>
              <th>Категория</th>
              <th>Продано (шт.)</th>
              <th>Текущий остаток</th>
              <th>Коэф. оборачиваемости</th>
            </tr>
          </thead>

          <tbody>
            {data.turnover_by_category.map((c) => (
              <tr key={c.category}>
                <td>{c.category}</td>
                <td>{c.sold_qty}</td>
                <td>{c.current_stock}</td>
                <td>{c.turnover_ratio}</td>
              </tr>
            ))}

            {data.turnover_by_category.length === 0 && (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center' }}>
                  Нет данных по категориям
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function App() {
  const [role, setRole] = useState<UserRole>('seller');

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    setApiRole(newRole);
  };

  const linkStyle = ({ isActive }: { isActive: boolean }) => ({
    color: '#fff',
    textDecoration: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '9px 10px',
    borderRadius: '6px',
    background: isActive ? '#334155' : 'transparent',
  });

  return (
    <BrowserRouter>
      <div
        style={{
          display: 'flex',
          minHeight: '100vh',
        }}
      >
        <aside
          style={{
            width: '240px',
            flexShrink: 0,
            background: '#1e293b',
            color: '#fff',
            padding: '20px',
            boxSizing: 'border-box',
          }}
        >
          <h3 style={{ marginTop: 0 }}>
            Склад магазина
          </h3>

          <div style={{ marginBottom: '20px' }}>
            <label htmlFor="user-role">
              Текущая роль:
            </label>

            <select
              id="user-role"
              value={role}
              onChange={(e) =>
                handleRoleChange(e.target.value as UserRole)
              }
              style={{
                width: '100%',
                padding: '8px',
                marginTop: '6px',
              }}
            >
              <option value="seller">Продавец</option>
              <option value="storekeeper">Кладовщик</option>
              <option value="admin">Администратор</option>
            </select>
          </div>

          <nav
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <NavLink to="/" style={linkStyle}>
              <Package size={18} />
              Остатки
            </NavLink>

            {role === 'seller' && (
              <NavLink to="/sales" style={linkStyle}>
                <ShoppingCart size={18} />
                Продажи (Касса)
              </NavLink>
            )}

            {role === 'storekeeper' && (
              <NavLink to="/warehouse" style={linkStyle}>
                <ClipboardCheck size={18} />
                Приемка / Инвентаризация
              </NavLink>
            )}

            {role === 'admin' && (
              <>
                <NavLink to="/import" style={linkStyle}>
                  <UploadCloud size={18} />
                  Импорт прайсов
                </NavLink>

                <NavLink to="/analytics" style={linkStyle}>
                  <BarChart3 size={18} />
                  Аналитика
                </NavLink>
              </>
            )}
          </nav>
        </aside>

        <main
          style={{
            flex: 1,
            minWidth: 0,
            padding: '24px',
            background: '#f8fafc',
          }}
        >
          <Routes>
            <Route path="/" element={<StockPage />} />

            <Route
              path="/sales"
              element={
                role === 'seller' ? (
                  <SalesPage />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/warehouse"
              element={
                role === 'storekeeper' ? (
                  <WarehouseOpsPage />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/import"
              element={
                role === 'admin' ? (
                  <ImportPage />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/analytics"
              element={
                role === 'admin' ? (
                  <AnalyticsPage />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
