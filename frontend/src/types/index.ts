export interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    stock_quantity: number;
}

export interface OrderItem {
    id: string;
    productId: string;
    quantity: number;
    priceAtPurchase: number;
}

export interface Order {
    id: string;
    status: string;
    totalAmount: number;
    createdAt: string;
    phone?: string | null;
    items: OrderItem[];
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