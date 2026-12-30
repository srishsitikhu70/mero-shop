'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormatCurrency } from '@/components/FormatCurrency';
import { ImageUploadField } from '@/components/ImageUploadField';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusAlert } from '@/components/StatusAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  createAdminProduct,
  createAdminVariant,
  deleteAdminProduct,
  fetchAdminProducts,
  updateAdminProduct,
  updateAdminVariantStock,
} from '@/lib/admin';
import { fetchCategories, type Product } from '@/lib/catalog';
import {
  createProductSchema,
  editProductSchema,
  productVariantSchema,
  type CreateProductFormValues,
  type EditProductFormValues,
  type ProductVariantFormValues,
} from '@/schemas/product.schema';

type ProductFormValues = CreateProductFormValues;
type AddVariantFormValues = ProductVariantFormValues;

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [showProductDialog, setShowProductDialog] = useState(false);
  const [draftVariantModalOpen, setDraftVariantModalOpen] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [variantTargetProduct, setVariantTargetProduct] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const productForm = useForm<ProductFormValues>({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      price: '499.00',
      discountPercent: '0',
      categoryId: '1',
      image: '',
      isFeatured: false,
      isFlashSale: false,
      variants: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: productForm.control,
    name: 'variants',
  });

  const editForm = useForm<EditProductFormValues>({
    resolver: zodResolver(editProductSchema),
  });

  const variantForm = useForm<AddVariantFormValues>({
    resolver: zodResolver(productVariantSchema),
    defaultValues: {
      sku: '',
      name: '',
      size: '',
      color: '',
      imageUrl: '',
      price: '499.00',
      stock: '10',
    },
  });

  const productImage = useWatch({ control: productForm.control, name: 'image' }) ?? '';
  const editProductImage = useWatch({ control: editForm.control, name: 'image' }) ?? '';
  const variantImage = useWatch({ control: variantForm.control, name: 'imageUrl' }) ?? '';

  const productsQuery = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: fetchAdminProducts,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const products = productsQuery.data ?? [];
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const loading = productsQuery.isLoading || categoriesQuery.isLoading;

  useEffect(() => {
    const currentCategoryId = productForm.getValues('categoryId');
    if (categories.length > 0 && !categories.some((c) => String(c.id) === currentCategoryId)) {
      productForm.setValue('categoryId', String(categories[0].id));
    }
  }, [categories, productForm]);
  const queryErr = productsQuery.error ?? categoriesQuery.error;
  const error =
    mutationError ??
    (queryErr instanceof Error ? queryErr.message : queryErr ? 'Failed to load products' : null);
  const setError = setMutationError;

  async function reloadProducts() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] }),
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
    ]);
    const refreshedProds = queryClient.getQueryData<Product[]>(['admin', 'products']);
    if (viewingProduct && refreshedProds) {
      const refreshed = refreshedProds.find((p) => p.id === viewingProduct.id) ?? null;
      setViewingProduct(refreshed);
    }
  }

  async function handleCreateProduct(values: ProductFormValues) {
    if (values.variants.length === 0) {
      setModalError('Please add at least one variant before creating the product.');
      return;
    }
    setError(null);
    setModalError(null);
    try {
      await createAdminProduct({
        name: values.name,
        slug: values.slug.trim() ? values.slug.trim().toLowerCase() : undefined,
        description: values.description,
        basePrice: Number(values.price),
        discountPercent: Number(values.discountPercent || 0),
        categoryId: Number(values.categoryId),
        images: values.image.trim() ? [values.image.trim()] : [],
        isFeatured: values.isFeatured,
        isFlashSale: values.isFlashSale,
        variants: values.variants.map((v) => ({
          sku: v.sku,
          name: v.name,
          size: v.size.trim() || undefined,
          color: v.color.trim() || undefined,
          imageUrl: v.imageUrl.trim() || undefined,
          price: Number(v.price || values.price),
          stock: Number(v.stock),
        })),
      });
      setShowProductDialog(false);
      productForm.reset({
        name: '',
        slug: '',
        description: '',
        price: '499.00',
        discountPercent: '0',
        categoryId: categories[0] ? String(categories[0].id) : '',
        image: '',
        isFeatured: false,
        isFlashSale: false,
        variants: [],
      });
      await reloadProducts();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to create product');
    }
  }

  function openEditProductDialog(product: Product) {
    setModalError(null);
    setEditingProduct(product);
    editForm.reset({
      name: product.name,
      description: product.description,
      price: String(product.basePrice),
      discountPercent: String(product.discountPercent ?? 0),
      categoryId: String(product.categoryId),
      image: product.images[0] ?? '',
      isActive: product.isActive,
      isFeatured: Boolean(product.isFeatured),
      isFlashSale: Boolean(product.isFlashSale),
    });
  }

  async function handleUpdateProduct(values: EditProductFormValues) {
    if (!editingProduct) return;
    setError(null);
    setModalError(null);
    const trimmedFirst = values.image.trim();
    const preservedRest = editingProduct.images.slice(1).filter((img) => img.trim().length > 0);
    const nextImages = trimmedFirst ? [trimmedFirst, ...preservedRest] : preservedRest;
    try {
      await updateAdminProduct(editingProduct.id, {
        name: values.name,
        description: values.description,
        basePrice: Number(values.price),
        discountPercent: Number(values.discountPercent || 0),
        categoryId: Number(values.categoryId),
        images: nextImages,
        isActive: values.isActive,
        isFeatured: values.isFeatured,
        isFlashSale: values.isFlashSale,
      });
      setEditingProduct(null);
      await reloadProducts();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update product');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingProduct) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteAdminProduct(deletingProduct.id);
      setDeletingProduct(null);
      await reloadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  }

  function openDraftVariantDialog() {
    setVariantTargetProduct(null);
    setDraftVariantModalOpen(true);
    variantForm.reset({
      sku: '',
      name: '',
      size: '',
      color: '',
      imageUrl: '',
      price: productForm.getValues('price') || '499.00',
      stock: '10',
    });
  }

  function openAddVariantDialog(product: Product) {
    setDraftVariantModalOpen(false);
    setVariantTargetProduct(product);
    variantForm.reset({
      sku: '',
      name: '',
      size: '',
      color: '',
      imageUrl: '',
      price: String(product.basePrice),
      stock: '10',
    });
  }

  async function handleAddVariant(values: AddVariantFormValues) {
    if (draftVariantModalOpen) {
      append({
        sku: values.sku.trim(),
        name: values.name.trim(),
        size: values.size.trim(),
        color: values.color.trim(),
        imageUrl: values.imageUrl.trim(),
        price: values.price,
        stock: values.stock,
      });
      setDraftVariantModalOpen(false);
      return;
    }

    if (!variantTargetProduct) return;
    setError(null);
    setModalError(null);
    try {
      await createAdminVariant(variantTargetProduct.id, {
        sku: values.sku,
        name: values.name,
        size: values.size || undefined,
        color: values.color || undefined,
        imageUrl: values.imageUrl.trim() || undefined,
        price: Number(values.price),
        stock: Number(values.stock),
      });
      setVariantTargetProduct(null);
      await reloadProducts();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to add variant');
    }
  }

  async function handleUpdateStock(variantId: number, stock: number) {
    setError(null);
    try {
      await updateAdminVariantStock(variantId, stock);
      await reloadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stock');
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Products</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Manage catalog products, variants, and inventory stock.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setModalError(null);
            setShowProductDialog(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : products.length === 0 ? (
          <p className="text-sm text-zinc-500">No products found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="whitespace-nowrap py-2 pr-4">Product</th>
                  <th className="whitespace-nowrap py-2 pr-4">Category</th>
                  <th className="whitespace-nowrap py-2 pr-4">Base Price</th>
                  <th className="whitespace-nowrap py-2 pr-4">Variants</th>
                  <th className="whitespace-nowrap py-2 pr-4">Status</th>
                  <th className="whitespace-nowrap py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4 font-medium text-zinc-900">{p.name}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-zinc-600">{p.category.name}</td>
                    <td className="whitespace-nowrap py-3 pr-4 font-semibold text-zinc-900">
                      <FormatCurrency value={p.basePrice} />
                    </td>
                    <td className="py-3 pr-4 text-zinc-700">{p.variants.length}</td>
                    <td className="py-3 pr-4">
                      <Badge variant={p.isActive ? 'secondary' : 'outline'}>
                        {p.isActive ? 'Active' : 'Hidden'}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setViewingProduct(p)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditProductDialog(p)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingProduct(p)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={showProductDialog} onOpenChange={setShowProductDialog}>
        <DialogContent className="max-w-2xl" onClose={() => setShowProductDialog(false)}>
          <DialogHeader>
            <DialogTitle>Add New Product</DialogTitle>
            <DialogDescription>
              Create a product along with one or more variants.
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={productForm.handleSubmit(handleCreateProduct)} className="mt-4 space-y-4">
            <StatusAlert message={modalError} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prod-name">Product Name</Label>
                <Input
                  id="prod-name"
                  type="text"
                  placeholder="e.g. Classic Cotton Tee"
                  {...productForm.register('name')}
                />
                {productForm.formState.errors.name && (
                  <p className="text-xs text-red-600">
                    {productForm.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-slug">Short Name (Slug)</Label>
                <Input
                  id="prod-slug"
                  type="text"
                  placeholder="e.g. tee"
                  maxLength={5}
                  {...productForm.register('slug')}
                />
                {productForm.formState.errors.slug && (
                  <p className="text-xs text-red-600">
                    {productForm.formState.errors.slug.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-desc">Description</Label>
              <Textarea
                id="prod-desc"
                rows={2}
                placeholder="Product details..."
                {...productForm.register('description')}
              />
              {productForm.formState.errors.description && (
                <p className="text-xs text-red-600">
                  {productForm.formState.errors.description.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-category">Category</Label>
                <Select
                  id="prod-category"
                  className="w-full"
                  {...productForm.register('categoryId')}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                {productForm.formState.errors.categoryId && (
                  <p className="text-xs text-red-600">
                    {productForm.formState.errors.categoryId.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-price">Base Price (Rs.)</Label>
                <Input
                  id="prod-price"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="499.00"
                  {...productForm.register('price')}
                />
                {productForm.formState.errors.price && (
                  <p className="text-xs text-red-600">
                    {productForm.formState.errors.price.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-discount">Discount (%)</Label>
                <Input
                  id="prod-discount"
                  type="number"
                  min={0}
                  max={90}
                  step={1}
                  placeholder="0"
                  {...productForm.register('discountPercent')}
                />
                {productForm.formState.errors.discountPercent && (
                  <p className="text-xs text-red-600">
                    {productForm.formState.errors.discountPercent.message}
                  </p>
                )}
              </div>
            </div>

            <ImageUploadField
              id="prod-image"
              label="Product Image (optional)"
              folder="products"
              value={productImage}
              onChange={(url) => productForm.setValue('image', url, { shouldDirty: true })}
            />

            <div className="flex flex-wrap gap-6">
              <Label htmlFor="prod-featured" className="flex items-center gap-2 font-normal">
                <Checkbox id="prod-featured" {...productForm.register('isFeatured')} />
                Featured product (top slider)
              </Label>
              <Label htmlFor="prod-flash" className="flex items-center gap-2 font-normal">
                <Checkbox id="prod-flash" {...productForm.register('isFlashSale')} />
                Flash sale (24h deal)
              </Label>
            </div>

            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-semibold text-zinc-900">
                    Variants ({fields.length})
                  </Label>
                  <p className="text-xs text-zinc-500">
                    Use the separate variant form to add one or more SKU variants.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={openDraftVariantDialog}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Variant
                </Button>
              </div>

              {fields.length === 0 ? (
                <p className="rounded-lg border border-dashed border-zinc-300 bg-white px-3 py-4 text-center text-xs text-zinc-500">
                  No variants added yet. Click &ldquo;Add Variant&rdquo; to add one.
                </p>
              ) : (
                <div className="space-y-2">
                  {fields.map((field, index) => (
                    <div
                      key={field.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        {field.imageUrl && (
                          <Image
                            src={field.imageUrl}
                            alt={field.name}
                            width={36}
                            height={36}
                            className="h-9 w-9 rounded-md object-cover"
                          />
                        )}
                        <div>
                          <p className="font-medium text-zinc-900">
                            {field.name}{' '}
                            <span className="text-xs font-normal text-zinc-500">
                              ({field.sku})
                            </span>
                          </p>
                          <p className="text-xs text-zinc-500">
                            Rs. {field.price} · Stock: {field.stock}
                            {field.size ? ` · Size: ${field.size}` : ''}
                            {field.color ? ` · Color: ${field.color}` : ''}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => remove(index)}
                        aria-label="Remove variant"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowProductDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={productForm.formState.isSubmitting}>
                {productForm.formState.isSubmitting ? 'Creating...' : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={viewingProduct !== null}
        onOpenChange={(open) => {
          if (!open) setViewingProduct(null);
        }}
      >
        <DialogContent className="max-w-2xl" onClose={() => setViewingProduct(null)}>
          <DialogHeader>
            <DialogTitle>{viewingProduct?.name}</DialogTitle>
            <DialogDescription>
              {viewingProduct?.category.name} &middot; Base{' '}
              {viewingProduct ? <FormatCurrency value={viewingProduct.basePrice} /> : null}
            </DialogDescription>
          </DialogHeader>

          {viewingProduct && (
            <div className="mt-4 space-y-4 text-sm">
              <p className="text-zinc-600">{viewingProduct.description}</p>

              <div className="flex items-center justify-between border-t border-zinc-100 pt-3">
                <span className="font-semibold text-zinc-900">
                  Variants ({viewingProduct.variants.length})
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openAddVariantDialog(viewingProduct)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Variant
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 text-zinc-500">
                    <tr>
                      <th className="py-1.5 pr-4 font-medium">Variant</th>
                      <th className="py-1.5 pr-4 font-medium">SKU</th>
                      <th className="py-1.5 pr-4 font-medium">Price</th>
                      <th className="py-1.5 font-medium">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {viewingProduct.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2 pr-4 font-medium text-zinc-800">{v.name}</td>
                        <td className="py-2 pr-4 font-mono text-zinc-500">{v.sku}</td>
                        <td className="py-2 pr-4 text-zinc-900">
                          <FormatCurrency value={v.price} />
                        </td>
                        <td className="py-2">
                          <Input
                            key={`${v.id}-${v.stock}`}
                            type="number"
                            min={0}
                            defaultValue={v.stock}
                            onBlur={(e) => {
                              const next = Number(e.target.value);
                              if (Number.isInteger(next) && next >= 0 && next !== v.stock) {
                                void handleUpdateStock(v.id, next);
                              }
                            }}
                            className="h-8 w-24 text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setViewingProduct(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingProduct !== null}
        onOpenChange={(open) => {
          if (!open) setEditingProduct(null);
        }}
      >
        <DialogContent onClose={() => setEditingProduct(null)}>
          <DialogHeader>
            <DialogTitle>Edit Product</DialogTitle>
            <DialogDescription>Update product details and visibility.</DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={editForm.handleSubmit(handleUpdateProduct)} className="mt-4 space-y-4">
            <StatusAlert message={modalError} />
            <div className="space-y-1.5">
              <Label htmlFor="edit-prod-name">Product Name</Label>
              <Input
                id="edit-prod-name"
                type="text"
                {...editForm.register('name')}
              />
              {editForm.formState.errors.name && (
                <p className="text-xs text-red-600">{editForm.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-prod-desc">Description</Label>
              <Textarea
                id="edit-prod-desc"
                rows={2}
                {...editForm.register('description')}
              />
              {editForm.formState.errors.description && (
                <p className="text-xs text-red-600">
                  {editForm.formState.errors.description.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-prod-category">Category</Label>
                <Select
                  id="edit-prod-category"
                  className="w-full"
                  {...editForm.register('categoryId')}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                {editForm.formState.errors.categoryId && (
                  <p className="text-xs text-red-600">
                    {editForm.formState.errors.categoryId.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-prod-price">Base Price (Rs.)</Label>
                <Input
                  id="edit-prod-price"
                  type="number"
                  min={0}
                  step="0.01"
                  {...editForm.register('price')}
                />
                {editForm.formState.errors.price && (
                  <p className="text-xs text-red-600">
                    {editForm.formState.errors.price.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-prod-discount">Discount (%)</Label>
                <Input
                  id="edit-prod-discount"
                  type="number"
                  min={0}
                  max={90}
                  step={1}
                  placeholder="0"
                  {...editForm.register('discountPercent')}
                />
                {editForm.formState.errors.discountPercent && (
                  <p className="text-xs text-red-600">
                    {editForm.formState.errors.discountPercent.message}
                  </p>
                )}
              </div>
            </div>

            <ImageUploadField
              id="edit-prod-image"
              label="Product Image (optional)"
              folder="products"
              value={editProductImage}
              onChange={(url) => editForm.setValue('image', url, { shouldDirty: true })}
            />

            <div className="flex flex-wrap gap-6">
              <Label htmlFor="edit-prod-active" className="flex items-center gap-2 font-normal">
                <Checkbox id="edit-prod-active" {...editForm.register('isActive')} />
                Active on storefront
              </Label>
              <Label htmlFor="edit-prod-featured" className="flex items-center gap-2 font-normal">
                <Checkbox id="edit-prod-featured" {...editForm.register('isFeatured')} />
                Featured
              </Label>
              <Label htmlFor="edit-prod-flash" className="flex items-center gap-2 font-normal">
                <Checkbox id="edit-prod-flash" {...editForm.register('isFlashSale')} />
                Flash Sale
              </Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingProduct(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deletingProduct !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingProduct(null);
        }}
        title="Delete Product"
        description={
          <>
            Are you sure you want to delete{' '}
            <span className="font-semibold text-zinc-900">{deletingProduct?.name}</span>? This
            action cannot be undone.
          </>
        }
        confirmLabel="Delete Product"
        loadingLabel="Deleting..."
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />

      <Dialog
        open={draftVariantModalOpen || variantTargetProduct !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDraftVariantModalOpen(false);
            setVariantTargetProduct(null);
          }
        }}
      >
        <DialogContent
          onClose={() => {
            setDraftVariantModalOpen(false);
            setVariantTargetProduct(null);
          }}
        >
          <DialogHeader>
            <DialogTitle>Add Variant</DialogTitle>
            <DialogDescription>
              {draftVariantModalOpen
                ? 'Fill out the variant details to add it to this new product.'
                : variantTargetProduct
                  ? `Add a new SKU variant to ${variantTargetProduct.name}.`
                  : ''}
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={variantForm.handleSubmit(handleAddVariant)} className="mt-4 space-y-3">
            <StatusAlert message={modalError} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="var-sku">SKU</Label>
                <Input
                  id="var-sku"
                  type="text"
                  placeholder="TEE-BLK-L"
                  {...variantForm.register('sku')}
                />
                {variantForm.formState.errors.sku && (
                  <p className="text-xs text-red-600">
                    {variantForm.formState.errors.sku.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-name">Variant Name</Label>
                <Input
                  id="var-name"
                  type="text"
                  placeholder="Large / Black"
                  {...variantForm.register('name')}
                />
                {variantForm.formState.errors.name && (
                  <p className="text-xs text-red-600">
                    {variantForm.formState.errors.name.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="var-size">Size (optional)</Label>
                <Input id="var-size" type="text" placeholder="L" {...variantForm.register('size')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-color">Color (optional)</Label>
                <Input
                  id="var-color"
                  type="text"
                  placeholder="Black"
                  {...variantForm.register('color')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="var-price">Price (Rs.)</Label>
                <Input
                  id="var-price"
                  type="number"
                  min={0}
                  step="0.01"
                  {...variantForm.register('price')}
                />
                {variantForm.formState.errors.price && (
                  <p className="text-xs text-red-600">
                    {variantForm.formState.errors.price.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="var-stock">Initial Stock</Label>
                <Input
                  id="var-stock"
                  type="number"
                  min={0}
                  {...variantForm.register('stock')}
                />
                {variantForm.formState.errors.stock && (
                  <p className="text-xs text-red-600">
                    {variantForm.formState.errors.stock.message}
                  </p>
                )}
              </div>
            </div>

            <ImageUploadField
              id="var-image"
              label="Variant Image (optional)"
              folder="products"
              value={variantImage}
              onChange={(url) => variantForm.setValue('imageUrl', url, { shouldDirty: true })}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDraftVariantModalOpen(false);
                  setVariantTargetProduct(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={variantForm.formState.isSubmitting}>
                {variantForm.formState.isSubmitting ? 'Adding...' : 'Add Variant'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
