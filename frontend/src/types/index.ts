export interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    stock_quantity: number;
}

export interface OrderItem {
    id: string;
    product_id: string;
    quantity: number;
    price_at_purchase: number;
}

export interface Order {
    id: string;
    user_id: string;
    status: 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED';
    total_amount: number;
    created_at: string;
    items: OrderItem[];
}