import {useEffect, useState, useCallback} from 'react';
import {apiClient, uploadFile} from './api/client';
import type {Product, Order, User} from './types';

type Toast = { message: string; type: 'success' | 'error' } | null;
type Tab = 'store' | 'cart' | 'dashboard' | 'admin' | 'profile';

interface CartItem extends Product {
    cartQuantity: number;
}

function App() {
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
            showToast(error.response?.data, 'error');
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
            showToast(error.response?.data, 'error');
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
        setActiveTab('store');
    };

    const addToCart = (product: Product) => {
        setCart(prev => {
            const ex = prev.find(item => item.id === product.id);
            if (ex) {
                if (ex.cartQuantity >= product.stock_quantity) return prev;
                return prev.map(item => item.id === product.id ? {...item, cartQuantity: item.cartQuantity + 1} : item);
            }
            return [...prev, {...product, cartQuantity: 1}];
        });
        showToast('В корзине', 'success');
    };

    const removeFromCart = (id: string) => setCart(prev => prev.filter(i => i.id !== id));

    const handleCheckout = async (e: React.FormEvent) => {
        e.preventDefault();
        if (cart.length === 0) return showToast('Корзина пуста', 'error');
        try {
            // Отправляем ИМЯ и ТЕЛЕФОН
            await apiClient.post('/orders/', {
                name: orderName,
                phone: orderPhone,
                items: cart.map(item => ({productId: item.id, quantity: item.cartQuantity}))
            });
            showToast('Заказ оформлен!', 'success');
            setCart([]);
            setActiveTab('dashboard');
        } catch (error: any) {
            showToast(error.response?.data, 'error');
        }
    };

    const handleSubmitProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            let img = editingId ? products.find(p => p.id === editingId)?.image_url : null;
            if (selectedFile) img = await uploadFile(selectedFile);
            const data = {
                ...productForm,
                price: Number(productForm.price),
                stock_quantity: Number(productForm.stock_quantity),
                image_url: img
            };
            if (editingId) await apiClient.put(`/products/${editingId}`, data);
            else await apiClient.post('/products/', data);
            setEditingId(null);
            setSelectedFile(null);
            setProductForm({name: '', description: '', price: '', stock_quantity: ''});
            fetchProducts();
            showToast('Готово!', 'success');
        } catch (error: any) {
            showToast('Ошибка', 'error');
        }
    };

    if (!token) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white p-8 rounded-2xl shadow-sm border max-w-md w-full">
                    <h1 className="text-3xl font-bold text-center mb-6 text-blue-600 italic">OMS System</h1>
                    <form onSubmit={handleAuth} className="space-y-4">
                        <input type="email" placeholder="Email" required className="w-full p-3 border rounded-xl"
                               value={authForm.email}
                               onChange={(e) => setAuthForm({...authForm, email: e.target.value})}/>
                        <input type="password" placeholder="Пароль" required className="w-full p-3 border rounded-xl"
                               value={authForm.password}
                               onChange={(e) => setAuthForm({...authForm, password: e.target.value})}/>
                        <button type="submit"
                                className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold shadow-lg">{isLoginMode ? 'Войти' : 'Регистрация'}</button>
                    </form>
                    <button onClick={() => setIsLoginMode(!isLoginMode)}
                            className="w-full mt-6 text-sm text-blue-600 underline text-center block">
                        {isLoginMode ? 'Нет аккаунта?' : 'Уже есть аккаунт?'}
                    </button>
                </div>
            </div>
        );
    }

    if (!user) return <div className="min-h-screen bg-slate-50 flex items-center justify-center">Загрузка...</div>;

    return (
        <div className="min-h-screen bg-gray-50 p-4 md:p-8 font-sans relative">
            <div className="max-w-7xl mx-auto">
                <header
                    className="mb-8 flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-2xl shadow-sm border">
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
                    <div className="flex bg-gray-200 p-1 rounded-xl text-sm">
                        <button onClick={() => setActiveTab('store')}
                                className={`px-4 py-2 rounded-lg ${activeTab === 'store' ? 'bg-white shadow' : ''}`}>Витрина
                        </button>
                        <button onClick={() => setActiveTab('cart')}
                                className={`px-4 py-2 rounded-lg ${activeTab === 'cart' ? 'bg-white shadow text-blue-600' : ''}`}>Корзина
                            ({cart.length})
                        </button>
                        <button onClick={() => setActiveTab('dashboard')}
                                className={`px-4 py-2 rounded-lg ${activeTab === 'dashboard' ? 'bg-white shadow' : ''}`}>Заказы
                        </button>
                        <button onClick={() => setActiveTab('profile')}
                                className={`px-4 py-2 rounded-lg ${activeTab === 'profile' ? 'bg-white shadow text-orange-600' : ''}`}>Профиль
                        </button>
                        {user.is_admin && <button onClick={() => setActiveTab('admin')}
                                                  className={`px-4 py-2 rounded-lg ${activeTab === 'admin' ? 'bg-white shadow text-purple-600' : ''}`}>Админка</button>}
                    </div>
                    <button onClick={handleLogout}
                            className="text-sm text-red-500 px-4 py-2 hover:bg-red-50 rounded-lg font-medium">Выйти
                    </button>
                </header>

                {loading ? <div className="text-center py-20 animate-pulse">Загрузка данных...</div> :
                    activeTab === 'store' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {products.map((p) => (
                                <div key={p.id}
                                     className="bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col group">
                                    <div className="h-48 bg-slate-100 flex items-center justify-center overflow-hidden">
                                        {p.image_url ? <img src={`http://localhost:8000${p.image_url}`}
                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                            alt=""/> :
                                            <span className="text-slate-400 font-medium">Нет фото</span>}
                                    </div>
                                    <div className="p-6 flex-1 flex flex-col">
                                        <h2 className="text-lg font-bold text-slate-800 mb-2">{p.name}</h2>
                                        <p className="text-sm text-slate-500 flex-1 line-clamp-2">{p.description}</p>
                                        <div className="mt-4 flex justify-between items-center">
                                            <div>
                                                <p className="text-2xl font-black text-emerald-600">{p.price} ₽</p>
                                                <p className="text-[10px] text-slate-400">Остаток: {p.stock_quantity} шт.</p>
                                            </div>
                                            <button onClick={() => addToCart(p)} disabled={p.stock_quantity === 0}
                                                    className="bg-slate-800 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-lg hover:bg-slate-700 transition-colors">Купить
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
                                <input type="text" placeholder="Имя" className="w-full p-3 border rounded-xl"
                                       value={profileForm.name}
                                       onChange={e => setProfileForm({...profileForm, name: e.target.value})}/>
                                <input type="email" placeholder="Email" className="w-full p-3 border rounded-xl"
                                       value={profileForm.email}
                                       onChange={e => setProfileForm({...profileForm, email: e.target.value})}/>
                                <input type="tel" placeholder="Телефон" className="w-full p-3 border rounded-xl"
                                       value={profileForm.phone}
                                       onChange={e => setProfileForm({...profileForm, phone: e.target.value})}/>
                                <input type="password" placeholder="Новый пароль (опционально)"
                                       className="w-full p-3 border rounded-xl" value={profileForm.password}
                                       onChange={e => setProfileForm({...profileForm, password: e.target.value})}/>
                                <button type="submit"
                                        className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold">Сохранить
                                </button>
                            </form>
                        </div>
                    ) : activeTab === 'cart' ? (
                        <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border">
                            <h2 className="text-2xl font-bold mb-6">Ваша корзина</h2>
                            {cart.length === 0 ? <p className="text-center py-10 text-slate-400">Корзина пуста</p> : (
                                <form onSubmit={handleCheckout}>
                                    <div className="space-y-4 mb-8">
                                        {cart.map(i => (
                                            <div key={i.id}
                                                 className="flex justify-between items-center mb-4 border-b pb-4">
                                                <div>
                                                    <div className="font-bold">{i.name}</div>
                                                    <div className="text-xs text-slate-400">{i.price} ₽
                                                        x {i.cartQuantity}</div>
                                                </div>
                                                <button type="button" onClick={() => removeFromCart(i.id)}
                                                        className="text-red-500 text-sm font-bold">Удалить
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex justify-between text-xl font-bold my-6">
                                        <span>Итого:</span><span
                                        className="text-emerald-600">{cart.reduce((s, i) => s + (i.price * i.cartQuantity), 0)} ₽</span>
                                    </div>
                                    <div className="space-y-3 mb-6">
                                        <input type="text" placeholder="Ваше имя" required
                                               className="w-full p-3 border rounded-xl" value={orderName}
                                               onChange={e => setOrderName(e.target.value)}/>
                                        <input type="tel" placeholder="Телефон для связи" required
                                               className="w-full p-3 border rounded-xl" value={orderPhone}
                                               onChange={e => setOrderPhone(e.target.value)}/>
                                    </div>
                                    <button type="submit"
                                            className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold shadow-xl">Оформить
                                        заказ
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
                                    <th className="p-4">Статус</th>
                                    <th className="p-4 text-right">Сумма</th>
                                    <th className="p-4"></th>
                                </tr>
                                </thead>
                                <tbody>
                                {orders.map(o => (
                                    <tr key={o.id} className="border-b hover:bg-slate-50">
                                        <td className="p-4 font-mono text-xs">#{o.id.split('-')[0]}</td>
                                        <td className="p-4"><span
                                            className={`px-2 py-1 rounded text-[10px] font-bold ${getStatusColor(o.status)}`}>{o.status}</span>
                                        </td>
                                        <td className="p-4 font-bold text-right">{o.total_amount || o.totalAmount} ₽</td>
                                        <td className="p-4 text-right">
                                            <button onClick={() => setSelectedOrder(o)}
                                                    className="text-blue-600 font-bold hover:underline">Детали
                                            </button>
                                        </td>
                                    </tr>
                                ))}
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
                                               className="w-full p-2 border rounded-xl" value={productForm.name}
                                               onChange={e => setProductForm({...productForm, name: e.target.value})}/>
                                        <textarea placeholder="Описание" className="w-full p-2 border rounded-xl"
                                                  value={productForm.description} onChange={e => setProductForm({
                                            ...productForm,
                                            description: e.target.value
                                        })}/>
                                        <div className="flex gap-2">
                                            <input type="number" placeholder="Цена"
                                                   className="w-full p-2 border rounded-xl" value={productForm.price}
                                                   onChange={e => setProductForm({
                                                       ...productForm,
                                                       price: e.target.value
                                                   })}/>
                                            <input type="number" placeholder="Склад"
                                                   className="w-full p-2 border rounded-xl"
                                                   value={productForm.stock_quantity} onChange={e => setProductForm({
                                                ...productForm,
                                                stock_quantity: e.target.value
                                            })}/>
                                        </div>
                                        <input type="file" onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                                               className="text-xs w-full p-2 bg-slate-50 rounded-xl"/>
                                        <div className="flex gap-2">
                                            <button type="submit"
                                                    className="flex-1 bg-blue-600 text-white py-2 rounded-xl font-bold">ОК
                                            </button>
                                            {editingId && <button onClick={() => setEditingId(null)} type="button"
                                                                  className="px-4 bg-gray-100 rounded-xl">X</button>}
                                        </div>
                                    </form>
                                </div>
                                <div className="lg:col-span-2 bg-white rounded-2xl border shadow-sm overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead
                                            className="bg-gray-50 border-b text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                        <tr>
                                            <th className="p-3">Товар</th>
                                            <th className="p-3">Цена</th>
                                            <th className="p-3">Действия</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {products.map(p => (
                                            <tr key={p.id} className="border-b">
                                                <td className="p-3 flex items-center gap-2">
                                                    <div
                                                        className="w-8 h-8 rounded-lg border overflow-hidden">{p.image_url &&
                                                        <img src={`http://localhost:8000${p.image_url}`}
                                                             className="w-full h-full object-cover"/>}</div>
                                                    <span className="font-medium">{p.name}</span>
                                                </td>
                                                <td className="p-3 font-bold">{p.price} ₽</td>
                                                <td className="p-3 flex gap-4">

                                                    <button
                                                        onClick={() => apiClient.delete(`/products/${p.id}`).then(() => fetchProducts())}
                                                        className="text-red-500">🗑️
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
                                <h3 className="p-4 font-bold bg-gray-50 border-b">Все заказы системы</h3>
                                <table className="w-full text-sm text-left">
                                    <tbody>
                                    {adminOrders.map(o => (
                                        <tr key={o.id} className="border-b">
                                            <td className="p-4 font-mono text-xs">#{o.id.split('-')[0]}</td>
                                            {/* ВОТ ЗДЕСЬ ОТОБРАЖАЕМ ИМЯ И НОМЕР В АДМИНКЕ */}
                                            <td className="p-4 text-xs font-bold">{o.name || 'Без имени'} — {o.phone || 'Без телефона'}</td>
                                            <td className="p-4">
                                                <select value={o.status}
                                                        onChange={e => apiClient.patch(`/orders/${o.id}/status`, {status: e.target.value}).then(() => fetchAdminOrders())}
                                                        className={`p-1 rounded text-[10px] font-bold ${getStatusColor(o.status)}`}>
                                                    <option value="PENDING">PENDING</option>
                                                    <option value="PAID">PAID</option>
                                                    <option value="CANCELLED">CANCELLED</option>
                                                </select>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button onClick={() => setSelectedOrder(o)}
                                                        className="text-blue-600 font-bold hover:underline">Детали
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
            </div>

            {selectedOrder && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl relative animate-fade-in">
                        <button onClick={() => setSelectedOrder(null)}
                                className="absolute top-6 right-6 text-2xl text-slate-300">✕
                        </button>
                        <h3 className="text-2xl font-bold mb-2">Заказ <span
                            className="text-blue-600">#{selectedOrder.id.split('-')[0]}</span></h3>

                        {/* ОТОБРАЖЕНИЕ КОНТАКТОВ В МОДАЛКЕ */}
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
                                         className="flex justify-between items-center bg-gray-50 p-4 rounded-2xl">
                                        <div>
                                            <div className="font-bold">{pr?.name || "Товар удален"}</div>
                                            <div className="text-xs text-gray-400">{pAtP} ₽ x {item.quantity} шт.</div>
                                        </div>
                                        <div className="font-bold text-blue-600">{pAtP * item.quantity} ₽</div>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flex justify-between text-2xl font-black pt-6 border-t"><span>Итого:</span><span
                            className="text-emerald-600">{selectedOrder.total_amount || selectedOrder.totalAmount} ₽</span>
                        </div>
                    </div>
                </div>
            )}
            {toast && <div
                className={`fixed bottom-6 right-6 px-8 py-4 rounded-2xl shadow-2xl text-white font-bold z-[100] ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}>{toast.message}</div>}
        </div>
    );
}

export default App;