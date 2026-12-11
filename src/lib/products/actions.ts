"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PRODUCT_PHOTO_BUCKET, removeImage, uploadImage } from "@/lib/media/image";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/services/validation";
import type { ProductFormState } from "./types";
import { parseProductForm } from "./validation";

const SAVE_ERROR = "Não foi possível salvar o produto. Tente novamente.";

// Erros de restrição do banco (23514) têm mensagens genéricas; a validação do formulário já cobre os casos de usuário.
function isCheckViolation(error: { code?: string }): boolean {
  return error.code === "23514";
}

function revalidateProducts(id?: string) {
  revalidatePath("/produtos");
  if (id) revalidatePath(`/produtos/${id}/editar`);
}

export async function createProductAction(
  _previous: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const profile = await requirePermission("products:manage");

  const parsed = parseProductForm(formData);
  if (!parsed.ok)
    return {
      error: "Revise os campos destacados.",
      fieldErrors: parsed.errors,
      values: parsed.values,
    };

  const supabase = await createClient();
  let photoPath: string | null = null;
  if (parsed.data.photo) {
    try {
      photoPath = await uploadImage(
        supabase,
        PRODUCT_PHOTO_BUCKET,
        crypto.randomUUID(),
        parsed.data.photo,
      );
    } catch {
      return { error: "Não foi possível enviar a imagem. Tente novamente.", values: parsed.values };
    }
  }

  const { data: created, error } = await supabase
    .from("products")
    .insert({
      name: parsed.data.name,
      price: parsed.data.price,
      stock_quantity: parsed.data.stockQuantity,
      commission_percentage: parsed.data.commissionPercentage,
      active: parsed.data.active,
      photo_path: photoPath,
    })
    .select("id")
    .single();
  if (error || !created) {
    await removeImage(supabase, PRODUCT_PHOTO_BUCKET, photoPath);
    return {
      error: isCheckViolation(error ?? {})
        ? "Verifique os valores informados."
        : SAVE_ERROR,
      values: parsed.values,
    };
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: "product.created",
    entity_table: "products",
    entity_id: created.id,
    details: {
      name: parsed.data.name,
      price: parsed.data.price,
      stock: parsed.data.stockQuantity,
    },
  });
  if (auditError)
    console.error("Falha ao registrar auditoria do produto", auditError);

  revalidateProducts(created.id);
  redirect(`/produtos?aviso=criado`);
}

export async function updateProductAction(
  productId: string,
  _previous: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const profile = await requirePermission("products:manage");
  if (!isUuid(productId)) return { error: "Produto inválido." };

  const parsed = parseProductForm(formData);
  if (!parsed.ok)
    return {
      error: "Revise os campos destacados.",
      fieldErrors: parsed.errors,
      values: parsed.values,
    };

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("products")
    .select("photo_path")
    .eq("id", productId)
    .maybeSingle();
  if (!current) return { error: "Produto não encontrado." };

  let newPhotoPath: string | null = null;
  if (parsed.data.photo) {
    try {
      newPhotoPath = await uploadImage(
        supabase,
        PRODUCT_PHOTO_BUCKET,
        productId,
        parsed.data.photo,
      );
    } catch {
      return { error: "Não foi possível enviar a imagem. Tente novamente.", values: parsed.values };
    }
  }

  // Alterar preço ou percentual não modifica atendimentos: cada vínculo guarda o valor e a comissão do momento.
  const { data: updated, error } = await supabase
    .from("products")
    .update({
      name: parsed.data.name,
      price: parsed.data.price,
      stock_quantity: parsed.data.stockQuantity,
      commission_percentage: parsed.data.commissionPercentage,
      active: parsed.data.active,
      photo_path: newPhotoPath ?? current.photo_path,
      updated_at: new Date().toISOString(),
    })
    .eq("id", productId)
    .select("id");
  if (error) {
    await removeImage(supabase, PRODUCT_PHOTO_BUCKET, newPhotoPath);
    return {
      error: isCheckViolation(error)
        ? "Verifique os valores informados."
        : SAVE_ERROR,
      values: parsed.values,
    };
  }
  if (!updated || updated.length === 0) {
    await removeImage(supabase, PRODUCT_PHOTO_BUCKET, newPhotoPath);
    return { error: "Produto não encontrado." };
  }
  // A imagem anterior só sai do Storage depois que o registro já aponta para a nova.
  if (newPhotoPath) await removeImage(supabase, PRODUCT_PHOTO_BUCKET, current.photo_path);

  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_id: profile.id,
    action: "product.updated",
    entity_table: "products",
    entity_id: productId,
    details: {
      name: parsed.data.name,
      price: parsed.data.price,
      stock: parsed.data.stockQuantity,
      active: parsed.data.active,
    },
  });
  if (auditError)
    console.error("Falha ao registrar auditoria do produto", auditError);

  revalidateProducts(productId);
  redirect(`/produtos?aviso=atualizado`);
}
