import {useEffect, useState, useCallback, useMemo} from 'react';
import {apiClient, uploadFile} from './api/client';
import type {Product, Order, User} from './types';

type Toast = { message: string; type: 'success' | 'error' } | null;
type Tab = 'store' | 'cart' | 'dashboard' | 'admin';

interface CartItem extends Product {
    cartQuantity: number;
}

function App() {
    // --- СОСТОЯНИЯ ---
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [user, setUser] = useState<User | null>(null);
    const [isLoginMode, setIsLoginMode] = useState(true);
    const [authForm, setAuthForm] = useState({email: '', password: ''});

    const [activeTab, setActiveTab] = useState<Tab>('store');
    const [products, setProducts] = useState<Product[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [adminOrders, setAdminOrders] = useState<Order[]>([]);

    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState<Toast>(null);

    const [cart, setCart] = useState<CartItem[]>([]);
    const [phone, setPhone] = useState('');

    const [productForm, setProductForm] = useState({
        name: '', description: '', price: '', stock_quantity: ''
    });
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);

    // --- УТИЛИТЫ ---
    const showToast = (message: any, type: 'success' | 'error') => {
        // Защита от падений: если бэкенд прислал массив объектов (ошибка 422), достаем текст
        let safeMessage = "Произошла ошибка";
        if (typeof message === 'string') {
            safeMessage = message;
        } else if (Array.isArray(message)) {
            safeMessage = message[0]?.msg || "Ошибка валидации данных";
        } else if (typeof message === 'object' && message !== null) {
            safeMessage = JSON.stringify(message);
        }

        setToast({message: safeMessage, type});
        setTimeout(() => setToast(null), 3000);
    };

    const getStatusColor = (status: string) => {
        const safeStatus = (status || '').toLowerCase();
        switch (safeStatus) {
            case 'paid':
                return 'bg-emerald-100 text-emerald-800';
            case 'cancelled':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-amber-100 text-amber-800';
        }
    };

    // --- API ЗАПРОСЫ ---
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

    const fetchAdminOrders = useCallback(async () => {
        try {
            const response = await apiClient.get<Order[]>('/orders/all');
            setAdminOrders(response.data);
        } catch (error) {
        }
    }, []);

    // --- ЭФФЕКТЫ ---
    useEffect(() => {
        if (token) {
            fetchMe();
            fetchProducts();
        }
    }, [token, fetchMe, fetchProducts]);

    useEffect(() => {
        if (!token) return;
        setLoading(true);
        if (activeTab === 'store') fetchProducts().finally(() => setLoading(false));
        else if (activeTab === 'dashboard') fetchOrders().finally(() => setLoading(false));
        else if (activeTab === 'admin') {
            fetchProducts();
            fetchAdminOrders().finally(() => setLoading(false));
        } else setLoading(false);
    }, [activeTab, fetchProducts, fetchOrders, fetchAdminOrders, token]);

    // --- АВТОРИЗАЦИЯ ---
    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (isLoginMode) {
                const formData = new URLSearchParams();
                formData.append('username', authForm.email);
                formData.append('password', authForm.password);

                // Явно указываем заголовок для логина OAuth2
                const response = await apiClient.post('/auth/login', formData, {
                    headers: {'Content-Type': 'application/x-www-form-urlencoded'}
                });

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
        setAdminOrders([]);
        setCart([]);
        setActiveTab('store');
    };

    // --- КОРЗИНА И ЗАКАЗЫ ---
    const addToCart = (product: Product) => {
        setCart(prev => {
            const existing = prev.find(item => item.id === product.id);
            if (existing) {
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
                phone: phone,
                items: cart.map(item => ({productId: item.id, quantity: item.cartQuantity}))
            };
            await apiClient.post('/orders/', payload);
            showToast('Заказ успешно оформлен!', 'success');
            setCart([]);
            setPhone('');
            setActiveTab('dashboard');
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка оформления', 'error');
        }
    };

    const handleUpdateStatus = async (orderId: string, newStatus: string) => {
        try {
            await apiClient.patch(`/orders/${orderId}/status`, {status: newStatus});
            showToast('Статус заказа обновлен!', 'success');
            fetchAdminOrders();
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка обновления статуса', 'error');
        }
    };

    // --- CRUD ТОВАРОВ (АДМИН) ---
    const handleEditStart = (product: Product) => {
        setEditingId(product.id);
        setProductForm({
            name: product.name,
            description: product.description,
            price: product.price.toString(),
            stock_quantity: product.stock_quantity.toString()
        });
        window.scrollTo({top: 0, behavior: 'smooth'});
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setProductForm({name: '', description: '', price: '', stock_quantity: ''});
        setSelectedFile(null);
    };

    const handleSubmitProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            let imageUrl = null;
            if (selectedFile) {
                imageUrl = await uploadFile(selectedFile);
            }

            const payload = {
                name: productForm.name,
                description: productForm.description,
                price: Number(productForm.price),
                stock_quantity: Number(productForm.stock_quantity),
                image_url: imageUrl || (editingId ? undefined : null) // Если редактируем и нет файла, не стираем старый
            };

            if (editingId) {
                await apiClient.put(`/products/${editingId}`, payload);
                showToast('Товар успешно обновлен!', 'success');
            } else {
                await apiClient.post('/products/', payload);
                showToast('Товар успешно добавлен!', 'success');
            }

            handleCancelEdit();
            fetchProducts();
        } catch (error: any) {
            showToast(error.response?.data?.detail || 'Ошибка сохранения', 'error');
        }
    };

    const handleDeleteProduct = async (id: string) => {
        if (!window.confirm('Вы уверены, что хотите удалить этот товар?')) return;
        try {
            await apiClient.delete(`/products/${id}`);
            showToast('Товар удален', 'success');
            fetchProducts();
        } catch (error: any) {
            showToast('Ошибка при удалении', 'error');
        }
    };

    // --- РЕНДЕР: НЕ АВТОРИЗОВАН ---
    if (!token) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 max-w-md w-full">
                    <h1 className="text-3xl font-bold text-slate-800 mb-2 text-center">OMS System</h1>
                    <p className="text-slate-500 mb-8 text-center">{isLoginMode ? 'Войдите в систему' : 'Создайте аккаунт'}</p>
                    <form onSubmit={handleAuth} className="space-y-4">
                        <div>
                            <label className="block text-sm mb-1 font-medium text-slate-700">Email</label>
                            <input type="email" required
                                   className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                                   value={authForm.email}
                                   onChange={(e) => setAuthForm({...authForm, email: e.target.value})}/>
                        </div>
                        <div>
                            <label className="block text-sm mb-1 font-medium text-slate-700">Пароль</label>
                            <input type="password" required minLength={4}
                                   className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                                   value={authForm.password}
                                   onChange={(e) => setAuthForm({...authForm, password: e.target.value})}/>
                        </div>
                        <button type="submit"
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl font-medium transition-colors">{isLoginMode ? 'Войти' : 'Регистрация'}</button>
                    </form>
                    <button onClick={() => setIsLoginMode(!isLoginMode)}
                            className="w-full mt-6 text-sm text-blue-600 hover:underline">{isLoginMode ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}</button>
                </div>
                {toast && <div
                    className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-xl text-white font-medium ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>{toast.message}</div>}
            </div>
        );
    }

    // --- РЕНДЕР: ОСНОВНОЕ ПРИЛОЖЕНИЕ ---
    return (
        <div className="min-h-screen bg-gray-50 p-8 font-sans relative">
            <div className="max-w-7xl mx-auto">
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
                                    className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'store' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Витрина
                            </button>
                            <button onClick={() => setActiveTab('cart')}
                                    className={`px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-2 transition-all ${activeTab === 'cart' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}>
                                Корзина {cart.length > 0 && <span
                                className="bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">{cart.length}</span>}
                            </button>
                            <button onClick={() => setActiveTab('dashboard')}
                                    className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Мои
                                заказы
                            </button>
                            {user?.is_admin && <button onClick={() => setActiveTab('admin')}
                                                       className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === 'admin' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}>Админка</button>}
                        </div>
                        <button onClick={handleLogout}
                                className="text-sm text-red-500 hover:bg-red-50 px-4 py-2 rounded-lg font-medium transition-colors">Выйти
                        </button>
                    </div>
                </header>

                {loading ? <div className="text-center text-slate-500 mt-20 font-medium">Загрузка данных...</div> :

                    activeTab === 'store' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {products.map((product) => (
                                <div key={product.id}
                                     className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                                    <div className="h-48 bg-slate-100 flex items-center justify-center overflow-hidden">
                                        {product.image_url ? (
                                            <img src={`http://localhost:8000${product.image_url}`} alt={product.name}
                                                 className="w-full h-full object-cover"/>
                                        ) : (
                                            <span className="text-slate-400 font-medium">Нет фото</span>
                                        )}
                                    </div>
                                    <div className="p-6 flex-1 flex flex-col">
                                        <h2 className="text-xl font-bold text-slate-800 line-clamp-1">{product.name}</h2>
                                        <p className="text-slate-500 mt-2 text-sm line-clamp-2 flex-1">{product.description}</p>
                                        <div className="mt-6 flex justify-between items-end">
                                            <div><p className="text-xs text-slate-400 mb-1">Цена</p><p
                                                className="text-2xl font-black text-emerald-600">{product.price} ₽</p>
                                            </div>
                                            <div className="text-right"><p className="text-xs text-slate-400 mb-1">На
                                                складе</p><span
                                                className="bg-blue-50 text-blue-700 px-2 py-1 rounded-lg text-sm font-bold">{product.stock_quantity} шт.</span>
                                            </div>
                                        </div>
                                        <button onClick={() => addToCart(product)}
                                                disabled={product.stock_quantity === 0}
                                                className={`w-full mt-6 py-2.5 rounded-xl text-white font-medium transition-colors ${product.stock_quantity > 0 ? 'bg-slate-800 hover:bg-slate-700' : 'bg-gray-300 cursor-not-allowed'}`}>
                                            {product.stock_quantity > 0 ? 'В корзину' : 'Нет в наличии'}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : activeTab === 'cart' ? (
                        <div className="max-w-3xl mx-auto">
                            {cart.length === 0 ? (
                                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
                                    <h2 className="text-2xl font-bold text-slate-800 mb-2">Ваша корзина пуста</h2>
                                    <p className="text-slate-500 mb-6">Добавьте товары с витрины, чтобы оформить
                                        заказ.</p>
                                    <button onClick={() => setActiveTab('store')}
                                            className="bg-blue-600 hover:bg-blue-700 transition-colors text-white px-6 py-2 rounded-xl font-medium">Перейти
                                        к товарам
                                    </button>
                                </div>
                            ) : (
                                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
                                    <h2 className="text-2xl font-bold text-slate-800 mb-6">Оформление заказа</h2>
                                    <div className="space-y-4 mb-8">
                                        {cart.map(item => (
                                            <div key={item.id}
                                                 className="flex justify-between items-center border-b border-gray-50 pb-4">
                                                <div><p className="font-bold text-slate-800">{item.name}</p><p
                                                    className="text-sm text-slate-500">{item.price} ₽
                                                    x {item.cartQuantity} шт.</p></div>
                                                <div className="flex items-center gap-4"><span
                                                    className="font-bold text-slate-800">{item.price * item.cartQuantity} ₽</span>
                                                    <button onClick={() => removeFromCart(item.id)}
                                                            className="text-red-500 hover:text-red-700 text-sm font-medium transition-colors">Удалить
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <form onSubmit={handleCheckout}
                                          className="bg-slate-50 p-6 rounded-xl border border-gray-100">
                                        <div className="flex justify-between items-center mb-6"><span
                                            className="text-lg text-slate-600">Итого к оплате:</span><span
                                            className="text-3xl font-black text-emerald-600">{cartTotal} ₽</span></div>
                                        <div className="mb-6"><label
                                            className="block text-sm font-medium text-slate-700 mb-1">Телефон для
                                            связи</label><input type="tel" required placeholder="+7 (999) 000-00-00"
                                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                                                                value={phone}
                                                                onChange={(e) => setPhone(e.target.value)}/></div>
                                        <button type="submit"
                                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl transition-colors text-lg shadow-sm">Подтвердить
                                            заказ
                                        </button>
                                    </form>
                                </div>
                            )}
                        </div>
                    ) : activeTab === 'dashboard' ? (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            {orders.length === 0 ? (
                                <div className="p-8 text-center text-slate-500">У вас пока нет заказов.</div>
                            ) : (
                                <table className="w-full text-left">
                                    <thead>
                                    <tr className="bg-slate-50 border-b border-gray-100 text-sm text-slate-500">
                                        <th className="p-4 font-medium">Заказ</th>
                                        <th className="p-4 font-medium">Дата</th>
                                        <th className="p-4 font-medium">Статус</th>
                                        <th className="p-4 font-medium text-right">Сумма</th>
                                        <th className="p-4"></th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {orders.map((o) => (
                                        <tr key={o.id}
                                            className="border-b border-gray-50 hover:bg-slate-50 transition-colors">
                                            <td className="p-4 font-mono text-sm text-slate-600">{o.id.split('-')[0]}</td>
                                            <td className="p-4 text-slate-600">{new Date(o.createdAt || o.created_at || '').toLocaleDateString()}</td>
                                            <td className="p-4"><span
                                                className={`px-2 py-1 rounded text-xs font-bold ${getStatusColor(o.status)}`}>{o.status || 'PENDING'}</span>
                                            </td>
                                            <td className="p-4 font-bold text-slate-800 text-right">{o.totalAmount || o.total_amount} ₽</td>
                                            <td className="p-4 text-right">
                                                <button onClick={() => setSelectedOrder(o)}
                                                        className="text-blue-600 hover:underline text-sm font-medium">Детали
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    ) : activeTab === 'admin' ? (
                        <div className="flex flex-col gap-8">
                            {/* БЛОК 1: ТОВАРЫ (ФОРМА + СПИСОК) */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                {/* Левая колонка: Форма */}
                                <div
                                    className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 lg:col-span-1 h-fit">
                                    <h2 className="text-xl font-bold text-slate-800 mb-6">{editingId ? 'Редактировать товар' : 'Новый товар'}</h2>
                                    <form onSubmit={handleSubmitProduct} className="space-y-4">
                                        <input type="text" placeholder="Название" required
                                               className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                               value={productForm.name}
                                               onChange={e => setProductForm({...productForm, name: e.target.value})}/>
                                        <textarea placeholder="Описание" required
                                                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                  value={productForm.description} onChange={e => setProductForm({
                                            ...productForm,
                                            description: e.target.value
                                        })}/>
                                        <div className="flex gap-2">
                                            <input type="number" placeholder="Цена (₽)" required
                                                   className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                   value={productForm.price} onChange={e => setProductForm({
                                                ...productForm,
                                                price: e.target.value
                                            })}/>
                                            <input type="number" placeholder="Кол-во" required
                                                   className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                                                   value={productForm.stock_quantity} onChange={e => setProductForm({
                                                ...productForm,
                                                stock_quantity: e.target.value
                                            })}/>
                                        </div>
                                        <div>
                                            <label className="block text-sm mb-1 text-slate-500">Изображение
                                                (опционально)</label>
                                            <input
                                                type="file" accept="image/*"
                                                key={selectedFile ? selectedFile.name : 'empty'}
                                                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                                                className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer outline-none"
                                            />
                                        </div>
                                        <div className="flex gap-2 pt-2">
                                            <button type="submit"
                                                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium p-3 rounded-xl transition-colors">{editingId ? 'Сохранить' : 'Создать'}</button>
                                            {editingId && <button type="button" onClick={handleCancelEdit}
                                                                  className="px-4 bg-gray-100 hover:bg-gray-200 text-slate-600 rounded-xl font-medium transition-colors">Отмена</button>}
                                        </div>
                                    </form>
                                </div>

                                {/* Правая колонка: Список товаров */}
                                <div
                                    className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden lg:col-span-2">
                                    <div className="p-6 border-b border-gray-100 bg-slate-50">
                                        <h2 className="text-xl font-bold text-slate-800">Управление каталогом</h2>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead>
                                            <tr className="border-b border-gray-100 text-slate-500 bg-white">
                                                <th className="p-4 font-medium">Товар</th>
                                                <th className="p-4 font-medium">Цена</th>
                                                <th className="p-4 font-medium">Склад</th>
                                                <th className="p-4 font-medium">Действия</th>
                                            </tr>
                                            </thead>
                                            <tbody>
                                            {products.map(p => (
                                                <tr key={p.id}
                                                    className="border-b border-gray-50 hover:bg-slate-50 transition-colors">
                                                    <td className="p-4">
                                                        <div className="flex items-center gap-3">
                                                            <div
                                                                className="w-10 h-10 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0 border border-gray-200">
                                                                {p.image_url ?
                                                                    <img src={`http://localhost:8000${p.image_url}`}
                                                                         className="w-full h-full object-cover"
                                                                         alt=""/> : <span
                                                                        className="text-[10px] text-gray-400 flex h-full items-center justify-center">Нет</span>}
                                                            </div>
                                                            <span className="font-medium text-slate-800">{p.name}</span>
                                                        </div>
                                                    </td>
                                                    <td className="p-4 font-bold text-emerald-600">{p.price} ₽</td>
                                                    <td className="p-4 text-slate-600">{p.stock_quantity} шт.</td>
                                                    <td className="p-4">
                                                        <div className="flex items-center gap-3">
                                                            <button onClick={() => handleEditStart(p)}
                                                                    className="text-blue-600 hover:underline text-sm font-medium">Править
                                                            </button>
                                                            <button onClick={() => handleDeleteProduct(p.id)}
                                                                    className="text-red-500 hover:underline text-sm font-medium">Удалить
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {products.length === 0 && <tr>
                                                <td colSpan={4} className="p-8 text-center text-slate-500">Товаров пока
                                                    нет
                                                </td>
                                            </tr>}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>

                            {/* БЛОК 2: ЗАКАЗЫ СИСТЕМЫ */}
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                                <div
                                    className="p-6 border-b border-gray-100 bg-slate-50 flex justify-between items-center">
                                    <h2 className="text-xl font-bold text-slate-800">Все заказы системы</h2>
                                    <span
                                        className="text-sm font-medium text-slate-500 bg-white px-3 py-1 rounded-full border border-gray-200">Всего: {adminOrders.length}</span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                        <tr className="border-b border-gray-100 text-slate-500 bg-white">
                                            <th className="p-4 font-medium">ID / Дата</th>
                                            <th className="p-4 font-medium">Контакты</th>
                                            <th className="p-4 font-medium">Сумма</th>
                                            <th className="p-4 font-medium">Статус / Детали</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {adminOrders.map(order => (
                                            <tr key={order.id}
                                                className="border-b border-gray-50 hover:bg-slate-50 transition-colors">
                                                <td className="p-4">
                                                    <div
                                                        className="font-mono text-slate-600 font-medium">{order.id.split('-')[0]}</div>
                                                    <div
                                                        className="text-xs text-slate-400 mt-1">{new Date(order.createdAt || order.created_at || '').toLocaleString()}</div>
                                                </td>
                                                <td className="p-4 text-slate-600">{order.phone || '—'}</td>
                                                <td className="p-4 font-bold text-emerald-600">{order.totalAmount || order.total_amount} ₽</td>
                                                <td className="p-4 flex flex-col gap-2 items-start">
                                                    <select
                                                        className={`p-2 rounded-lg font-bold outline-none cursor-pointer border ${getStatusColor(order.status)}`}
                                                        value={order.status || 'PENDING'}
                                                        onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                                                    >
                                                        <option value="PENDING">Ожидает (PENDING)</option>
                                                        <option value="PAID">Выполнен (PAID)</option>
                                                        <option value="CANCELLED">Отменен (CANCELLED)</option>
                                                    </select>
                                                    <button onClick={() => setSelectedOrder(order)}
                                                            className="text-blue-600 hover:underline text-xs font-medium ml-1">Подробнее
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                        {adminOrders.length === 0 && <tr>
                                            <td colSpan={4} className="p-8 text-center text-slate-500">Заказов пока
                                                нет
                                            </td>
                                        </tr>}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    ) : null}
            </div>

            {/* --- МОДАЛЬНОЕ ОКНО "ДЕТАЛИ ЗАКАЗА" --- */}
            {selectedOrder && (
                <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden animate-fade-in">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-slate-50">
                            <h3 className="text-xl font-bold text-slate-800">Детали заказа <span
                                className="font-mono text-slate-500 text-lg">#{selectedOrder.id.split('-')[0]}</span>
                            </h3>
                            <button onClick={() => setSelectedOrder(null)}
                                    className="text-slate-400 hover:text-slate-700 text-2xl font-bold leading-none">&times;</button>
                        </div>
                        <div className="p-6">
                            <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                                <div><span className="block text-slate-500 mb-1">Дата оформления:</span><span
                                    className="font-medium text-slate-800">{new Date(selectedOrder.createdAt || selectedOrder.created_at || '').toLocaleString()}</span>
                                </div>
                                <div><span className="block text-slate-500 mb-1">Телефон клиента:</span><span
                                    className="font-medium text-slate-800">{selectedOrder.phone || 'Не указан'}</span>
                                </div>
                                <div><span className="block text-slate-500 mb-1">Статус:</span><span
                                    className={`px-2 py-1 rounded text-xs font-bold inline-block ${getStatusColor(selectedOrder.status)}`}>{selectedOrder.status || 'PENDING'}</span>
                                </div>
                            </div>
                            <h4 className="font-bold text-slate-800 mb-3 border-b pb-2">Состав заказа</h4>
                            <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                                {selectedOrder.items && selectedOrder.items.length > 0 ? (
                                    selectedOrder.items.map(item => {
                                        const pId = item.product_id || item.productId || '';
                                        const price = item.price_at_purchase || item.priceAtPurchase || 0;
                                        const product = products.find(p => p.id === pId);
                                        return (
                                            <div key={item.id}
                                                 className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-gray-100">
                                                <div className="flex items-center gap-3">
                                                    {product?.image_url &&
                                                        <img src={`http://localhost:8000${product.image_url}`} alt=""
                                                             className="w-10 h-10 object-cover rounded-lg border border-gray-200"/>}
                                                    <div>
                                                        <p className="font-medium text-slate-800">{product?.name || (pId ? `Товар #${pId.split('-')[0]}` : 'Неизвестный товар')}</p>
                                                        <p className="text-xs text-slate-500">{price} ₽
                                                            x {item.quantity} шт.</p>
                                                    </div>
                                                </div>
                                                <div className="font-bold text-slate-800">{price * item.quantity} ₽
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : <p className="text-slate-500 text-center py-4">Данные о товарах не подгружены</p>}
                            </div>
                            <div className="mt-6 pt-4 border-t border-gray-100 flex justify-between items-center">
                                <span className="text-slate-600 font-medium">Итоговая сумма:</span>
                                <span
                                    className="text-2xl font-black text-emerald-600">{selectedOrder.totalAmount || selectedOrder.total_amount} ₽</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {toast && <div
                className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-xl text-white font-medium z-[100] transition-all ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>{toast.message}</div>}
        </div>
    );
}

export default App;