import {useEffect, useState, useCallback} from 'react';
import {apiClient} from './api/client';
import type {Product, Order, User} from './types'; // Убедись, что тип User есть в index.ts

type Toast = { message: string; type: 'success' | 'error' } | null;
type Tab = 'store' | 'dashboard' | 'admin';

function App() {
    // --- СТЕЙТЫ АВТОРИЗАЦИИ ---
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [user, setUser] = useState<User | null>(null);
    const [isLoginMode, setIsLoginMode] = useState(true);
    const [authForm, setAuthForm] = useState({email: '', password: ''});

    // --- ОСНОВНЫЕ СТЕЙТЫ ---
    const [activeTab, setActiveTab] = useState<Tab>('store');
    const [products, setProducts] = useState<Product[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState<Toast>(null);

    const [productForm, setProductForm] = useState({
        name: '', description: '', price: '', stock_quantity: ''
    });

    // --- УТИЛИТА ДЛЯ УВЕДОМЛЕНИЙ ---
    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({message, type});
        setTimeout(() => setToast(null), 3000);
    };

    // --- АПИ ЗАПРОСЫ ---
    const fetchMe = useCallback(async () => {
        try {
            const response = await apiClient.get<User>('/auth/me');
            setUser(response.data);
        } catch (error) {
            console.error("Ошибка проверки токена", error);
            handleLogout(); // Разлогиниваем, если токен протух
        }
    }, []);

    const fetchProducts = useCallback(async () => {
        try {
            const response = await apiClient.get<Product[]>('/products/');
            setProducts(response.data);
        } catch (error) {
            console.error("Ошибка при загрузке товаров", error);
        }
    }, []);

    const fetchOrders = useCallback(async () => {
        try {
            const response = await apiClient.get<Order[]>('/orders/');
            setOrders(response.data);
        } catch (error) {
            console.error("Ошибка при загрузке заказов", error);
        }
    }, []);

    // --- ЭФФЕКТЫ ---
    // Загружаем профиль юзера, если есть токен
    useEffect(() => {
        if (token) {
            fetchMe();
        }
    }, [token, fetchMe]);

    // Загружаем данные в зависимости от активной вкладки
    useEffect(() => {
        if (!token) return;

        setLoading(true);
        if (activeTab === 'store') {
            fetchProducts().finally(() => setLoading(false));
        } else if (activeTab === 'dashboard') {
            fetchOrders().finally(() => setLoading(false));
        } else {
            setLoading(false); // Для админки просто выключаем лоадер
        }
    }, [activeTab, fetchProducts, fetchOrders, token]);

    // --- ОБРАБОТЧИКИ ДЕЙСТВИЙ ---
    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (isLoginMode) {
                // FastAPI OAuth2PasswordRequestForm ожидает данные в формате form-data
                const formData = new URLSearchParams();
                formData.append('username', authForm.email);
                formData.append('password', authForm.password);

                const response = await apiClient.post('/auth/login', formData);
                const accessToken = response.data.access_token;

                localStorage.setItem('token', accessToken);
                setToken(accessToken);
                showToast('Успешный вход!', 'success');
            } else {
                // Регистрация принимает обычный JSON
                await apiClient.post('/auth/register', {
                    email: authForm.email,
                    password: authForm.password
                });
                showToast('Регистрация успешна! Теперь войдите.', 'success');
                setIsLoginMode(true);
                setAuthForm({...authForm, password: ''});
            }
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка авторизации', 'error');
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
        setOrders([]);
        setActiveTab('store'); // Сбрасываем вкладку на дефолтную
    };

    const handleBuy = async (productId: string) => {
        try {
            await apiClient.post('/orders/', {items: [{productId: productId, quantity: 1}]});
            showToast('Заказ успешно оформлен!', 'success');
            fetchProducts(); // Обновляем остатки на складе
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка заказа', 'error');
        }
    };

    const handleCreateProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await apiClient.post('/products/', {
                name: productForm.name,
                description: productForm.description,
                price: Number(productForm.price),
                stock_quantity: Number(productForm.stock_quantity)
            });
            showToast('Товар успешно добавлен!', 'success');
            setProductForm({name: '', description: '', price: '', stock_quantity: ''});
            fetchProducts();
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка создания товара', 'error');
        }
    };

    // --- РЕНДЕР: ЭКРАН НЕАВТОРИЗОВАННОГО ПОЛЬЗОВАТЕЛЯ ---
    if (!token) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 max-w-md w-full">
                    <h1 className="text-3xl font-bold text-slate-800 mb-2 text-center">OMS System</h1>
                    <p className="text-slate-500 mb-8 text-center">
                        {isLoginMode ? 'Войдите в систему для продолжения' : 'Создайте новый аккаунт'}
                    </p>

                    <form onSubmit={handleAuth} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                            <input
                                type="email" required
                                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                value={authForm.email}
                                onChange={(e) => setAuthForm({...authForm, email: e.target.value})}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Пароль</label>
                            <input
                                type="password" required minLength={4}
                                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                value={authForm.password}
                                onChange={(e) => setAuthForm({...authForm, password: e.target.value})}
                            />
                        </div>
                        <button type="submit"
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-xl transition-colors">
                            {isLoginMode ? 'Войти' : 'Зарегистрироваться'}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <button onClick={() => setIsLoginMode(!isLoginMode)}
                                className="text-sm text-blue-600 hover:underline">
                            {isLoginMode ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
                        </button>
                    </div>
                </div>
                {/* Тост уведомлений для страницы логина */}
                {toast && (
                    <div
                        className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-xl text-white font-medium ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>
                        {toast.message}
                    </div>
                )}
            </div>
        );
    }

    // --- РЕНДЕР: ОСНОВНОЕ ПРИЛОЖЕНИЕ ---
    return (
        <div className="min-h-screen bg-gray-50 p-8 font-sans relative">
            <div className="max-w-6xl mx-auto">
                <header className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-center gap-4">
                        <h1 className="text-3xl font-bold text-slate-800">OMS System</h1>
                        <div className="flex items-center gap-3 ml-4 border-l pl-4 border-gray-200">
                            <span className="text-sm font-medium text-slate-600">{user?.email}</span>
                            {user?.is_admin && <span
                                className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-xs font-bold">ADMIN</span>}
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="flex bg-gray-200 p-1 rounded-xl">
                            <button onClick={() => setActiveTab('store')}
                                    className={`px-6 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'store' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>
                                Витрина
                            </button>
                            <button onClick={() => setActiveTab('dashboard')}
                                    className={`px-6 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>
                                Мои заказы
                            </button>

                            {/* ВКЛАДКА АДМИНКИ (ТОЛЬКО ДЛЯ is_admin === true) */}
                            {user?.is_admin && (
                                <button onClick={() => setActiveTab('admin')}
                                        className={`px-6 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'admin' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                    Админка
                                </button>
                            )}
                        </div>
                        <button onClick={handleLogout}
                                className="text-sm text-red-500 hover:bg-red-50 px-4 py-2 rounded-lg transition-colors font-medium">
                            Выйти
                        </button>
                    </div>
                </header>

                {loading ? (
                    <div className="text-center text-gray-500 mt-20 font-medium">Загрузка данных...</div>
                ) : activeTab === 'store' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {products.map((product) => (
                            <div key={product.id}
                                 className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                                <h2 className="text-xl font-bold text-slate-800">{product.name}</h2>
                                <p className="text-slate-500 mt-2 text-sm line-clamp-2">{product.description}</p>
                                <div className="mt-6 flex justify-between items-end">
                                    <div>
                                        <p className="text-xs text-slate-400 mb-1">Цена</p>
                                        <p className="text-2xl font-black text-emerald-600">{product.price} ₽</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-slate-400 mb-1">На складе</p>
                                        <span
                                            className="bg-blue-50 text-blue-700 px-2 py-1 rounded-lg text-sm font-bold">{product.stock_quantity} шт.</span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleBuy(product.id)}
                                    disabled={product.stock_quantity === 0}
                                    className={`w-full mt-6 font-medium py-2.5 rounded-xl transition-colors ${product.stock_quantity > 0 ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                                >
                                    {product.stock_quantity > 0 ? 'Купить' : 'Нет в наличии'}
                                </button>
                            </div>
                        ))}
                    </div>
                ) : activeTab === 'dashboard' ? (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        {orders.length === 0 ? (
                            <div className="p-8 text-center text-slate-500">У вас пока нет заказов.</div>
                        ) : (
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
                                {orders.map((order) => (
                                    <tr key={order.id}
                                        className="border-b border-gray-50 hover:bg-slate-50 transition-colors">
                                        <td className="p-4 font-mono text-sm text-slate-600">{order.id.split('-')[0]}...</td>
                                        <td className="p-4 text-sm text-slate-600">{new Date(order.createdAt).toLocaleString('ru-RU')}</td>
                                        <td className="p-4 text-sm font-medium text-amber-600">{order.status || 'PENDING'}</td>
                                        <td className="p-4 text-right font-bold text-slate-800">{order.totalAmount} ₽</td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                ) : (
                    // Экран админки (отрендерится только если activeTab === 'admin', а туда не попасть без is_admin)
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-2xl mx-auto">
                        <h2 className="text-2xl font-bold text-slate-800 mb-6">Добавить новый товар</h2>
                        <form onSubmit={handleCreateProduct} className="space-y-5">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Название</label>
                                <input type="text" required
                                       className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                       value={productForm.name}
                                       onChange={e => setProductForm({...productForm, name: e.target.value})}/>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Описание</label>
                                <textarea required rows={3}
                                          className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                          value={productForm.description} onChange={e => setProductForm({
                                    ...productForm,
                                    description: e.target.value
                                })}/>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Цена (₽)</label>
                                    <input type="number" required min="0"
                                           className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                           value={productForm.price}
                                           onChange={e => setProductForm({...productForm, price: e.target.value})}/>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Количество
                                        (шт)</label>
                                    <input type="number" required min="0"
                                           className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                           value={productForm.stock_quantity} onChange={e => setProductForm({
                                        ...productForm,
                                        stock_quantity: e.target.value
                                    })}/>
                                </div>
                            </div>
                            <button type="submit"
                                    className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-xl transition-colors">
                                Создать товар
                            </button>
                        </form>
                    </div>
                )}
            </div>

            {/* Глобальный текст уведомлений */}
            {toast && (
                <div
                    className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-xl text-white font-medium transition-all ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>
                    {toast.message}
                </div>
            )}
        </div>
    );
}

export default App;