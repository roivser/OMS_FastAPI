import { useEffect, useState, useCallback } from 'react';
import { apiClient } from './api/client';
import type { Product } from './types';

// Тип для нашего уведомления
type Toast = { message: string; type: 'success' | 'error' } | null;

function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast>(null);

  // Обернули функцию в useCallback, чтобы безопасно вызывать её откуда угодно
  const fetchProducts = useCallback(async () => {
    try {
      const response = await apiClient.get<Product[]>('/products/');
      setProducts(response.data);
    } catch (error) {
      console.error("Ошибка при загрузке товаров:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Первичная загрузка
  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Функция покупки
  const handleBuy = async (productId: string) => {
    try {
      // Отправляем тот самый JSON, который ожидает бэкенд (OrderCreate -> items)
      await apiClient.post('/orders/', {
        items: [{ product_id: productId, quantity: 1 }]
      });

      // Показываем зеленый тост
      showToast('Заказ успешно оформлен!', 'success');

      // Обновляем витрину, чтобы актуализировать остатки на складе
      fetchProducts();
    } catch (error: any) {
      // Если бэкенд вернул 400 (не хватает товара) — показываем красный тост
      const errorMessage = error.response?.data?.detail || 'Ошибка при оформлении заказа';
      showToast(errorMessage, 'error');
    }
  };

  // Хелпер для показа уведомлений на 3 секунды
  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans relative">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 flex justify-between items-center">
          <h1 className="text-3xl font-bold text-slate-800">OMS Витрина</h1>
          <span className="bg-slate-200 text-slate-700 px-3 py-1 rounded-full text-sm font-medium">
            Товаров в базе: {products.length}
          </span>
        </header>

        {loading ? (
          <div className="text-center text-gray-500 mt-20">Загрузка товаров из БД...</div>
        ) : (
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
                  // Делаем кнопку серой и некликабельной, если товара нет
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
        )}
      </div>

      {/* Всплывающее уведомление (Toast) в правом нижнем углу */}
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