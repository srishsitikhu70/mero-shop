'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Eye, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ImageUploadField } from '@/components/ImageUploadField';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusAlert } from '@/components/StatusAlert';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import {
  createAdminCategory,
  deleteAdminCategory,
  updateAdminCategory,
} from '@/lib/admin';
import { fetchCategories, type Category } from '@/lib/catalog';
import { categorySchema, type CategoryFormValues } from '@/schemas/category.schema';

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewingCategory, setViewingCategory] = useState<Category | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categoryForm = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      description: '',
      imageUrl: '',
    },
  });
  const categoryImageUrl = useWatch({ control: categoryForm.control, name: 'imageUrl' }) ?? '';

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const categories = categoriesQuery.data ?? [];
  const loading = categoriesQuery.isLoading;
  const error =
    mutationError ??
    (categoriesQuery.error instanceof Error
      ? categoriesQuery.error.message
      : categoriesQuery.error
        ? 'Failed to load categories'
        : null);
  const setError = setMutationError;

  async function loadCategories() {
    await queryClient.invalidateQueries({ queryKey: ['categories'] });
  }

  function openCreateDialog() {
    setModalError(null);
    setEditingCategory(null);
    categoryForm.reset({ name: '', description: '', imageUrl: '' });
    setDialogOpen(true);
  }

  function openEditDialog(category: Category) {
    setModalError(null);
    setEditingCategory(category);
    categoryForm.reset({
      name: category.name,
      description: category.description ?? '',
      imageUrl: category.imageUrl ?? '',
    });
    setDialogOpen(true);
  }

  async function handleSubmitCategory(values: CategoryFormValues) {
    setError(null);
    setModalError(null);
    try {
      const payload = {
        name: values.name,
        description: values.description || undefined,
        imageUrl: values.imageUrl || undefined,
      };
      if (editingCategory) {
        await updateAdminCategory(editingCategory.id, payload);
      } else {
        await createAdminCategory(payload);
      }
      setDialogOpen(false);
      setEditingCategory(null);
      categoryForm.reset();
      await loadCategories();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save category');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCategory) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteAdminCategory(deletingCategory.id);
      setDeletingCategory(null);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Categories</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Organize storefront products into categories.
          </p>
        </div>
        <Button type="button" onClick={openCreateDialog}>
          <Plus className="h-4 w-4" />
          Add Category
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
        ) : categories.length === 0 ? (
          <p className="text-sm text-zinc-500">No categories yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="whitespace-nowrap py-2 pr-4">Image</th>
                  <th className="whitespace-nowrap py-2 pr-4">Name</th>
                  <th className="whitespace-nowrap py-2 pr-4">Slug</th>
                  <th className="whitespace-nowrap py-2 pr-4">Description</th>
                  <th className="whitespace-nowrap py-2 pr-4">Products</th>
                  <th className="whitespace-nowrap py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="py-3 pr-4">
                      {cat.imageUrl ? (
                        <Image
                          src={cat.imageUrl}
                          alt={cat.name}
                          width={40}
                          height={40}
                          className="h-10 w-10 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                          <FolderTree className="h-4 w-4" />
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-medium text-zinc-900">
                      {cat.name}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-500">{cat.slug}</td>
                    <td className="py-3 pr-4 text-zinc-600">{cat.description ?? '—'}</td>
                    <td className="py-3 pr-4 text-zinc-700">{cat._count?.products ?? 0}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setViewingCategory(cat)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(cat)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={(cat._count?.products ?? 0) > 0}
                          onClick={() => setDeletingCategory(cat)}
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

      <Dialog
        open={viewingCategory !== null}
        onOpenChange={(open) => {
          if (!open) setViewingCategory(null);
        }}
      >
        <DialogContent onClose={() => setViewingCategory(null)}>
          <DialogHeader>
            <DialogTitle>{viewingCategory?.name}</DialogTitle>
            <DialogDescription>Slug: {viewingCategory?.slug}</DialogDescription>
          </DialogHeader>

          {viewingCategory && (
            <div className="mt-4 space-y-3 text-sm">
              {viewingCategory.imageUrl && (
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800">
                  <Image
                    src={viewingCategory.imageUrl}
                    alt={viewingCategory.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 480px"
                    className="object-cover"
                  />
                </div>
              )}
              <div>
                <p className="text-xs font-medium uppercase text-zinc-500">Description</p>
                <p className="mt-1 text-zinc-700">{viewingCategory.description ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-zinc-500">Products</p>
                <p className="mt-1 text-zinc-900">{viewingCategory._count?.products ?? 0}</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setViewingCategory(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Edit Category' : 'Add Category'}</DialogTitle>
            <DialogDescription>
              {editingCategory
                ? 'Update category details.'
                : 'Create a new product category for the storefront.'}
            </DialogDescription>
          </DialogHeader>

          <form
            noValidate
            onSubmit={categoryForm.handleSubmit(handleSubmitCategory)}
            className="mt-4 space-y-4"
          >
            <StatusAlert message={modalError} />
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                type="text"
                placeholder="e.g. Electronics"
                {...categoryForm.register('name')}
              />
              {categoryForm.formState.errors.name && (
                <p className="text-xs text-red-600">
                  {categoryForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Description (optional)</Label>
              <Textarea
                id="cat-desc"
                rows={2}
                placeholder="Short category description..."
                {...categoryForm.register('description')}
              />
              {categoryForm.formState.errors.description && (
                <p className="text-xs text-red-600">
                  {categoryForm.formState.errors.description.message}
                </p>
              )}
            </div>

            <ImageUploadField
              id="cat-image"
              label="Category Image (optional)"
              folder="categories"
              value={categoryImageUrl}
              onChange={(url) => categoryForm.setValue('imageUrl', url, { shouldDirty: true })}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={categoryForm.formState.isSubmitting}>
                {categoryForm.formState.isSubmitting
                  ? 'Saving...'
                  : editingCategory
                    ? 'Save Changes'
                    : 'Create Category'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deletingCategory !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingCategory(null);
        }}
        title="Delete Category"
        description={
          <>
            Are you sure you want to delete{' '}
            <span className="font-semibold text-zinc-900">{deletingCategory?.name}</span>? This
            action cannot be undone.
          </>
        }
        confirmLabel="Delete Category"
        loadingLabel="Deleting..."
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
