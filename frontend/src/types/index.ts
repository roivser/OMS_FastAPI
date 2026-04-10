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