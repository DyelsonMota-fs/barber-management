export type ProductListItem = {
  id: string;
  name: string;
  price: number;
  stockQuantity: number;
  // null significa "usar o percentual padrão da barbearia".
  commissionPercentage: number | null;
  active: boolean;
  photoUrl: string | null;
};

export type ProductFormValues = {
  name: string;
  price: string;
  stockQuantity: string;
  commissionPercentage: string;
  active: boolean;
};

export type ProductFormField =
  "name" | "price" | "stockQuantity" | "commissionPercentage" | "active" | "photo";

export type ProductFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<ProductFormField, string>>;
      values?: ProductFormValues;
    }
  | undefined;

// Produto exibido na reserva pública; o estoque limita a quantidade escolhida.
export type PublicProduct = {
  id: string;
  name: string;
  price: number;
  stockQuantity: number;
  photoUrl: string | null;
};

export type AppointmentProductLine = {
  id: string;
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  total: number;
};
