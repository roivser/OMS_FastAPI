import { useEffect, useState, useCallback } from 'react';
import { apiClient } from './api/client';
import type { Product, Order } from './types';

type Toast = { message: string; type: 'success' | 'error' } | null;
type Tab = 'store' | 'dashboard' | 'admin'; // <-- Добавили вкладку admin

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('store');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast>(null);

  // Стейт для формы создания товара
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    stock_quantity: ''
  });

  const fetchProducts = useCallback(async () => {
    try {
      const response = await apiClient.get<Product[]>('/products/');
      setProducts(response.data);
    } catch (error) {
      console.error("Ошибка при загрузке товаров:", error);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const response = await apiClient.get<Order[]>('/orders/');
      setOrders(response.data);
    } catch (error) {
      console.error("Ошибка при загрузке заказов:", error);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    if (activeTab === 'store') {
      fetchProducts().finally(() => setLoading(false));
    } else if (activeTab === 'dashboard') {
      fetchOrders().finally(() => setLoading(false));
    } else {
      setLoading(false); // Для админки ничего грузить не надо
    }
  }, [activeTab, fetchProducts, fetchOrders]);

  const handleBuy = async (productId: string) => {
    try {
      await apiClient.post('/orders/', {
        items: [{ product_id: productId, quantity: 1 }]
      });
      showToast('Заказ успешно оформлен!', 'success');
      fetchProducts();
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Ошибка при оформлении заказа';
      showToast(errorMessage, 'error');
    }
  };

  // Функция создания нового товара
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault(); // Останавливаем перезагрузку страницы
    try {
      await apiClient.post('/products/', {
        name: productForm.name,
        description: productForm.description,
        price: Number(productForm.price),
        stock_quantity: Number(productForm.stock_quantity)
      });
      showToast('Товар успешно добавлен на витрину!', 'success');
      // Очищаем форму
      setProductForm({ name: '', description: '', price: '', stock_quantity: '' });
      // В фоне обновляем список товаров
      fetchProducts();
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Ошибка при создании товара';
      showToast(errorMessage, 'error');
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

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
                  <td className="p-4 font-mono text-sm text-slate-600">{order.id.split('-')[0]}...</td>
                  <td className="p-4 text-sm text-slate-600">{new Date(order.createdAt).toLocaleString('ru-RU')}</td>
                  <td className="p-4">{getStatusBadge(order.status)}</td>
                  <td className="p-4 text-right font-bold text-slate-800">{order.totalAmount} ₽</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  // Рендер формы создания товара
  const renderAdmin = () => (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800 mb-6">Добавить новый товар</h2>
      <form onSubmit={handleCreateProduct} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Название товара</label>
          <input
            type="text"
            required
            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
            value={productForm.name}
            onChange={(e) => setProductForm({...productForm, name: e.target.value})}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Описание</label>
          <textarea
            required
            rows={3}
            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"
            value={productForm.description}
            onChange={(e) => setProductForm({...productForm, description: e.target.value})}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Цена (₽)</label>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
              value={productForm.price}
              onChange={(e) => setProductForm({...productForm, price: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Количество на складе</label>
            <input
              type="number"
              required
              min="0"
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
              value={productForm.stock_quantity}
              onChange={(e) => setProductForm({...productForm, stock_quantity: e.target.value})}
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-xl transition-colors shadow-sm"
        >
          Создать товар
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans relative">
      <div className="max-w-6xl mx-auto">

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
              Заказы
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`px-6 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'admin' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Админка
            </button>
          </div>
        </header>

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
            {/* Карточка-заглушка для перехода в админку */}
            <div
              onClick={() => setActiveTab('admin')}
              className="bg-gray-50 rounded-2xl p-6 border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50 transition-all cursor-pointer flex flex-col items-center justify-center text-gray-500 hover:text-blue-600 min-h-[250px]"
            >
              <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path>
              </svg>
              <span className="font-medium">Добавить товар</span>
            </div>
          </div>
        ) : activeTab === 'dashboard' ? (
          renderDashboard()
        ) : (
          renderAdmin()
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