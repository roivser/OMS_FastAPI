export interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    stock_quantity: number;
    image_url?: string | null;
}

export interface OrderItem {
    id: string;
    quantity: number;
    product_id?: string;
    price_at_purchase?: number;
}

export interface Order {
    id: string;
    status: string;
    // Поддержка как snake_case, так и camelCase от бэкенда
    totalAmount?: number;
    total_amount?: number;
    createdAt?: string;
    created_at?: string;
    phone?: string | null;
    items: OrderItem[]; // Массив товаров для модального окна
}

export interface User {
    id: string;
    email: string;
    is_admin: boolean;
}

export interface TokenResponse {
    access_token: string;
    token_type: string;
}