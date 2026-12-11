import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { ProductForm } from "@/components/products/product-form";
import { requirePermission } from "@/lib/auth/session";
import { updateProductAction } from "@/lib/products/actions";
import { getProduct } from "@/lib/products/queries";
import { isUuid } from "@/lib/services/validation";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditProductPage({ params }: Props) {
  await requirePermission("products:manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const product = await getProduct(id);
  if (!product) notFound();

  return (
    <>
      <PageHeading eyebrow="Catálogo" title={`Editar ${product.name}`} />
      <div className="max-w-3xl">
        <ProductForm
          mode="edit"
          action={updateProductAction.bind(null, id)}
          defaults={{
            name: product.name,
            price: String(product.price).replace(".", ","),
            stockQuantity: String(product.stockQuantity),
            commissionPercentage:
              product.commissionPercentage === null
                ? ""
                : String(product.commissionPercentage).replace(".", ","),
            active: product.active,
          }}
          cancelHref="/produtos"
          photoUrl={product.photoUrl}
        />
      </div>
      <div className="mt-8">
        <Link
          href="/produtos"
          className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
        >
          ← Voltar para produtos
        </Link>
      </div>
    </>
  );
}
