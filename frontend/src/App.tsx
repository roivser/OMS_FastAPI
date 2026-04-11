import {useEffect, useState, useCallback, useMemo} from 'react';
import {apiClient} from './api/client';
import type {Product, Order, User} from './types';

type Toast = { message: string; type: 'success' | 'error' } | null;
type Tab = 'store' | 'cart' | 'dashboard' | 'admin'; // <-- Добавили вкладку cart

// Новый тип для элемента корзины
interface CartItem extends Product {
    cartQuantity: number;
}

function App() {
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [user, setUser] = useState<User | null>(null);
    const [isLoginMode, setIsLoginMode] = useState(true);
    const [authForm, setAuthForm] = useState({email: '', password: ''});

    const [activeTab, setActiveTab] = useState<Tab>('store');
    const [products, setProducts] = useState<Product[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState<Toast>(null);

    // --- СТЕЙТЫ КОРЗИНЫ И ЗАКАЗА ---
    const [cart, setCart] = useState<CartItem[]>([]);
    const [phone, setPhone] = useState('');

    const [productForm, setProductForm] = useState({
        name: '', description: '', price: '', stock_quantity: ''
    });

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({message, type});
        setTimeout(() => setToast(null), 3000);
    };

    const fetchMe = useCallback(async () => {
        try {
            const response = await apiClient.get<User>('/auth/me');
            setUser(response.data);
        } catch (error) {
            handleLogout();
        }
    }, []);

    const fetchProducts = useCallback(async () => {
        try {
            const response = await apiClient.get<Product[]>('/products/');
            setProducts(response.data);
        } catch (error) {
        }
    }, []);

    const fetchOrders = useCallback(async () => {
        try {
            const response = await apiClient.get<Order[]>('/orders/');
            setOrders(response.data);
        } catch (error) {
        }
    }, []);

    useEffect(() => {
        if (token) fetchMe();
    }, [token, fetchMe]);

    useEffect(() => {
        if (!token) return;
        setLoading(true);
        if (activeTab === 'store') fetchProducts().finally(() => setLoading(false));
        else if (activeTab === 'dashboard') fetchOrders().finally(() => setLoading(false));
        else setLoading(false);
    }, [activeTab, fetchProducts, fetchOrders, token]);

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (isLoginMode) {
                const formData = new URLSearchParams();
                formData.append('username', authForm.email);
                formData.append('password', authForm.password);
                const response = await apiClient.post('/auth/login', formData);
                localStorage.setItem('token', response.data.access_token);
                setToken(response.data.access_token);
                showToast('Успешный вход!', 'success');
            } else {
                await apiClient.post('/auth/register', {email: authForm.email, password: authForm.password});
                showToast('Регистрация успешна! Теперь войдите.', 'success');
                setIsLoginMode(true);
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
        setCart([]); // Очищаем корзину при выходе
        setActiveTab('store');
    };

    // --- ЛОГИКА КОРЗИНЫ ---
    const addToCart = (product: Product) => {
        setCart(prev => {
            const existing = prev.find(item => item.id === product.id);
            if (existing) {
                // Проверяем, чтобы не добавить больше, чем есть на складе
                if (existing.cartQuantity >= product.stock_quantity) {
                    showToast('Достигнут максимум на складе', 'error');
                    return prev;
                }
                return prev.map(item => item.id === product.id ? {...item, cartQuantity: item.cartQuantity + 1} : item);
            }
            showToast('Товар добавлен в корзину', 'success');
            return [...prev, {...product, cartQuantity: 1}];
        });
    };

    const removeFromCart = (productId: string) => {
        setCart(prev => prev.filter(item => item.id !== productId));
    };

    const cartTotal = useMemo(() => cart.reduce((sum, item) => sum + (item.price * item.cartQuantity), 0), [cart]);

    const handleCheckout = async (e: React.FormEvent) => {
        e.preventDefault();
        if (cart.length === 0) return showToast('Корзина пуста', 'error');

        try {
            const payload = {
                phone: phone, // Отправляем телефон!
                items: cart.map(item => ({
                    productId: item.id,
                    quantity: item.cartQuantity
                }))
            };

            await apiClient.post('/orders/', payload);
            showToast('Заказ успешно оформлен!', 'success');
            setCart([]); // Очищаем корзину
            setPhone(''); // Очищаем телефон
            setActiveTab('dashboard'); // Перекидываем юзера в список его заказов
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка оформления заказа', 'error');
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

    if (!token) {
        return (
            // ... (блок неавторизованного пользователя оставь без изменений, он идеален)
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
            </div>
        );
    }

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
                                    className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'store' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Витрина
                            </button>

                            {/* Новая кнопка Корзины с бэйджем */}
                            <button onClick={() => setActiveTab('cart')}
                                    className={`px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-2 transition-all ${activeTab === 'cart' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                Корзина
                                {cart.length > 0 && <span
                                    className="bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">{cart.length}</span>}
                            </button>

                            <button onClick={() => setActiveTab('dashboard')}
                                    className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Мои
                                заказы
                            </button>

                            {user?.is_admin && (
                                <button onClick={() => setActiveTab('admin')}
                                        className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'admin' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>Админка</button>
                            )}
                        </div>
                        <button onClick={handleLogout}
                                className="text-sm text-red-500 hover:bg-red-50 px-4 py-2 rounded-lg transition-colors font-medium">Выйти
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
                                {/* Изменили кнопку на "В корзину" */}
                                <button
                                    onClick={() => addToCart(product)}
                                    disabled={product.stock_quantity === 0}
                                    className={`w-full mt-6 font-medium py-2.5 rounded-xl transition-colors ${product.stock_quantity > 0 ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                                >
                                    {product.stock_quantity > 0 ? 'В корзину' : 'Нет в наличии'}
                                </button>
                            </div>
                        ))}
                    </div>
                ) : activeTab === 'cart' ? (
                    // --- ЭКРАН КОРЗИНЫ И ЧЕКАУТА ---
                    <div className="max-w-3xl mx-auto">
                        {cart.length === 0 ? (
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
                                <h2 className="text-2xl font-bold text-slate-800 mb-2">Ваша корзина пуста</h2>
                                <p className="text-slate-500 mb-6">Добавьте товары с витрины, чтобы оформить заказ.</p>
                                <button onClick={() => setActiveTab('store')}
                                        className="bg-blue-600 text-white px-6 py-2 rounded-xl font-medium">Перейти к
                                    товарам
                                </button>
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
                                <h2 className="text-2xl font-bold text-slate-800 mb-6">Оформление заказа</h2>
                                <div className="space-y-4 mb-8">
                                    {cart.map(item => (
                                        <div key={item.id}
                                             className="flex justify-between items-center border-b border-gray-50 pb-4">
                                            <div>
                                                <p className="font-bold text-slate-800">{item.name}</p>
                                                <p className="text-sm text-slate-500">{item.price} ₽
                                                    x {item.cartQuantity} шт.</p>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <span
                                                    className="font-bold text-slate-800">{item.price * item.cartQuantity} ₽</span>
                                                <button onClick={() => removeFromCart(item.id)}
                                                        className="text-red-500 hover:text-red-700 text-sm font-medium">Удалить
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <form onSubmit={handleCheckout}
                                      className="bg-slate-50 p-6 rounded-xl border border-gray-100">
                                    <div className="flex justify-between items-center mb-6">
                                        <span className="text-lg text-slate-600">Итого к оплате:</span>
                                        <span className="text-3xl font-black text-emerald-600">{cartTotal} ₽</span>
                                    </div>

                                    <div className="mb-6">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Телефон для
                                            связи</label>
                                        <input
                                            type="tel" required placeholder="+7 (999) 000-00-00"
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                        />
                                    </div>

                                    <button type="submit"
                                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl transition-colors text-lg shadow-sm">
                                        Подтвердить заказ
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                ) : activeTab === 'dashboard' ? (
                    // ... (экран Мои заказы без изменений)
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
                    // ... (экран Админки без изменений)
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