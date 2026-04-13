import {useEffect, useState, useCallback} from 'react';
import {apiClient, uploadFile} from './api/client';
import type {Product, Order, User} from './types';

type Toast = { message: string; type: 'success' | 'error' } | null;
type Tab = 'store' | 'cart' | 'dashboard' | 'admin' | 'profile' | 'about' | 'privacy';

interface CartItem extends Product {
    cartQuantity: number;
}

function App() {
    // --- СОСТОЯНИЯ ---
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [user, setUser] = useState<User | null>(null);
    const [isLoginMode, setIsLoginMode] = useState(true);
    const [authForm, setAuthForm] = useState({email: '', password: ''});
    const [profileForm, setProfileForm] = useState({name: '', email: '', phone: '', password: ''});

    const [activeTab, setActiveTab] = useState<Tab>('store');
    const [products, setProducts] = useState<Product[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [adminOrders, setAdminOrders] = useState<Order[]>([]);

    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState<Toast>(null);

    const [cart, setCart] = useState<CartItem[]>([]);
    const [orderPhone, setOrderPhone] = useState('');
    const [orderName, setOrderName] = useState('');

    const [productForm, setProductForm] = useState({name: '', description: '', price: '', stock_quantity: ''});
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);

    // --- УТИЛИТЫ ---
    const showToast = (message: any, type: 'success' | 'error') => {
        let safeMessage = "Ошибка";
        if (typeof message === 'string') safeMessage = message;
        else if (message?.detail) safeMessage = typeof message.detail === 'string' ? message.detail : JSON.stringify(message.detail);
        setToast({message: safeMessage, type});
        setTimeout(() => setToast(null), 3000);
    };

    const getStatusColor = (status: string) => {
        const s = (status || '').toLowerCase();
        if (s === 'paid' || s === 'completed') return 'bg-emerald-100 text-emerald-800';
        if (s === 'cancelled' || s === 'canceled') return 'bg-red-100 text-red-800';
        return 'bg-amber-100 text-amber-800';
    };

    // --- API ЗАПРОСЫ ---
    const fetchMe = useCallback(async () => {
        try {
            const response = await apiClient.get<User>('/auth/me');
            const data = response.data;
            setUser(data);
            setProfileForm({name: data.name || '', email: data.email || '', phone: data.phone || '', password: ''});
            setOrderPhone(data.phone || '');
            setOrderName(data.name || '');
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

    const fetchAdminOrders = useCallback(async () => {
        try {
            const response = await apiClient.get<Order[]>('/orders/all');
            setAdminOrders(response.data);
        } catch (error) {
        }
    }, []);

    useEffect(() => {
        if (token) {
            fetchMe();
            fetchProducts();
        }
    }, [token, fetchMe, fetchProducts]);

    useEffect(() => {
        if (!token || !user) return;
        setLoading(true);
        if (activeTab === 'store') fetchProducts().finally(() => setLoading(false));
        else if (activeTab === 'dashboard') fetchOrders().finally(() => setLoading(false));
        else if (activeTab === 'admin') {
            fetchProducts();
            fetchAdminOrders().finally(() => setLoading(false));
        } else setLoading(false);
    }, [activeTab, fetchProducts, fetchOrders, fetchAdminOrders, token, user]);

    // --- ОБРАБОТЧИКИ ---
    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (isLoginMode) {
                const formData = new URLSearchParams();
                formData.append('username', authForm.email);
                formData.append('password', authForm.password);
                const response = await apiClient.post('/auth/login', formData, {
                    headers: {'Content-Type': 'application/x-www-form-urlencoded'}
                });
                const newToken = response.data.access_token;
                localStorage.setItem('token', newToken);
                setToken(newToken);
                await fetchMe();
                showToast('Успешный вход!', 'success');
            } else {
                await apiClient.post('/auth/register', {email: authForm.email, password: authForm.password});
                showToast('Регистрация успешна!', 'success');
                setIsLoginMode(true);
            }
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка авторизации', 'error');
        }
    };

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const payload: any = {...profileForm};
            if (!payload.password) delete payload.password;
            const response = await apiClient.patch('/auth/me', payload);
            setUser(response.data);
            showToast('Профиль обновлен!', 'success');
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка', 'error');
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
        setCart([]);
        setOrders([]);
        setAdminOrders([]);
        setActiveTab('store');
    };

    // Добавление в корзину с витрины
    const addToCart = (product: Product) => {
        setCart(prev => {
            const ex = prev.find(item => item.id === product.id);
            if (ex) {
                if (ex.cartQuantity >= product.stock_quantity) {
                    showToast('Достигнут максимум на складе', 'error');
                    return prev;
                }
                return prev.map(item => item.id === product.id ? {...item, cartQuantity: item.cartQuantity + 1} : item);
            }
            showToast('В корзине', 'success');
            return [...prev, {...product, cartQuantity: 1}];
        });
    };

    // Изменение количества прямо в корзине
    const updateCartQuantity = (productId: string, delta: number) => {
        setCart(prev => {
            const existing = prev.find(item => item.id === productId);
            if (!existing) return prev;

            const newQuantity = existing.cartQuantity + delta;

            if (newQuantity > existing.stock_quantity) {
                showToast('Больше нет в наличии', 'error');
                return prev;
            }

            if (newQuantity <= 0) {
                return prev.filter(item => item.id !== productId);
            }

            return prev.map(item => item.id === productId ? {...item, cartQuantity: newQuantity} : item);
        });
    };

    const removeFromCart = (id: string) => setCart(prev => prev.filter(i => i.id !== id));

    const handleCheckout = async (e: React.FormEvent) => {
        e.preventDefault();
        if (cart.length === 0) return showToast('Корзина пуста', 'error');
        try {
            await apiClient.post('/orders/', {
                name: orderName,
                phone: orderPhone,
                items: cart.map(item => ({productId: item.id, quantity: item.cartQuantity}))
            });
            showToast('Заказ оформлен!', 'success');
            setCart([]);
            setActiveTab('dashboard');
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка оформления', 'error');
        }
    };

    const handleEditStart = (p: Product) => {
        setEditingId(p.id);
        setProductForm({
            name: p.name,
            description: p.description,
            price: p.price.toString(),
            stock_quantity: p.stock_quantity.toString()
        });
        window.scrollTo({top: 0, behavior: 'smooth'});
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setSelectedFile(null);
        setProductForm({name: '', description: '', price: '', stock_quantity: ''});
    };

    const handleSubmitProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            let img = editingId ? products.find(p => p.id === editingId)?.image_url : null;
            if (selectedFile) img = await uploadFile(selectedFile);
            const data = {
                name: productForm.name,
                description: productForm.description,
                price: Number(productForm.price),
                stock_quantity: Number(productForm.stock_quantity),
                image_url: img
            };
            if (editingId) await apiClient.put(`/products/${editingId}`, data);
            else await apiClient.post('/products/', data);

            handleCancelEdit();
            fetchProducts();
            showToast('Готово!', 'success');
        } catch (error: any) {
            showToast('Ошибка сохранения', 'error');
        }
    };

    const handleDeleteProduct = async (id: string) => {
        if (!window.confirm('Удалить этот товар?')) return;
        try {
            await apiClient.delete(`/products/${id}`);
            fetchProducts();
            showToast('Товар удален', 'success');
        } catch (error: any) {
            showToast('Ошибка удаления', 'error');
        }
    };

    // --- РЕНДЕР ---
    if (!token) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white p-8 rounded-2xl shadow-sm border max-w-md w-full">
                    <h1 className="text-3xl font-bold text-center mb-6 text-blue-600 italic">OMS System</h1>
                    <form onSubmit={handleAuth} className="space-y-4">
                        <input type="email" placeholder="Email" required
                               className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                               value={authForm.email}
                               onChange={(e) => setAuthForm({...authForm, email: e.target.value})}/>
                        <input type="password" placeholder="Пароль" required
                               className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                               value={authForm.password}
                               onChange={(e) => setAuthForm({...authForm, password: e.target.value})}/>
                        <button type="submit"
                                className="w-full bg-blue-600 hover:bg-blue-700 transition-colors text-white py-3 rounded-xl font-bold shadow-lg shadow-blue-100">{isLoginMode ? 'Войти' : 'Регистрация'}</button>
                    </form>
                    <button onClick={() => setIsLoginMode(!isLoginMode)}
                            className="w-full mt-6 text-sm text-blue-600 underline text-center block">
                        {isLoginMode ? 'Нет аккаунта? Зарегистрируйтесь' : 'Уже есть аккаунт? Войти'}
                    </button>
                </div>
            </div>
        );
    }

    if (!user) return <div
        className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 animate-pulse font-medium">Загрузка
        данных...</div>;

    return (
        <div className="min-h-screen bg-gray-50 p-4 md:p-8 font-sans relative flex flex-col">
            <div className="max-w-7xl mx-auto w-full flex-1">
                <header
                    className="mb-8 flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-4">
                        <div
                            className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                            {(user.name || user.email || "?")[0].toUpperCase()}
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-800">{user.name || "Пользователь"}</h1>
                            <p className="text-xs text-slate-400">{user.email}</p>
                        </div>
                    </div>
                    <div
                        className="flex bg-gray-100 p-1 rounded-xl text-sm overflow-x-auto w-full md:w-auto hide-scrollbar">
                        <button onClick={() => setActiveTab('store')}
                                className={`whitespace-nowrap px-4 py-2 rounded-lg font-medium text-sm transition-colors ${activeTab === 'store' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Витрина
                        </button>
                        <button onClick={() => setActiveTab('cart')}
                                className={`whitespace-nowrap px-4 py-2 rounded-lg font-medium text-sm transition-colors ${activeTab === 'cart' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}>Корзина
                            ({cart.length})
                        </button>
                        <button onClick={() => setActiveTab('dashboard')}
                                className={`whitespace-nowrap px-4 py-2 rounded-lg font-medium text-sm transition-colors ${activeTab === 'dashboard' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Заказы
                        </button>
                        <button onClick={() => setActiveTab('profile')}
                                className={`whitespace-nowrap px-4 py-2 rounded-lg font-medium text-sm transition-colors ${activeTab === 'profile' ? 'bg-white shadow-sm text-orange-600' : 'text-slate-500'}`}>Профиль
                        </button>
                        {user.is_admin && <button onClick={() => setActiveTab('admin')}
                                                  className={`whitespace-nowrap px-4 py-2 rounded-lg font-medium text-sm transition-colors ${activeTab === 'admin' ? 'bg-white shadow-sm text-purple-600' : 'text-slate-500'}`}>Админка</button>}
                    </div>
                    <button onClick={handleLogout}
                            className="text-sm text-red-500 px-4 py-2 hover:bg-red-50 rounded-lg font-medium transition-colors w-full md:w-auto text-right md:text-center">Выйти
                    </button>
                </header>

                {loading ? <div className="text-center py-20 text-slate-400 animate-pulse font-medium">Обновление
                        данных...</div> :
                    activeTab === 'store' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {products.map((p) => (
                                <div key={p.id}
                                     className="bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col group transition-shadow hover:shadow-md">
                                    <div className="h-48 bg-slate-50 flex items-center justify-center overflow-hidden">
                                        {p.image_url ? <img src={`http://localhost:8000${p.image_url}`}
                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                            alt=""/> :
                                            <span className="text-slate-300 font-medium">Нет фото</span>}
                                    </div>
                                    <div className="p-6 flex-1 flex flex-col">
                                        <h2 className="text-lg font-bold text-slate-800 mb-2">{p.name}</h2>
                                        <p className="text-sm text-slate-500 flex-1 line-clamp-2">{p.description}</p>
                                        <div className="mt-4 flex flex-col gap-3">
                                            <div className="flex justify-between items-center">
                                                <span
                                                    className="text-2xl font-black text-emerald-600">{p.price} ₽</span>
                                                <span
                                                    className={`px-2 py-1 rounded-lg text-xs font-bold ${p.stock_quantity > 0 ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-600'}`}>Остаток: {p.stock_quantity} шт.</span>
                                            </div>
                                            <button onClick={() => addToCart(p)} disabled={p.stock_quantity === 0}
                                                    className={`w-full py-2.5 rounded-xl font-bold shadow-lg transition-colors ${p.stock_quantity > 0 ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
                                                {p.stock_quantity > 0 ? 'В корзину' : 'Нет в наличии'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : activeTab === 'profile' ? (
                        <div className="max-w-md mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                            <h2 className="text-2xl font-bold mb-6">Профиль пользователя</h2>
                            <form onSubmit={handleUpdateProfile} className="space-y-4">
                                <div>
                                    <label
                                        className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Имя</label>
                                    <input type="text" placeholder="Иван Иванов"
                                           className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                           value={profileForm.name}
                                           onChange={e => setProfileForm({...profileForm, name: e.target.value})}/>
                                </div>
                                <div>
                                    <label
                                        className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Email</label>
                                    <input type="email" placeholder="Email"
                                           className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                           value={profileForm.email}
                                           onChange={e => setProfileForm({...profileForm, email: e.target.value})}/>
                                </div>
                                <div>
                                    <label
                                        className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Телефон</label>
                                    <input type="tel" placeholder="+7 (999) 000-00-00"
                                           className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                           value={profileForm.phone}
                                           onChange={e => setProfileForm({...profileForm, phone: e.target.value})}/>
                                </div>
                                <div className="pt-4 border-t">
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Новый
                                        пароль (опционально)</label>
                                    <input type="password" placeholder="Оставьте пустым"
                                           className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                           value={profileForm.password}
                                           onChange={e => setProfileForm({...profileForm, password: e.target.value})}/>
                                </div>
                                <button type="submit"
                                        className="w-full bg-blue-600 hover:bg-blue-700 transition-colors text-white py-3 rounded-xl font-bold shadow-lg shadow-blue-100 mt-2">Сохранить
                                </button>
                            </form>
                        </div>
                    ) : activeTab === 'about' ? (
                        <div className="max-w-3xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                            <h2 className="text-2xl font-bold mb-6 text-slate-800">О компании OMS System</h2>
                            <div className="space-y-4 text-slate-600 leading-relaxed">
                                <p>Добро пожаловать в OMS System — современную платформу для удобных покупок и
                                    управления заказами.</p>
                                <p>Наша цель — предоставить клиентам максимально прозрачный и быстрый сервис, а
                                    администраторам — мощный инструмент для ведения бизнеса.</p>
                                <p>Свяжитесь с нами: <a href="mailto:support@omssystem.ru"
                                                        className="text-blue-600 font-medium hover:underline">support@omssystem.ru</a>
                                </p>
                            </div>
                        </div>
                    ) : activeTab === 'privacy' ? (
                        <div className="max-w-3xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                            <h2 className="text-2xl font-bold mb-6 text-slate-800">Политика конфиденциальности</h2>
                            <div className="space-y-4 text-slate-600 leading-relaxed text-sm">
                                <h3 className="font-bold text-slate-800 text-base mt-6">1. Общие положения</h3>
                                <p>Настоящая политика конфиденциальности устанавливает порядок получения, хранения,
                                    обработки, использования и раскрытия персональных данных пользователя.</p>
                                <h3 className="font-bold text-slate-800 text-base mt-6">2. Какие данные мы собираем</h3>
                                <ul className="list-disc pl-5 space-y-2">
                                    <li>Имя и контактный телефон (для оформления заказов)</li>
                                    <li>Адрес электронной почты (для авторизации и уведомлений)</li>
                                    <li>Историю заказов для обеспечения гарантийного обслуживания</li>
                                </ul>
                                <h3 className="font-bold text-slate-800 text-base mt-6">3. Использование данных</h3>
                                <p>Мы не передаем ваши данные третьим лицам. Информация используется исключительно для
                                    обработки ваших заказов и улучшения качества сервиса.</p>
                            </div>
                        </div>
                    ) : activeTab === 'cart' ? (
                        <div className="max-w-3xl mx-auto bg-white p-8 rounded-2xl shadow-sm border">
                            <h2 className="text-2xl font-bold mb-6">Ваша корзина</h2>
                            {cart.length === 0 ? <p className="text-center py-10 text-slate-400">Корзина пуста</p> : (
                                <form onSubmit={handleCheckout}>
                                    <div className="space-y-4 mb-8">
                                        {cart.map(i => (
                                            <div key={i.id}
                                                 className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-4 border-b border-gray-100 pb-4">
                                                <div className="flex-1">
                                                    <div className="font-bold text-slate-800">{i.name}</div>
                                                    <div className="text-xs text-slate-400">{i.price} ₽ / шт.</div>
                                                </div>

                                                {/* Кнопки изменения количества */}
                                                <div
                                                    className="flex items-center gap-3 bg-slate-50 rounded-xl p-1 border border-gray-100">
                                                    <button type="button" onClick={() => updateCartQuantity(i.id, -1)}
                                                            className="w-8 h-8 flex items-center justify-center bg-white rounded-lg shadow-sm text-slate-600 font-bold hover:bg-gray-50 transition-colors">-
                                                    </button>
                                                    <span
                                                        className="font-bold text-sm w-6 text-center">{i.cartQuantity}</span>
                                                    <button type="button" onClick={() => updateCartQuantity(i.id, 1)}
                                                            disabled={i.cartQuantity >= i.stock_quantity}
                                                            className={`w-8 h-8 flex items-center justify-center rounded-lg font-bold transition-colors ${i.cartQuantity >= i.stock_quantity ? 'bg-transparent text-gray-300 cursor-not-allowed' : 'bg-white shadow-sm text-slate-600 hover:bg-gray-50'}`}>+
                                                    </button>
                                                </div>

                                                <div
                                                    className="flex items-center justify-between sm:flex-col sm:items-end w-full sm:w-auto">
                                                    <div
                                                        className="font-bold text-blue-600">{i.price * i.cartQuantity} ₽
                                                    </div>
                                                    <button type="button" onClick={() => removeFromCart(i.id)}
                                                            className="text-red-500 text-xs font-bold hover:text-red-700 transition-colors sm:mt-1">Удалить
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div
                                        className="flex justify-between items-center text-xl font-bold mb-6 bg-slate-50 p-4 rounded-xl border border-gray-100">
                                        <span>Итого к оплате:</span><span
                                        className="text-3xl text-emerald-600">{cart.reduce((s, i) => s + (i.price * i.cartQuantity), 0)} ₽</span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                        <div>
                                            <label
                                                className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Ваше
                                                имя</label>
                                            <input type="text" placeholder="Укажите имя" required
                                                   className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                   value={orderName} onChange={e => setOrderName(e.target.value)}/>
                                        </div>
                                        <div>
                                            <label
                                                className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Телефон
                                                для связи</label>
                                            <input type="tel" placeholder="+7 (___) ___-__-__" required
                                                   className="w-full p-3 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                   value={orderPhone} onChange={e => setOrderPhone(e.target.value)}/>
                                        </div>
                                    </div>
                                    <button type="submit"
                                            className="w-full bg-blue-600 hover:bg-blue-700 transition-colors text-white py-4 rounded-xl font-black text-lg shadow-xl shadow-blue-100">ОФОРМИТЬ
                                        ЗАКАЗ
                                    </button>
                                </form>
                            )}
                        </div>
                    ) : activeTab === 'dashboard' ? (
                        <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
                            <table className="w-full text-left">
                                <thead
                                    className="bg-slate-50 border-b font-bold text-[10px] text-slate-400 uppercase tracking-widest">
                                <tr>
                                    <th className="p-4">ID</th>
                                    <th className="p-4">Дата</th>
                                    <th className="p-4">Статус</th>
                                    <th className="p-4 text-right">Сумма</th>
                                    <th className="p-4"></th>
                                </tr>
                                </thead>
                                <tbody>
                                {orders.map(o => (
                                    <tr key={o.id} className="border-b hover:bg-slate-50 transition-colors">
                                        <td className="p-4 font-mono text-xs text-slate-500">#{o.id.split('-')[0]}</td>
                                        <td className="p-4 text-sm">{new Date(o.createdAt || o.created_at || '').toLocaleDateString()}</td>
                                        <td className="p-4"><span
                                            className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${getStatusColor(o.status)}`}>{o.status}</span>
                                        </td>
                                        <td className="p-4 font-black text-right text-slate-800">{o.totalAmount || o.total_amount} ₽</td>
                                        <td className="p-4 text-right">
                                            <button onClick={() => setSelectedOrder(o)}
                                                    className="text-blue-600 font-bold hover:underline text-xs uppercase tracking-wide">Детали
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {orders.length === 0 && <tr>
                                    <td colSpan={5} className="p-8 text-center text-slate-400">У вас пока нет заказов
                                    </td>
                                </tr>}
                                </tbody>
                            </table>
                        </div>
                    ) : activeTab === 'admin' && (
                        <div className="flex flex-col gap-8">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                <div className="bg-white p-6 rounded-2xl border shadow-sm h-fit">
                                    <h2 className="font-bold mb-6">{editingId ? 'Правка товара' : 'Добавить товар'}</h2>
                                    <form onSubmit={handleSubmitProduct} className="space-y-4">
                                        <input type="text" placeholder="Название" required
                                               className="w-full p-2 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                               value={productForm.name}
                                               onChange={e => setProductForm({...productForm, name: e.target.value})}/>
                                        <textarea placeholder="Описание"
                                                  className="w-full p-2 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                  value={productForm.description} onChange={e => setProductForm({
                                            ...productForm,
                                            description: e.target.value
                                        })}/>
                                        <div className="flex gap-2">
                                            <input type="number" placeholder="Цена"
                                                   className="w-full p-2 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                   value={productForm.price} onChange={e => setProductForm({
                                                ...productForm,
                                                price: e.target.value
                                            })}/>
                                            <input type="number" placeholder="Склад"
                                                   className="w-full p-2 border rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                   value={productForm.stock_quantity} onChange={e => setProductForm({
                                                ...productForm,
                                                stock_quantity: e.target.value
                                            })}/>
                                        </div>
                                        <div>
                                            <label
                                                className="block text-xs font-bold text-slate-400 uppercase mb-2 ml-1">Фотография
                                                товара</label>
                                            <input type="file"
                                                   onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                                                   className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer outline-none"/>
                                        </div>
                                        <div className="flex gap-2 pt-2">
                                            <button type="submit"
                                                    className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors">ОК
                                            </button>
                                            {editingId && <button onClick={handleCancelEdit} type="button"
                                                                  className="px-6 bg-gray-100 rounded-xl font-bold hover:bg-gray-200 transition-colors">Отмена</button>}
                                        </div>
                                    </form>
                                </div>
                                <div className="lg:col-span-2 bg-white rounded-2xl border shadow-sm overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead
                                            className="bg-gray-50 border-b text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                        <tr>
                                            <th className="p-4">Товар</th>
                                            <th className="p-4">Цена</th>
                                            <th className="p-4">Склад</th>
                                            <th className="p-4">Действия</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {products.map(p => (
                                            <tr key={p.id} className="border-b hover:bg-gray-50 transition-colors">
                                                <td className="p-4 flex items-center gap-3">
                                                    <div
                                                        className="w-10 h-10 rounded-lg border overflow-hidden flex-shrink-0 bg-gray-50">{p.image_url &&
                                                        <img src={`http://localhost:8000${p.image_url}`}
                                                             className="w-full h-full object-cover"/>}</div>
                                                    <span className="font-medium text-slate-800">{p.name}</span>
                                                </td>
                                                <td className="p-4 font-bold text-emerald-600">{p.price} ₽</td>
                                                <td className="p-4 text-slate-600">{p.stock_quantity} шт.</td>
                                                <td className="p-4">
                                                    <div className="flex items-center gap-3">
                                                        <button onClick={() => handleEditStart(p)}
                                                                className="text-blue-600 text-xs font-bold uppercase hover:underline">Правка
                                                        </button>
                                                        <button onClick={() => handleDeleteProduct(p.id)}
                                                                className="text-red-500 text-xs font-bold uppercase hover:underline">Удалить
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
                                <div className="p-6 border-b border-gray-100 bg-slate-50">
                                    <h3 className="font-bold text-slate-800">Все заказы системы</h3>
                                </div>
                                <table className="w-full text-sm text-left">
                                    <thead
                                        className="bg-white border-b text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                    <tr>
                                        <th className="p-4">ID</th>
                                        <th className="p-4">Клиент</th>
                                        <th className="p-4">Статус</th>
                                        <th className="p-4 text-right">Сумма</th>
                                        <th className="p-4"></th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {adminOrders.map(o => (
                                        <tr key={o.id} className="border-b hover:bg-slate-50 transition-colors">
                                            <td className="p-4 font-mono text-xs text-slate-500">#{o.id.split('-')[0]}</td>
                                            <td className="p-4 text-xs font-bold text-slate-700">{o.name || 'Без имени'}<br/><span
                                                className="text-slate-400 font-normal">{o.phone || 'Без телефона'}</span>
                                            </td>
                                            <td className="p-4">
                                                <select value={o.status}
                                                        onChange={e => apiClient.patch(`/orders/${o.id}/status`, {status: e.target.value}).then(() => fetchAdminOrders())}
                                                        className={`p-1.5 rounded text-[10px] font-bold outline-none cursor-pointer border border-transparent hover:border-gray-200 transition-colors ${getStatusColor(o.status)}`}>
                                                    <option value="PENDING">PENDING</option>
                                                    <option value="PAID">PAID</option>
                                                    <option value="CANCELLED">CANCELLED</option>
                                                </select>
                                            </td>
                                            <td className="p-4 text-right font-bold">{o.totalAmount || o.total_amount} ₽</td>
                                            <td className="p-4 text-right">
                                                <button onClick={() => setSelectedOrder(o)}
                                                        className="text-blue-600 font-bold hover:underline text-xs uppercase tracking-wide">Детали
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {adminOrders.length === 0 && <tr>
                                        <td colSpan={5} className="p-8 text-center text-slate-400">Заказов пока нет</td>
                                    </tr>}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
            </div>

            {/* Подвал */}
            <footer className="mt-auto pt-16 border-t border-gray-200 text-center pb-8">
                <p className="text-slate-400 text-sm mb-4">© 2026 OMS System. Все права защищены.</p>
                <div className="flex justify-center gap-6 text-sm font-medium text-slate-500">
                    <button onClick={() => setActiveTab('about')} className="hover:text-blue-600 transition-colors">О
                        нас
                    </button>
                    <button onClick={() => setActiveTab('privacy')}
                            className="hover:text-blue-600 transition-colors">Политика конфиденциальности
                    </button>
                </div>
            </footer>

            {/* Модальное окно заказа */}
            {selectedOrder && (
                <div
                    className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl relative animate-fade-in">
                        <button onClick={() => setSelectedOrder(null)}
                                className="absolute top-6 right-6 text-2xl text-slate-300 hover:text-slate-600 transition-colors">✕
                        </button>
                        <h3 className="text-2xl font-bold mb-2">Заказ <span
                            className="text-blue-600">#{selectedOrder.id.split('-')[0]}</span></h3>

                        <div className="mb-6 text-sm text-slate-500 font-medium bg-slate-50 p-4 rounded-2xl border">
                            <div>👤 Клиент: <span
                                className="text-slate-900 font-bold">{selectedOrder.name || "Не указано"}</span></div>
                            <div>📞 Контакт: <span
                                className="text-slate-900 font-bold">{selectedOrder.phone || "Не указано"}</span></div>
                        </div>

                        <div className="space-y-4 max-h-60 overflow-y-auto mb-6 pr-2">
                            {selectedOrder.items?.map(item => {
                                const pr = products.find(p => p.id === (item.product_id || item.productId));
                                const pAtP = item.price_at_purchase || item.priceAtPurchase || 0;
                                return (
                                    <div key={item.id}
                                         className="flex justify-between items-center bg-gray-50 p-4 rounded-2xl border border-gray-100">
                                        <div>
                                            <div
                                                className="font-bold text-sm text-slate-800">{pr?.name || "Товар удален"}</div>
                                            <div className="text-xs text-gray-500">{pAtP} ₽ x {item.quantity} шт.</div>
                                        </div>
                                        <div className="font-bold text-blue-600">{pAtP * item.quantity} ₽</div>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flex justify-between items-center text-xl font-black pt-6 border-t">
                            <span className="text-slate-400 text-sm uppercase tracking-wide">Итого</span>
                            <span
                                className="text-emerald-600 text-3xl">{selectedOrder.total_amount || selectedOrder.totalAmount} ₽</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Уведомления */}
            {toast && <div
                className={`fixed bottom-6 right-6 px-8 py-4 rounded-2xl shadow-2xl text-white font-bold z-[100] transition-all animate-bounce ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>{toast.message}</div>}
        </div>
    );
}

export default App;