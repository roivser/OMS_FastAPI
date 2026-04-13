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
    productId?: string;
    price_at_purchase?: number;
    priceAtPurchase?: number;
}

export interface Order {
    id: string;
    status: string;
    totalAmount?: number;
    total_amount?: number;
    createdAt?: string;
    created_at?: string;
    phone?: string | null;
    items: OrderItem[];
    name?: string | null;
}

export interface User {
    id: string;
    email: string;
    is_admin: boolean;
    name?: string | null;
    phone?: string | null;
}