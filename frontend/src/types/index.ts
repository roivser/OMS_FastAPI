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
    product_id: string;
    quantity: number;
    price_at_purchase: number;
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