import { useEffect, useState, useCallback } from 'react';
import { apiClient } from './api/client';
import type { Product, Order } from './types';

type Toast = { message: string; type: 'success' | 'error' } | null;
type Tab = 'store' | 'dashboard';

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('store');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast>(null);

  // Загрузка товаров
  const fetchProducts = useCallback(async () => {
    try {
      const response = await apiClient.get<Product[]>('/products/');
      setProducts(response.data);
    } catch (error) {
      console.error("Ошибка при загрузке товаров:", error);
    }
  }, []);

  // Загрузка заказов
  const fetchOrders = useCallback(async () => {
    try {
      const response = await apiClient.get<Order[]>('/orders/');
      setOrders(response.data);
    } catch (error) {
      console.error("Ошибка при загрузке заказов:", error);
    }
  }, []);

  // При загрузке страницы и смене вкладок тянем нужные данные
  useEffect(() => {
    setLoading(true);
    if (activeTab === 'store') {
      fetchProducts().finally(() => setLoading(false));
    } else {
      fetchOrders().finally(() => setLoading(false));
    }
  }, [activeTab, fetchProducts, fetchOrders]);

  const handleBuy = async (productId: string) => {
    try {
      await apiClient.post('/orders/', {
        items: [{ product_id: productId, quantity: 1 }]
      });
      showToast('Заказ успешно оформлен!', 'success');
      fetchProducts(); // Обновляем остатки
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Ошибка при оформлении заказа';
      showToast(errorMessage, 'error');
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Хелпер для красивых бейджиков статуса
  const getStatusBadge = (status: Order['status']) => {
    const styles = {
      PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      PAID: 'bg-green-100 text-green-800 border-green-200',
      SHIPPED: 'bg-blue-100 text-blue-800 border-blue-200',
      CANCELLED: 'bg-red-100 text-red-800 border-red-200',
    };
    return (
      <span className={`px-2.5 py-1 text-xs font-bold rounded-full border ${styles[status]}`}>
        {status}
      </span>
    );
  };

  // Рендер таблицы заказов
  const renderDashboard = () => (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-gray-100 text-slate-500 text-sm">
              <th className="p-4 font-medium">ID Заказа</th>
              <th className="p-4 font-medium">Дата</th>
              <th className="p-4 font-medium">Статус</th>
              <th className="p-4 font-medium text-right">Сумма</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr><td colSpan={4} className="p-8 text-center text-gray-400">Заказов пока нет</td></tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="border-b border-gray-50 hover:bg-slate-50 transition-colors">
                  <td className="p-4 font-mono text-sm text-slate-600">
                    {order.id.split('-')[0]}... {/* Показываем только начало UUID */}
                  </td>
                  <td className="p-4 text-sm text-slate-600">
                    {new Date(order.created_at).toLocaleString('ru-RU')}
                  </td>
                  <td className="p-4">
                    {getStatusBadge(order.status)}
                  </td>
                  <td className="p-4 text-right font-bold text-slate-800">
                    {order.total_amount} ₽
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans relative">
      <div className="max-w-6xl mx-auto">

        {/* Навигация (Tabs) */}
        <header className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h1 className="text-3xl font-bold text-slate-800">OMS System</h1>
          <div className="flex bg-gray-200 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('store')}
              className={`px-6 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'store' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Витрина
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-6 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Дашборд
            </button>
          </div>
        </header>

        {/* Контент */}
        {loading ? (
          <div className="text-center text-gray-500 mt-20">Загрузка данных...</div>
        ) : activeTab === 'store' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => (
              <div key={product.id} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                <h2 className="text-xl font-bold text-slate-800">{product.name}</h2>
                <p className="text-slate-500 mt-2 text-sm line-clamp-2">{product.description}</p>

                <div className="mt-6 flex justify-between items-end">
                  <div>
                    <p className="text-xs text-slate-400 mb-1">Цена</p>
                    <p className="text-2xl font-black text-emerald-600">{product.price} ₽</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400 mb-1">На складе</p>
                    <span className="bg-blue-50 text-blue-700 px-2 py-1 rounded-lg text-sm font-bold">
                      {product.stock_quantity} шт.
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleBuy(product.id)}
                  disabled={product.stock_quantity === 0}
                  className={`w-full mt-6 font-medium py-2.5 rounded-xl transition-colors ${
                    product.stock_quantity > 0 
                      ? 'bg-slate-800 hover:bg-slate-700 text-white' 
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {product.stock_quantity > 0 ? 'Купить' : 'Нет в наличии'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          renderDashboard()
        )}
      </div>

      {toast && (
        <div className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-xl text-white font-medium transition-all ${
          toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'
        }`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default App;