import { PageHeading } from "@/components/page-heading";
import { ProductForm } from "@/components/products/product-form";
import { requirePermission } from "@/lib/auth/session";
import { createProductAction } from "@/lib/products/actions";

export default async function NewProductPage() {
  await requirePermission("products:manage");

  return (
    <>
      <PageHeading
        eyebrow="Catálogo"
        title="Novo produto"
        description="Defina preço, estoque e comissão do produto à venda."
      />
      <div className="max-w-3xl">
        <ProductForm
          mode="create"
          action={createProductAction}
          defaults={{
            name: "",
            price: "",
            stockQuantity: "",
            commissionPercentage: "",
            active: true,
          }}
          cancelHref="/produtos"
        />
      </div>
    </>
  );
}
