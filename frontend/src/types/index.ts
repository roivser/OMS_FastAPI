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
    status: 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED';
    totalAmount: number;
    createdAt: string;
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