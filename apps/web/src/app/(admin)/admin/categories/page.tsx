'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { ImageUploadField } from '@/components/ImageUploadField';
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

interface CategoryFormValues {
  name: string;
  description: string;
  imageUrl: string;
}

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewingCategory, setViewingCategory] = useState<Category | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categoryForm = useForm<CategoryFormValues>({
    defaultValues: {
      name: '',
      description: '',
      imageUrl: '',
    },
  });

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
    setEditingCategory(null);
    categoryForm.reset({ name: '', description: '', imageUrl: '' });
    setDialogOpen(true);
  }

  function openEditDialog(category: Category) {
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
      setError(err instanceof Error ? err.message : 'Failed to save category');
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
          <p className="text-sm text-zinc-500">Loading categories...</p>
        ) : categories.length === 0 ? (
          <p className="text-sm text-zinc-500">No categories yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Slug</th>
                  <th className="py-2 pr-4">Description</th>
                  <th className="py-2 pr-4">Products</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="py-3 pr-4 font-medium text-zinc-900">{cat.name}</td>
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
              <div>
                <p className="text-xs font-medium uppercase text-zinc-500">Description</p>
                <p className="mt-1 text-zinc-700">{viewingCategory.description ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-zinc-500">Products</p>
                <p className="mt-1 text-zinc-900">{viewingCategory._count?.products ?? 0}</p>
              </div>
              {viewingCategory.imageUrl && (
                <div>
                  <p className="text-xs font-medium uppercase text-zinc-500">Image URL</p>
                  <p className="mt-1 break-all text-xs text-zinc-600">
                    {viewingCategory.imageUrl}
                  </p>
                </div>
              )}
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
            onSubmit={categoryForm.handleSubmit(handleSubmitCategory)}
            className="mt-4 space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                type="text"
                placeholder="e.g. Electronics"
                {...categoryForm.register('name', { required: true })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Description (optional)</Label>
              <Textarea
                id="cat-desc"
                rows={2}
                placeholder="Short category description..."
                {...categoryForm.register('description')}
              />
            </div>

            <ImageUploadField
              id="cat-image"
              label="Category Image (optional)"
              folder="categories"
              value={categoryForm.watch('imageUrl') ?? ''}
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

      <Dialog
        open={deletingCategory !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingCategory(null);
        }}
      >
        <DialogContent onClose={() => setDeletingCategory(null)}>
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-semibold text-zinc-900">{deletingCategory?.name}</span>? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeletingCategory(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? 'Deleting...' : 'Delete Category'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
