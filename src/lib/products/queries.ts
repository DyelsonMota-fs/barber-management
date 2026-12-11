import { createClient } from "@/lib/supabase/server";
import { PRODUCT_PHOTO_BUCKET, getImageUrl } from "@/lib/media/image";
import type { ProductListItem } from "./types";

type ProductRow = {
  id: string;
  name: string;
  price: number | string;
  stock_quantity: number;
  commission_percentage: number | string | null;
  active: boolean;
  photo_path: string | null;
};

function mapProduct(
  row: ProductRow,
  photoUrl: string | null,
): ProductListItem {
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    stockQuantity: row.stock_quantity,
    commissionPercentage:
      row.commission_percentage === null
        ? null
        : Number(row.commission_percentage),
    active: row.active,
    photoUrl,
  };
}

const PRODUCT_COLUMNS =
  "id, name, price, stock_quantity, commission_percentage, active, photo_path";

export async function listProducts(): Promise<ProductListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .order("name");
  if (error) {
    console.error("Falha ao carregar produtos", error);
    return [];
  }
  return ((data ?? []) as unknown as ProductRow[]).map((row) =>
    mapProduct(
      row,
      getImageUrl(supabase, PRODUCT_PHOTO_BUCKET, row.photo_path),
    ),
  );
}

export async function getProduct(id: string): Promise<ProductListItem | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("Falha ao carregar produto", error);
    return null;
  }
  if (!data) return null;
  const row = data as unknown as ProductRow;
  return mapProduct(
    row,
    getImageUrl(supabase, PRODUCT_PHOTO_BUCKET, row.photo_path),
  );
}

// Produtos que a equipe pode vincular a um atendimento aberto.
export async function listSellableProducts(): Promise<ProductListItem[]> {
  const products = await listProducts();
  return products.filter(
    (product) => product.active && product.stockQuantity > 0,
  );
}
